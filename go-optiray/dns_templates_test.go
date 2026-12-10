package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDNSUserTemplatesPersistAndProtectBuiltins(t *testing.T) {
	dir := t.TempDir()
	s, e := newStore(dir)
	if e != nil {
		t.Fatal(e)
	}
	a := &App{store: s}
	call := func(body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		a.dnsTemplateAPI(w, httptest.NewRequest("POST", "/api/dns_templates", strings.NewReader(body)))
		return w
	}
	if w := call(`{"action":"delete","id":"google"}`); w.Code != 400 {
		t.Fatalf("builtin deletion accepted: %d", w.Code)
	}
	if w := call(`{"action":"add","template":{"name":"Test DNS","server":{"kind":"https","address":"https://example.com/dns-query"}}}`); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	restarted, e := newStore(dir)
	if e != nil {
		t.Fatal(e)
	}
	entries := list(restarted.snapshot()["dns_user_templates"])
	if len(entries) != 1 {
		t.Fatal("template did not survive reload")
	}
	id := str(obj(entries[0])["id"])
	if !strings.HasPrefix(id, "user-") {
		t.Fatal("invalid custom id")
	}
	b, _ := json.Marshal(Object{"action": "delete", "id": id})
	if w := call(string(b)); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	if len(list(s.snapshot()["dns_user_templates"])) != 0 {
		t.Fatal("delete failed")
	}
	if w := call(`{"action":"add","template":{"name":"Bad","server":{"kind":"https","address":"not-a-url"}}}`); w.Code != 400 {
		t.Fatal("invalid template accepted")
	}
}
func TestDoTRequiresTLSNameEverywhere(t *testing.T) {
	v := routerDNSServer{Kind: "tls", Address: "1.1.1.1"}
	if _, e := dnsCommand(v); e == nil {
		t.Fatal("DoT accepted without TLS name")
	}
	if e := validateDNSTemplate(dnsUserTemplate{Name: "Test", Server: v}); e == nil {
		t.Fatal("template accepted without TLS name")
	}
	v.SNI = "cloudflare-dns.com"
	if _, e := dnsCommand(v); e != nil {
		t.Fatal(e)
	}
}
func TestDNSBackupRestoresTemplatesWithoutRouterCommands(t *testing.T) {
	s, e := newStore(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	e = s.change(func(d Object) error {
		d["optiray_enabled"] = false
		d["dns_user_templates"] = []any{Object{"id": "user-test", "name": "My DNS", "server": Object{"kind": "https", "address": "https://example.com/dns-query"}}}
		return nil
	})
	if e != nil {
		t.Fatal(e)
	}
	backup, _, e := s.backup(false, false)
	if e != nil {
		t.Fatal(e)
	}
	if len(list(backup["dns_user_templates"])) != 1 {
		t.Fatal("custom templates missing from backup")
	}
	for _, key := range []string{"router_dns", "dns_servers", "dns_transit", "dns_builtin_templates"} {
		if _, ok := backup[key]; ok {
			t.Fatalf("router-owned DNS leaked into backup: %s", key)
		}
	}
	if e = s.change(func(d Object) error { d["dns_user_templates"] = []any{}; return nil }); e != nil {
		t.Fatal(e)
	}
	calls := 0
	a := &App{store: s, keenetic: &Keenetic{run: func(ctx context.Context, cmd string) (string, error) {
		calls++
		return "", fmt.Errorf("router command during templates restore: %s", cmd)
	}}}
	if e = a.restoreState(context.Background(), backup); e != nil {
		t.Fatal(e)
	}
	if calls != 0 {
		t.Fatal("restore touched router DNS")
	}
	if len(list(s.snapshot()["dns_user_templates"])) != 1 {
		t.Fatal("custom templates not restored")
	}
}
func TestDNSTemplateImportMergesAtomically(t *testing.T) {
	s, e := newStore(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	a := &App{store: s}
	call := func(body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		a.dnsTemplateAPI(w, httptest.NewRequest("POST", "/api/dns_templates", strings.NewReader(body)))
		return w
	}
	body := `{"action":"import","templates":[{"id":"google","name":"My DNS","server":{"kind":"https","address":"https://example.com/dns-query","interface":"ISP"}}]}`
	for i := 0; i < 2; i++ {
		if w := call(body); w.Code != 200 {
			t.Fatal(w.Body.String())
		}
	}
	entries := list(s.snapshot()["dns_user_templates"])
	if len(entries) != 1 || !strings.HasPrefix(str(obj(entries[0])["id"]), "user-") || str(obj(obj(entries[0])["server"])["interface"]) != "" {
		t.Fatal("unsafe or duplicate import")
	}
	w := call(`{"action":"import","templates":[{"name":"Good","server":{"kind":"https","address":"https://example.net/dns-query"}},{"name":"Bad","server":{"kind":"https","address":"invalid"}}]}`)
	if w.Code != 400 || len(list(s.snapshot()["dns_user_templates"])) != 1 {
		t.Fatal("invalid import changed data")
	}
}
func TestDNSUserTemplateEditProtectsBuiltins(t *testing.T) {
	s, e := newStore(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	a := &App{store: s}
	call := func(body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		a.dnsTemplateAPI(w, httptest.NewRequest("POST", "/api/dns_templates", strings.NewReader(body)))
		return w
	}
	if w := call(`{"action":"add","template":{"name":"Before","server":{"kind":"default","address":"1.1.1.1"}}}`); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	id := str(obj(list(s.snapshot()["dns_user_templates"])[0])["id"])
	body, _ := json.Marshal(Object{"action": "edit", "id": id, "template": Object{"name": "After", "server": Object{"kind": "default", "address": "8.8.8.8"}}})
	if w := call(string(body)); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	entries := list(s.snapshot()["dns_user_templates"])
	if len(entries) != 1 || str(obj(entries[0])["id"]) != id || str(obj(entries[0])["name"]) != "After" {
		t.Fatal("edit did not preserve identity")
	}
	if w := call(`{"action":"edit","id":"google","template":{"name":"Fake","server":{"kind":"default","address":"1.1.1.1"}}}`); w.Code != 400 {
		t.Fatal("builtin edit accepted")
	}
}
