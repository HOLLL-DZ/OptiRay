package main

import (
	"crypto/rand"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

func trimBackupDirectory(dir string, keep int) error {
	return trimMatchingBackups(dir, keep, func(name string) bool { return strings.HasSuffix(name, ".json") })
}
func trimMatchingBackups(dir string, keep int, matches func(string) bool) error {
	entries, e := os.ReadDir(dir)
	if os.IsNotExist(e) {
		return nil
	}
	if e != nil {
		return e
	}
	items := []os.FileInfo{}
	for _, entry := range entries {
		if entry.IsDir() || entry.Type()&os.ModeSymlink != 0 || !matches(entry.Name()) {
			continue
		}
		info, e := entry.Info()
		if e != nil {
			return e
		}
		items = append(items, info)
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].ModTime().Equal(items[j].ModTime()) {
			return items[i].Name() > items[j].Name()
		}
		return items[i].ModTime().After(items[j].ModTime())
	})
	for i := keep; i < len(items); i++ {
		if e = os.Remove(filepath.Join(dir, items[i].Name())); e != nil {
			return e
		}
	}
	return nil
}

// Wall-clock precision can repeat between writes. A random suffix keeps a new
// backup from replacing an older one when the formatted timestamp is identical.
func uniqueRoutingBackupName(connection, kind string, now time.Time) (string, error) {
	var suffix [8]byte
	if _, e := rand.Read(suffix[:]); e != nil {
		return "", e
	}
	stem := strings.TrimSuffix(backupName(connection, kind, "json", now), ".json")
	return fmt.Sprintf("%s%s_%x.json", stem, now.Format("_150405.000000000"), suffix), nil
}
