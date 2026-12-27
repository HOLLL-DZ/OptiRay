package main

import (
	"reflect"
	"regexp"
	"testing"
)

func balancerFixture() Object {
	return clone(Object{
		"outbounds":   []any{Object{"tag": "primary.+(v4)", "protocol": "vless", "settings": Object{"address": "example.com", "port": 443}}, Object{"tag": "candidate", "protocol": "vless"}},
		"balancers":   []any{Object{"tag": "pool", "fallbackTag": "primary.+(v4)", "selector": []any{"candidate"}, "strategy": Object{"type": "leastLoad", "settings": Object{"expected": 1, "costs": []any{Object{"match": "candidate", "value": 0.1}}}}}},
		"observatory": Object{"probeURL": "http://probe.invalid/", "probeInterval": "2m", "subjectSelector": []any{"candidate"}},
	})
}

func TestBalancerRuntimeRepairKeepsSourceAndReservePolicy(t *testing.T) {
	source := balancerFixture()
	before := clone(source)
	server := Object{"composite": true, "composite_data": source}
	cfg, err := xrayConfig(server, Object{}, 23980)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(source, before) {
		t.Fatal("runtime repair mutated subscription data")
	}
	observer := obj(cfg["observatory"])
	if str(observer["probeURL"]) != "https://www.google.com/generate_204" || str(observer["probeInterval"]) != "2m" || len(list(observer["subjectSelector"])) != 2 {
		t.Fatal("invalid observer repair")
	}
	balancer := obj(list(obj(cfg["routing"])["balancers"])[0])
	if len(list(balancer["selector"])) != 2 || str(balancer["fallbackTag"]) != "primary.+(v4)" {
		t.Fatal("primary or reserve selection lost")
	}
	costs := list(obj(obj(balancer["strategy"])["settings"])["costs"])
	if len(costs) != 2 || str(obj(costs[1])["match"]) != "candidate" {
		t.Fatal("original candidate costs lost")
	}
	pattern := regexp.MustCompile(str(obj(costs[0])["match"]))
	if !pattern.MatchString("primary.+(v4)") || pattern.MatchString("primary.+(v4) IPv6") {
		t.Fatal("priority must match only the primary tag")
	}
}

func TestBalancerRuntimePreservesValidProbePolicy(t *testing.T) {
	source := balancerFixture()
	obj(source["observatory"])["probeURL"] = "https://example.com/generate_204"
	if !reflect.DeepEqual(optimizedCompositeData(source), source) {
		t.Fatal("working subscription policy changed")
	}
}

func TestBalancerRuntimeDoesNotPromoteDirectFallback(t *testing.T) {
	source := balancerFixture()
	obj(list(source["outbounds"])[0])["protocol"] = "freedom"
	data := optimizedCompositeData(source)
	if !reflect.DeepEqual(data["balancers"], source["balancers"]) {
		t.Fatal("direct fallback became a proxy candidate")
	}
}

func TestCompositeImportPreservesBurstObservatory(t *testing.T) {
	data := balancerFixture()
	data["remarks"] = "Example pool"
	delete(data, "observatory")
	data["burstObservatory"] = Object{"subjectSelector": []any{"candidate"}, "pingConfig": Object{"destination": "https://example.com/generate_204", "interval": "30s", "sampling": 2}}
	server := compositeServer(data)
	if server == nil {
		t.Fatal("composite import failed")
	}
	cfg, err := xrayConfig(server, Object{}, 23980)
	if err != nil || !reflect.DeepEqual(cfg["burstObservatory"], data["burstObservatory"]) {
		t.Fatal("burst observer lost on import or runtime generation", err)
	}
}
