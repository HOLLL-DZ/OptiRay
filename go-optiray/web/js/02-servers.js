function showPingProgress(subId, total) {
    var el = document.getElementById('ping_progress_' + subId);
    if (!el || !total) return;
    var st = pingProgressState[subId];
    if (st && st.hideTimer) clearTimeout(st.hideTimer);
    el.textContent = '0%';
    el.classList.add('active');
    return pingProgressState[subId] = { total: total, done: 0, hideTimer: null };
}

function incrementPingProgress(subId, expected) {
    var st = pingProgressState[subId];
    if (!st || (expected && st !== expected)) return;
    st.done++;
    var pct = Math.min(100, Math.round(st.done * 100 / st.total));
    var el = document.getElementById('ping_progress_' + subId);
    if (el) el.textContent = pct + '%';
}

function hidePingProgress(subId) {
    var st = pingProgressState[subId];
    if (st && st.hideTimer) clearTimeout(st.hideTimer);
    var el = document.getElementById('ping_progress_' + subId);
    if (el) { el.classList.remove('active'); el.textContent = ''; }
    delete pingProgressState[subId];
}

function finishPingProgress(subId, expected) {
    var st = pingProgressState[subId];
    if (!st || (expected && st !== expected)) return;
    var el = document.getElementById('ping_progress_' + subId);
    if (el) {
        el.textContent = '100%';
        st.hideTimer = setTimeout(function() {
            if (pingProgressState[subId] === st) hidePingProgress(subId);
        }, 5000);
    } else {
        delete pingProgressState[subId];
    }
}

async function runQueue(cards, concurrency, pingType) {
    pingType = pingType || 'real';
    var queueCtrl = abortCtrl;

    // Параллелизм читаем из настроек (поля всегда в DOM, даже когда модалка закрыта)
    var _tcpEl  = document.getElementById('ping_tcp_conc_input');
    var _realEl = document.getElementById('ping_real_conc_input');
    var _tcpConc  = _tcpEl  ? parseInt(_tcpEl.value, 10)  : 5;
    var _realConc = _realEl ? parseInt(_realEl.value, 10) : 2;
    if (!(_tcpConc  >= 1 && _tcpConc  <= 20)) _tcpConc  = 5;
    if (!(_realConc >= 1 && _realConc <= 10)) _realConc = 2;

    var _qDelayEl = document.getElementById('ping_sample_delay_input');
    var _qDelay = _qDelayEl ? parseInt(_qDelayEl.value, 10) : 300;
    if (!(_qDelay >= 0 && _qDelay <= 5000)) _qDelay = 300;

    // Считаем, сколько карточек в каждой подписке — для расчёта процентов
    var bySub = {};
    cards.forEach(function(c) {
        var sid = _subIdOfCard(c);
        if (sid) {
            if (!bySub[sid]) bySub[sid] = { total: 0, done: 0 };
            bySub[sid].total++;
        }
    });
    Object.keys(bySub).forEach(function(sid) {
        bySub[sid].state = showPingProgress(sid, bySub[sid].total);
        var section = document.getElementById('sub-section-' + sid);
        if (section) section.classList.add('is-pinging');
    });
    if (cards.length) document.body.classList.add('is-pinging');

    var index = 0;
    var slots = pingType === 'tcp' ? _tcpConc : _realConc;
    var workers = [];
    for (var i = 0; i < slots; i++) {
        workers.push((async function() {
            while (index < cards.length && isPinging && queueCtrl === abortCtrl && !queueCtrl.signal.aborted) {
                var card = cards[index++];
                await runPing(card, queueCtrl.signal, pingType);
                var sid = _subIdOfCard(card);
                if (sid) incrementPingProgress(sid, bySub[sid].state);
                if (_qDelay > 0 && index < cards.length && isPinging) {
                    await new Promise(function(r){ setTimeout(r, _qDelay); });
                }
            }
        })());
    }
    await Promise.all(workers);

    Object.keys(bySub).forEach(function(sid) {
        finishPingProgress(sid, bySub[sid].state);
    });
    if (queueCtrl === abortCtrl) {
        isPinging = false;
        document.body.classList.remove('is-pinging');
        document.querySelectorAll('.sub-section.is-pinging').forEach(function(el) {
            el.classList.remove('is-pinging');
        });
    }
}

async function pingGroup(subId, pingType) {
    stopPing();
    var cards = Array.from(document.querySelectorAll('.sub-group-' + subId));
    clearPings(cards);
    isPinging = true;
    abortCtrl = new AbortController();
    await runQueue(cards, 2, pingType);
}

async function pingGroupFavs(subId, pingType) {
    stopPing();
    clearPings(Array.from(document.querySelectorAll('.sub-group-' + subId)));
    var favs = Array.from(document.querySelectorAll('.sub-group-' + subId + '[data-fav="1"]'));
    if (!favs.length) return;
    isPinging = true;
    abortCtrl = new AbortController();
    await runQueue(favs, 2, pingType);
}

async function pingAll(pingType) {
    stopPing();
    var cards = Array.from(document.querySelectorAll('.server-card'));
    clearPings(cards);
    isPinging = true;
    abortCtrl = new AbortController();
    await runQueue(cards, 2, pingType);
}

async function pingAllFavs(pingType) {
    stopPing();
    clearPings(Array.from(document.querySelectorAll('.server-card')));
    var favs = Array.from(document.querySelectorAll('.server-card[data-fav="1"]'));
    if (!favs.length) return;
    isPinging = true;
    abortCtrl = new AbortController();
    await runQueue(favs, 2, pingType);
}

async function connectServer(btn) {
    var card = btn.closest('.server-card');
    var orig = btn.innerText;
    btn.innerText = 'Подключение...';
    btn.disabled = true;
    showWaitModal('Подключение к серверу...', 'Применение конфигурации и прогрев туннеля');
    try {
        var fd = new URLSearchParams();
        fd.append('sid', card.dataset.sid);
        var res = await fetch('/select', { method: 'POST', body: fd });
        var payload = {};
        try { payload = await res.json(); } catch(e) {}
        if (res.ok) {
            document.querySelectorAll('.server-card').forEach(function(c) {
                c.classList.remove('active-card');
                c.dataset.active = '0';
                var s = c.querySelector('.action-slot');
                if (s) s.innerHTML = '<button type="button" onclick="connectServer(this)" class="btn-connect text-style-7">Подключить</button>';
            });
            card.classList.add('active-card');
            card.dataset.active = '1';
            card.parentNode.insertBefore(card, card.parentNode.firstChild);
            card.querySelector('.action-slot').innerHTML = '<div class="badge-connected text-style-7">Подключено</div>';
            var sec = card.closest('[id^="sub-section-"]');
            if (sec) {
                document.getElementById('active-sub-name').innerText = sec.dataset.subname || 'Подписка';
            }
            document.getElementById('active-srv-name').innerText = card.dataset.name;
            var dot = document.getElementById('active-status-dot');
            if (dot) {
                dot.classList.remove('disconnected');
                dot.classList.add('connected');
            }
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
            updateWaitModal('Прогрев туннеля...');
            var probeTarget = _testUrlFromDom();
            for (var wAttempt = 1; wAttempt <= 12; wAttempt++) {
                if (await probeUrl(probeTarget, 1500)) break;
                updateWaitModal('Прогрев туннеля... (' + wAttempt + '/12)');
                await new Promise(function(r) { setTimeout(r, 300); });
            }
            hideWaitModal();
            if (payload.warning) setTimeout(function() { alert(payload.warning); }, 100);
        } else {
            hideWaitModal();
            alert('Ошибка подключения: ' + (payload.error || 'проверьте ядро'));
            btn.innerText = orig;
            btn.disabled = false;
        }
    } catch(e) {
        hideWaitModal();
        alert('Сетевая ошибка: ' + e.message);
        btn.innerText = orig;
        btn.disabled = false;
    }
}

const favoriteBookmarkPath = 'M5 21V4Q5 2 7 2H17Q19 2 19 4V21L12 16.5Z';
function syncFavoriteButton(button, active) {
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Убрать из избранного' : 'Добавить в избранное';
    button.setAttribute('aria-label', button.title);
}

let favoriteErrorTimer;
function notifyFavoriteError() {
    let notice = document.getElementById('favorite_error');
    if (!notice) {
        notice = document.createElement('div');
        notice.id = 'favorite_error';
        notice.setAttribute('role', 'alert');
        document.body.appendChild(notice);
    }
    notice.textContent = 'Не удалось изменить избранное. Обнови список и попробуй снова.';
    clearTimeout(favoriteErrorTimer);
    favoriteErrorTimer = setTimeout(() => notice.remove(), 4500);
}

function applyFavorite(cards, active) {
    const sections = new Set();
    for (const card of cards) {
        card.dataset.fav = active ? '1' : '0';
        syncFavoriteButton(card.querySelector('.fav-btn'), active);
        const section = card.closest('.sub-section');
        if (section) sections.add(section);
    }
    for (const section of sections) {
        const msg = document.getElementById('no_favs_msg_' + section.id.split('-')[2]);
        if (section.classList.contains('collapsed') && msg) {
            msg.style.display = section.querySelector('.server-grid').querySelector('[data-fav="1"], [data-active="1"]') ? 'none' : 'block';
        }
    }
    browseServers();
}

async function toggleFav(btn, cardId) {
    const card = document.getElementById(cardId);
    if (!card || btn.disabled) return;
    const sid = card.dataset.sid;
    const cards = Array.from(document.querySelectorAll('.server-card')).filter(item => item.dataset.sid === sid);
    const previous = card.dataset.fav === '1';
    const desired = !previous;
    for (const item of cards) item.querySelector('.fav-btn').disabled = true;
    applyFavorite(cards, desired);
    try {
        const res = await fetch('/api/toggle_favorite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'sid=' + encodeURIComponent(sid) + '&favorite=' + (desired ? '1' : '0')
        });
        if (!res.ok) throw Error('Favorite update failed');
        const result = await res.json();
        if (typeof result.favorite !== 'boolean') throw Error('Invalid favorite state');
        document.getElementById('favorite_error')?.remove();
        if (result.favorite !== desired) applyFavorite(cards, result.favorite);
    } catch (e) {
        applyFavorite(cards, previous);
        notifyFavoriteError();
    } finally {
        for (const item of cards) item.querySelector('.fav-btn').disabled = false;
    }
}

function toggleSubCollapse(subId) {
    var sec = document.getElementById('sub-section-' + subId);
    var btn = document.getElementById('collapse_btn_' + subId);
    if (!sec || !btn) return;
    var isC = sec.classList.toggle('collapsed');
    renderSubscriptionToggle(sec, btn, isC);
    localStorage.setItem('sub_collapsed_' + subId, isC ? '1' : '0');
    var msg = document.getElementById('no_favs_msg_' + subId);
    if (msg) {
        msg.style.display = (isC && !sec.querySelectorAll('[data-fav="1"], [data-active="1"]').length) ? 'block' : 'none';
    }
}

function genNewHwid() {
    var el = document.getElementById('hwid_input');
    el.value = ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, function(c) {
        return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16);
    });
    el.dispatchEvent(new Event('input',{bubbles:true}));
}

var subColorsSaving = new Set();

function previewSubscriptionColor(subId, hex) {
    var row = document.getElementById('sub-row-' + subId);
    var section = document.getElementById('sub-section-' + subId);
    if (row) {
        var source = row.querySelector('input[type="color"]');
        if (source) source.value = hex;
        row.style.setProperty('--subscription-color', hex);
        row.style.background = hex + '10';
        row.style.borderColor = hex + '40';
        row.style.borderLeftColor = hex + '80';
    }
    if (section) {
        section.style.setProperty('--subscription-color', hex);
        section.style.background = hex + '10';
        section.style.borderColor = hex + '40';
        section.style.borderLeftColor = hex + '80';
        section.dataset.subcolor = hex;
    }
    var rows = Array.from(document.querySelectorAll('.sub-row'));
    var chip = document.querySelectorAll('.subs-name-chip')[rows.indexOf(row)];
    if (chip) {
        chip.style.setProperty('--subscription-color', hex);
        var dot = chip.querySelector('.subs-name-dot');
        if (dot) dot.style.background = hex;
    }
}

async function changeSubColor(subId, hex) {
    var row = document.getElementById('sub-row-' + subId);
    if (!row || subColorsSaving.has(subId)) return false;
    var source = row.querySelector('input[type="color"]');
    if (!source) return false;
    var previous = source.defaultValue;
    if (hex.toLowerCase() === previous.toLowerCase()) return true;
    subColorsSaving.add(subId);
    var controls = Array.from(row.querySelectorAll('.dice-btn,input[type="color"]'));
    controls.forEach(function (control) { control.disabled = true; });
    previewSubscriptionColor(subId, hex);
    try {
        var response = await fetch('/api/save_sub_color', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'sub_id=' + subId + '&color=' + encodeURIComponent(hex)
        });
        if (!response.ok) throw new Error('Не удалось сохранить цвет');
        var result = await response.json();
        if (result.ok === false) throw new Error(result.error || 'Не удалось сохранить цвет');
        source.defaultValue = hex;
        return true;
    } catch (error) {
        previewSubscriptionColor(subId, previous);
        alert(error.message || 'Не удалось сохранить цвет');
        return false;
    } finally {
        subColorsSaving.delete(subId);
        controls.forEach(function (control) { control.disabled = false; });
    }
}

function randomSubColor(subId) {
    var pal = ["#2b8a3e", "#1971c2", "#d9480f", "#862e9c", "#0c8599", "#e67700", "#495057"];
    var inp = document.querySelector('input[name="sub_color_' + subId + '"]');
    var choices=pal.filter(function(color){return !inp || color.toLowerCase() !== inp.value.toLowerCase();});
    var hex = choices[Math.floor(Math.random() * choices.length)];

    changeSubColor(subId, hex);
}

var xrayVersionsLoading = false;
async function loadXrayVersions(force) {
    if (xrayVersionsLoading) return;
    var s = document.getElementById('xray_installed_badge');
    var sel = document.getElementById('xray_version_select');
    if (!s || !sel) return;
    xrayVersionsLoading = true;
    var infoRevision=window.optiraySettingsInfoRevision||0;
    var previousVersion = sel.value;
    s.innerText = 'Опрос...';
    try {
        var response = await fetch('/api/xray_info' + (force ? '?refresh=1' : ''), {cache:'no-store'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var res = await response.json();
        setXraySubscriptionAvailability(res.installed);
        s.innerText = res.installed ? ('Установлено v' + res.version) : 'Не установлено';
        s.className = 'badge-ver ' + (res.installed ? 'installed' : 'missing');
        sel.innerHTML = '';
        res.available.sort(function(a,b){var av=a.version.split(/[.+-]/).map(Number),bv=b.version.split(/[.+-]/).map(Number);for(var n=0;n<3;n++){var difference=(bv[n]||0)-(av[n]||0);if(difference)return difference;}return Number(a.is_pre)-Number(b.is_pre);});
        res.available.forEach(function(i, idx) {
            var o = document.createElement('option');
            o.value = i.version;
            o.textContent = 'v' + i.version + (i.is_stable ? ' (Стабильная)' : (i.is_pre ? ' (Pre)' : ' (Rel)')) + (idx === 0 && res.versions_source !== 'cache' ? ' [New]' : '');
            
            sel.appendChild(o);
        });
        if (sel.options.length) sel.selectedIndex = 0;
        var notice = document.getElementById('xray_versions_notice');
        if (notice) setSettingsInfo(notice,res.versions_error || '',infoRevision);
        if (!res.available.length) {
            var empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Версии недоступны'; empty.disabled = true; sel.appendChild(empty);
        }
    } catch(e) {
        s.innerText = 'Статус недоступен';
        var notice = document.getElementById('xray_versions_notice');
        if (notice) setSettingsInfo(notice,'Не удалось загрузить список версий. Повторите позже.',infoRevision);
    } finally { xrayVersionsLoading = false;if(window.refreshCoreUpdateBadges)window.refreshCoreUpdateBadges(); }
}

async function installXrayVersion(btn) {
    var sel = document.getElementById('xray_version_select');
    var v = sel ? sel.value : '';
    if (!v) return;
    var orig = btn.innerText;
    btn.innerText = 'Установка...';
    btn.disabled = true;
    try {
        var res = await (await fetch('/api/xray_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'action=install&version=' + encodeURIComponent(v)
        })).json();
        alert(res.message);
        await loadXrayVersions();
    } catch(e) { alert('Ошибка: ' + e.message); }
    finally { btn.innerText = orig; btn.disabled = false; }
}

async function uninstallXray(btn) {
    if (!confirm('Удалить ядро Xray?')) return;
    var orig = btn.innerText;
    btn.innerText = 'Удаление...';
    btn.disabled = true;
    try {
        var res = await (await fetch('/api/xray_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'action=uninstall'
        })).json();
        alert(res.message);
        await loadXrayVersions();
    } catch(e) {}
    finally { btn.innerText = orig; btn.disabled = false; }
}

var hysteriaVersionsLoading=false;
async function checkHysteria(force) {
    if (hysteriaVersionsLoading) return;
    var s = document.getElementById('hysteria_installed_badge');
    var sel = document.getElementById('hysteria_version_select');
    if (!s || !sel) return;
    hysteriaVersionsLoading = true;
    var infoRevision=window.optiraySettingsInfoRevision||0;
    var previousVersion = sel.value;
    s.innerText = 'Опрос...';
    try {
        var response = await fetch('/api/hysteria_info' + (force ? '?refresh=1' : ''), {cache:'no-store'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var res = await response.json();
        s.innerText = res.installed ? ('Установлено v' + res.version) : 'Не установлено';
        s.className = 'badge-ver ' + (res.installed ? 'installed' : 'missing');
        sel.innerHTML = '';
        res.available.sort(function(a,b){var av=a.version.split(/[.+-]/).map(Number),bv=b.version.split(/[.+-]/).map(Number);for(var n=0;n<3;n++){var difference=(bv[n]||0)-(av[n]||0);if(difference)return difference;}return Number(a.is_pre)-Number(b.is_pre);});
        res.available.forEach(function(i, idx) {
            var o = document.createElement('option');
            o.value = i.version;
            o.textContent = 'v' + i.version + (i.is_stable ? ' (Стабильная)' : (i.is_pre ? ' (Pre)' : ' (Rel)')) + (idx === 0 && res.versions_source !== 'cache' ? ' [New]' : '');
            
            sel.appendChild(o);
        });
        if (sel.options.length) sel.selectedIndex = 0;
        var notice = document.getElementById('hysteria_versions_notice');
        if (notice) setSettingsInfo(notice,res.versions_error || '',infoRevision);
        if (!res.available.length) {
            var empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Версии недоступны'; empty.disabled = true; sel.appendChild(empty);
        }
    } catch(e) {
        s.innerText = 'Статус недоступен';
        var notice = document.getElementById('hysteria_versions_notice');
        if (notice) setSettingsInfo(notice,'Не удалось загрузить список версий. Повторите позже.',infoRevision);
    } finally { hysteriaVersionsLoading = false;if(window.refreshCoreUpdateBadges)window.refreshCoreUpdateBadges(); }
}

async function installHysteria(btn) {
    var selected=document.getElementById('hysteria_version_select');
    var version=selected?selected.value:'';if(!version)return;
    var orig = btn.innerText; btn.innerText = 'Установка...'; btn.disabled = true;
    try {
        var res = await (await fetch('/api/hysteria_action', {method:'POST',
            headers:{'Content-Type':'application/x-www-form-urlencoded'},
            body:'action=install&version='+encodeURIComponent(version)})).json();
        alert(res.message); await checkHysteria();
    } catch(e) { alert('Ошибка: ' + e.message); }
    finally { btn.innerText = orig; btn.disabled = false; }
}
async function uninstallHysteria(btn) {
    if (!confirm('Удалить ядро Hysteria?')) return;
    var orig = btn.innerText; btn.innerText = 'Удаление...'; btn.disabled = true;
    try {
        var res = await (await fetch('/api/hysteria_action', {method:'POST',
            headers:{'Content-Type':'application/x-www-form-urlencoded'},
            body:'action=uninstall'})).json();
        alert(res.message); await checkHysteria();
    } catch(e) {}
    finally { btn.innerText = orig; btn.disabled = false; }
}

async function autoSelectSub(subId, btn) {
    var orig = btn.innerText;
    btn.innerText = 'Подключение...';
    btn.disabled = true;
    showWaitModal('Автовыбор сервера...', 'Замер задержек и подключение');
    try {
        var fd = new URLSearchParams();
        fd.append('sub_id', subId);
        var res = await fetch('/api/auto_select', { method: 'POST', body: fd });
        var payload = {};
        try { payload = await res.json(); } catch(e) {}
        if (res.ok) {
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
            updateWaitModal('Прогрев туннеля...');
            var probeTarget2 = _testUrlFromDom();
            for (var wAttempt = 1; wAttempt <= 12; wAttempt++) {
                if (await probeUrl(probeTarget2, 1500)) break;
                updateWaitModal('Прогрев туннеля... (' + wAttempt + '/12)');
                await new Promise(function(r) { setTimeout(r, 300); });
            }
            hideWaitModal();
            if (payload.warning) {
                /* тихо, без alert: сервер уже подключён */
                if (window.console) console.log('optiray:', payload.name, '-', payload.warning);
            }
            window.location.reload();
        } else {
            hideWaitModal();
            alert('Ошибка автовыбора: ' + (payload.error || 'не удалось'));
            btn.innerText = orig;
            btn.disabled = false;
        }
    } catch(e) {
        hideWaitModal();
        alert('Сетевая ошибка: ' + e.message);
        btn.innerText = orig;
        btn.disabled = false;
    }
}

function openSettingsModal() {
    selectSettingsTab("connection");
    document.getElementById('settings_modal').style.display = 'flex';
    window.optiraySettingsReturnFocus = document.activeElement;
    var selected = document.querySelector("#settings_modal [aria-current=page]");
    if (selected) selected.focus();
}

function closeSettingsModal() { document.getElementById('settings_modal').style.display = 'none'; if (window.optiraySettingsReturnFocus) window.optiraySettingsReturnFocus.focus(); }
function backupDownloadFilename(response, fallback) {
    var disposition = response.headers.get('Content-Disposition') || '';
    var encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (encoded) {
        try { return decodeURIComponent(encoded[1].trim()); } catch (e) {}
    }
    var plain = disposition.match(/filename="?([^"\n;]+)"?/i);
    return (plain && plain[1]) || fallback;
}

function downloadBackup() {
    var optirout = document.querySelector('input[name="backup_include_optirout"]');
    var xray = document.querySelector('input[name="backup_include_xray"]');
    window.location.href = '/api/backup?optirout=' + (optirout && optirout.checked ? '1' : '0') +
        '&xray=' + (xray && xray.checked ? '1' : '0');
}

var optirayRestoreBusy = false;
async function restoreBackupFromFile(inp) {
    if (optirayRestoreBusy || !inp.files || !inp.files[0]) return;
    var file=inp.files[0];
    optirayRestoreBusy=true;
    inp.disabled=true;
    showMaintenanceWait('restore','Восстановление OptiRay','Чтение резервной копии…');
    var elapsed=0;
    var timer=null;
    try {
        var payload=JSON.parse(await file.text());
        updateWaitModal('Сохранение настроек и применение конфигурации на роутере…');
        timer=setInterval(function(){
            elapsed++;
            updateWaitModal('Восстановление на роутере… '+elapsed+' с. Дождитесь завершения.');
        },1000);
        var response=await fetch('/api/restore', {
            method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
        });
        var result=await response.json();
        if(!response.ok || result.ok===false)throw new Error(result.error || 'Не удалось восстановить копию');
        clearInterval(timer);timer=null;
        updateWaitModal('Восстановление завершено. Обновление страницы…');
        clearAllPingCache();
        window.location.reload();
    } catch(error) {
        hideWaitModal();
        alert('Ошибка восстановления: '+error.message);
    } finally {
        if(timer)clearInterval(timer);
        inp.disabled=false;inp.value='';optirayRestoreBusy=false;
    }
}
async function resetToDefaults() {
    var msg = 'ВНИМАНИЕ!\n\n' +
              'Это действие сбросит ВСЁ:\n' +
              '• Все подписки и серверы\n' +
              '• Избранное\n' +
              '• Активное подключение\n' +
              '• Настройки HWID, прокси, PING\n' +
              '• Правила маршрутизации Xray и OptiRout\n' +
              '• Удалит конфиг Xray\n\n' +
              'Отменить это невозможно!\n\n' +
              'Продолжить?';
    if (!confirm(msg)) return;
    if (!confirm('Последнее подтверждение. Точно сбросить ВСЁ?')) return;
    if(optirayRestoreBusy)return;
    optirayRestoreBusy=true;
    showMaintenanceWait('reset','Сброс OptiRay','Возврат настроек к исходным значениям…');
    var resetSeconds=0;
    var resetTimer=setInterval(function(){updateWaitModal('Сброс на роутере… '+(++resetSeconds)+' с. Дождитесь завершения.');},1000);
    try {
        var res = await fetch('/api/reset_defaults', { method: 'POST' });
        var result = await res.json();
        if (!res.ok || !result.ok) throw new Error(result.error || ('HTTP ' + res.status));
        clearAllPingCache(); localStorage.clear(); window.location.reload();
    } catch(e) { hideWaitModal(); alert('Ошибка сброса настроек: ' + e.message); } finally { clearInterval(resetTimer); optirayRestoreBusy=false; }
}

function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ==== Routing: кнопка в шапке + отдельное модальное окно ==== */
function handleRoutingClick(btn) {
    if (!btn) return;
    var engine = btn.getAttribute('data-routing-engine') || 'xray';
    if (engine === 'optirout') {
        openMtModal();
        return;
    }
    var isExt = btn.getAttribute('data-routing-external') === '1';
    var url = btn.getAttribute('data-routing-url') || '';
    if (isExt && /^https?:\/\//i.test(url)) {
        try { window.open(url, '_blank', 'noopener'); } catch (e) {}
    } else {
        openRoutingModal();
    }
}

function openRoutingModal() {
    var m = document.getElementById('routing_modal');
    if (!m) return;
    m.style.display = 'flex';
    if (typeof window._optirayRoutingKick === 'function') {
        try { window._optirayRoutingKick(); } catch (e) {}
    }
}


