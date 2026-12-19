/* ==== Routing: группы правил (шаг 1) ==== */
(function() {
    'use strict';
    if (window.__RT_GROUPS_INSTALLED) return;
    window.__RT_GROUPS_INSTALLED = true;

    var CATS = ['block', 'direct', 'proxy'];
    var DATA = { block: [], direct: [], proxy: [] };

    function uid() { return 'g' + Math.random().toString(36).slice(2, 8); }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function findGroup(cat, gid) {
        var list = DATA[cat] || [];
        for (var i = 0; i < list.length; i++) if (list[i].id === gid) return list[i];
        return null;
    }

    function normRuleState(r) {
        if (r && typeof r === 'object') {
            return {value: String(r.value == null ? '' : r.value), enabled: r.enabled !== false};
        }
        return {value: String(r == null ? '' : r), enabled: true};
    }
    function ruleHtml(cat, gid, v, enabled) {
        var off = (enabled === false) ? ' rt-rule-off' : '';
        var chk = (enabled === false) ? '' : ' checked';
        return '<div class="rt-rule' + off + '" data-cat="' + cat + '" data-gid="' + gid + '">' +
            '<span class="rt-rule-drag" title="Перетащить">' + OPTIRAY_ROUTING_ICONS.drag + '</span>' +
            '<label class="rt-check" title="Включить / отключить правило">' +
                '<input type="checkbox" class="rt-rule-enabled"' + chk + '>' +
            '</label>' +
            '<input type="text" class="rt-rule-input" value="' + esc(v) +
                '" placeholder="example.com / domain:... / ip:...">' +
            '<div class="mt-rule-controls xr-rule-controls" role="group" aria-label="Действия правила">' +
            '<button type="button" class="rt-icon-btn rt-rule-del" title="Удалить">' + OPTIRAY_ROUTING_ICONS.delete + '</button>' +
            '</div>' +
        '</div>';
    }
    function groupHtml(cat, g) {
        var collapsed = g.collapsed ? ' collapsed' : '';
        var enabled = (g.enabled === false) ? false : true;
        var grp_off = enabled ? '' : ' rt-group-off';
        var grp_chk = enabled ? ' checked' : '';
        var _rules = (g.rules && g.rules.length) ? g.rules : [{value:'', enabled:true}];
        var rulesHtml = '';
        for (var i = 0; i < _rules.length; i++) {
            var _r = normRuleState(_rules[i]);
            rulesHtml += ruleHtml(cat, g.id, _r.value, _r.enabled);
        }
        var SVG_LIST = OPTIRAY_ROUTING_ICONS.bulk;
        var SVG_DEL = OPTIRAY_ROUTING_ICONS.delete;
        var SVG_TOG = OPTIRAY_ROUTING_ICONS.toggle;
        var SVG_COPY = OPTIRAY_ROUTING_ICONS.copy;
        return '<div class="rt-group-card' + collapsed + grp_off + '" style="--rule-group-color:' + esc(g.color || ({block:'#ed4046',direct:'#278c45',proxy:'#1971c2'}[cat])) + '" data-cat="' + cat + '" data-gid="' + g.id + '">' +
            '<div class="rt-group-head">' +
                '<span class="rt-group-drag" title="Перетащить">' + OPTIRAY_ROUTING_ICONS.drag + '</span>' +
                '<label class="rt-check rt-check-group" title="Включить / отключить группу">' +
                    '<input type="checkbox" class="rt-group-enabled"' + grp_chk + '>' +
                '</label>' +
                '<input type="color" class="xr-group-color" aria-label="Цвет группы" value="' + esc(g.color || ({block:'#ed4046',direct:'#278c45',proxy:'#1971c2'}[cat])) + '">' +
                '<span class="xr-category-dot" title="' + ({block:'Блокировать',direct:'Напрямую',proxy:'Через прокси'}[cat]) + '"></span>' +
                '<input type="text" class="rt-group-title" value="' + esc(g.title || '') +
                    '" placeholder="Название группы">' +
                '<div class="rt-group-actions"><button type="button" class="rt-icon-btn rt-add-rule" title="Добавить правило" aria-label="Добавить правило"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' +
                '<button type="button" class="rt-icon-btn rt-group-bulk" title="Добавить списком">' + SVG_LIST + '</button>' +
                '<button type="button" class="rt-icon-btn rt-group-copy" title="Копировать группу (имя + правила)">' + SVG_COPY + '</button>' +
                '<button type="button" class="rt-icon-btn rt-group-del" title="Удалить группу">' + SVG_DEL + '</button>' +
                '</div>' +
                '<span class="xr-group-count">' + _rules.filter(function(r){return normRuleState(r).value.trim();}).length + ' правил</span>' +
                '<button type="button" class="rt-icon-btn rt-group-toggle" title="Свернуть">' + SVG_TOG + '</button>' +
            '</div>' +
            '<div class="rt-group-body">' +
                '<div class="rt-rules">' + rulesHtml + '</div>' +
                
            '</div>' +
        '</div>';

    }

    var _TA_BY_CAT = {
        block:  'routing_block_rules',
        direct: 'routing_direct_rules',
        proxy:  'routing_proxy_rules'
    };

    function _textareaRulesFor(cat) {
        var name = _TA_BY_CAT[cat];
        if (!name) return 0;
        var el = document.querySelector('textarea[name="' + name + '"]');
        if (!el) return 0;
        var lines = String(el.value || '').split(/\r?\n/);
        var n = 0;
        for (var i = 0; i < lines.length; i++) {
            var v = String(lines[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
            n++;
        }
        return n;
    }

    function _catCounts(cat) {
        var list = DATA[cat] || [];
        var gTotal = list.length;
        var gOn = 0;
        var rTotal = 0, rOn = 0;
        for (var i = 0; i < list.length; i++) {
            var g = list[i];
            var gEnabled = (g.enabled !== false);
            if (gEnabled) gOn++;
            var rs = g.rules || [];
            for (var j = 0; j < rs.length; j++) {
                var r = normRuleState(rs[j]);
                if (!r.value) continue;
                rTotal++;
                if (gEnabled && r.enabled) rOn++;
            }
        }
        /* Строки в большом textarea — тоже правила, всегда «включены». */
        var taN = _textareaRulesFor(cat);
        rTotal += taN;
        rOn += taN;
        return {gTotal:gTotal, gOn:gOn, rTotal:rTotal, rOn:rOn, rTa:taN};
    }

    function updateCatCounts() {
        for (var i = 0; i < CATS.length; i++) {
            var cat = CATS[i];
            var el = document.getElementById('rt_count_' + cat);
            if (!el) continue;
            var c = _catCounts(cat);
            var allOn = (c.gOn === c.gTotal) && (c.rOn === c.rTotal);
            var text;
            if (allOn) {
                text = 'групп: ' + c.gTotal + ' · правил: ' + c.rTotal;
            } else {
                text = 'групп: ' + c.gOn + '/' + c.gTotal +
                       ' · правил: ' + c.rOn + '/' + c.rTotal;
            }
            el.textContent = text;
            el.classList.toggle('rt-cat-count-off', c.rTotal > 0 && c.rOn === 0);
            el.title = 'Групп активно: ' + c.gOn + ' / ' + c.gTotal
                     + ' · Правил всего: ' + c.rTotal
                     + ' (в группах: ' + (c.rTotal - c.rTa) + ', в поле: ' + c.rTa + ')'
                     + ' · Активных: ' + c.rOn;
        }
    }

    function renderAll() {
        for (var c = 0; c < CATS.length; c++) {
            var cat = CATS[c];
            var box = document.getElementById('rt_groups_' + cat);
            if (!box) continue;
            var list = DATA[cat] || [];
            var html = '';
            for (var i = 0; i < list.length; i++) html += groupHtml(cat, list[i]);
            box.innerHTML = html;
        }
        updateCatCounts();
        if(window.syncXraySplitFields)window.syncXraySplitFields();
        if(window.validateXrayGeoReferences)window.validateXrayGeoReferences();
        if(window.filterXrayGroups)window.filterXrayGroups();
    }

    function collectFromUI() {
        for (var c = 0; c < CATS.length; c++) {
            var cat = CATS[c];
            var box = document.getElementById('rt_groups_' + cat);
            if (!box) continue;
            var newList = [];
            var cards = box.querySelectorAll('.rt-group-card');
            for (var i = 0; i < cards.length; i++) {
                var card = cards[i];
                var gid = card.getAttribute('data-gid');
                var g = findGroup(cat, gid) || { id: gid, title: '', rules: [], collapsed: false };
                var titleEl = card.querySelector('.rt-group-title');
                g.title = titleEl ? titleEl.value : (g.title || '');
                var colorEl = card.querySelector('.xr-group-color');
                if (colorEl) g.color = colorEl.value;
                g.collapsed = card.classList.contains('collapsed');
                var gEn = card.querySelector('.rt-group-enabled');
                g.enabled = gEn ? !!gEn.checked : (g.enabled !== false);
                var ruleEls = card.querySelectorAll('.rt-rule');
                var rules = [];
                for (var r = 0; r < ruleEls.length; r++) {
                    var rEl = ruleEls[r];
                    var inp = rEl.querySelector('.rt-rule-input');
                    var chk = rEl.querySelector('.rt-rule-enabled');
                    var v = (inp ? inp.value : '').replace(/^\s+|\s+$/g, '');
                    if (!v) continue;
                    rules.push({value: v, enabled: chk ? !!chk.checked : true});
                }
                g.rules = rules;
                newList.push(g);
            }
            DATA[cat] = newList;
        }
    }

    function onAddGroup(cat) {
        collectFromUI();
        DATA[cat] = DATA[cat] || [];
        DATA[cat].push({ id: uid(), title: 'Новая группа', color: randomRoutingGroupColor(), rules: [''], collapsed: false });
        renderAll();
    }
    function onDelGroup(cat, gid) {
        if (!confirm('Удалить группу со всеми правилами?')) return;
        collectFromUI();
        DATA[cat] = (DATA[cat] || []).filter(function(g) { return g.id !== gid; });
        renderAll();
    }
    function onToggleGroup(cat, gid) {
        collectFromUI();
        var g = findGroup(cat, gid);
        if (!g) return;
        g.collapsed = !g.collapsed;
        renderAll();
    }
    function onAddRule(cat, gid) {
        collectFromUI();
        var g = findGroup(cat, gid);
        if (!g) return;
        g.rules = g.rules || [];
        g.rules.unshift({value:'', enabled:true});
        g.collapsed = false;
        renderAll();
        var box = document.getElementById('rt_groups_' + cat);
        if (box) {
            var card = box.querySelector('.rt-group-card[data-gid="' + gid + '"]');
            if (card) {
                var inputs = card.querySelectorAll('.rt-rule-input');
                if (inputs.length) inputs[0].focus();
            }
        }
    }
    function onDelRule(cat, gid, idx) {
        collectFromUI();
        var g = findGroup(cat, gid);
        if (!g || !g.rules) return;
        g.rules.splice(idx, 1);
        if (g.rules.length === 0) g.rules = [{value:'', enabled:true}];
        renderAll();
    }

    function _triggerDupsScan(markDirty) {
        setTimeout(function() {
            var el = document.querySelector('#routing_modal .rt-rule-input');
            if (el) { try { var event=new Event('input', { bubbles: true }); event.optirayValidationOnly=markDirty===false; el.dispatchEvent(event); } catch(e) {} }
            var saveBtn = document.getElementById('routing_save_btn');
            if (saveBtn && !saveBtn.classList.contains('routing-dirty')) {
                saveBtn.classList.add('routing-dirty');
            }
        }, 0);
    }

    function _copyTextToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function(resolve, reject) {
            try {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.top = '-1000px';
                ta.style.left = '-1000px';
                document.body.appendChild(ta);
                ta.select();
                ta.setSelectionRange(0, ta.value.length);
                var ok = document.execCommand('copy');
                document.body.removeChild(ta);
                ok ? resolve() : reject(new Error('execCommand copy failed'));
            } catch (e) { reject(e); }
        });
    }

    function _flashBtn(btn, ok) {
        if (!btn) return;
        var orig = btn.innerHTML;
        var svgOk  = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
        var svgErr = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
        btn.innerHTML = ok ? svgOk : svgErr;
        btn.classList.add(ok ? 'rt-copy-ok' : 'rt-copy-err');
        setTimeout(function() {
            btn.innerHTML = orig;
            btn.classList.remove('rt-copy-ok', 'rt-copy-err');
        }, 900);
    }

    function onCopyGroup(cat, gid, btn) {
        collectFromUI();
        var g = findGroup(cat, gid);
        if (!g) return;
        var lines = [];
        lines.push(String(g.title || '').trim());
        var rs = g.rules || [];
        for (var i = 0; i < rs.length; i++) {
            var r = normRuleState(rs[i]);
            var v = String(r.value || '').trim();
            if (v) lines.push(v);
        }
        var text = lines.join('\n');
        _copyTextToClipboard(text).then(function() {
            _flashBtn(btn, true);
            if (window.console) console.log('optiray: скопировано в буфер:\n' + text);
        }).catch(function(e) {
            _flashBtn(btn, false);
            var msg = 'Не удалось скопировать в буфер обмена.\n\n' + (e && e.message ? e.message : e);
            if (window.console) console.warn('optiray copy:', e);
            alert(msg);
        });
    }

    function _flashPasteBtn(btn, ok) {
        if (!btn) return;
        btn.classList.add(ok ? 'rt-paste-ok' : 'rt-paste-err');
        setTimeout(function() {
            btn.classList.remove('rt-paste-ok', 'rt-paste-err');
        }, 900);
    }

    function _readClipboardText() {
        /* 1) Clipboard API — работает в secure context (HTTPS/localhost). */
        if (navigator.clipboard && navigator.clipboard.readText) {
            return navigator.clipboard.readText().catch(function () {
                return _pasteViaModal();
            });
        }
        /* 2) execCommand('paste') через скрытый textarea — иногда доступно в HTTP. */
        try {
            var ta = document.createElement('textarea');
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-1000px';
            ta.style.left = '-1000px';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            var ok = document.execCommand('paste');
            var v = ta.value;
            document.body.removeChild(ta);
            if (ok && v) return Promise.resolve(v);
        } catch (e) { /* ignore */ }
        /* 3) Своя модалка с textarea — сохраняет переводы строк. */
        return _pasteViaModal();
    }

    function _pasteViaModal() {
        return new Promise(function (resolve) {
            var m = document.getElementById('paste_group_modal');
            var ta = document.getElementById('paste_group_textarea');
            var hint = document.getElementById('paste_group_hint');
            if (!m || !ta) { resolve(''); return; }
            ta.value = '';
            if (hint) hint.textContent = '';
            window.__paste_group_ctx = { resolve: resolve, btn: null };
            m.style.display = 'flex';
            setTimeout(function () {
                try { ta.focus(); } catch (e) {}
            }, 60);
        });
    }

    function _parsePastedGroup(raw) {
        var lines = String(raw == null ? '' : raw).split(/\r?\n/);
        var title = '';
        var rules = [];
        var seen = {blackhole:1};
        for (var i = 0; i < lines.length; i++) {
            var v = String(lines[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
            if (!title) { title = v; continue; }
            if (seen[v]) continue;
            seen[v] = 1;
            rules.push(v);
        }
        return { title: title, rules: rules };
    }

    function _insertPastedGroup(cat, raw) {
        var p = _parsePastedGroup(raw);
        if (!p.title && !p.rules.length) return false;
        collectFromUI();
        DATA[cat] = DATA[cat] || [];
        var newRules = p.rules.length
            ? p.rules.map(function (v) { return { value: v, enabled: true }; })
            : [{ value: '', enabled: true }];
        var existingGroup = DATA[cat].find(function(g){ return g.title === p.title; });
        if (existingGroup) {
            var replace = document.getElementById('paste_group_modal_replace').checked;
            existingGroup.rules = replace ? newRules : (existingGroup.rules || []).concat(newRules);
            existingGroup.collapsed = false;
        } else {
        DATA[cat].push({
            id: uid(),
            title: p.title || 'Новая группа',
            color: randomRoutingGroupColor(),
            rules: newRules,
            collapsed: false,
            enabled: true
        });
        }
        renderAll();
        _triggerDupsScan();
        var saveBtn = document.getElementById('routing_save_btn');
        if (saveBtn) saveBtn.classList.add('routing-dirty');
        return true;
    }

    async function onPasteGroup(cat, btn) {
        /* Пробуем мгновенное чтение буфера (работает в secure context). */
        var quick = null;
        if (navigator.clipboard && navigator.clipboard.readText) {
            try { quick = await navigator.clipboard.readText(); } catch (e) { quick = null; }
        }
        if (quick && String(quick).trim()) {
            if (_insertPastedGroup(cat, quick)) {
                _flashPasteBtn(btn, true);
                return;
            }
        }
        /* Не удалось — открываем модалку с textarea для ручной вставки. */
        window.__paste_group_ctx = { cat: cat, resolve: null, btn: btn };
        var m = document.getElementById('paste_group_modal');
        var ta = document.getElementById('paste_group_textarea');
        var hint = document.getElementById('paste_group_hint');
        if (!m || !ta) {
            _flashPasteBtn(btn, false);
            alert('Не удалось открыть окно вставки.');
            return;
        }
        ta.value = '';
        if (hint) {
            hint.textContent = 'Совет: после вставки нажмите Ctrl+Enter, чтобы добавить сразу.';
        }
        m.style.display = 'flex';
        setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60);
    }

    window.closePasteGroupModal = function () {
        var m = document.getElementById('paste_group_modal');
        if (m) m.style.display = 'none';
        var ctx = window.__paste_group_ctx;
        window.__paste_group_ctx = null;
        if (ctx && ctx.btn) _flashPasteBtn(ctx.btn, false);
    };

    
/* ==== OptiRout: универсальная обёртка для кнопки "Добавить" в модалке ==== */
window.applyPasteGroupAny = function () {
    var ctx = window.__paste_group_ctx;
    if (ctx && ctx.isMt) {
        /* OptiRout контекст */
        var ta = document.getElementById('paste_group_textarea');
        var hint = document.getElementById('paste_group_hint');
        if (!ta) { window.closePasteGroupModal(); return; }
        var raw = ta.value || '';
        if (!String(raw).trim()) {
            inputEl.removeAttribute('aria-invalid');inputEl.classList.remove('mt-invalid-rule');inputEl.removeAttribute('title');
            if (hint) hint.textContent = 'Пусто — нечего добавлять.';
            return;
        }
        var lines = String(raw).split(/\r?\n/);
        var name = 'Новая группа';
        var rules = [];
        for (var i = 0; i < lines.length; i++) {
            var v = String(lines[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
                rules.push(v);
        }
        if (!name && !rules.length) {
            if (hint) hint.textContent = 'Не удалось распознать формат.';
            return;
        }
        if (typeof _mtCollectFromUi === 'function') _mtCollectFromUi(true);
        var cfg = MT_STATE.config;
        if (!cfg) { window.closePasteGroupModal(); return; }
        cfg.groups = cfg.groups || [];
        var newRules = [];
        for (var j = 0; j < rules.length; j++) {
            var rv = rules[j];
            var type = 'namespace';
            if (typeof window.mtDetectRuleType === 'function') {
                var detected = window.mtParseImportedRule(rv);
                rv = detected.rule; type = detected.type;
            }
            newRules.push({ id: _mtNewId(), name: '', type: type, rule: rv, enable: true });
        }
        if (!newRules.length) newRules.push({ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true });
        var iface0 = (MT_STATE.interfaces && MT_STATE.interfaces[0])
            ? (_mtIfaceName(MT_STATE.interfaces[0]) || 't2s0') : 't2s0';
        var newGroup = {
            id: _mtNewId(), name: name || 'Новая группа', color: randomRoutingGroupColor(),
            interface: iface0, enable: true, rules: newRules
        };
        cfg.groups.unshift(newGroup);
        mtRenderGroups();
        MT_STATE.dirty = true;
        window.closePasteGroupModal();
        _mtSetStatus('Вставлена группа "' + (name || 'Новая группа') + '" (' + rules.length + ' правил)', 'ok');
        if (typeof window.__mtScanDups === 'function') setTimeout(window.__mtScanDups, 150);
        return;
    }
    /* Routing контекст — вызываем оригинальную функцию */
    if (typeof window._applyPasteGroupOrig === 'function') {
        window._applyPasteGroupOrig();
    }
};
window.applyPasteGroup = function () {
        var ctx = window.__paste_group_ctx;
        if (!ctx) { window.closePasteGroupModal(); return; }
        var ta = document.getElementById('paste_group_textarea');
        if (!ta) { window.closePasteGroupModal(); return; }
        var raw = ta.value || '';
        if (!String(raw).trim()) {
            var hint = document.getElementById('paste_group_hint');
            if (hint) hint.textContent = 'Пусто — нечего добавлять.';
            return;
        }
        var ok = _insertPastedGroup(ctx.cat, raw);
        var btn = ctx.btn;
        window.closePasteGroupModal();
        if (btn) _flashPasteBtn(btn, ok);
    };

    function onBulkAddRules(cat, gid) {
        if (!findGroup(cat, gid)) return;
        window.__rt_bulk_ctx = { cat: cat, gid: gid };
        var m = document.getElementById('bulk_rules_modal');
        var ta = document.getElementById('bulk_rules_textarea');
        var hint = document.getElementById('bulk_rules_hint');
        if (!m || !ta) return;
        ta.value = '';
        if (hint) hint.textContent = '';
        m.style.display = 'flex';
        setTimeout(function() { try { ta.focus(); } catch(e) {} }, 60);
    }

    window.closeBulkRulesModal = function() {
        var m = document.getElementById('bulk_rules_modal');
        if (m) m.style.display = 'none';
        window.__rt_bulk_ctx = null;
    };

    window.applyBulkRules = function() {
        if (document.getElementById('bulk_rules_modal_replace').checked) return window.applyBulkRulesReplace();
        var ctx = window.__rt_bulk_ctx;
        if (!ctx) { window.closeBulkRulesModal(); return; }
        var ta = document.getElementById('bulk_rules_textarea');
        var hint = document.getElementById('bulk_rules_hint');
        if (!ta) { window.closeBulkRulesModal(); return; }

        var parts = (ta.value || '').split(/[\r\n\t;]+/);
        var seenIn = {}, parsed = [];
        for (var i = 0; i < parts.length; i++) {
            var v = String(parts[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
            if (seenIn[v]) continue;
            seenIn[v] = 1;
            parsed.push(v);
        }
        if (!parsed.length) {
            if (hint) hint.textContent = 'Нет правил для добавления.';
            return;
        }

        collectFromUI();
        var g = findGroup(ctx.cat, ctx.gid);
        if (!g) { window.closeBulkRulesModal(); return; }

        g.rules = (g.rules || [])
            .map(normRuleState)
            .filter(function(x){ return x.value.trim() !== ''; });
        var existing = {};
        for (var j = 0; j < g.rules.length; j++) existing[g.rules[j].value] = 1;

        var added = 0;
        for (var k = 0; k < parsed.length; k++) {
            if (!existing[parsed[k]]) {
                g.rules.push({value: parsed[k], enabled: true});
                existing[parsed[k]] = 1;
                added++;
            }
        }
        if (added === 0) {
            if (hint) hint.textContent = 'Все правила уже есть в группе.';
            return;
        }
        if (g.collapsed) g.collapsed = false;   // авто-разворот, чтобы было видно результат
        renderAll();
        _triggerDupsScan();
        window.closeBulkRulesModal();
    };

    window.applyBulkRulesReplace = function() {
        var ctx = window.__rt_bulk_ctx;
        if (!ctx) { window.closeBulkRulesModal(); return; }
        var ta = document.getElementById('bulk_rules_textarea');
        var hint = document.getElementById('bulk_rules_hint');
        if (!ta) { window.closeBulkRulesModal(); return; }

        var parts = (ta.value || '').split(/[\r\n\t;]+/);
        var seenIn = {}, parsed = [];
        for (var i = 0; i < parts.length; i++) {
            var v = String(parts[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
            if (seenIn[v]) continue;
            seenIn[v] = 1;
            parsed.push(v);
        }

        collectFromUI();
        var g = findGroup(ctx.cat, ctx.gid);
        if (!g) { window.closeBulkRulesModal(); return; }

        if (!parsed.length) {
            if (!confirm('Список пуст. Очистить все правила в этой группе?')) return;
            g.rules = [{value:'', enabled:true}];
        } else {
            g.rules = parsed.map(function(v){ return {value: v, enabled: true}; });
        }
        if (g.collapsed) g.collapsed = false;   /* развернуть, чтобы было видно результат */
        renderAll();
        _triggerDupsScan();
        window.closeBulkRulesModal();
    };

    document.addEventListener('keydown', function(e) {
        var pm = document.getElementById('paste_group_modal');
        if (pm && pm.style.display === 'flex') {
            if (e.key === 'Escape') {
                e.preventDefault();
                window.closePasteGroupModal();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.keyCode === 13)) {
                e.preventDefault();
                window.applyPasteGroup();
                return;
            }
        }
        var m = document.getElementById('bulk_rules_modal');
        if (!m || m.style.display !== 'flex') return;
        if (e.key === 'Escape') {
            e.preventDefault();
            window.closeBulkRulesModal();
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'Enter' || e.keyCode === 13)) {
            e.preventDefault();
            window.applyBulkRulesReplace();
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.keyCode === 13)) {
            e.preventDefault();
            window.applyBulkRules();
        }
    }, true);


    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var ap = t.closest('.rt-add-group-paste');
        if (ap) { onPasteGroup(ap.getAttribute('data-cat'), ap); return; }
        var ag = t.closest('.rt-add-group');
        if (ag) { onAddGroup(ag.getAttribute('data-cat')); return; }
        var ar = t.closest('.rt-add-rule');
        if (ar) {
            var card = ar.closest('.rt-group-card');
            if (card) onAddRule(card.getAttribute('data-cat'), card.getAttribute('data-gid'));
            return;
        }
        var rd = t.closest('.rt-rule-del');
        if (rd) {
            var r = rd.closest('.rt-rule');
            if (r) {
                var rulesBox = r.parentNode;
                var idx = Array.prototype.indexOf.call(rulesBox.querySelectorAll('.rt-rule'), r);
                if (idx >= 0) onDelRule(r.getAttribute('data-cat'), r.getAttribute('data-gid'), idx);
            }
            return;
        }
        var gd = t.closest('.rt-group-del');
        if (gd) {
            var gcard = gd.closest('.rt-group-card');
            if (gcard) onDelGroup(gcard.getAttribute('data-cat'), gcard.getAttribute('data-gid'));
            return;
        }
        var gt = t.closest('.rt-group-toggle');
        if (gt) {
            var gcard2 = gt.closest('.rt-group-card');
            if (gcard2) onToggleGroup(gcard2.getAttribute('data-cat'), gcard2.getAttribute('data-gid'));
            return;
        }
        var gb = t.closest('.rt-group-bulk');
        if (gb) {
            var gcard3 = gb.closest('.rt-group-card');
            if (gcard3) onBulkAddRules(gcard3.getAttribute('data-cat'), gcard3.getAttribute('data-gid'));
            return;
        }
        var gc = t.closest('.rt-group-copy');
        if (gc) {
            var gcard4 = gc.closest('.rt-group-card');
            if (gcard4) onCopyGroup(gcard4.getAttribute('data-cat'), gcard4.getAttribute('data-gid'), gc);
            return;
        }
    });

    document.addEventListener('input', function(e) {
        var t = e.target;
        if (!t || !t.matches) return;
        if (!t.closest || !t.closest('#routing_modal')) return;
        if (t.matches('textarea[name="routing_block_rules"], textarea[name="routing_direct_rules"], textarea[name="routing_proxy_rules"]')) {
            updateCatCounts();
        }
    }, true);

    document.addEventListener('change', function(e) {
        var t = e.target;
        if (!t || !t.matches) return;
        if (!t.closest || !t.closest('#routing_modal')) return;
        if (t.matches('.rt-rule-enabled')) {
            var rule = t.closest('.rt-rule');
            if (rule) rule.classList.toggle('rt-rule-off', !t.checked);
            collectFromUI();
            updateCatCounts();
            _triggerDupsScan();
        } else if (t.matches('.rt-group-enabled')) {
            var card = t.closest('.rt-group-card');
            if (card) card.classList.toggle('rt-group-off', !t.checked);
            collectFromUI();
            updateCatCounts();
            _triggerDupsScan();
        }
    }, true);

    function syncToHidden() {
        collectFromUI();
        var hid = document.getElementById('routing_groups_json');
        if (hid) hid.value = JSON.stringify(DATA);
    }

    function init() {
        var hid = document.getElementById('routing_groups_json');
        if (hid && hid.getAttribute('data-init')) {
            try {
                var d = JSON.parse(hid.getAttribute('data-init'));
                if (d && typeof d === 'object') {
                    for (var c = 0; c < CATS.length; c++) {
                        var cat = CATS[c];
                        if (Array.isArray(d[cat])) {
                            DATA[cat] = d[cat].map(function(g) {
                                if (typeof g === 'string') {
                                    g = {id: uid(), title: '', rules: [g], collapsed: false};
                                }
                                if (!g || typeof g !== 'object') g = {};
                                if (g.enabled === undefined) g.enabled = true;
                                if (!Array.isArray(g.rules)) g.rules = [];
                                g.rules = g.rules.map(normRuleState);
                                return g;
                            });
                        } else {
                            DATA[cat] = [];
                        }
                    }
                }
            } catch (e) {}
        }
        renderAll();
        var form = document.querySelector('form[action="/manage"]');
        if (form) form.addEventListener('submit', syncToHidden, true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else init();

    window.__rt_get_data = function() {
        collectFromUI();
        return DATA;
    };
    window.__rt_set_data = function(newData, options) {
        if (!newData || typeof newData !== 'object') return;
        for (var c = 0; c < CATS.length; c++) {
            var cat = CATS[c];
            var list = newData[cat];
            if (!Array.isArray(list)) { DATA[cat] = []; continue; }
            DATA[cat] = list.map(function(g) {
                if (typeof g === 'string') g = {id: uid(), title: '', rules: [g], collapsed: false};
                if (!g || typeof g !== 'object') g = {};
                if (!g.id) g.id = uid();
                if (g.enabled === undefined) g.enabled = true;
                if (!Array.isArray(g.rules)) g.rules = [];
                g.rules = g.rules.map(normRuleState);
                return g;
            });
        }
        renderAll();
        _triggerDupsScan(!(options && options.clean));
        var saveBtn = document.getElementById('routing_save_btn');
        if (saveBtn && !(options && options.clean)) saveBtn.classList.add('routing-dirty');
    };
})();



/* ==== Routing modal: dirty-индикатор на «Сохранить» ==== */
(function() {
    'use strict';
    if (window.__RT_STICKY_HEADER) return;
    window.__RT_STICKY_HEADER = true;

    function getBtn() {
        var b = document.getElementById('routing_save_btn');
        return b;
    }
    function markDirty() {
        var b = getBtn();
        if (!b) return;
        if (b.classList.contains('routing-dirty')) return;
        b.classList.add('routing-dirty');
    }
    function clearDirty() {
        var b = getBtn();
        if (b) b.classList.remove('routing-dirty');
    }

    function inRouting(el) {
        return !!(el && el.closest && el.closest('#routing_modal'));
    }

    document.addEventListener('input', function(e) {
        if (inRouting(e.target)) markDirty();
    }, true);
    document.addEventListener('change', function(e) {
        if (inRouting(e.target)) markDirty();
    }, true);
    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest || !inRouting(t)) return;
        if (t.closest('.rt-add-group') || t.closest('.rt-add-rule') ||
            t.closest('.rt-rule-del')  || t.closest('.rt-group-del') ||
            t.closest('.rt-group-toggle')) {
            markDirty();
        }
    }, true);

    document.addEventListener('submit', function(e) {
        var f = e.target;
        if (f && f.matches && f.matches('form[action="/manage"]')) clearDirty();
    }, true);

    var _origOpen = window.openRoutingModal;
    window.openRoutingModal = function() {
        clearDirty();
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        var c = document.querySelector('#routing_modal .modal-content');
        if (c) c.scrollTop = 0;
        return r;
    };
    var _origClose = window.closeRoutingModal;
    window.closeRoutingModal = function() {
        var r = (typeof _origClose === 'function')
            ? _origClose.apply(this, arguments)
            : undefined;
        clearDirty();
        return r;
    };
})();


/* ==== Routing: принудительное сворачивание групп при открытии ==== */
(function() {
    'use strict';
    if (window.__RT_AUTOCOLLAPSE) return;
    window.__RT_AUTOCOLLAPSE = true;

    function collapseAll() {
        var cards = document.querySelectorAll('#routing_modal .rt-group-card');
        for (var i = 0; i < cards.length; i++) {
            cards[i].classList.add('collapsed');
        }
    }

    /* При каждом открытии — свернуть всё */
    var _origOpen = window.openRoutingModal;
    window.openRoutingModal = function() {
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        /* даём модулю групп отрендерить DOM, потом сворачиваем */
        setTimeout(collapseAll, 0);
        return r;
    };

    /* На всякий случай — DOMContentLoaded (если модалка как-то уже открыта) */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(collapseAll, 100);
        });
    } else {
        setTimeout(collapseAll, 100);
    }
})();


/* ==== Routing: drag&drop групп (внутри категории) ==== */
(function() {
    'use strict';
    if (window.__RT_GROUP_DND) return;
    window.__RT_GROUP_DND = true;

    var dragCard = null;

    function clearDropHints() {
        var els = document.querySelectorAll('#routing_modal .rt-group-card.drag-over-top, #routing_modal .rt-group-card.drag-over-bottom');
        for (var i = 0; i < els.length; i++) {
            els[i].classList.remove('drag-over-top');
            els[i].classList.remove('drag-over-bottom');
        }
    }

    /* Разрешаем draggable, только когда тянут за ⠿ */
    document.addEventListener('mousedown', function(e) {
        var h = e.target.closest && e.target.closest('.rt-group-drag');
        if (!h) return;
        var card = h.closest('.rt-group-card');
        if (!card) return;
        card.setAttribute('draggable', 'true');
    }, true);

    document.addEventListener('dragstart', function(e) {
        var card = e.target.closest && e.target.closest('.rt-group-card');
        if (!card || card.getAttribute('draggable') !== 'true') return;
        dragCard = card;
        card.classList.add('dragging');
        try {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'group');
        } catch(_) {}
    });

    document.addEventListener('dragover', function(e) {
        if (!dragCard) return;
        var target = e.target.closest && e.target.closest('.rt-group-card');
        if (!target || target === dragCard) return;
        if (target.getAttribute('data-cat') !== dragCard.getAttribute('data-cat')) return;
        var container = target.parentNode;
        if (!container || !container.classList.contains('rt-groups')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        /* Подсказка сверху/снизу */
        clearDropHints();
        var rect = target.getBoundingClientRect();
        var after = e.clientY > rect.top + rect.height / 2;
        target.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');

        /* Переставляем в DOM сразу же, чтобы видеть результат в реальном времени */
        container.insertBefore(dragCard, after ? target.nextSibling : target);
    });

    document.addEventListener('drop', function(e) {
        if (!dragCard) return;
        var target = e.target.closest && e.target.closest('.rt-group-card');
        if (!target) return;
        if (target.getAttribute('data-cat') !== dragCard.getAttribute('data-cat')) return;
        e.preventDefault();
    });

    function finishDrag() {
        clearDropHints();
        if (dragCard) {
            dragCard.classList.remove('dragging');
            dragCard.removeAttribute('draggable');
        }
        dragCard = null;
        /* отметить, что были изменения */
        var saveBtn = document.getElementById('routing_save_btn');
        if (saveBtn && !saveBtn.classList.contains('routing-dirty')) {
            saveBtn.classList.add('routing-dirty');
        }
    }

    document.addEventListener('dragend', function(e) {
        if (!dragCard) return;
        finishDrag();
    });

    /* На случай, если dragend не сработал (например, отпустили вне страницы) */
    document.addEventListener('mouseup', function() {
        /* убираем draggable-флаг, если drag не начался */
        var cards = document.querySelectorAll('#routing_modal .rt-group-card[draggable="true"]:not(.dragging)');
        for (var i = 0; i < cards.length; i++) cards[i].removeAttribute('draggable');
    }, true);
})();


/* ==== Routing: drag&drop правил ==== */
(function() {
    'use strict';
    if (window.__RT_RULE_DND) return;
    window.__RT_RULE_DND = true;

    var dragRule = null;

    function clearHints() {
        var els = document.querySelectorAll(
            '#routing_modal .rt-rule.drag-over-top, ' +
            '#routing_modal .rt-rule.drag-over-bottom, ' +
            '#routing_modal .rt-rules.drag-over'
        );
        for (var i = 0; i < els.length; i++) {
            els[i].classList.remove('drag-over-top');
            els[i].classList.remove('drag-over-bottom');
            els[i].classList.remove('drag-over');
        }
    }

    function markDirty() {
        var b = document.getElementById('routing_save_btn');
        if (b && !b.classList.contains('routing-dirty')) b.classList.add('routing-dirty');
    }

    /* draggable=true ставим только при mousedown по ⠿ правила */
    document.addEventListener('mousedown', function(e) {
        var h = e.target.closest && e.target.closest('.rt-rule-drag');
        if (!h) return;
        var rule = h.closest('.rt-rule');
        if (!rule) return;
        /* чтобы не конфликтовать с drag группы — ставим только правилу */
        rule.setAttribute('draggable', 'true');
    }, true);

    document.addEventListener('dragstart', function(e) {
        var rule = e.target.closest && e.target.closest('.rt-rule');
        if (!rule || rule.getAttribute('draggable') !== 'true') return;
        dragRule = rule;
        rule.classList.add('dragging');
        try {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'rule');
        } catch(_) {}
        e.stopPropagation();
    }, true);

    document.addEventListener('dragover', function(e) {
        if (!dragRule) return;
        var cat = dragRule.getAttribute('data-cat');

        var targetRule = e.target.closest && e.target.closest('.rt-rule');
        if (targetRule && targetRule !== dragRule) {
            if (targetRule.getAttribute('data-cat') !== cat) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            clearHints();
            var rect = targetRule.getBoundingClientRect();
            var after = e.clientY > rect.top + rect.height / 2;
            targetRule.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
            var parent = targetRule.parentNode;
            if (parent && parent.classList.contains('rt-rules')) {
                parent.insertBefore(dragRule, after ? targetRule.nextSibling : targetRule);
            }
            return;
        }

        var targetContainer = e.target.closest && e.target.closest('.rt-rules');
        if (targetContainer) {
            var card = targetContainer.closest('.rt-group-card');
            if (!card) return;
            if (card.getAttribute('data-cat') !== cat) return;
            if (targetContainer === dragRule.parentNode) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            clearHints();
            targetContainer.classList.add('drag-over');
            targetContainer.appendChild(dragRule);
        }
    });

    document.addEventListener('drop', function(e) {
        if (!dragRule) return;
        var targetRule = e.target.closest && e.target.closest('.rt-rule');
        var targetContainer = e.target.closest && e.target.closest('.rt-rules');
        if (!targetRule && !targetContainer) return;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    function finish() {
        clearHints();
        if (dragRule) {
            dragRule.classList.remove('dragging');
            dragRule.removeAttribute('draggable');
        }
        dragRule = null;
        markDirty();
    }

    document.addEventListener('dragend', function() {
        if (!dragRule) return;
        finish();
    });

    /* На случай, если drag не начался — снимаем флаг draggable */
    document.addEventListener('mouseup', function() {
        var rules = document.querySelectorAll('#routing_modal .rt-rule[draggable="true"]:not(.dragging)');
        for (var i = 0; i < rules.length; i++) rules[i].removeAttribute('draggable');
    }, true);
})();
/* ==== Routing: дубликаты v4 ==== */
(function() {
    'use strict';
    if (window.__RT_DUPS_V4) return;
    window.__RT_DUPS_V4 = true;

    var CATS = ['block', 'direct', 'proxy'];

    function normRule(s) {
        var v = String(s == null ? '' : s).trim().toLowerCase();
        if (!v) return '';
        v = v.replace(/\.+$/, '');
        if (v.indexOf('domain:') === 0) v = v.slice(7);
        v = v.replace(/^\s+|\s+$/g, '');
        return v;
    }

    /* Ищем cat/gid у ближайшего .rt-group-card — там реальные data-атрибуты. */
    function ctxOf(el) {
        var card = el.closest ? el.closest('.rt-group-card') : null;
        if (card) {
            return {
                cat: card.getAttribute('data-cat') || '',
                gid: card.getAttribute('data-gid') || ''
            };
        }
        var rule = el.closest ? el.closest('.rt-rule') : null;
        if (rule) {
            return {
                cat: rule.getAttribute('data-cat') || '',
                gid: rule.getAttribute('data-gid') || ''
            };
        }
        return { cat: '', gid: '' };
    }

    function scan() {
        var modal = document.getElementById('routing_modal');
        if (!modal) return;

        // --- 1. Снять старые метки ---
        var inputs = modal.querySelectorAll('.rt-rule-input');
        for (var i = 0; i < inputs.length; i++) {
            inputs[i].classList.remove('rt-dup');
            inputs[i].classList.remove('rt-dup-x');
        }
        var cards = modal.querySelectorAll('.rt-group-card');
        for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            c.removeAttribute('data-has-dup');
            c.removeAttribute('data-has-conf');
            var old = c.querySelector('.rt-dup-badge-group');
            if (old && old.parentNode) old.parentNode.removeChild(old);
        }
        var catBadges = modal.querySelectorAll('.rt-dup-badge');
        for (var i = 0; i < catBadges.length; i++) {
            if (catBadges[i].parentNode) catBadges[i].parentNode.removeChild(catBadges[i]);
        }

        // --- 2. Собираем карту: нормализованное правило -> [input, ...] ---
        var map = {};
        for (var i = 0; i < inputs.length; i++) {
            var el = inputs[i];
            var rEl = el.closest('.rt-rule');
            if (rEl && rEl.classList.contains('rt-rule-off')) continue;
            var cEl = el.closest('.rt-group-card');
            if (cEl && cEl.classList.contains('rt-group-off')) continue;
            var chkEl = rEl ? rEl.querySelector('.rt-rule-enabled') : null;
            if (chkEl && !chkEl.checked) continue;
            var v = normRule(el.value);
            if (!v) continue;
            if (!map[v]) map[v] = [];
            map[v].push(el);
        }

        var totalDup = 0, totalConf = 0;
        var perCat = { block: { d: 0, x: 0 }, direct: { d: 0, x: 0 }, proxy: { d: 0, x: 0 } };
        var perGroup = {};

        Object.keys(map).forEach(function(k) {
            var arr = map[k];
            if (arr.length < 2) return;

            var byCat = {};
            for (var i = 0; i < arr.length; i++) {
                var cx = ctxOf(arr[i]);
                byCat[cx.cat] = (byCat[cx.cat] || 0) + 1;
            }
            var hasSameCat = false;
            Object.keys(byCat).forEach(function(c) {
                if (byCat[c] > 1) hasSameCat = true;
            });

            if (hasSameCat) totalDup += arr.length;
            else            totalConf += arr.length;

            for (var i = 0; i < arr.length; i++) {
                var el2 = arr[i];
                var cx2 = ctxOf(el2);
                el2.classList.add(hasSameCat ? 'rt-dup' : 'rt-dup-x');

                if (!perCat[cx2.cat]) perCat[cx2.cat] = { d: 0, x: 0 };
                if (hasSameCat) perCat[cx2.cat].d++;
                else            perCat[cx2.cat].x++;

                var gkey = cx2.cat + '::' + cx2.gid;
                if (!perGroup[gkey]) perGroup[gkey] = { d: 0, x: 0 };
                if (hasSameCat) perGroup[gkey].d++;
                else            perGroup[gkey].x++;
            }
        });

        // --- 3. Бейдж у заголовка категории ---
        CATS.forEach(function(cat) {
            var pc = perCat[cat];
            if (!pc || (pc.d === 0 && pc.x === 0)) return;
            var box = document.getElementById('rt_groups_' + cat);
            if (!box) return;
            var field = box.closest('.setting-field');
            if (!field) return;
            var label = field.querySelector('.setting-label');
            if (!label) return;
            var text = '';
            if (pc.d > 0) text += '\u26A0 ' + pc.d + ' \u0434\u0443\u0431\u043B.';
            if (pc.x > 0) text += (text ? ' ' : '') + '\u26A0 ' + pc.x + ' \u043A\u043E\u043D\u0444\u043B.';
            var span = document.createElement('span');
            span.className = 'rt-dup-badge' + (pc.d === 0 ? ' rt-dup-badge-x' : '');
            span.textContent = text;
            label.appendChild(span);
        });

        // --- 4. Бейдж у шапки каждой группы ---
        for (var i = 0; i < cards.length; i++) {
            var card = cards[i];
            var cat = card.getAttribute('data-cat') || '';
            var gid = card.getAttribute('data-gid') || '';
            var key = cat + '::' + gid;
            var gi = perGroup[key];
            if (!gi || (gi.d === 0 && gi.x === 0)) continue;

            if (gi.d > 0) card.setAttribute('data-has-dup', '1');
            else          card.setAttribute('data-has-conf', '1');

            var head = card.querySelector('.rt-group-head');
            if (!head) continue;
            if (head.querySelector('.rt-dup-badge-group')) continue;

            var text2 = '';
            if (gi.d > 0) text2 += '\u26A0 ' + gi.d;
            if (gi.x > 0) text2 += (text2 ? ' / ' : '') + '\u26A0 ' + gi.x + ' \u043A\u043E\u043D\u0444\u043B.';
            var b = document.createElement('span');
            b.className = 'rt-dup-badge-group' + (gi.d === 0 ? ' rt-dup-badge-group-x' : '');
            b.textContent = text2;
            b.title = (gi.d > 0 ? gi.d + ' \u0434\u0443\u0431\u043B\u0438\u043A\u0430\u0442(\u043E\u0432) \u0432 \u0433\u0440\u0443\u043F\u043F\u0435' : '') +
                      (gi.x > 0 ? (gi.d ? '; ' : '') + gi.x + ' \u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442(\u043E\u0432) \u0441 \u0434\u0440\u0443\u0433\u043E\u0439 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u0435\u0439' : '');
            var titleEl = head.querySelector('.rt-group-title');
            if (titleEl && titleEl.nextSibling) head.insertBefore(b, titleEl.nextSibling);
            else head.appendChild(b);
        }

        // --- 5. Кнопка «Сохранить» ---
        var btn = document.getElementById('routing_save_btn');
        if (btn) {
            if (totalDup > 0 || totalConf > 0) {
                btn.classList.add('routing-has-dups', 'routing-blocked');
            } else {
                btn.classList.remove('routing-has-dups', 'routing-blocked');
            }
        }
    }

    function schedule() {
        if (schedule._t) return;
        schedule._t = setTimeout(function() {
            schedule._t = 0;
            scan();
        }, 60);
    }

    document.addEventListener('input', function(e) {
        var t = e.target;
        if (t && t.classList && t.classList.contains('rt-rule-input') &&
            t.closest && t.closest('#routing_modal')) schedule();
    }, true);

    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest || !t.closest('#routing_modal')) return;
        if (t.closest('.rt-add-rule') || t.closest('.rt-add-group') ||
            t.closest('.rt-rule-del') || t.closest('.rt-group-del') ||
            t.closest('.rt-group-toggle')) {
            schedule();
        }
    }, true);

    document.addEventListener('dragend', function(e) {
        if (!e.target || !e.target.closest || !e.target.closest('#routing_modal')) return;
        schedule();
    }, true);

    document.addEventListener('submit', function(e) {
        var f = e.target;
        if (!f || !f.matches || !f.matches('form[action="/manage"]')) return;
        var sub = e.submitter || document.activeElement;
        if (!sub || sub.id !== 'routing_save_btn') return;
        scan();
        var btn = document.getElementById('routing_save_btn');
        if (btn && btn.classList.contains('routing-blocked')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.alert('⚠ Нельзя сохранить:\n\nВ правилах есть дубликаты или конфликты.\nУберите подсвеченные строки или исправьте их.');
        }
    }, true);

    function installObserver() {
        var modal = document.getElementById('routing_modal');
        if (!modal) { setTimeout(installObserver, 300); return; }
        if (!window.MutationObserver) return;
        try {
            var mo = new MutationObserver(function(muts) {
                for (var i = 0; i < muts.length; i++) {
                    var m = muts[i];
                    var changed = Array.from(m.addedNodes || []).concat(Array.from(m.removedNodes || []));
                    for (var a = 0; a < changed.length; a++) {
                        var n = changed[a];
                        if (n.nodeType !== 1) continue;
                        if (n.classList && (
                            n.classList.contains('rt-group-card') ||
                            n.classList.contains('rt-rule') ||
                            n.classList.contains('rt-rule-input') ||
                            n.classList.contains('rt-groups')) ||
                            n.querySelector('.rt-group-card,.rt-rule,.rt-rule-input,.rt-groups')) {
                            schedule(); return;
                        }
                    }
                }
            });
            mo.observe(modal, { childList: true, subtree: true });
        } catch (e) {}
    }
    installObserver();

    var _origOpen = window.openRoutingModal;
    window.openRoutingModal = function() {
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        setTimeout(scan, 80);
        return r;
    };

    document.addEventListener('change', function(e) {
        var t = e.target;
        if (t && t.matches('.rt-rule-enabled,.rt-group-enabled') && t.closest('#routing_modal')) schedule();
    }, true);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { setTimeout(scan, 200); });
    } else {
        setTimeout(scan, 200);
    }
})();



