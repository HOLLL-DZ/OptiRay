package main

import (
	"encoding/json"
	"fmt"
	"path/filepath"
)

// Keep favorites in memory with the rest of the settings for snapshots and backups.
func favoritesBytes(d Object) []byte {
	content, _ := json.Marshal(Object{"favorites": list(d["favorites"])})
	return append(content, '\n')
}

func (s *Store) setFavorite(sid, name, desired string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	server, _ := findServer(s.data, sid, name)
	if server == nil {
		return false, fmt.Errorf("server not found")
	}
	sid = str(server["sid"])
	items := []any{}
	seen := map[string]bool{}
	exists := false
	for _, value := range list(s.data["favorites"]) {
		id := str(value)
		if id == sid {
			exists = true
			continue
		}
		if !seen[id] {
			items = append(items, id)
			seen[id] = true
		}
	}
	favorite := !exists
	switch desired {
	case "":
	case "1":
		favorite = true
	case "0":
		favorite = false
	default:
		return false, fmt.Errorf("invalid favorite state")
	}
	if favorite {
		items = append(items, sid)
	}
	if favorite == exists {
		return favorite, nil
	}
	if err := atomicBytes(filepath.Join(s.dir, "favorites.json"), favoritesBytes(Object{"favorites": items})); err != nil {
		return exists, err
	}
	s.data["favorites"] = items
	return favorite, nil
}
