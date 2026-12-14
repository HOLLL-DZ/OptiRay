package main

import (
	"context"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestDNSFailureRecovery(t *testing.T) {
	for _, fail := range []string{"transit", "verification", "save", "rollback"} {
		t.Run(fail, func(t *testing.T) {
			added, transit := false, false
			saves := 0
			k := &Keenetic{dir: t.TempDir(), run: func(ctx context.Context, cmd string) (string, error) {
				switch cmd {
				case "show running-config":
					text := "dns-proxy\n"
					if !transit {
						text += "    intercept enable\n"
					}
					if added {
						text += "ip name-server 1.1.1.1\n"
					}
					return text, nil
				case "ip name-server 1.1.1.1":
					added = true
				case "no ip name-server 1.1.1.1":
					if fail != "rollback" {
						added = false
					}
				case "dns-proxy no intercept enable":
					if fail == "transit" || fail == "rollback" {
						return "", fmt.Errorf("failed")
					}
					transit = fail != "verification"
				case "dns-proxy intercept enable":
					transit = false
				case "system configuration save":
					saves++
					if fail == "save" && saves == 1 {
						return "", fmt.Errorf("failed")
					}
				default:
					t.Fatalf("unexpected %s", cmd)
				}
				return "", nil
			}}
			w := httptest.NewRecorder()
			(&App{keenetic: k}).routerDNS(w, httptest.NewRequest("POST", "/api/router_dns", strings.NewReader(`{"server":{"kind":"default","address":"1.1.1.1"},"transit":true}`)))
			if w.Code != 502 || transit || added != (fail == "rollback") || strings.Contains(w.Body.String(), "восстановлены") != (!added) {
				t.Fatal(w.Code, w.Body.String(), added, transit)
			}
			if fail == "rollback" && saves != 0 {
				t.Fatal("persisted partial state")
			}
		})
	}
}

func TestDNSBackupRetention(t *testing.T) {
	dir := t.TempDir()
	for _, name := range []string{"other.json", "dns-before-custom.txt", "keep.txt"} {
		if err := os.WriteFile(filepath.Join(dir, name), nil, 0600); err != nil {
			t.Fatal(err)
		}
	}
	for i := 0; i < 13; i++ {
		if err := saveDNSBackup(dir, fmt.Sprint(i)); err != nil {
			t.Fatal(err)
		}
		time.Sleep(time.Millisecond)
	}
	files, _ := os.ReadDir(dir)
	if len(files) != 13 {
		t.Fatal(len(files))
	}
	found := 0
	for _, f := range files {
		if dnsBackupName.MatchString(f.Name()) {
			b, _ := os.ReadFile(filepath.Join(dir, f.Name()))
			if string(b) == "0" || string(b) == "1" || string(b) == "2" {
				t.Fatal("old backup retained")
			}
			found++
		}
	}
	if found != 10 {
		t.Fatal(found)
	}
}

func TestRepeatedImportWithNameCollision(t *testing.T) {
	st, err := newStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	a := &App{store: st}
	for _, addr := range []string{"1.1.1.1", "8.8.8.8", "8.8.8.8"} {
		w := httptest.NewRecorder()
		a.dnsTemplateAPI(w, httptest.NewRequest("POST", "/api/dns_templates", strings.NewReader(`{"action":"import","templates":[{"name":"Sample","server":{"kind":"default","address":"`+addr+`"}}]}`)))
		if w.Code != 200 {
			t.Fatal(w.Body.String())
		}
	}
	if n := len(list(st.snapshot()["dns_user_templates"])); n != 2 {
		t.Fatal(n)
	}
}
func TestInvalidTemplateRestoreIsAtomic(t *testing.T) {
	st, err := newStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	a := &App{store: st}
	d := st.snapshot()
	d["dns_user_templates"] = []any{Object{"id": "user-test", "name": "Bad", "server": Object{"kind": "tls", "address": "1.1.1.1"}}}
	if err = a.restoreState(context.Background(), d); err == nil || !strings.Contains(err.Error(), "DNS") {
		t.Fatal(err)
	}
	if len(list(st.snapshot()["dns_user_templates"])) != 0 {
		t.Fatal("invalid templates saved")
	}
}
func TestSkipUnchangedTransactionFiles(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "subs.json")
	if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	old := time.Unix(1600000000, 0)
	if err := os.Chtimes(path, old, old); err != nil {
		t.Fatal(err)
	}
	if err := writeSettingsTransaction(dir, map[string][]byte{"subs.json": []byte("{}"), "ui.json": []byte("{}")}); err != nil {
		t.Fatal(err)
	}
	info, err := os.Stat(path)
	if err != nil || !info.ModTime().Equal(old) {
		t.Fatal("identical file rewritten")
	}
	if _, err = os.Stat(filepath.Join(dir, "ui.json")); err != nil {
		t.Fatal(err)
	}
}

func TestDNSPlainSameAddressEdit(t *testing.T) {
	a := routerDNSServer{Kind: "default", Address: "1.1.1.1", Command: "ip name-server 1.1.1.1"}
	b := a
	b.Command += " on Proxy0"
	c := a
	c.Command += " on Proxy1"
	plan, undo, _, err := dnsCardChange([]routerDNSServer{a, b}, a.Command, &c)
	if err != nil || len(plan) != 2 || plan[0] != "no "+a.Command || plan[1] != c.Command || strings.Contains(strings.Join(undo, " "), "Proxy0") {
		t.Fatal(plan, undo, err)
	}
}
func TestDNSEmptyReadFailsClosed(t *testing.T) {
	k := &Keenetic{run: func(context.Context, string) (string, error) { return "", nil }}
	if k.verifyDNS(context.Background(), nil, true) == nil {
		t.Fatal("empty read confirmed deletion")
	}
}
