/* ==== Routing: синхронизация видимости URL-поля ==== */
function __routingSyncUrlField() {
    var f = document.getElementById('routing_url_field');
    var engineBlock = document.getElementById('routing_engine_block');
    var radios = document.querySelectorAll('input[name="routing_use_external"]');
    var val = '1';
    for (var i = 0; i < radios.length; i++) {
        if (radios[i].checked) { val = radios[i].value; break; }
    }
    var isExternal = (val === '1');

    /* URL-поле видно только при внешней маршрутизации */
    if (f) f.style.display = isExternal ? '' : 'none';

    /* Блок выбора движка — только при встроенной */
    if (engineBlock) engineBlock.style.display = isExternal ? 'none' : '';

    /* Блок «Сохранять бэкапы» — только когда выбран OptiRout И встроенная */
    var mtBk = document.getElementById('optirout_save_backups_block');
    if (mtBk) {
        var mtRadio = document.querySelector('input[name="routing_engine"][value="optirout"]');
        var isMt = mtRadio && mtRadio.checked;
        mtBk.style.display = (!isExternal && isMt) ? '' : 'none';
    }
}

/* Реакция на смену движка */
document.addEventListener('change', function(e) {
    var t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('input[name="routing_engine"]')) {
        __routingSyncUrlField();
    }
}, true);

document.addEventListener('DOMContentLoaded', function() {
    __routingSyncUrlField();
});

function closeRoutingModal() {
    var m = document.getElementById('routing_modal');
    if (m) m.style.display = 'none';
}


window.addEventListener('DOMContentLoaded', function() {
    restorePings();
    applySubsCollapseState();
    document.querySelectorAll('.sub-section').forEach(function(sec) {
        var id = sec.id.split('-')[2];
        if (localStorage.getItem('sub_collapsed_' + id) === '1') {
            sec.classList.add('collapsed');
            var b = document.getElementById('collapse_btn_' + id);
            if (b) renderSubscriptionToggle(sec, b, true);
            var m = document.getElementById('no_favs_msg_' + id);
            if (m) m.style.display = sec.querySelectorAll('[data-fav="1"], [data-active="1"]').length ? 'none' : 'block';
        }
    });
    // Показ/скрытие плавающих кнопок «Вверх» и «Тест» при скролле
    window.addEventListener('scroll', function() {
        var visible = window.scrollY > 50;
        var b = document.getElementById('scroll_top_btn');
        if (b) visible ? b.classList.add('visible') : b.classList.remove('visible');
        var t = document.getElementById('test_float_btn');
        if (t) visible ? t.classList.add('visible') : t.classList.remove('visible');
    });

    var dragged = null;
    function finishDrag(row) {
        row.classList.remove('dragging');
        row.removeAttribute('draggable');
        dragged = null;
        var ids = Array.from(document.getElementById('subs_container').querySelectorAll('.sub-row'))
            .map(function(r) { return parseInt(r.dataset.subId); });
        var sc = document.getElementById('servers_container');
        ids.forEach(function(id) {
            var s = document.getElementById('sub-section-' + id);
            if (s) sc.appendChild(s);
        });
        fetch('/api/reorder_subs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order: ids })
        });
    }
    function handleDragMove(clientY) {
        if (!dragged) return;
        var siblings = Array.from(document.getElementById('subs_container').querySelectorAll('.sub-row:not(.dragging)'));
        var next = null;
        for (var i = 0; i < siblings.length; i++) {
            var rect = siblings[i].getBoundingClientRect();
            if (clientY < rect.top + rect.height / 2) { next = siblings[i]; break; }
        }
        dragged.parentNode.insertBefore(dragged, next);
    }
    document.querySelectorAll('.sub-row').forEach(function(row) {
        var h = row.querySelector('.drag-handle');
        if (!h) return;
        h.onmousedown = function() { row.setAttribute('draggable', 'true'); };
        h.onmouseup = function() { row.removeAttribute('draggable'); };
        row.ondragstart = function() { dragged = row; row.classList.add('dragging'); };
        row.ondragend = function() { finishDrag(row); };
        row.ondragover = function(e) { e.preventDefault(); if (dragged && dragged !== row) handleDragMove(e.clientY); };
        h.addEventListener('touchstart', function(e) { e.preventDefault(); dragged = row; row.classList.add('dragging'); }, { passive: false });
    });
    document.addEventListener('touchmove', function(e) {
        if (!dragged) return;
        e.preventDefault();
        handleDragMove(e.touches[0].clientY);
    }, { passive: false });
    document.addEventListener('touchend', function() {
        if (!dragged) return;
        finishDrag(dragged);
    });
});




/* ==== OPTIRAY_CLEAN_BLOCK_B (bottom of JS) ==== */
(function() {
    'use strict';

    /* Отмена — просто прячем модалку (по таймеру всё равно закроется) */
    window.cancelWarmup = function() {
        if (window.hideWaitModal) window.hideWaitModal();
    };

    window.connectServer = async function(btn) {
        var card = btn.closest('.server-card');
        if (!card) return;
        var orig = btn.innerText;
        btn.innerText = 'Подключение...';
        btn.disabled = true;
        if (window.showWaitModal) {
            window.showWaitModal('Подключение к серверу...', 'Применение конфигурации');
        }
        try {
            var fd = new URLSearchParams();
            fd.append('sid', card.dataset.sid);
            var res = await fetch('/select', { method: 'POST', body: fd });
            var payload = {};
            try { payload = await res.json(); } catch(e) {}

            if (!res.ok) {
                if (window.hideWaitModal) window.hideWaitModal();
                alert(payload.error || 'Не удалось подключиться к серверу');
                btn.innerText = orig;
                btn.disabled = false;
                return;
            }

            /* Обновляем UI */
            var powerToggle=document.getElementById('optiray_power');if(powerToggle){powerToggle.checked=true;powerToggle.disabled=false;syncPowerButtons();}
            document.querySelectorAll('.server-card').forEach(function(c) {
                c.classList.remove('active-card');
                c.dataset.active = '0';
                var s = c.querySelector('.action-slot');
                if (s) s.innerHTML = '<button type="button" onclick="connectServer(this)" class="btn-connect text-style-7">Подключить</button>';
            });
            card.classList.add('active-card');
            card.dataset.active = '1';
            card.parentNode.insertBefore(card, card.parentNode.firstChild);
            var slot = card.querySelector('.action-slot');
            if (slot) slot.innerHTML = '<div class="badge-connected text-style-7">Подключено</div>';

            var sec = card.closest('[id^="sub-section-"]');
            if (sec) {
                var asn = document.getElementById('active-sub-name');
                if (asn) asn.innerText = sec.dataset.subname || 'Подписка';
            }
            var asrv = document.getElementById('active-srv-name');
            if (asrv) asrv.innerText = card.dataset.name || '';
            var dot = document.getElementById('active-status-dot');
            if (dot) { dot.classList.remove('disconnected'); dot.classList.add('connected'); }

            var coreBadge = document.getElementById('active-core-badge');
            if (coreBadge) {
                var protoLow = (card.dataset.protocol || '').toLowerCase();
                if (protoLow === 'hysteria' || protoLow === 'hysteria2') {
                    coreBadge.innerText = 'Hysteria';
                    coreBadge.className = 'core-badge core-hysteria';
                } else {
                    coreBadge.innerText = 'Xray';
                    coreBadge.className = 'core-badge core-xray';
                }
                coreBadge.style.display = '';
            }

            /* Проверка выполнена роутером через выбранный SOCKS-прокси.
               Запрос из браузера при раздельной маршрутизации не проверяет этот сервер. */
            if (window.hideWaitModal) window.hideWaitModal();
            if (payload.warning) {
                alert(payload.warning);
            } else if (payload.verified === false) {
                alert('Прокси запущен, но тестовый адрес не ответил через него.\n\n' +
                      'Проверка не подтверждена. Это не означает, что сервер нерабочий.');
            }
        } catch(e) {
            if (window.hideWaitModal) window.hideWaitModal();
            alert('Ошибка подключения: '+e.message);
            btn.innerText = orig;
            btn.disabled = false;
        }
    };

    window.autoSelectSub = async function(subId, btn) {
        var orig = btn.innerText;
        btn.innerText = 'Подключение...';
        btn.disabled = true;
        if (window.showWaitModal) {
            window.showWaitModal('Автовыбор сервера...', 'Замер задержек и подключение');
        }
        try {
            var fd = new URLSearchParams();
            fd.append('sub_id', subId);
            var res = await fetch('/api/auto_select', { method: 'POST', body: fd });
            var payload = {};
            try { payload = await res.json(); } catch(e) {}

            if (!res.ok) {
                if (window.hideWaitModal) window.hideWaitModal();
                if (window.console) console.log('optiray: ошибка автовыбора:', payload.error || 'не удалось');
                btn.innerText = orig;
                btn.disabled = false;
                return;
            }

            if (payload.pings && typeof payload.pings === 'object') {
                try {
                    /* 1. Сбрасываем бейджи у ВСЕХ карточек этой подписки в DOM:
                       старые значения не должны путать пользователя. */
                    document.querySelectorAll('.server-card.sub-group-' + subId).forEach(function(c) {
                        var b = c.querySelector('.ping-badge');
                        if (b) { b.innerText = '-- ms'; b.className = 'ping-badge'; }
                    });
                    /* 2. Удаляем старые пинги этой подписки из кэша. */
                    var cache = JSON.parse(localStorage.getItem('optiray_ping_cache') || '{}');
                    document.querySelectorAll('.server-card.sub-group-' + subId).forEach(function(c) {
                        if (c.dataset.sid) delete cache[c.dataset.sid];
                    });
                    /* 3. Добавляем только свежие пинги из ответа. */
                    Object.keys(payload.pings).forEach(function(sid) {
                        var v = payload.pings[sid];
                        if (v && v.text && v.cls) {
                            cache[sid] = { text: v.text, cls: v.cls, min: v.min || 0, max: v.max || 0 };
                        }
                    });
                    localStorage.setItem('optiray_ping_cache', JSON.stringify(cache));
                } catch(e) {}
            }

            if (window.hideWaitModal) window.hideWaitModal();
            if (payload.warning) alert(payload.warning);
            window.location.reload();
        } catch(e) {
            if (window.hideWaitModal) window.hideWaitModal();
            if (window.console) console.log('optiray: сетевая ошибка (автовыбор):', e.message);
            btn.innerText = orig;
            btn.disabled = false;
        }
    };

    if (window.console && console.log) {
        console.log('optiray: clean override (Block A + B) installed');
    }
})();






/* ==== OptiRout: вставка группы через модалку ==== */
window.mtOpenPasteModal = function(btn) {
    var m = document.getElementById('paste_group_modal');
    var ta = document.getElementById('paste_group_textarea');
    var hint = document.getElementById('paste_group_hint');
    if (!m || !ta) { alert('Не удалось открыть окно вставки.'); return; }
    ta.value = '';
    if (hint) hint.textContent = 'Если имя пустое — «Новая группа». Ctrl+Enter — добавить.';
    window.__mt_paste_ctx = { btn: btn, isMt: true };
    m.style.display = 'flex';
    setTimeout(function() { try { ta.focus(); } catch(e) {} }, 60);
};
window.applyPasteGroupMt = function() {
    var ctx = window.__mt_paste_ctx;
    var ta = document.getElementById('paste_group_textarea');
    if (!ta || !ctx || !ctx.isMt) { window.closePasteGroupModal(); return; }
    var raw = ta.value || '';
    if (!String(raw).trim()) {
        var hint = document.getElementById('paste_group_hint');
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
        var hint2 = document.getElementById('paste_group_hint');
        if (hint2) hint2.textContent = 'Не удалось распознать формат.';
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
};
/* ==== Routing textarea: remember height (v2) ==== */
(function() {
    'use strict';
    var NAMES = ['routing_block_rules', 'routing_direct_rules', 'routing_proxy_rules'];
    function key(n) { return 'optiray_ta_h_' + n; }

    function getH(el) {
        var h = parseInt(el.style.height || '', 10);
        return (h >= 40 && h <= 3000) ? h : 0;
    }
    function restoreOne(el, name) {
        try {
            var v = localStorage.getItem(key(name));
            if (!v) return;
            var h = parseInt(v, 10);
            if (h >= 40 && h <= 3000) el.style.height = h + 'px';
        } catch(e) {}
    }
    function restore() {
        for (var k = 0; k < NAMES.length; k++) {
            var el = document.querySelector('textarea[name="' + NAMES[k] + '"]');
            if (el) restoreOne(el, NAMES[k]);
        }
    }
    function saveOne(el, name) {
        try {
            var h = getH(el);
            if (!h) return;
            if (localStorage.getItem(key(name)) !== String(h)) {
                localStorage.setItem(key(name), h);
            }
        } catch(e) {}
    }
    function bind() {
        for (var k = 0; k < NAMES.length; k++) {
            (function(name) {
                var el = document.querySelector('textarea[name="' + name + '"]');
                if (!el || el.__optiray_h_bound) return;
                el.__optiray_h_bound = true;

                var poll = null;
                function startPoll() {
                    if (poll) return;
                    poll = setInterval(function() { saveOne(el, name); }, 200);
                }
                function stopPoll() {
                    if (poll) { clearInterval(poll); poll = null; }
                    /* финальный снимок — после того, как браузер применит размер */
                    setTimeout(function() { saveOne(el, name); }, 40);
                }

                el.addEventListener('mousedown', startPoll);
                el.addEventListener('touchstart', startPoll, { passive: true });
                document.addEventListener('mouseup', stopPoll);
                document.addEventListener('touchend', stopPoll);
                el.addEventListener('blur', function() { saveOne(el, name); });

                /* ResizeObserver как страховка: если реально изменился размер */
                if (window.ResizeObserver) {
                    try {
                        new ResizeObserver(function() {
                            /* только когда элемент реально видим */
                            if (el.offsetParent !== null) saveOne(el, name);
                        }).observe(el);
                    } catch(e) {}
                }
            })(NAMES[k]);
        }
    }
    function kick() { restore(); bind(); }
    window._optirayRoutingKick = kick;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() { setTimeout(kick, 50); });
    } else {
        setTimeout(kick, 50);
    }
    var _origOpen = window.openSettingsModal;
    window.openSettingsModal = function() {
        if (typeof _origOpen === 'function') {
            try { _origOpen.apply(this, arguments); } catch(e) {}
        }
        setTimeout(kick, 60);
    };
})();


