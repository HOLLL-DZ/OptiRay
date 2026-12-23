package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func validateManagedProxy(id string, v any, proxies map[string]proxyInterface, original Object) (bool, any, error) {
	if !proxyInterfacePattern.MatchString(id) {
		return false, nil, fmt.Errorf("invalid managed interface")
	}
	p, exists := proxies[id]
	if !exists {
		return false, nil, nil
	}
	last := obj(v)
	if p.Name != str(last["proxy_name"]) || p.Host != str(last["proxy_host"]) || p.Port != integer(last["proxy_port"]) || p.Protocol != "socks5" {
		return true, nil, fmt.Errorf("managed proxy %s was changed outside OptiRay; refusing deletion", id)
	}
	baseline, known := original[id]
	if !known {
		return true, nil, fmt.Errorf("original state missing for %s", id)
	}
	if baseline != nil {
		if _, ok := baseline.(string); !ok {
			return true, nil, fmt.Errorf("invalid proxy baseline")
		}
	}
	return true, baseline, nil
}

// Restore only recorded interfaces that still match the last settings we applied.
func (k *Keenetic) RemoveManaged(ctx context.Context) error {
	k.mu.Lock()
	defer k.mu.Unlock()
	managed, e := readObject(filepath.Join(k.dir, "proxy-managed.json"))
	if os.IsNotExist(e) {
		return nil
	}
	if e != nil {
		return e
	}
	original, e := readObject(filepath.Join(k.dir, "proxy-original.json"))
	if e != nil {
		return e
	}
	text, e := k.run(ctx, "show running-config")
	if e != nil {
		return e
	}
	proxies := parseProxies(text)
	// Preflight the entire journal before removing any interface.
	type removalEntry struct {
		id       string
		exists   bool
		baseline any
	}
	entries := make([]removalEntry, 0, len(managed))
	for id, v := range managed {
		exists, baseline, err := validateManagedProxy(id, v, proxies, original)
		if err != nil {
			return err
		}
		entries = append(entries, removalEntry{id: id, exists: exists, baseline: baseline})
	}
	for _, entry := range entries {
		id := entry.id
		if !entry.exists {
			delete(managed, id)
			if e = writeObject(filepath.Join(k.dir, "proxy-managed.json"), managed); e != nil {
				return e
			}
			continue
		}
		if entry.baseline == nil {
			if _, e = k.run(ctx, "no interface "+id); e != nil {
				return e
			}
		} else {
			for _, line := range strings.Split(entry.baseline.(string), "\n") {
				line = strings.TrimSpace(line)
				if line == "" {
					continue
				}
				if _, e = k.run(ctx, "interface "+id+" "+line); e != nil {
					return e
				}
			}
		}
		if _, e = k.run(ctx, "system configuration save"); e != nil {
			return e
		}
		delete(managed, id)
		if e = writeObject(filepath.Join(k.dir, "proxy-managed.json"), managed); e != nil {
			return e
		}
	}
	if _, e = k.run(ctx, "system configuration save"); e != nil {
		return e
	}
	return writeObject(filepath.Join(k.dir, "proxy-managed.json"), Object{})
}
