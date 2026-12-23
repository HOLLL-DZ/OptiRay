package main

import (
	"fmt"
	"strings"
)

func legacyOutboundRemoved(message string) bool {
	return strings.Contains(message, `outbound "settings.vnext" has been removed`) ||
		strings.Contains(message, `outbound "settings.servers" has been removed`)
}

// Xray 26.12.22 requires one endpoint and user per outbound. Keep stored
// subscriptions intact and never silently discard alternate endpoints.
func flatXrayConfig(cfg Object) (Object, error) {
	result := clone(cfg)
	for _, raw := range list(result["outbounds"]) {
		ob := obj(raw)
		settings := obj(ob["settings"])
		key := "servers"
		switch strings.ToLower(str(ob["protocol"])) {
		case "vless", "vmess":
			key = "vnext"
		case "shadowsocks", "trojan", "socks", "http":
		default:
			continue
		}
		if settings[key] == nil {
			continue
		}
		endpoints := list(settings[key])
		if len(endpoints) != 1 {
			return nil, fmt.Errorf("Xray требует один сервер на каждый outbound (%s)", key)
		}
		endpoint := obj(endpoints[0])
		users, valid := endpoint["users"].([]any)
		if len(users) > 1 || key == "vnext" && len(users) != 1 || endpoint["users"] != nil && !valid || len(users) == 1 && len(obj(users[0])) == 0 {
			return nil, fmt.Errorf("Xray требует отдельный outbound для каждого пользователя")
		}
		delete(settings, key)
		delete(endpoint, "users")
		for k, v := range endpoint {
			settings[k] = v
		}
		if len(users) == 1 {
			for k, v := range obj(users[0]) {
				settings[k] = v
			}
		}
	}
	return result, nil
}
