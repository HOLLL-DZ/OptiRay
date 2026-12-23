package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type routerDNSServer struct {
	Kind      string `json:"kind"`
	Address   string `json:"address"`
	SNI       string `json:"sni"`
	Interface string `json:"interface"`
	Command   string `json:"command"`
	Port      int    `json:"port"`
	SPKI      string `json:"spki"`
	Domain    string `json:"domain"`
	Format    string `json:"format"`
}

func parseRouterDNS(text string) ([]routerDNSServer, []Object) {
	servers := []routerDNSServer{}
	inDNS := false
	for _, line := range strings.Split(text, "\n") {
		f := strings.Fields(line)
		if len(f) == 0 {
			continue
		}
		top := line[0] != ' ' && line[0] != '\t'
		if top {
			inDNS = strings.TrimSpace(line) == "dns-proxy"
		}
		v := routerDNSServer{}
		start := 0
		if top && len(f) >= 3 && (f[0] == "ip" || f[0] == "ipv6") && f[1] == "name-server" {
			v.Kind = "default"
			if f[0] == "ipv6" {
				v.Kind = "ipv6"
			}
			v.Address = f[2]
			v.Command = strings.TrimSpace(line)
			start = 3
			if v.Kind == "default" {
				if host, port, e := net.SplitHostPort(v.Address); e == nil {
					v.Address = host
					v.Port, _ = strconv.Atoi(port)
				}
			}
			if start < len(f) && f[start] != "on" {
				v.Domain = strings.Trim(f[start], "\"")
				start++
			}
		} else if !top && inDNS && len(f) >= 3 && f[1] == "upstream" && (f[0] == "tls" || f[0] == "https") {
			if strings.HasPrefix(line, "        ") {
				continue
			}
			v.Kind = f[0]
			v.Address = f[2]
			v.Command = strings.TrimSpace(line)
			start = 3
			if start < len(f) && v.Kind == "tls" {
				if n, e := strconv.Atoi(f[start]); e == nil {
					v.Port = n
					start++
				}
			}
			if start < len(f) && v.Kind == "https" && (f[start] == "dnsm" || f[start] == "json") {
				v.Format = f[start]
				start++
			}
		} else {
			continue
		}
		for i := start; i+1 < len(f); i += 2 {
			switch f[i] {
			case "sni":
				v.SNI = f[i+1]
			case "on":
				v.Interface = f[i+1]
			case "spki":
				v.SPKI = f[i+1]
			case "domain":
				v.Domain = f[i+1]
			}
		}
		servers = append(servers, v)
	}
	return servers, routerDNSInterfaces(text)
}

// Keep Keenetic's renamed identifiers alongside canonical IDs. DNS commands
// often reference ISP while the interface block is named GigabitEthernet1.
func routerDNSInterfaces(text string) []Object {
	out := []Object{}
	id, alias, name := "", "", ""
	public := false
	flush := func() {
		if id == "" {
			return
		}
		if !public && !strings.HasPrefix(id, "Proxy") && !strings.HasPrefix(id, "Wireguard") {
			return
		}
		if name == "" {
			name = id
			if strings.Contains(id, "/WifiStation") {
				if strings.HasPrefix(id, "WifiMaster0/") {
					name = "WISP 2,4 ГГц"
				} else {
					name = "WISP 5 ГГц"
				}
			}
		}
		key := id
		if alias != "" {
			key = alias
		}
		out = append(out, Object{"id": key, "canonical_id": id, "name": name})
	}
	for _, line := range strings.Split(text, "\n") {
		f := strings.Fields(line)
		if len(f) == 0 {
			continue
		}
		if line[0] != ' ' && line[0] != '\t' {
			flush()
			id, alias, name = "", "", ""
			public = false
			if len(f) == 2 && f[0] == "interface" {
				id = f[1]
			}
			continue
		}
		if id == "" {
			continue
		}
		if len(f) == 2 && f[0] == "rename" {
			alias = f[1]
		}
		if strings.HasPrefix(strings.TrimSpace(line), "description ") {
			raw := strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(line), "description "))
			name = raw
			if strings.HasPrefix(raw, "\"") {
				if decoded, e := strconv.Unquote(raw); e == nil {
					name = decoded
				}
			}
		}
		if strings.TrimSpace(line) == "security-level public" || strings.HasPrefix(strings.TrimSpace(line), "ip global ") {
			public = true
		}
	}
	flush()
	return out
}
func dnsInterfaceExists(interfaces []Object, id string) bool {
	for _, v := range interfaces {
		if v["id"] == id || v["canonical_id"] == id {
			return true
		}
	}
	return false
}
var (
	dnsTokenPattern = regexp.MustCompile(`^[a-zA-Z0-9_.:/-]+$`)
	dnsHostPattern  = regexp.MustCompile(`^[a-zA-Z0-9.-]+$`)
	dnsSPKIPattern  = regexp.MustCompile(`^[A-Za-z0-9+/=_:-]+$`)
)

func dnsCommand(v routerDNSServer) (string, error) {
	validDomain := func(name string) bool {
		if len(name) > 253 {
			return false
		}
		name = strings.TrimSuffix(name, ".")
		if name == "" {
			return false
		}
		for _, label := range strings.Split(name, ".") {
			if len(label) == 0 || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' || !dnsHostPattern.MatchString(label) {
				return false
			}
		}
		return true
	}
	if v.Interface != "" && !dnsTokenPattern.MatchString(v.Interface) {
		return "", fmt.Errorf("Некорректное подключение")
	}
	if v.Domain != "" && !validDomain(v.Domain) {
		return "", fmt.Errorf("Некорректный домен")
	}
	if v.SNI != "" && !validDomain(v.SNI) {
		return "", fmt.Errorf("Некорректное доменное имя TLS")
	}
	if v.SPKI != "" && !dnsSPKIPattern.MatchString(v.SPKI) {
		return "", fmt.Errorf("Некорректная сигнатура SPKI")
	}
	if v.Port < 0 || v.Port > 65535 {
		return "", fmt.Errorf("Порт должен быть от 1 до 65535")
	}
	if (v.Kind == "default" || v.Kind == "ipv6") && (v.SNI != "" || v.SPKI != "" || v.Format != "") {
		return "", fmt.Errorf("Параметры TLS/HTTPS не подходят выбранному типу DNS")
	}
	if v.Kind == "ipv6" && v.Port != 0 {
		return "", fmt.Errorf("Для IPv6 DNS отдельный порт не поддерживается командой Keenetic")
	}
	if v.Kind == "https" && (v.Port != 0 || v.SNI != "") {
		return "", fmt.Errorf("Для DoH укажи порт внутри URL; отдельное TLS-имя не используется")
	}
	if v.Kind != "https" && v.Format != "" {
		return "", fmt.Errorf("Формат DoH не подходит выбранному типу DNS")
	}
	cmd := ""
	switch v.Kind {
	case "default", "ipv6":
		ip := net.ParseIP(v.Address)
		if ip == nil || (v.Kind == "default" && ip.To4() == nil) || (v.Kind == "ipv6" && ip.To4() != nil) {
			return "", fmt.Errorf("Укажи корректный IP-адрес выбранного типа")
		}
		cmd = "ip name-server " + v.Address
		if v.Kind == "ipv6" {
			cmd = "ipv6 name-server " + v.Address
		} else if v.Port > 0 {
			cmd += ":" + strconv.Itoa(v.Port)
		}
		if v.Domain != "" {
			cmd += " " + v.Domain
		} else if v.Interface != "" {
			cmd += " \"\""
		}
	case "tls":
		if strings.TrimSpace(v.SNI) == "" {
			return "", fmt.Errorf("Укажи доменное имя TLS")
		}
		if net.ParseIP(v.Address) == nil {
			return "", fmt.Errorf("Укажи IP-адрес TLS-сервера")
		}
		cmd = "tls upstream " + v.Address
		if v.Port > 0 {
			cmd += " " + strconv.Itoa(v.Port)
		}
		if v.SNI != "" {
			cmd += " sni " + v.SNI
		}
	case "https":
		u, e := url.Parse(v.Address)
		if e != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.Fragment != "" || strings.ContainsAny(v.Address, " \t\r\n\"'\\;\x00") {
			return "", fmt.Errorf("Укажи корректный HTTPS-адрес DoH")
		}
		cmd = "https upstream " + v.Address
		if v.Format != "" {
			if v.Format != "dnsm" && v.Format != "json" {
				return "", fmt.Errorf("Некорректный формат DoH")
			}
			cmd += " " + v.Format
		}
	default:
		return "", fmt.Errorf("Выбери тип сервера DNS")
	}
	if v.Kind == "tls" || v.Kind == "https" {
		if v.SPKI != "" {
			cmd += " spki " + v.SPKI
		}
	}
	if v.Interface != "" {
		cmd += " on " + v.Interface
	}
	if (v.Kind == "tls" || v.Kind == "https") && v.Domain != "" {
		cmd += " domain " + v.Domain
	}
	return cmd, nil
}
func dnsCLI(command string) string {
	if strings.HasPrefix(command, "ip name-server ") || strings.HasPrefix(command, "ipv6 name-server ") {
		return command
	}
	return "dns-proxy " + command
}
func dnsRemoval(v routerDNSServer) string {
	if v.Kind == "default" || v.Kind == "ipv6" {
		return "no " + v.Command
	}
	return "dns-proxy no " + v.Kind + " upstream " + v.Address
}

// routerDNSTransit is the inverse of interception in the system profile.
// Named profiles and nested blocks must not affect the system checkbox.
func routerDNSTransit(text string) bool {
	inDNS := false
	for _, line := range strings.Split(text, "\n") {
		trim := strings.TrimSpace(line)
		if len(line) > 0 && line[0] != ' ' && line[0] != '\t' {
			inDNS = trim == "dns-proxy"
			continue
		}
		if !inDNS {
			continue
		}
		if trim == "intercept enable" && (strings.HasPrefix(line, "    intercept") || strings.HasPrefix(line, "\tintercept")) {
			return false
		}
	}
	return true
}
func (a *App) routerDNS(w http.ResponseWriter, r *http.Request) {
	if a.keenetic == nil {
		jsonReply(w, 503, Object{"error": "Управление Keenetic недоступно"})
		return
	}
	k := a.keenetic
	k.mu.Lock()
	defer k.mu.Unlock()
	text, e := k.readDNSConfig(r.Context())
	if e != nil {
		jsonReply(w, 502, Object{"error": e.Error()})
		return
	}
	servers, interfaces := parseRouterDNS(text)
	if r.Method == "GET" {
		jsonReply(w, 200, Object{"servers": servers, "interfaces": interfaces, "transit": routerDNSTransit(text)})
		return
	}
	if r.Method != "POST" {
		w.WriteHeader(405)
		return
	}

	var request struct {
		Server   *routerDNSServer `json:"server"`
		Transit  *bool            `json:"transit"`
		Action   string           `json:"action"`
		Original string           `json:"original"`
	}
	if json.NewDecoder(r.Body).Decode(&request) != nil || (request.Server == nil && request.Transit == nil && request.Action != "delete") {
		jsonReply(w, 400, Object{"error": "Некорректный запрос"})
		return
	}
	if request.Action != "" && request.Action != "add" && request.Action != "edit" && request.Action != "delete" {
		jsonReply(w, 400, Object{"error": "Неизвестное действие DNS"})
		return
	}
	server := request.Server
	if request.Action == "delete" {
		server = nil
	}
	if request.Action == "edit" && server == nil {
		jsonReply(w, 400, Object{"error": "Не указан сервер"})
		return
	}
	if server != nil {
		cmd, err := dnsCommand(*server)
		if err != nil {
			jsonReply(w, 400, Object{"error": err.Error()})
			return
		}
		if server.Interface != "" && !dnsInterfaceExists(interfaces, server.Interface) {
			jsonReply(w, 400, Object{"error": "Подключение больше не существует"})
			return
		}
		server.Command = cmd
	}
	var commands, undo []string
	desired := servers
	if request.Action == "edit" || request.Action == "delete" {
		commands, undo, desired, e = dnsCardChange(servers, request.Original, server)
		if e != nil {
			jsonReply(w, 409, Object{"error": e.Error()})
			return
		}
		if dnsSameServers(servers, desired) {
			commands = nil
			undo = nil
		}
	} else if server != nil {
		exists := false
		for _, v := range servers {
			if v.Command == server.Command {
				exists = true
				break
			}
		}
		if !exists {
			desired = append(servers, *server)
			commands = []string{dnsCLI(server.Command)}
			// Removal of an encrypted upstream also removes routes sharing its address.
			undo, _, _, e = dnsCardChange(desired, server.Command, nil)
			if e != nil {
				jsonReply(w, 409, Object{"error": e.Error()})
				return
			}
		}
	}
	oldTransit := routerDNSTransit(text)
	transit := oldTransit
	if request.Transit != nil && *request.Transit != oldTransit {
		transit = *request.Transit
		change, restore := "dns-proxy intercept enable", "dns-proxy no intercept enable"
		if transit {
			change, restore = restore, change
		}
		commands = append(commands, change)
		undo = append(undo, restore)
	}
	if len(commands) == 0 {
		jsonReply(w, 200, Object{"ok": true})
		return
	}
	if e = saveDNSBackup(k.dir, text); e != nil {
		jsonReply(w, 500, Object{"error": "Не удалось сохранить резервную копию DNS"})
		return
	}
	for _, cmd := range commands {
		if _, e = k.run(r.Context(), cmd); e != nil {
			break
		}
	}
	if e == nil {
		e = k.verifyDNS(r.Context(), desired, transit)
	}
	if e == nil {
		_, e = k.run(r.Context(), "system configuration save")
	}
	if e != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		// A failed command may still have reached the router. Verify the final state.
		err := k.verifyDNS(ctx, servers, oldTransit)
		if err != nil {
			for _, cmd := range undo {
				_, _ = k.run(ctx, cmd)
			}
			err = k.verifyDNS(ctx, servers, oldTransit)
			if err == nil {
				_, err = k.run(ctx, "system configuration save")
			}
		}
		message := "Изменения DNS не сохранены. Прежние настройки восстановлены."
		if err != nil {
			message = "Не удалось подтвердить восстановление DNS. Проверь настройки в Keenetic."
		}
		jsonReply(w, 502, Object{"error": message})
		return
	}
	jsonReply(w, 200, Object{"ok": true})
}

func (k *Keenetic) readDNSConfig(ctx context.Context) (string, error) {
	text, err := k.run(ctx, "show running-config")
	if err == nil && strings.TrimSpace(text) == "" {
		err = fmt.Errorf("Keenetic вернул пустую конфигурацию")
	}
	return text, err
}

func (k *Keenetic) verifyDNS(ctx context.Context, want []routerDNSServer, transit bool) error {
	text, err := k.readDNSConfig(ctx)
	if err != nil {
		return err
	}
	got, _ := parseRouterDNS(text)
	if !dnsSameServers(got, want) || routerDNSTransit(text) != transit {
		return fmt.Errorf("Роутер не подтвердил настройки DNS")
	}
	return nil
}

var dnsBackupName = regexp.MustCompile(`^dns-before-[0-9]+\.txt$`)

func saveDNSBackup(dir, text string) error {
	path := filepath.Join(dir, fmt.Sprintf("dns-before-%d.txt", time.Now().UnixNano()))
	if err := atomicBytes(path, []byte(text)); err != nil {
		return err
	}
	if err := trimMatchingBackups(dir, 10, dnsBackupName.MatchString); err != nil {
		log.Printf("DNS backup retention: %v", err)
	}
	return nil
}

// CLI removal identifies an upstream by address, not by its route. Reapply the
// other entries for that address so editing one card preserves its neighbours.
func dnsCardChange(servers []routerDNSServer, original string, replacement *routerDNSServer) ([]string, []string, []routerDNSServer, error) {
	var target *routerDNSServer
	for i := range servers {
		if servers[i].Command == original {
			if target != nil {
				return nil, nil, nil, fmt.Errorf("Неоднозначный DNS-сервер")
			}
			target = &servers[i]
		}
	}
	if target == nil {
		return nil, nil, nil, fmt.Errorf("DNS уже изменён. Обнови список")
	}
	desired := []routerDNSServer{}
	for _, v := range servers {
		if v.Command != original {
			desired = append(desired, v)
		}
	}
	if replacement != nil {
		for _, v := range desired {
			if v.Command == replacement.Command {
				return nil, nil, nil, fmt.Errorf("Такой DNS-сервер уже существует")
			}
		}
		desired = append(desired, *replacement)
	}
	// Plain DNS removal targets the full command. Encrypted upstreams
	// share one removal command across routes with the same address.
	makePlan := func(remove []routerDNSServer, entries []routerDNSServer, add *routerDNSServer) []string {
		out := []string{}
		removed := map[string]bool{}
		for _, v := range remove {
			cmd := dnsRemoval(v)
			if !removed[cmd] {
				out = append(out, cmd)
				removed[cmd] = true
			}
		}
		for _, v := range entries {
			if removed[dnsRemoval(v)] || (add != nil && v.Command == add.Command) {
				out = append(out, dnsCLI(v.Command))
			}
		}
		return out
	}
	affected := []routerDNSServer{*target}
	commands := makePlan(affected, desired, replacement)
	if replacement != nil {
		affected = append(affected, *replacement)
	}
	return commands, makePlan(affected, servers, nil), desired, nil
}
func dnsSameServers(a, b []routerDNSServer) bool {
	if len(a) != len(b) {
		return false
	}
	counts := map[string]int{}
	for _, v := range a {
		counts[v.Command]++
	}
	for _, v := range b {
		counts[v.Command]--
		if counts[v.Command] < 0 {
			return false
		}
	}
	return true
}
