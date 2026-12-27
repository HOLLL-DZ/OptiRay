package main

import (
	"net/url"
	"regexp"
	"strings"
)

// Repair placeholder probes in the runtime copy, keeping subscription data intact.
func optimizedCompositeData(source Object) Object {
	probe, err := url.Parse(str(obj(source["observatory"])["probeURL"]))
	if err != nil || !strings.HasSuffix(strings.ToLower(probe.Hostname()), ".invalid") {
		return source
	}
	data := clone(source)
	observer := obj(data["observatory"])
	observer["probeURL"] = "https://www.google.com/generate_204"
	for _, value := range list(data["balancers"]) {
		balancer := obj(value)
		strategy := obj(balancer["strategy"])
		if str(strategy["type"]) != "leastLoad" {
			continue
		}
		primary := str(balancer["fallbackTag"])
		proxy := false
		for _, outbound := range list(data["outbounds"]) {
			ob := obj(outbound)
			protocol := str(ob["protocol"])
			if str(ob["tag"]) == primary && protocol != "" && protocol != "freedom" && protocol != "blackhole" && protocol != "dns" {
				proxy = true
				break
			}
		}
		if !proxy || primary == "" {
			continue
		}
		balancer["selector"] = includeBalancerTag(list(balancer["selector"]), primary)
		observer["subjectSelector"] = includeBalancerTag(list(observer["subjectSelector"]), primary)
		settings := obj(strategy["settings"])
		settings["costs"] = append([]any{Object{"match": "^" + regexp.QuoteMeta(primary) + "$", "regexp": true, "value": 1e-12}}, list(settings["costs"])...)
		strategy["settings"] = settings
	}
	return data
}

func includeBalancerTag(selectors []any, tag string) []any {
	for _, selector := range selectors {
		if strings.HasPrefix(tag, str(selector)) {
			return selectors
		}
	}
	return append([]any{tag}, selectors...)
}
