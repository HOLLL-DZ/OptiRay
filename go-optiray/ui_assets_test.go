package main

import (
	"bytes"
	"compress/gzip"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestExternalUIReloadsWithoutRestart(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "style.css")
	store, err := newStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	a := &App{uiDir: dir, store: store}
	var prevETag string
	for _, value := range []string{"body{color:red}", "body{color:green}"} {
		if e := os.WriteFile(path, []byte(value), 0600); e != nil {
			t.Fatal(e)
		}
		w := httptest.NewRecorder()
		a.ServeHTTP(w, httptest.NewRequest("GET", "/assets/style.css", nil))
		etag := w.Header().Get("ETag")
		if w.Code != 200 || w.Body.String() != value || w.Header().Get("Cache-Control") != "no-cache" || etag == "" {
			t.Fatalf("unexpected response: code=%d body=%q cc=%q etag=%q", w.Code, w.Body.String(), w.Header().Get("Cache-Control"), etag)
		}
		if etag == prevETag {
			t.Fatal("ETag did not change after file edit")
		}
		prevETag = etag
		// Unchanged file returns 304 Not Modified.
		req304 := httptest.NewRequest("GET", "/assets/style.css", nil)
		req304.Header.Set("If-None-Match", etag)
		w304 := httptest.NewRecorder()
		a.ServeHTTP(w304, req304)
		if w304.Code != 304 {
			t.Fatalf("expected 304, got %d", w304.Code)
		}
	}
}
func TestEmbeddedUIAssetsSupportGzipAndETag(t *testing.T) {
	store, err := newStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	a := &App{store: store}
	req := httptest.NewRequest("GET", "/assets/style.css", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	w := httptest.NewRecorder()
	a.ServeHTTP(w, req)
	if w.Code != 200 || w.Header().Get("Content-Encoding") != "gzip" || w.Header().Get("ETag") == "" {
		t.Fatalf("expected gzip + ETag, got code=%d enc=%q etag=%q", w.Code, w.Header().Get("Content-Encoding"), w.Header().Get("ETag"))
	}
	gr, err := gzip.NewReader(bytes.NewReader(w.Body.Bytes()))
	if err != nil {
		t.Fatal(err)
	}
	defer gr.Close()
	decoded, err := io.ReadAll(gr)
	if err != nil || len(decoded) == 0 || w.Body.Len() >= len(decoded) {
		t.Fatalf("gzip did not shrink payload: gz=%d raw=%d err=%v", w.Body.Len(), len(decoded), err)
	}
	req304 := httptest.NewRequest("GET", "/assets/style.css", nil)
	req304.Header.Set("If-None-Match", w.Header().Get("ETag"))
	w304 := httptest.NewRecorder()
	a.ServeHTTP(w304, req304)
	if w304.Code != 304 {
		t.Fatalf("expected 304, got %d", w304.Code)
	}
}
func TestRenderPreservesLiteralPlaceholderTextInUserData(t *testing.T) {
	store, err := newStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if err := store.change(func(d Object) error {
		d["proxy_name"] = "Proxy__LITERAL_TOKEN__"
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	a := &App{store: store}
	w := httptest.NewRecorder()
	a.ServeHTTP(w, httptest.NewRequest("GET", "/", nil))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "Proxy__LITERAL_TOKEN__") {
		t.Fatal("user value containing __TOKEN__ was stripped during render")
	}
}
func TestEmbeddedUIHasSeparateStylesAndScript(t *testing.T) {
	a := &App{}
	b, e := a.uiAsset("page.html")
	if e != nil {
		t.Fatal(e)
	}
	for _, expected := range []string{`href="/assets/style.css"`, `src="/assets/app.js"`} {
		if !strings.Contains(string(b), expected) {
			t.Fatal("missing asset link")
		}
	}
	if _, e = a.uiAsset("../defaults.json"); e == nil {
		t.Fatal("unexpected asset accepted")
	}
}
