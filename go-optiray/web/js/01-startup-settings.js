
/* ==== OPTIRAY_CLEAN_BLOCK_A (top of JS) ==== */
(function() {
    'use strict';

    /* 1. Фильтр ложных alert'ов (страховка на случай, если где-то остался) */
    var _origAlert = window.alert;
    window.alert = function(msg) {
        var m = String(msg == null ? '' : msg);
        var silent = [
            'туннель ещё прогревается',
            'Сервер не отвечает.\n\nВыберите другой сервер',
            'Возможно он заблокирован'
        ];
        for (var i = 0; i < silent.length; i++) {
            if (m.indexOf(silent[i]) >= 0) {
                if (window.console && console.log) {
                    console.log('optiray (suppressed alert):', m);
                }
                return;
            }
        }
        return _origAlert.apply(window, arguments);
    };

    /* 2. Test-кнопки работают как обычные <a target="_blank">.
       Capture-фаза, stopImmediatePropagation, БЕЗ preventDefault —
       браузер сам откроет href в новой вкладке.
       Этот обработчик присоединяется ПЕРВЫМ (Block A в начале JS),
       поэтому в capture-фазе выполняется раньше всех остальных. */
    document.addEventListener('click', function(e) {
        var el = e.target && e.target.closest
            ? e.target.closest('.btn-test-site, .btn-test-float')
            : null;
        if (!el) return;
        e.stopImmediatePropagation();
        /* preventDefault НЕ вызываем — ссылка откроется штатно */
    }, true);
})();

// Флаг: если основной источник (jsdelivr) не ответил — пробуем flagcdn.
// Если и он упал — тихо скрываем <img>, не оставляя пустой рамки.
function flagFallback(img) {
    if (!img.dataset.tried) {
        img.dataset.tried = '1';
        img.src = img.dataset.fallback;
    } else {
        img.style.display = 'none';
    }
}
var subscriptionRefreshBusy = false;

document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('#subs_container input.sub-url-input').forEach(function(input) {
        const row = input.closest('.sub-row');
        const hwid = row.querySelector('input[name^="sub_hwid_"]');
        const isNew = !input.defaultValue.trim();
        const field = document.createElement('div');
        field.className = 'sub-url-field';
        input.before(field);
        field.appendChild(input);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sub-url-save';
        button.textContent = isNew ? 'Добавить' : 'Сохранить';
        button.addEventListener('click', function() { refreshSubsIcon(button); });
        field.appendChild(button);

        function updateButton() {
            const changed = input.value.trim() !== input.defaultValue.trim() ||
                (hwid && hwid.checked !== hwid.defaultChecked);
            button.hidden = !isNew && !changed;
            button.disabled = !input.value.trim();
        }
        input.addEventListener('input', updateButton);
        if (hwid) hwid.addEventListener('change', updateButton);
        updateButton();
    });
});

document.addEventListener('keydown', function(event) {
    var input = event.target;
    if (event.key !== 'Enter' || event.isComposing || !input.matches ||
        !input.matches('form[action="/manage"] .sub-url-input')) return;
    // Prevent implicit form submission from activating Add/Delete instead.
    event.preventDefault();
    if (event.repeat || subscriptionRefreshBusy || !input.value.trim()) return;
    var button = input.form.querySelector('.btn-refresh-icon');
    if (button) refreshSubsIcon(button);
});

async function refreshSubsIcon(btn) {
    if (!btn || btn.disabled || subscriptionRefreshBusy) return;
    try { clearAllPingCache(); } catch(e) {}
    try { stopPing(); } catch(e) {}
    var form = document.querySelector('form[action="/manage"]');
    if (!form) { alert('Форма не найдена'); return; }
    subscriptionRefreshBusy = true;
    var fd = new FormData(form);
    fd.set('action', 'update');
    var params = new URLSearchParams();
    for (var pair of fd.entries()) {
        if (typeof pair[1] === 'string') params.append(pair[0], pair[1]);
    }
    btn.disabled = true;
    var ov = document.getElementById('update_overlay');
    if (ov) ov.classList.add('active');
    try {
        await fetch('/manage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString()
        });
    } catch(e) {}
    await new Promise(function(r) { setTimeout(r, 250); });
    window.location.reload();
}

async function refreshSubs(btn) {
    if (!btn || btn.disabled || subscriptionRefreshBusy) return;
    try { clearAllPingCache(); } catch(e) {}
    try { stopPing(); } catch(e) {}
    var form = document.querySelector('form[action="/manage"]');
    if (!form) { alert('Форма не найдена'); return; }
    subscriptionRefreshBusy = true;
    var fd = new FormData(form);
    fd.set('action', 'update');
    var params = new URLSearchParams();
    for (var pair of fd.entries()) {
        if (typeof pair[1] === 'string') params.append(pair[0], pair[1]);
    }
    var orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-sm"></span>Обновление...';
    var ov = document.getElementById('update_overlay');
    if (ov) ov.classList.add('active');
    try {
        await fetch('/manage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString()
        });
    } catch(e) {}
    await new Promise(function(r) { setTimeout(r, 250); });
    window.location.reload();
}

function toggleSubsCollapse() {
    var names = document.getElementById('subs_names_container');
    var full = document.getElementById('subs_container');
    var addRow = document.getElementById('subs_add_row');
    var arrow = document.getElementById('subs_arrow');
    if (!names || !full || !arrow || full.dataset.animating) return;
    var opening = full.style.display === 'none';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (opening) {
        names.style.display = 'none';
        full.style.display = '';
        if (addRow) addRow.style.display = '';
    }
    arrow.innerHTML = serverChevron(!opening);
    localStorage.setItem('subs_collapsed', opening ? '0' : '1');
    function finish() {
        if (!opening) {
            full.style.display = 'none';
            names.style.display = '';
            if (addRow) addRow.style.display = 'none';
        }
        delete full.dataset.animating;
    }
    if (reduced) { finish(); return; }
    var height = full.getBoundingClientRect().height + 'px';
    full.dataset.animating = 'true';
    var motion = full.animate([
        { height: opening ? '0px' : height, overflow: 'hidden' },
        { height: opening ? height : '0px', overflow: 'hidden' }
    ], { duration: 200, easing: 'ease-in-out', fill: 'both' });
    motion.finished.then(function() {
        finish();
        motion.cancel();
    }, finish);
}

function applySubsCollapseState() {
    var names = document.getElementById('subs_names_container');
    var full = document.getElementById('subs_container');
    var addRow = document.getElementById('subs_add_row');
    var arrow = document.getElementById('subs_arrow');
    if (!names || !full || !arrow) return;
    var collapsed = document.documentElement.hasAttribute('data-subs-initial-collapsed');
    try { collapsed = localStorage.getItem('subs_collapsed') === '1'; } catch (e) {}
    if (collapsed) {
        names.style.display = '';
        full.style.display = 'none';
        if (addRow) addRow.style.display = 'none';
        arrow.innerHTML = serverChevron(true);
    } else {
        names.style.display = 'none';
        full.style.display = '';
        if (addRow) addRow.style.display = '';
        arrow.innerHTML = serverChevron(false);
    }
    document.documentElement.removeAttribute('data-subs-initial-collapsed');
}

async function setOptirayAppearance(appearance) {
    const buttons = document.querySelectorAll('[data-appearance-choice]');
    const error = document.getElementById('appearance_error');
    error.hidden = true;
    buttons.forEach(button => { button.disabled = true; });
    try {
        const response = await fetch('/api/appearance', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({appearance})
        });
        if (!response.ok) throw new Error('Failed to save appearance');
        document.documentElement.dataset.appearance = appearance;
        syncAppearanceChoices();
    } catch {
        error.textContent = 'Не удалось сохранить тему. Попробуй ещё раз.';
        error.hidden = false;
    } finally {
        buttons.forEach(button => { button.disabled = false; });
    }
}

function syncAppearanceChoices() {
    const appearance = document.documentElement.dataset.appearance;
    document.querySelectorAll('[data-appearance-choice]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.appearanceChoice === appearance));
    });
}

function toggleTheme() {
    var doc = document.documentElement;
    var cur = doc.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    doc.setAttribute('data-theme', cur);
    localStorage.setItem('optiray_theme', cur);
}

var isPinging = false, abortCtrl = null;

function restorePings() {
    var saved = localStorage.getItem('optiray_ping_cache');
    if (!saved) return;
    try {
        var cache = JSON.parse(saved);
        document.querySelectorAll('.server-card').forEach(function(card) {
            var sid = card.dataset.sid;
            if (sid && cache[sid]) {
                var b = card.querySelector('.ping-badge');
                if (b) {
                    b.innerText = cache[sid].text;
                    b.className = 'ping-badge ' + cache[sid].cls;
                    if (cache[sid].min && cache[sid].max && cache[sid].min > 0) {
                        b.title = cache[sid].text + ' (min ' + cache[sid].min + ' / max ' + cache[sid].max + ')';
                    }
                }
            }
        });
    } catch(e) {}
}

function savePingToCache(sName, text, cls) {
    var cache = {};
    try { cache = JSON.parse(localStorage.getItem('optiray_ping_cache') || '{}'); } catch(e) {}
    cache[sName] = { text: text, cls: cls };
    localStorage.setItem('optiray_ping_cache', JSON.stringify(cache));
}

function clearPings(cards) {
    var cache = {};
    try { cache = JSON.parse(localStorage.getItem('optiray_ping_cache') || '{}'); } catch(e) {}
    cards.forEach(function(card) {
        delete cache[card.dataset.sid];
        var b = card.querySelector('.ping-badge');
        if (b) { b.innerText = '-- ms'; b.className = 'ping-badge'; }
    });
    localStorage.setItem('optiray_ping_cache', JSON.stringify(cache));
}

function clearAllPingCache() { localStorage.removeItem('optiray_ping_cache'); }

function stopPing() {
    isPinging = false;
    if (abortCtrl) abortCtrl.abort();
    document.body.classList.remove('is-pinging');
    document.querySelectorAll('.sub-section.is-pinging').forEach(function(el) {
        el.classList.remove('is-pinging');
    });
    Object.keys(pingProgressState).forEach(hidePingProgress);
}
/* ==== МОДАЛКА ОЖИДАНИЯ ПОДКЛЮЧЕНИЯ ==== */
function showWaitModal(title, subtext) {
    var m = document.getElementById('wait_modal');
    var t = document.getElementById('wait_modal_title');
    var s = document.getElementById('wait_modal_subtext');
    if (t) t.innerText = title || 'Подключение...';
    if (s) s.innerText = subtext || '';
    if (m) m.classList.add('active');
}
function updateWaitModal(subtext) {
    var s = document.getElementById('wait_modal_subtext');
    if (s && subtext != null) s.innerText = subtext;
}
function hideWaitModal() {
    var m = document.getElementById('wait_modal');
    if (m) {m.classList.remove('active');if(m.dataset.operation){delete m.dataset.operation;var animation=m.querySelector('.update-spinner');if(animation && animation.dataset.originalMarkup){animation.innerHTML=animation.dataset.originalMarkup;animation.classList.remove('maintenance-animation');}}}
}

async function probeUrl(url, timeoutMs) {
    timeoutMs = timeoutMs || 1500;
    try {
        var ctrl = new AbortController();
        var tid = setTimeout(function() { ctrl.abort(); }, timeoutMs);
        await fetch(url, {
            mode: 'no-cors',
            cache: 'no-store',
            redirect: 'follow',
            referrerPolicy: 'no-referrer',
            signal: ctrl.signal
        });
        clearTimeout(tid);
        return true;
    } catch (e) {
        return false;
    }
}

function _testUrlFromDom() {
    var el = document.getElementById('test_float_btn');
    if (el && el.getAttribute('href')) return el.getAttribute('href');
    el = document.querySelector('.btn-test-site');
    if (el && el.getAttribute('href')) return el.getAttribute('href');
    return 'http://cp.cloudflare.com/generate_204';
}

function openTestUrl(url) {
    if (!url) return;
    window.open(url, '_blank', 'noopener');
}

/* Base click interceptor для Test удалён (Block A) */



async function runPing(card, signal, pingType) {
    pingType = pingType || 'real';
    var b = card.querySelector('.ping-badge');
    b.innerText = '...'; b.className = 'ping-badge';
    try {
        var el = document.getElementById('ping_timeout_input');
        var t = el ? el.value : '3.0';
        var res = await fetch('/api/ping?sid=' + encodeURIComponent(card.dataset.sid) +
                              '&timeout=' + t + '&type=' + pingType, { signal: signal });
        var data = await res.json();
        var txt = 'dead', cls = 'ping-red';
        if (data.latency === -2) {
            txt = 'n/a'; cls = '';
        } else if (data.latency > 0) {
            txt = data.latency + ' ms';
            cls = data.latency < 400 ? 'ping-green' : (data.latency < 800 ? 'ping-orange' : 'ping-red');
        }
        b.innerText = txt;
        if (cls) b.classList.add(cls);
        b.title = '';
        savePingToCache(card.dataset.sid, txt, cls);
    } catch(e) {
        if (e.name === 'AbortError') {
            if (b.innerText === '...') {
                b.innerText = '-- ms';
                b.className = 'ping-badge';
            }
        } else {
            b.innerText = 'err';
            b.classList.add('ping-red');
            savePingToCache(card.dataset.sid, 'err', 'ping-red');
        }
    }
}

async function pingSingle(cardId, pingType) {
    var card = document.getElementById(cardId);
    if (card) await runPing(card, new AbortController().signal, pingType || 'real');
}

/* --- Индикатор прогресса пинга в блоке PING ---
   Показывает «X %» рядом с заголовком PING во время замера.
   После достижения 100% индикатор скрывается через 5 секунд. */
var pingProgressState = {};

function _subIdOfCard(card) {
    if (!card || !card.className) return null;
    var m = String(card.className).match(/(?:^|\s)sub-group-(\d+)(?:\s|$)/);
    return m ? m[1] : null;
}

