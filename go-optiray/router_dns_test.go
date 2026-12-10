package main

import "testing"

func TestRouterDNSCommands(t *testing.T) {
	for _, v := range []routerDNSServer{{Kind: "tls", Address: "1.1.1.1", SNI: "cloudflare-dns.com", Interface: "ISP"}, {Kind: "https", Address: "https://dns.google/dns-query"}} {
		if _, e := dnsCommand(v); e != nil {
			t.Fatal(e)
		}
	}
	for _, v := range []routerDNSServer{{Kind: "tls", Address: "1.1.1.1; reboot", SNI: "dns.google"}, {Kind: "https", Address: "https://dns.google/dns-query\nsystem reboot"}, {Kind: "tls", Address: "1.1.1.1", SNI: "dns.google", Interface: "ISP;reboot"}} {
		if _, e := dnsCommand(v); e == nil {
			t.Fatal("accepted unsafe command")
		}
	}
}
func TestRouterDNSParse(t *testing.T) {
	s, i := parseRouterDNS("interface ISP\n    security-level public\n    description WAN\n!\ndns-proxy\n    route object-group test ISP\n    tls upstream 1.1.1.1 sni cloudflare-dns.com on ISP\n    https upstream https://dns.google/dns-query\n!\n")
	if len(s) != 2 || len(i) != 1 || s[0].Interface != "ISP" {
		t.Fatalf("unexpected parse: %+v %+v", s, i)
	}
}
func TestRouterDNSTransit(t *testing.T) {
	for _, tt := range []struct {
		text string
		want bool
	}{
		{"dns-proxy\n    rebind-protect auto\n!", true},
		{"dns-proxy\n    intercept enable\n!", false},
		{"dns-proxy\n    intercept no enable\n!", true},
		{"dns-proxy\n    filter profile test\n        intercept enable\n!", true},
		{"other\n    intercept enable\n!", true},
	} {
		if got := routerDNSTransit(tt.text); got != tt.want {
			t.Fatalf("transit=%v want %v for %q", got, tt.want, tt.text)
		}
	}
}
func TestDNSCardChangePreservesOtherRoutes(t *testing.T) {
	a := routerDNSServer{Kind: "tls", Address: "9.9.9.10", SNI: "dns10.quad9.net", Interface: "Proxy0", Command: "tls upstream 9.9.9.10 sni dns10.quad9.net on Proxy0"}
	b := a
	b.Interface = "Wireguard0"
	b.Command = "tls upstream 9.9.9.10 sni dns10.quad9.net on Wireguard0"
	commands, undo, want, e := dnsCardChange([]routerDNSServer{a, b}, a.Command, nil)
	if e != nil || len(want) != 1 || want[0].Command != b.Command || len(commands) != 2 || commands[1] != "dns-proxy "+b.Command || len(undo) != 3 {
		t.Fatalf("bad delete plan: %v %v %v %v", commands, undo, want, e)
	}
	c := a
	c.Address = "1.1.1.1"
	c.SNI = "cloudflare-dns.com"
	c.Command = "tls upstream 1.1.1.1 sni cloudflare-dns.com on Proxy0"
	_, _, want, e = dnsCardChange([]routerDNSServer{a, b}, a.Command, &c)
	if e != nil || len(want) != 2 || want[0].Command != b.Command {
		t.Fatal("edit removed another route")
	}
	if _, _, _, e = dnsCardChange([]routerDNSServer{a, b}, "stale", nil); e == nil {
		t.Fatal("stale card accepted")
	}
}

func TestDNSInterfaceAliasAndDescription(t *testing.T) {
	text := "interface GigabitEthernet1\n    rename ISP\n    description MTS\n    security-level public\n!\ninterface Proxy0\n    description OptiRay_Admin\n!\ninterface WifiMaster0/WifiStation0\n    security-level public\n!\ninterface Bridge0\n    description Home\n!\n"
	vv := routerDNSInterfaces(text)
	if len(vv) != 3 || vv[0]["id"] != "ISP" || vv[0]["canonical_id"] != "GigabitEthernet1" || vv[0]["name"] != "MTS" || vv[1]["name"] != "OptiRay_Admin" || vv[2]["name"] != "WISP 2,4 ГГц" {
		t.Fatalf("unexpected interfaces: %+v", vv)
	}
	if !dnsInterfaceExists(vv, "ISP") || !dnsInterfaceExists(vv, "GigabitEthernet1") {
		t.Fatal("alias mapping failed")
	}
}
func TestDNSAllTypesRoundTrip(t *testing.T) {
	cases := []routerDNSServer{
		{Kind: "default", Address: "1.1.1.1", Domain: "example.com", Interface: "ISP"},
		{Kind: "ipv6", Address: "2606:4700:4700::1111", Interface: "ISP"},
		{Kind: "tls", Address: "1.1.1.1", Port: 8853, SNI: "cloudflare-dns.com", SPKI: "abc123=", Domain: "example.com", Interface: "ISP"},
		{Kind: "https", Address: "https://dns.google/dns-query", SPKI: "abc123=", Domain: "example.com", Format: "dnsm"},
	}
	for _, v := range cases {
		cmd, e := dnsCommand(v)
		if e != nil {
			t.Fatal(e)
		}
		text := cmd + "\n"
		if v.Kind == "tls" || v.Kind == "https" {
			text = "dns-proxy\n    " + cmd + "\n!\n"
		}
		got, _ := parseRouterDNS(text)
		if len(got) != 1 || got[0].Address != v.Address || got[0].Port != v.Port || got[0].Domain != v.Domain || got[0].SPKI != v.SPKI || got[0].Interface != v.Interface || got[0].Format != v.Format {
			t.Fatalf("roundtrip mismatch %q: %+v", cmd, got)
		}
	}
	for _, v := range []routerDNSServer{{Kind: "default", Address: "::1"}, {Kind: "ipv6", Address: "1.1.1.1"}, {Kind: "tls", Address: "1.1.1.1", SPKI: "bad;reboot"}, {Kind: "https", Address: "https://dns.google/dns-query", Domain: "x;reboot"}} {
		if _, e := dnsCommand(v); e == nil {
			t.Fatal("invalid DNS accepted")
		}
	}
}
func TestDNSRejectsFieldsFromPreviousType(t *testing.T) {
	for _, v := range []routerDNSServer{{Kind: "default", Address: "1.1.1.1", SNI: "dns.google"}, {Kind: "ipv6", Address: "::1", Port: 5353}, {Kind: "tls", Address: "dns.google"}, {Kind: "tls", Address: "1.1.1.1", Domain: "bad..domain"}, {Kind: "https", Address: "https://dns.google/dns-query", SNI: "dns.google"}} {
		if _, e := dnsCommand(v); e == nil {
			t.Fatalf("accepted incompatible DNS: %+v", v)
		}
	}
}
