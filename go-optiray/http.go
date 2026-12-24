package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"math"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	flagCodePattern            = regexp.MustCompile(`^[a-z]{2}$`)
	backupNameUnsafePattern    = regexp.MustCompile(`[<>:"/\\|?*\x00-\x1f\x7f]`)
	templatePlaceholderPattern = regexp.MustCompile(`__[A-Z][A-Z0-9_]*__`)
	gzipWriterPool             = sync.Pool{
		New: func() any {
			w, _ := gzip.NewWriterLevel(nil, gzip.DefaultCompression)
			return w
		},
	}
	embeddedAssetCache sync.Map
)

const optirayFaviconSVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><defs><clipPath id="rounded"><rect width="108" height="108" rx="23"/></clipPath></defs><g clip-path="url(#rounded)"><path fill="#2D55B5" fill-rule="nonzero" d="M0,0 H108 V108 H0 Z"/><path fill="#386BD1" fill-rule="nonzero" d="M0,0 H65 C58,18 29,28 0,41 Z"/><path fill="#2447A4" fill-rule="nonzero" d="M0,108 C28,87 70,89 108,59 V108 Z"/><g transform="translate(54 54) scale(1.18) translate(-54 -54) translate(-2.5 0)"><path fill="#FFFFFF" fill-rule="evenodd" d="M65,54 A21,21 0,1 0,23 54 A21,21 0,1 0,65 54 Z M44,41 C43,41 37,44 33,45.5 C31.8,46 31.5,47 31.5,49 C31.5,59 35.5,64 43,68 C43.6,68.4 44.4,68.4 45,68 C52.5,64 56.5,59 56.5,49 C56.5,47 56.2,46 55,45.5 C51,44 45,41 44,41 Z"/><path fill="#FFFFFF" fill-rule="evenodd" d="M61,38.5 L74,38.5 C84,38.5 88,43 88,49 C88,54 85,57 81,58.5 L90,69.5 L79.5,69.5 L70.5,59 L68,59 L68,69.5 L61,69.5 Z M68,45 L68,52.5 L74,52.5 C78,52.5 80,51 80,48.8 C80,46.4 78,45 74,45 Z"/></g></g></svg>`

type cachedAsset struct {
	raw     []byte
	gzipped []byte
	etag    string
}

func makeETag(b []byte) string {
	sum := sha256.Sum256(b)
	return `"` + hex.EncodeToString(sum[:8]) + `"`
}

func gzipBytes(b []byte) []byte {
	var buf bytes.Buffer
	gw := gzipWriterPool.Get().(*gzip.Writer)
	gw.Reset(&buf)
	_, _ = gw.Write(b)
	_ = gw.Close()
	gzipWriterPool.Put(gw)
	return buf.Bytes()
}

func acceptsGzip(r *http.Request) bool {
	return strings.Contains(strings.ToLower(r.Header.Get("Accept-Encoding")), "gzip")
}

func etagMatches(header, etag string) bool {
	if header == "" || etag == "" {
		return false
	}
	for _, part := range strings.Split(header, ",") {
		part = strings.TrimSpace(part)
		if part == "*" || part == etag {
			return true
		}
	}
	return false
}

func serveAssetBytes(w http.ResponseWriter, r *http.Request, contentType, cacheControl string, raw, gzipped []byte, etag string) {
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", cacheControl)
	if etag != "" {
		w.Header().Set("ETag", etag)
		if etagMatches(r.Header.Get("If-None-Match"), etag) {
			w.WriteHeader(http.StatusNotModified)
			return
		}
	}
	w.Header().Add("Vary", "Accept-Encoding")
	if len(raw) >= 512 && acceptsGzip(r) {
		if gzipped == nil {
			gzipped = gzipBytes(raw)
		}
		if len(gzipped) < len(raw) {
			w.Header().Set("Content-Encoding", "gzip")
			_, _ = w.Write(gzipped)
			return
		}
	}
	_, _ = w.Write(raw)
}

func loadEmbeddedCached(key string, read func() ([]byte, error)) (*cachedAsset, error) {
	if v, ok := embeddedAssetCache.Load(key); ok {
		return v.(*cachedAsset), nil
	}
	raw, err := read()
	if err != nil {
		return nil, err
	}
	entry := &cachedAsset{
		raw:  raw,
		etag: makeETag(raw),
	}
	if len(raw) >= 512 {
		entry.gzipped = gzipBytes(raw)
	}
	embeddedAssetCache.Store(key, entry)
	return entry, nil
}

type App struct {
	geoProgress           geoDownloadState
	coreIndicators        coreIndicatorState
	geoCatalog            geoCatalogState
	metrics               routerMetricsState
	uiDir                 string
	store                 *Store
	core                  *CoreManager
	keenetic              *Keenetic
	routing               *RoutingProcess
	connectMu             sync.Mutex
	lastPowerSwitch       time.Time
	pingOnce              sync.Once
	pingMu                sync.Mutex
	tcpActive, realActive int
	pingChanged           chan struct{}
}

func jsonReply(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func (a *App) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	auth, e := a.store.auth()
	if e != nil {
		http.Error(w, "Authentication settings unavailable", http.StatusServiceUnavailable)
		return
	}
	if e == nil && boolean(auth["enabled"]) {
		u, p, ok := r.BasicAuth()
		if !ok || subtle.ConstantTimeCompare([]byte(u), []byte(str(auth["user"]))) != 1 || subtle.ConstantTimeCompare([]byte(p), []byte(str(auth["pass"]))) != 1 {
			w.Header().Set("WWW-Authenticate", `Basic realm="OptiRay", charset="UTF-8"`)
			http.Error(w, "Unauthorized", 401)
			return
		}
	}
	r.Body = http.MaxBytesReader(w, r.Body, 16<<20)
	if r.URL.Path == "/api/appearance" {
		a.saveAppearance(w, r)
		return
	}
	if r.URL.Path == "/api/server_browse" {
		a.saveServerBrowse(w, r)
		return
	}
	if r.URL.Path == "/api/dns_templates" {
		a.dnsTemplateAPI(w, r)
		return
	}
	if r.URL.Path == "/api/router_dns" {
		a.routerDNS(w, r)
		return
	}
	if a.routingAPI(w, r) {
		return
	}
	if a.routingWorkbook(w, r) {
		return
	}
	var err error
	switch {
	case r.Method == "GET" && r.URL.Path == "/api/core_update_status":
		jsonReply(w, 200, a.coreUpdateStatus(r.Context()))
		return
	case r.Method == "GET" && r.URL.Path == "/api/geo_categories":
		a.geoCategories(w, r)
		return
	case r.Method == "GET" && r.URL.Path == "/api/optirout_geo_rules":
		a.optiroutGeoRules(w, r)
		return
	case r.Method == "POST" && r.URL.Path == "/api/optirout_geo_sync":
		if err := a.syncSavedGeo(); err != nil {
			jsonReply(w, 400, Object{"ok": false, "error": err.Error()})
		} else {
			jsonReply(w, 200, Object{"ok": true})
		}
		return
	case r.Method == "GET" && r.URL.Path == "/api/geo_download_progress":
		jsonReply(w, 200, a.geoProgress.snapshot())
		return
	case r.URL.Path == "/api/geo_data":
		a.geoAPI(w, r)
		return
	case r.Method == "POST" && r.URL.Path == "/api/router_reboot":
		a.routerReboot(w, r)
		return
	case r.Method == "GET" && r.URL.Path == "/api/router_metrics":
		a.routerMetrics(w, r)
		return
	case r.Method == "POST" && (r.URL.Path == "/api/xray_action" || r.URL.Path == "/api/hysteria_action"):
		err = r.ParseForm()
		if err != nil {
			break
		}
		kind := "xray"
		if r.URL.Path == "/api/hysteria_action" {
			kind = "hysteria2"
		}
		err = a.coreAction(r.Context(), kind, r.Form.Get("action"), r.Form.Get("version"))
		status := 200
		message := "Ядро обновлено"
		if err != nil {
			status = 400
			message = err.Error()
		}
		jsonReply(w, status, Object{"ok": err == nil, "message": message})
		return
	case r.Method == "GET" && (r.URL.Path == "/api/xray_info" || r.URL.Path == "/api/hysteria_info"):
		path := filepath.Join(a.store.dir, "bin", "xray")
		hysteria := r.URL.Path == "/api/hysteria_info"
		if hysteria {
			path = filepath.Join(a.store.dir, "bin", "hysteria")
		}
		if a.core != nil {
			path = a.core.bin
			if hysteria {
				path = a.core.hysteriaBin
			}
		}
		installed := installedCoreVersion(r.Context(), path)
		info := Object{"installed": installed != "", "version": installed}
		if hysteria {
			for k, v := range a.store.hysteriaReleases(r.Context(), r.URL.Query().Get("refresh") == "1") {
				info[k] = v
			}
		} else {
			for k, v := range a.store.xrayReleases(r.Context(), r.URL.Query().Get("refresh") == "1") {
				info[k] = v
			}
		}
		jsonReply(w, 200, info)
		return
	case r.Method == "POST" && r.URL.Path == "/api/optiray_enabled":
		payload := Object{}
		err = json.NewDecoder(r.Body).Decode(&payload)
		if err == nil {
			enabled, ok := payload["enabled"].(bool)
			if !ok {
				err = fmt.Errorf("enabled must be boolean")
			} else {
				err = a.setOptirayEnabled(r.Context(), enabled)
			}
		}
		if err == nil {
			jsonReply(w, 200, Object{"ok": true, "enabled": optirayEnabled(a.store.snapshot())})
			return
		}
	case r.Method == "GET" && r.URL.Path == "/api/optirout_config":
		cfg, e := a.store.loadOptirout()
		if e != nil {
			jsonReply(w, 500, Object{"error": e.Error()})
			return
		}
		jsonReply(w, 200, Object{"ok": true, "config": cfg, "save_backups": boolean(a.store.snapshot()["optirout_save_backups"]), "path": filepath.Join(a.store.dir, "routing", "optirout.json")})
		return
	case r.Method == "GET" && r.URL.Path == "/api/optirout_backups":
		items, e := a.store.optiroutBackups()
		if e != nil {
			jsonReply(w, 500, Object{"error": e.Error()})
			return
		}
		jsonReply(w, 200, items)
		return
	case r.Method == "GET" && r.URL.Path == "/api/optirout_status":
		if a.routing != nil {
			jsonReply(w, 200, a.routing.Status())
			return
		}
		jsonReply(w, 200, Object{"running": false, "pid": nil, "bin_name": nil, "config_path": filepath.Join(a.store.dir, "routing", "optirout.json"), "config_format": "json", "init_path": nil, "bin_path": nil, "supported": false, "message": "Управление процессом OptiRout отключено"})
		return
	case r.Method == "POST" && r.URL.Path == "/api/optirout_config":
		payload := Object{}
		err = json.NewDecoder(r.Body).Decode(&payload)
		if err != nil {
			break
		}
		if payload["config"] == nil {
			err = fmt.Errorf("config required")
			break
		}
		restart := true
		if v, exists := payload["restart"]; exists {
			restart = boolean(v)
		}
		if restart && str(a.store.snapshot()["routing_engine"]) != "xray" && a.routing == nil {
			jsonReply(w, 503, Object{"error": "Управление процессом OptiRout отключено; конфигурация не изменена"})
			return
		}
		err = a.saveRouting(r.Context(), obj(payload["config"]), restart)
		if err == nil {
			restarted := restart && a.routingWanted(a.store.snapshot())
			jsonReply(w, 200, Object{"ok": true, "restarted": restarted})
			return
		}
	case r.Method == "POST" && r.URL.Path == "/api/optirout_restart":
		if a.routing == nil {
			jsonReply(w, 503, Object{"error": "Управление OptiRout отключено"})
			return
		}
		a.connectMu.Lock()
		if a.routingWanted(a.store.snapshot()) {
			err = a.routing.Restart(r.Context())
		} else {
			err = fmt.Errorf("OptiRout выключен")
		}
		a.connectMu.Unlock()
		if err == nil {
			jsonReply(w, 200, Object{"ok": true})
			return
		}
	case r.Method == "POST" && r.URL.Path == "/api/auto_select":
		if a.core == nil {
			jsonReply(w, 503, Object{"error": "Запуск ядра отключён для этой тестовой установки"})
			return
		}
		err = r.ParseForm()
		if err != nil {
			break
		}
		subID, e := strconv.Atoi(r.Form.Get("sub_id"))
		if e != nil || subID < 1 {
			jsonReply(w, 400, Object{"error": "sub_id required"})
			return
		}
		result, e := a.autoSelect(r.Context(), subID)
		if e != nil {
			result["error"] = e.Error()
			jsonReply(w, 400, result)
			return
		}
		jsonReply(w, 200, result)
		return
	case r.Method == "GET" && r.URL.Path == "/api/server_config":
		server, _ := findServer(a.store.snapshot(), r.URL.Query().Get("sid"), "")
		if server == nil {
			jsonReply(w, 404, Object{"error": "Сервер не найден"})
			return
		}
		config := server["outbound"]
		if boolean(server["composite"]) {
			config = server["composite_data"]
		}
		if config == nil {
			config = server
		}
		jsonReply(w, 200, Object{"ok": true, "name": server["name"], "config": config})
		return
	case r.Method == "GET" && r.URL.Path == "/api/ping":
		d := a.store.snapshot()
		q := r.URL.Query()
		kind := first(q.Get("type"), "real")
		if kind != "tcp" && kind != "real" {
			jsonReply(w, 400, Object{"error": "invalid ping type"})
			return
		}
		seconds, _ := strconv.ParseFloat(first(q.Get("timeout"), str(d["ping_timeout"])), 64)
		if math.IsNaN(seconds) || math.IsInf(seconds, 0) || seconds < 0.5 || seconds > 30 {
			seconds = 3
		}
		server, _ := findServer(d, q.Get("sid"), q.Get("name"))
		latency := -1
		if server != nil {
			latency = a.ping(r.Context(), d, server, kind, time.Duration(seconds*float64(time.Second)))
		}
		jsonReply(w, 200, Object{"latency": latency, "type": kind})
		return
	case r.Method == "GET" && (r.URL.Path == "/favicon.ico" || r.URL.Path == "/favicon.svg"):
		entry, _ := loadEmbeddedCached("favicon.svg", func() ([]byte, error) { return []byte(optirayFaviconSVG), nil })
		serveAssetBytes(w, r, "image/svg+xml", "public, max-age=86400", entry.raw, entry.gzipped, entry.etag)
		return
	case r.Method == "GET" && strings.HasPrefix(r.URL.Path, "/api/flag/"):
		code := strings.TrimPrefix(r.URL.Path, "/api/flag/")
		if !flagCodePattern.MatchString(code) {
			http.NotFound(w, r)
			return
		}
		entry, e := loadEmbeddedCached("flag:"+code, func() ([]byte, error) {
			return assets.ReadFile("assets/flags/" + code + ".svg")
		})
		if e != nil {
			http.NotFound(w, r)
			return
		}
		serveAssetBytes(w, r, "image/svg+xml", "public, max-age=86400", entry.raw, entry.gzipped, entry.etag)
		return
	case r.Method == "POST" && r.URL.Path == "/api/restore":
		payload := Object{}
		err = json.NewDecoder(r.Body).Decode(&payload)
		if err == nil {
			err = a.restoreState(r.Context(), payload)
		}
	case r.Method == "GET" && (r.URL.Path == "/assets/style.css" || r.URL.Path == "/assets/app.js" || r.URL.Path == "/assets/routing-status.js"):
		name := strings.TrimPrefix(r.URL.Path, "/assets/")
		contentType := "text/javascript; charset=utf-8"
		if name == "style.css" {
			contentType = "text/css; charset=utf-8"
		}
		if a.uiDir == "" {
			entry, e := loadEmbeddedCached("ui:"+name, func() ([]byte, error) { return a.uiAsset(name) })
			if e != nil {
				http.Error(w, "UI asset unavailable", 500)
				return
			}
			serveAssetBytes(w, r, contentType, "no-cache", entry.raw, entry.gzipped, entry.etag)
			return
		}
		content, e := a.uiAsset(name)
		if e != nil {
			http.Error(w, "UI asset unavailable", 500)
			return
		}
		serveAssetBytes(w, r, contentType, "no-cache", content, nil, makeETag(content))
		return
	case r.Method == "POST" && r.URL.Path == "/select":
		if a.core == nil {
			jsonReply(w, 503, Object{"error": "Запуск ядра отключён для этой тестовой установки"})
			return
		}
		err = r.ParseForm()
		if err != nil {
			break
		}
		result, e := a.connectSelection(r.Context(), r.Form.Get("sid"), r.Form.Get("server_name"))
		if e != nil {
			err = e
			break
		}
		jsonReply(w, 200, result)
		return
	case r.Method == "POST" && r.URL.Path == "/api/save_hwid":
		err = r.ParseForm()
		if err == nil {
			value := strings.TrimSpace(r.Form.Get("hwid"))
			if value == "" {
				err = fmt.Errorf("empty hwid")
			} else {
				err = a.store.change(func(d Object) error { d["hwid"] = value; return nil })
			}
		}
	case r.Method == "POST" && r.URL.Path == "/manage":
		err = r.ParseForm()
		if err != nil {
			break
		}
		action := r.Form.Get("action")
		if action == "save_settings" {
			err = a.saveSettings(r.Context(), r.Form)
		} else {
			err = a.manageSubscriptions(r.Context(), r.Form)
		}
		if err == nil {
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return
		}
	case r.Method == "GET" && r.URL.Path == "/":
		a.render(w, r)
		return
	case r.Method == "GET" && r.URL.Path == "/api/health":
		d := a.store.snapshot()
		coreReady := !optirayEnabled(d) || str(d["selected"]) == "" || a.core != nil && a.core.Running()
		routingReady := !a.routingWanted(d) || a.routing != nil && boolean(a.routing.Status()["ready"])
		jsonReply(w, 200, Object{"ok": true, "version": version, "runtime": "go", "release_ready": false, "ready": coreReady && routingReady, "core_ready": coreReady, "routing_ready": routingReady})
		return
	case r.Method == "GET" && r.URL.Path == "/api/xray_routing_config":
		d := a.store.snapshot()
		jsonReply(w, 200, Object{"ok": true, "routing": d["routing"], "save_backups": d["xray_save_backups"]})
		return
	case r.Method == "GET" && r.URL.Path == "/api/backup":
		settings := a.store.snapshot()
		q := r.URL.Query()
		optirout := boolean(settings["backup_include_optirout"])
		xray := boolean(settings["backup_include_xray"])
		if q.Has("optirout") {
			optirout = q.Get("optirout") == "1"
		}
		if q.Has("xray") {
			xray = q.Get("xray") == "1"
		}
		d, name, e := a.store.backup(optirout, xray)
		if e != nil {
			jsonReply(w, 500, Object{"ok": false, "error": e.Error()})
			return
		}
		w.Header().Set("Content-Disposition", "attachment; filename*=UTF-8''"+url.PathEscape(name))
		jsonReply(w, 200, d)
		return
	case r.Method == "POST" && r.URL.Path == "/api/toggle_favorite":
		err = r.ParseForm()
		fav := false
		if err == nil {
			fav, err = a.store.setFavorite(r.Form.Get("sid"), r.Form.Get("server_name"), r.Form.Get("favorite"))
		}
		if err == nil {
			jsonReply(w, 200, Object{"status": "ok", "favorite": fav})
			return
		}
	case r.Method == "POST" && r.URL.Path == "/api/reorder_subs":
		body := Object{}
		err = json.NewDecoder(r.Body).Decode(&body)
		if err == nil {
			err = a.store.change(func(d Object) error {
				old := list(d["subscriptions"])
				next := []any{}
				seen := map[int]bool{}
				for _, v := range list(body["order"]) {
					id := integer(v)
					if seen[id] {
						continue
					}
					for _, sub := range old {
						if integer(obj(sub)["id"]) == id {
							next = append(next, sub)
							seen[id] = true
							break
						}
					}
				}
				for _, sub := range old {
					if !seen[integer(obj(sub)["id"])] {
						next = append(next, sub)
					}
				}
				d["subscriptions"] = next
				return nil
			})
		}
	case r.Method == "POST" && r.URL.Path == "/api/save_sub_color":
		err = r.ParseForm()
		if err == nil {
			color := r.Form.Get("color")
			if !hexColorPattern.MatchString(color) {
				err = fmt.Errorf("invalid color")
			} else {
				a.connectMu.Lock()
				err = a.store.setSubscriptionColor(r.Form.Get("sub_id"), color)
				a.connectMu.Unlock()
			}
		}
	default:
		jsonReply(w, http.StatusNotFound, Object{"ok": false, "error": "Unknown endpoint"})
		return
	}
	if err != nil {
		jsonReply(w, 400, Object{"ok": false, "error": err.Error()})
		return
	}
	jsonReply(w, 200, Object{"status": "ok", "ok": true})
}
func backupName(connection, kind, extension string, now time.Time) string {
	connection = backupNameUnsafePattern.ReplaceAllString(connection, "_")
	connection = strings.Trim(connection, " .")
	if connection == "" {
		connection = "OptiRay"
	}
	return connection + "-" + kind + "_" + now.Format("02-01-2006_1504") + "." + extension
}
func (a *App) render(w http.ResponseWriter, r *http.Request) {
	d := a.store.snapshot()
	page, e := a.uiAsset("page.html")
	if e != nil {
		http.Error(w, "UI template unavailable", 500)
		return
	}
	rows, chips := renderSubscriptionInputs(d)
	powerLabel := "OptiRay выкл."
	if optirayEnabled(d) {
		powerLabel = "OptiRay вкл."
	}
	values := map[string]string{
		"__UI_APPEARANCE__":        uiAppearance(d),
		"__OPTIRAY_POWER_LABEL__":  powerLabel,
		"__APP_VER__":              version,
		"__PROXY_NAME__":           str(d["proxy_name"]),
		"__PROXY_HOST__":           str(d["proxy_host"]),
		"__PROXY_PORT__":           str(d["proxy_port"]),
		"__HWID_VAL__":             str(d["hwid"]),
		"__TEST_URL__":             str(d["test_url"]),
		"__PING_CUSTOM_URL__":      str(d["ping_custom_url"]),
		"__PING_CUSTOM_LABEL__":    str(d["ping_custom_label"]),
		"__TEST_BUTTON_URL__":      str(d["test_button_url"]),
		"__ROUTING_URL__":          str(d["routing_url"]),
		"__PING_TIMEOUT__":         str(d["ping_timeout"]),
		"__PING_TCP_CONC__":        str(d["ping_tcp_concurrency"]),
		"__PING_REAL_CONC__":       str(d["ping_real_concurrency"]),
		"__PING_SAMPLE_DELAY_MS__": str(d["ping_sample_delay_ms"]),
		"__SUBS_COUNT__":           fmt.Sprint(len(list(d["subscriptions"]))),
		"__ACTIVE_SUB_COLOR__":     "#6c757d",
		"__ACTIVE_SUB_NAME__":      "Не выбрано",
		"__ACTIVE_DOT_CLASS__":     "disconnected",
		"__ACTIVE_CORE_HIDDEN__":   "display:none;",
		"__ROUTING_ENGINE__":       str(d["routing_engine"]),
	}
	activeFlag := ""
	if server, sub := findServer(d, str(d["selected"]), ""); server != nil {
		values["__ACTIVE_SUB_COLOR__"] = colorOf(sub)
		values["__ACTIVE_SUB_NAME__"] = str(sub["name"])
		values["__ACTIVE_SERVER_NAME__"] = str(server["name"])
		activeFlag = serverFlag(str(server["name"]))
		if a.core != nil && a.core.Running() {
			values["__ACTIVE_DOT_CLASS__"] = "connected"
			values["__ACTIVE_CORE__"] = "Xray"
			if str(server["protocol"]) == "hysteria" || str(server["protocol"]) == "hysteria2" {
				values["__ACTIVE_CORE__"] = "Hysteria"
				values["__ACTIVE_CORE_CLASS__"] = "core-hysteria"
			}
			if values["__ACTIVE_CORE_CLASS__"] == "" {
				values["__ACTIVE_CORE_CLASS__"] = "core-xray"
			}
			values["__ACTIVE_CORE_HIDDEN__"] = ""
		}
	}
	auth, _ := a.store.auth()
	routes := obj(d["routing"])
	external := "0"
	if boolean(d["routing_use_external"]) {
		external = "1"
	}
	hidden := ""
	if !boolean(d["show_ping_all"]) {
		hidden = "display:none;"
	}
	floating := ""
	if boolean(d["show_test_float"]) && validHTTPURL(str(d["test_button_url"])) {
		floating = `<a id="test_float_btn" class="btn-test-float" href="` + esc(d["test_button_url"]) + `" target="_blank" rel="noopener noreferrer">` + openIcon + `</a>`
	}
	profile := str(d["subscription_client_profile"])
	browseState, _ := json.Marshal(obj(d["server_browse"]))
	groups, _ := json.Marshal(obj(d["routing"])["groups_ui"])

	repl := make(map[string]string, 64)
	for k, v := range values {
		repl[k] = html.EscapeString(v)
	}
	repl["__SUB_INPUTS__"] = rows
	repl["__SUB_NAMES__"] = chips
	repl["__CARDS_HTML__"] = renderServerCards(d)
	repl["__ACTIVE_SERVER_FLAG__"] = activeFlag
	repl["__AUTH_USER__"] = esc(auth["user"])
	for _, key := range []string{"block", "direct", "proxy"} {
		repl["__ROUTING_"+strings.ToUpper(key)+"_RULES__"] = esc(routes[key+"_rules"])
	}
	repl["__XRAY_AVAILABLE__"] = strconv.FormatBool(a.xrayInstalled())
	stateTokens := map[string]bool{
		"__OPTIRAY_ENABLED__":     optirayEnabled(d),
		"__AUTH_ENABLED__":        boolean(auth["enabled"]),
		"__ASRC_ALL__":            str(d["auto_select_source"]) != "favorites",
		"__ASRC_FAVS__":           str(d["auto_select_source"]) == "favorites",
		"__ROUTING_ENABLED__":     boolean(routes["enabled"]),
		"__ROUTING_MODE_DIRECT__": boolean(routes["direct_default"]),
		"__ROUTING_MODE_PROXY__":  !boolean(routes["direct_default"]),
	}
	for token, on := range stateTokens {
		if on {
			repl[token] = "checked"
		} else {
			repl[token] = ""
		}
	}
	repl["__ROUTING_USE_EXTERNAL_VAL__"] = external
	repl["__GLOBAL_PING_HIDDEN__"] = hidden
	repl["__TEST_FLOAT_BTN__"] = floating
	checked := map[string]string{
		"__HIDE_ROUTING_DUPLICATES__": "hide_routing_duplicates",
		"__ALWAYS_SHOW_FAVORITES__":   "always_show_favorites",
		"__PRIORITIZE_FAVORITES__":    "prioritize_favorites",
		"__REMEMBER_SERVER_BROWSE__":  "remember_server_browse",
		"__SHOW_BR0__":                "show_br0",
		"__LOGGING_CHECKED__":         "enable_logging",
		"__SHOW_PING_ALL__":           "show_ping_all",
		"__SHOW_TEST_BUTTON__":        "show_test_button",
		"__SHOW_TEST_FLOAT__":         "show_test_float",
		"__UPDATE_FORCE_RESTART__":    "update_force_restart",
		"__BACKUP_INCLUDE_OPTIROUT__": "backup_include_optirout",
		"__BACKUP_INCLUDE_XRAY__":     "backup_include_xray",
		"__XRAY_AUTO_CHECK__":         "xray_auto_check",
		"__HYSTERIA_AUTO_CHECK__":     "hysteria_auto_check",
		"__OPTIROUT_SAVE_BACKUPS__":   "optirout_save_backups",
	}
	for token, key := range checked {
		if boolean(d[key]) {
			repl[token] = "checked"
		} else {
			repl[token] = ""
		}
	}
	repl["__SERVER_BROWSE_STATE__"] = html.EscapeString(string(browseState))
	for _, key := range []string{"happ", "incy", "optiray"} {
		if key == profile {
			repl["__UA_"+strings.ToUpper(key)+"_SELECTED__"] = "selected"
		} else {
			repl["__UA_"+strings.ToUpper(key)+"_SELECTED__"] = ""
		}
	}
	repl["__OPTIROUT_SAVE_BACKUPS_JS__"] = fmt.Sprint(boolean(d["optirout_save_backups"]))
	repl["__ROUTING_GROUPS_JSON__"] = html.EscapeString(string(groups))

	// Clear unknown template tokens once before injecting user-controlled values
	// so server/rule names containing __FOO__ are preserved verbatim.
	rendered := templatePlaceholderPattern.ReplaceAllStringFunc(string(page), func(token string) string {
		if v, ok := repl[token]; ok {
			return v
		}
		return ""
	})
	serveAssetBytes(w, r, "text/html; charset=utf-8", "no-store", []byte(rendered), nil, "")
}

func (a *App) saveAppearance(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		jsonReply(w, http.StatusMethodNotAllowed, Object{"error": "Method not allowed"})
		return
	}
	var request struct {
		Appearance string `json:"appearance"`
	}
	if json.NewDecoder(r.Body).Decode(&request) != nil || !validAppearance(request.Appearance) {
		jsonReply(w, http.StatusBadRequest, Object{"error": "Invalid appearance"})
		return
	}
	if err := a.store.setAppearance(request.Appearance); err != nil {
		jsonReply(w, http.StatusInternalServerError, Object{"error": "Failed to save appearance"})
		return
	}
	jsonReply(w, http.StatusOK, Object{"appearance": request.Appearance})
}
