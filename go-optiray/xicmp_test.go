package main

import (
	"reflect"
	"testing"
)

func TestXICMPRuntimeConfiguration(t *testing.T) {
	for _, composite := range []bool{false, true} {
		ob := Object{"protocol": "hysteria", "tag": "proxy", "streamSettings": Object{"finalmask": Object{"udp": []any{
			Object{"type": "xicmp", "settings": Object{"dgram": true, "ips": []any{"192.0.2.1"}}},
			Object{"type": "other", "settings": Object{"dgram": true}},
		}}}}
		server := clone(Object{"outbound": ob})
		if composite {
			server = clone(Object{"composite": true, "composite_data": Object{"outbounds": []any{ob}, "balancers": []any{Object{"tag": "pool", "selector": []any{"proxy"}}}}})
		}
		before := clone(server)
		for run := 0; run < 2; run++ {
			cfg, err := xrayConfig(server, Object{}, 23980)
			if err != nil {
				t.Fatal(err)
			}
			out := obj(list(cfg["outbounds"])[0])
			masks := list(obj(obj(out["streamSettings"])["finalmask"])["udp"])
			if boolean(obj(obj(masks[0])["settings"])["dgram"]) || !boolean(obj(obj(masks[1])["settings"])["dgram"]) {
				t.Fatal("XICMP must use raw mode without changing other masks")
			}
			if !reflect.DeepEqual(server, before) {
				t.Fatal("subscription was modified")
			}
		}
	}
}
