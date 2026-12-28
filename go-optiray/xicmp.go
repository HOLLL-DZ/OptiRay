package main

// Keenetic can deny unprivileged ICMP datagram sockets when ping_group_range
// is disabled. OptiRay runs as root, so use raw ICMP for XICMP on the router.
// Work on copies so subscription refreshes and exports retain the source data.
func normalizeXICMPOutbounds(outbounds []any) []any {
	result := make([]any, len(outbounds))
	for i, outbound := range outbounds {
		result[i] = outbound
		stream := obj(obj(outbound)["streamSettings"])
		masks := list(obj(stream["finalmask"])["udp"])
		needsRaw := false
		for _, value := range masks {
			mask := obj(value)
			if str(mask["type"]) == "xicmp" && boolean(obj(mask["settings"])["dgram"]) {
				needsRaw = true
				break
			}
		}
		if !needsRaw {
			continue
		}
		copyOutbound := clone(outbound)
		copyStream := obj(copyOutbound["streamSettings"])
		for _, value := range list(obj(copyStream["finalmask"])["udp"]) {
			mask := obj(value)
			if str(mask["type"]) == "xicmp" {
				if settings := obj(mask["settings"]); settings != nil {
					settings["dgram"] = false
				}
			}
		}
		result[i] = copyOutbound
	}
	return result
}
