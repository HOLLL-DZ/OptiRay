package main

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestFavoritesSeparatePersistenceAndMigration(t *testing.T) {
	dir := t.TempDir()
	data, err := defaultData()
	if err != nil {
		t.Fatal(err)
	}
	data["hwid"] = "test-hwid"
	data["subscriptions"] = []any{Object{"id": 1, "servers": []any{Object{"sid": "one"}, Object{"sid": "two"}}}}
	data["favorites"] = []any{"one"}
	if err := writeObject(filepath.Join(dir, "subs.json"), data); err != nil {
		t.Fatal(err)
	}
	s, err := newStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.change(func(d Object) error { return nil }); err != nil {
		t.Fatal(err)
	}
	settingsPath := filepath.Join(dir, "subs.json")
	settings, err := os.ReadFile(settingsPath)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(settings, []byte(`"favorites":`)) {
		t.Fatal("favorites still stored in main settings")
	}
	routingPath := filepath.Join(dir, "routing", "xray.json")
	routing, err := os.ReadFile(routingPath)
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if favorite, err := s.setFavorite("two", "", "1"); err != nil || !favorite {
			t.Fatalf("idempotent save: %v %v", favorite, err)
		}
	}
	if favorite, err := s.setFavorite("one", "", "0"); err != nil || favorite {
		t.Fatalf("remove: %v %v", favorite, err)
	}
	for path, before := range map[string][]byte{settingsPath: settings, routingPath: routing} {
		after, err := os.ReadFile(path)
		if err != nil || !bytes.Equal(before, after) {
			t.Fatalf("unrelated file changed: %s %v", path, err)
		}
	}
	reopened, err := newStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	backup, _, err := reopened.backup(false, false)
	if err != nil {
		t.Fatal(err)
	}
	if got := list(backup["favorites"]); len(got) != 1 || got[0] != "two" {
		t.Fatal("favorites did not survive reopen or backup", got)
	}
	backup["favorites"] = []any{"one"}
	if err := reopened.restore(backup); err != nil {
		t.Fatal(err)
	}
	reopened, err = newStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := list(reopened.snapshot()["favorites"]); len(got) != 1 || got[0] != "one" {
		t.Fatal("restore did not persist favorites", got)
	}
	// A failed atomic write must leave the in-memory favorite unchanged.
	path := filepath.Join(dir, "favorites.json")
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := reopened.setFavorite("two", "", "1"); err == nil {
		t.Fatal("expected write error")
	}
	if got := list(reopened.snapshot()["favorites"]); len(got) != 1 || got[0] != "one" {
		t.Fatal("failed write changed favorites", got)
	}
}
