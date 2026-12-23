package main

import "testing"

func TestFlatXrayConfig(t *testing.T) {
	for _, p := range []string{"vless", "vmess", "shadowsocks", "trojan", "socks", "http"} {
		key := "servers"
		if p == "vless" || p == "vmess" {
			key = "vnext"
		}
		node := Object{"address": "example.invalid", "port": 443}
		if key == "vnext" {
			node["users"] = []any{Object{"id": "test", "flow": "vision"}}
		} else {
			node["password"] = "test"
		}
		settings := Object{key: []any{node}, "extra": true}
		cfg := Object{"outbounds": []any{Object{"protocol": p, "settings": settings}, Object{"protocol": "freedom"}}}
		out, err := flatXrayConfig(cfg)
		if err != nil {
			t.Fatal(err)
		}
		flat := obj(obj(list(out["outbounds"])[0])["settings"])
		if flat[key] != nil || flat["address"] != node["address"] || flat["port"] != 443 || flat["extra"] != true || settings[key] == nil || (key == "vnext" && (flat["id"] != "test" || node["users"] == nil)) || (key == "servers" && flat["password"] != "test") {
			t.Fatal(p)
		}
		settings[key] = []any{node, node}
		if _, err := flatXrayConfig(cfg); err == nil {
			t.Fatal("multiple endpoints lost")
		}
	}
	if !legacyOutboundRemoved(`VLESS outbound "settings.vnext" has been removed`) || legacyOutboundRemoved("invalid port") {
		t.Fatal("unexpected retry policy")
	}
}
