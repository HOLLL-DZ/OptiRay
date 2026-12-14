package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

type dnsUserTemplate struct {
	ID     string          `json:"id"`
	Name   string          `json:"name"`
	Server routerDNSServer `json:"server"`
}

func validateDNSTemplate(v dnsUserTemplate) error {
	if strings.TrimSpace(v.Name) == "" || len([]rune(v.Name)) > 80 || strings.ContainsAny(v.Name, "\r\n\x00") {
		return fmt.Errorf("Укажи название шаблона до 80 символов")
	}
	_, e := dnsCommand(v.Server)
	return e
}

var dnsUserID = regexp.MustCompile(`^user-[A-Za-z0-9_-]+$`)

// Older backups can contain a saved interface. Templates are connection-independent.
func normalizeRestoredDNS(d Object) error {
	for _, key := range []string{"router_dns", "dns_servers", "dns_transit", "dns_builtin_templates"} {
		delete(d, key)
	}
	raw, ok := d["dns_user_templates"]
	if !ok {
		return nil
	}
	entries, ok := raw.([]any)
	if !ok || len(entries) > 64 {
		return fmt.Errorf("Некорректный список DNS-шаблонов")
	}
	ids := map[string]bool{}
	names := []string{}
	for i, entry := range entries {
		data, err := json.Marshal(entry)
		var v dnsUserTemplate
		if err != nil || json.Unmarshal(data, &v) != nil || !dnsUserID.MatchString(v.ID) || ids[v.ID] {
			return fmt.Errorf("Некорректный идентификатор DNS-шаблона %d", i+1)
		}
		ids[v.ID] = true
		v.Name = strings.TrimSpace(v.Name)
		for _, name := range names {
			if strings.EqualFold(name, v.Name) {
				return fmt.Errorf("Повтор названия DNS-шаблона %d", i+1)
			}
		}
		names = append(names, v.Name)
		v.Server.Interface = ""
		v.Server.Command = ""
		if err := validateDNSTemplate(v); err != nil {
			return fmt.Errorf("DNS-шаблон %d: %w", i+1, err)
		}
		entries[i] = clone(v)
	}
	return nil
}

func importedName(base string, n int) string {
	return fmt.Sprintf("%.65s (%d)", base, n)
}

// Match only suffixes that the importer itself could have assigned.
func sameImportedName(name, base string) bool {
	if strings.EqualFold(name, base) {
		return true
	}
	i := strings.LastIndex(name, " (")
	if i < 0 || !strings.HasSuffix(name, ")") {
		return false
	}
	n, err := strconv.Atoi(name[i+2 : len(name)-1])
	return err == nil && n >= 2 && strings.EqualFold(name, importedName(base, n))
}

func (a *App) dnsTemplateAPI(w http.ResponseWriter, r *http.Request) {
	if r.Method == "GET" {
		values := a.store.snapshot()["dns_user_templates"]
		if values == nil {
			values = []any{}
		}
		jsonReply(w, 200, Object{"templates": values})
		return
	}
	if r.Method != "POST" {
		jsonReply(w, 405, Object{"error": "POST required"})
		return
	}
	var req struct {
		Action    string            `json:"action"`
		ID        string            `json:"id"`
		Template  dnsUserTemplate   `json:"template"`
		Templates []dnsUserTemplate `json:"templates"`
	}
	if json.NewDecoder(r.Body).Decode(&req) != nil {
		jsonReply(w, 400, Object{"error": "Некорректный запрос"})
		return
	}
	if req.Action == "add" || req.Action == "edit" {
		req.Template.Server.Interface = ""
		req.Template.Name = strings.TrimSpace(req.Template.Name)
		if e := validateDNSTemplate(req.Template); e != nil {
			jsonReply(w, 400, Object{"error": e.Error()})
			return
		}
		if req.Action == "add" {
			var id [16]byte
			if _, e := rand.Read(id[:]); e != nil {
				jsonReply(w, 500, Object{"error": "Не удалось создать шаблон"})
				return
			}
			req.Template.ID = fmt.Sprintf("user-%x", id)
		}
		req.Template.Server.Command = ""
	}
	if req.Action == "import" {
		if len(req.Templates) > 64 {
			jsonReply(w, 400, Object{"error": "В файле слишком много шаблонов"})
			return
		}
		for i := range req.Templates {
			v := &req.Templates[i]
			v.Name = strings.TrimSpace(v.Name)
			v.Server.Interface = ""
			v.Server.Command = ""
			if e := validateDNSTemplate(*v); e != nil {
				jsonReply(w, 400, Object{"error": fmt.Sprintf("Шаблон %d: %v", i+1, e)})
				return
			}
		}
		a.connectMu.Lock()
		defer a.connectMu.Unlock()
		added, skipped := 0, 0
		err := a.store.change(func(d Object) error {
			entries := list(d["dns_user_templates"])
			for _, v := range req.Templates {
				cmd, _ := dnsCommand(v.Server)
				duplicate := false
				for _, old := range entries {
					raw, _ := json.Marshal(old)
					var x dnsUserTemplate
					_ = json.Unmarshal(raw, &x)
					oldCmd, _ := dnsCommand(x.Server)
					if sameImportedName(x.Name, v.Name) && oldCmd == cmd {
						duplicate = true
						break
					}
				}
				if duplicate {
					skipped++
					continue
				}
				if len(entries) >= 64 {
					return fmt.Errorf("Можно сохранить не более 64 своих шаблонов")
				}
				base := v.Name
				for n := 2; ; n++ {
					exists := false
					for _, old := range entries {
						if strings.EqualFold(str(obj(old)["name"]), v.Name) {
							exists = true
							break
						}
					}
					if !exists {
						break
					}
					v.Name = importedName(base, n)
				}
				var id [16]byte
				if _, e := rand.Read(id[:]); e != nil {
					return e
				}
				v.ID = fmt.Sprintf("user-%x", id)
				raw, _ := json.Marshal(v)
				var value Object
				_ = json.Unmarshal(raw, &value)
				entries = append(entries, value)
				added++
			}
			d["dns_user_templates"] = entries
			return nil
		})
		if err != nil {
			jsonReply(w, 400, Object{"error": err.Error()})
			return
		}
		jsonReply(w, 200, Object{"ok": true, "added": added, "skipped": skipped})
		return
	}
	if req.Action != "add" && req.Action != "delete" && req.Action != "edit" {
		jsonReply(w, 400, Object{"error": "Встроенные шаблоны менять нельзя"})
		return
	}
	a.connectMu.Lock()
	defer a.connectMu.Unlock()
	err := a.store.change(func(d Object) error {
		entries := list(d["dns_user_templates"])
		if req.Action == "edit" {
			if !strings.HasPrefix(req.ID, "user-") {
				return fmt.Errorf("Встроенные шаблоны редактировать нельзя")
			}
			index := -1
			for i, v := range entries {
				if str(obj(v)["id"]) == req.ID {
					index = i
				} else if strings.EqualFold(str(obj(v)["name"]), req.Template.Name) {
					return fmt.Errorf("Шаблон с таким именем уже существует")
				}
			}
			if index < 0 {
				return fmt.Errorf("Шаблон уже удалён. Обнови список")
			}
			req.Template.ID = req.ID
			raw, _ := json.Marshal(req.Template)
			var value Object
			_ = json.Unmarshal(raw, &value)
			entries[index] = value
			d["dns_user_templates"] = entries
			return nil
		}
		if req.Action == "add" {
			if len(entries) >= 64 {
				return fmt.Errorf("Можно сохранить не более 64 своих шаблонов")
			}
			for _, v := range entries {
				if strings.EqualFold(str(obj(v)["name"]), req.Template.Name) {
					return fmt.Errorf("Шаблон с таким именем уже существует")
				}
			}
			b, _ := json.Marshal(req.Template)
			var value Object
			_ = json.Unmarshal(b, &value)
			d["dns_user_templates"] = append(entries, value)
			return nil
		}
		if !strings.HasPrefix(req.ID, "user-") {
			return fmt.Errorf("Встроенные шаблоны удалять нельзя")
		}
		next := []any{}
		found := false
		for _, v := range entries {
			if str(obj(v)["id"]) == req.ID {
				found = true
			} else {
				next = append(next, v)
			}
		}
		if !found {
			return fmt.Errorf("Шаблон уже удалён. Обнови список")
		}
		d["dns_user_templates"] = next
		return nil
	})
	if err != nil {
		jsonReply(w, 400, Object{"error": err.Error()})
		return
	}
	jsonReply(w, 200, Object{"ok": true})
}
