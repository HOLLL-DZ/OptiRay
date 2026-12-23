/* ==== OptiRout: модалка редактирования config.json ==== */
var MT_STATE = { config: null, interfaces: [], _dirty: false };

/* dirty — теперь property с getter/setter.
   Любая запись `MT_STATE.dirty = ...` автоматически обновляет
   визуальное состояние кнопки «Сохранить» (dim / active). */
Object.defineProperty(MT_STATE, 'dirty', {
    get: function() { return this._dirty; },
    set: function(v) {
        if(this.config){
            try{_mtCollectFromUi(true);}catch(error){}
            var current=routingConfigSignature('optirout',this.config);
            if(!v)this._savedSignature=current;
            this._dirty=this._savedSignature==null?!!v:current!==this._savedSignature;
        }else{this._savedSignature=null;this._dirty=false;}
        if (typeof _mtSetSaveDirty === 'function') _mtSetSaveDirty(this._dirty);
    }
});

var MT_UI = { collapsed: {} };

/* Переключает визуальное состояние кнопки «Сохранить».
   isDirty=false → приглушённая (нечего сохранять)
   isDirty=true  → активная (есть изменения) */
function _mtSetSaveDirty(isDirty) {
    var modal=document.getElementById('mt_modal');if(modal&&modal.dataset.ruleEngine==='xray')return;
    var notice = document.getElementById('mt_dirty_notice');
    if (notice) notice.textContent = isDirty ? 'Есть несохранённые изменения' : '';
    var btn = document.getElementById('mt_save_btn');
    if (!btn) return;
    btn.disabled=!isDirty;btn.setAttribute('aria-disabled',String(!isDirty));
    if (isDirty) {
        btn.classList.remove('mt-save-idle');
    } else {
        btn.classList.add('mt-save-idle');
    }
}

function _mtEsc(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Генерирует ID в формате OptiRout: ровно 8 hex-символов.
   Другие форматы ломают парсер OptiRout и приводят к потере групп. */
var OPTIRAY_COLOR_PALETTE = [
    { name: 'Коралл', color: '#D46A72' },
    { name: 'Терракота', color: '#B86F59' },
    { name: 'Абрикос', color: '#DB9756' },
    { name: 'Персик', color: '#E8B18F' },
    { name: 'Песок', color: '#B8A178' },
    { name: 'Мёд', color: '#C4A34E' },
    { name: 'Олива', color: '#919C59' },
    { name: 'Лайм', color: '#83B653' },
    { name: 'Шалфей', color: '#8BAE89' },
    { name: 'Мята', color: '#58B59A' },
    { name: 'Нефрит', color: '#358F83' },
    { name: 'Бирюза', color: '#4FA8BE' },
    { name: 'Лёд', color: '#82B8D5' },
    { name: 'Лазурь', color: '#598FCB' },
    { name: 'Индиго', color: '#596AB3' },
    { name: 'Лаванда', color: '#8580CC' },
    { name: 'Ирис', color: '#9B61B4' },
    { name: 'Сирень', color: '#B47BBE' },
    { name: 'Малина', color: '#C96799' },
    { name: 'Пыльная роза', color: '#B98690' }
];

function randomRoutingGroupColor() {
    return OPTIRAY_COLOR_PALETTE[Math.floor(Math.random() * OPTIRAY_COLOR_PALETTE.length)].color;
}

function _mtNewId() {
    var b = new Uint8Array(4);
    (window.crypto || window.msCrypto).getRandomValues(b);
    var s = '';
    for (var i = 0; i < b.length; i++) {
        var h = b[i].toString(16);
        s += (h.length === 1 ? '0' + h : h);
    }
    return s;
}

/* Совместимость: интерфейс может быть строкой (старый формат)
   или {name, desc} (новый). Обе формы поддерживаются. */
function _mtIfaceName(item) {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object' && item.name) return String(item.name);
    return '';
}
function _mtIfaceDesc(item) {
    if (item && typeof item === 'object' && item.desc) return String(item.desc);
    return '';
}
function _mtIfaceLabel(item) {
    var n = _mtIfaceName(item);
    var d = _mtIfaceDesc(item);
    return d ? (n + ' \u2014 ' + d) : n;
}

function _mtSetStatus(text, kind) {
    var el = document.getElementById('mt_status_bar');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'mt-status' + (kind ? ' ' + kind : '');
}

/* Показать/скрыть кнопку «Бэкапы» в шапке mt_modal.
   Управляется значением window.OPTIRAY_OPTIROUT_SAVE_BACKUPS,
   которое прошивается из settings.optirout_save_backups при рендере страницы. */
function _mtToggleBackupBtn() {
    var btn = document.querySelector('#mt_modal .rt-import-export-btn.mt-io-backup');
    var enabled = (typeof window.OPTIRAY_OPTIROUT_SAVE_BACKUPS === 'undefined')
        ? false
        : !!window.OPTIRAY_OPTIROUT_SAVE_BACKUPS;
    if (btn) {
        btn.dataset.backupVisible = String(enabled);
        if (enabled) btn.style.removeProperty('display');
        else btn.style.setProperty('display', 'none', 'important');
    }
    var toggle = document.getElementById('mt_backup_enabled');
    if (toggle) toggle.checked = enabled;
}

async function mtSetBackupEnabled(toggle) {
    var previous = !!window.OPTIRAY_OPTIROUT_SAVE_BACKUPS;
    toggle.disabled = true;
    try {
        var response = await fetch('/api/optirout_backup_settings', {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({enabled:toggle.checked})
        });
        var result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || 'Не удалось сохранить настройку');
        window.OPTIRAY_OPTIROUT_SAVE_BACKUPS = result.enabled;
        _mtToggleBackupBtn();
    } catch (error) {
        toggle.checked = previous;
        alert('Не удалось сохранить настройку бэкапов: ' + error.message);
    } finally {
        toggle.disabled = false;
    }
}

async function openMtModal() {
    document.querySelectorAll('#mt_modal .mt-io-backup').forEach(function(btn){btn.dataset.backupVisible='false';});
    var m = document.getElementById('mt_modal');
    if (!m) return;
    m.style.display = 'flex';
    _mtSetStatus('Загрузка конфига...', '');
    MT_STATE.config = null;
    MT_STATE.dirty = false;
    try {
        var r1 = await fetch('/api/optirout_config', {cache:'no-store'});
        var d1 = await r1.json();
        if (!d1.ok) {
            _mtSetStatus('Ошибка: ' + (d1.error || 'unknown'), 'err');
            return;
        }
        MT_STATE.config = d1.config;
        window.OPTIRAY_OPTIROUT_SAVE_BACKUPS = d1.save_backups === true;
        _mtToggleBackupBtn();
 var power=document.getElementById("mt_enabled");if(power)power.checked=MT_STATE.config.enabled!==false;
        var r2 = await fetch('/api/optirout_interfaces');
        var d2 = await r2.json();
        MT_STATE.interfaces = (d2 && d2.interfaces) || [];

        /* При каждом открытии модалки — все группы свёрнуты.
           Состояние хранится только в UI (MT_UI.collapsed) и не пишется в YAML. */
        MT_UI.collapsed = {};
        var _grps = MT_STATE.config.groups || [];
        for (var _gi = 0; _gi < _grps.length; _gi++) {
            if (_grps[_gi] && _grps[_gi].id) MT_UI.collapsed[_grps[_gi].id] = true;
        }

        /* Глобальный интерфейс: из localStorage или первый доступный */
        try {
            var _savedIface = localStorage.getItem('optiray_mt_global_iface') || '';
            if (_savedIface) MT_UI.globalIface = _savedIface;
        } catch(e) {}
        if (!MT_UI.globalIface) {
            for (var _ii = 0; _ii < MT_STATE.interfaces.length; _ii++) {
                var _n = _mtIfaceName(MT_STATE.interfaces[_ii]);
                if (_n) { MT_UI.globalIface = _n; break; }
            }
        }

        mtRenderGlobal();
        mtRenderGroups();
        if (typeof mtFilterGroups === 'function') mtFilterGroups();
        var _mtRoot = m.querySelector('.mt-root');
        if (_mtRoot) _mtRoot.scrollTop = 0;
        MT_STATE.dirty = false;   /* триггерит setter → кнопка «Сохранить» dim */
        _mtSetStatus('Конфиг загружен. ' + ruCount((MT_STATE.config.groups || []).length, 'группа', 'группы', 'групп'), 'ok');

        /* Скрыть кнопку «Бэкапы» если сохранение бэкапов отключено */
        _mtToggleBackupBtn();
    } catch (e) {
        _mtSetStatus('Сеть: ' + e.message, 'err');
    }
}

function closeMtModal() {
    if (MT_STATE.dirty && !confirm('Закрыть без сохранения изменений?')) return;
    var m = document.getElementById('mt_modal');
    if (m) m.style.display = 'none';
    MT_STATE.config = null;
    MT_STATE.interfaces = [];
    MT_STATE.dirty = false;
}

function mtRenderGlobal() {
    var cfg = MT_STATE.config || {};
    var app = cfg.app || {};
    var sa = document.getElementById('mt_show_all');
    if (sa) sa.checked = !!app.showAllInterfaces;
    var dp = document.getElementById('mt_dns_port');
    if (dp) dp.value = (app.dnsProxy && app.dnsProxy.host && app.dnsProxy.host.port) || 3553;
    var wp = document.getElementById('mt_web_port');
    if (wp) wp.value = (app.httpWeb && app.httpWeb.host && app.httpWeb.host.port) || 8080;
    var ll = document.getElementById('mt_loglevel');
    if (ll) ll.value = app.logLevel || 'info';
}

function isLocalSegmentInterface(name) {
    return /^br[0-9]+$/.test(name);
}

function _mtIfaceOptions(current) {
    var html = '';
    var seen = {blackhole:1};
    for (var i = 0; i < MT_STATE.interfaces.length; i++) {
        var item = MT_STATE.interfaces[i];
        var n = _mtIfaceName(item);
        if (!n || isLocalSegmentInterface(n)) continue;
        seen[n] = 1;
        var d = _mtIfaceDesc(item) || '';
        var label = d ? (n + ' \u2014 ' + d) : n;
        html += '<option value="' + _mtEsc(n) + '" data-name="' + _mtEsc(n) + '" data-desc="' + _mtEsc(d) + '"' + (n === current ? ' selected' : '') + '>' + _mtEsc(label) + '</option>';
    }
    if (current && !seen[current]) {
        html = '<option value="' + _mtEsc(current) + '" data-name="' + _mtEsc(current) + '" data-desc="" selected' + (isLocalSegmentInterface(current) ? ' hidden' : '') + '>' + _mtEsc(current) + '</option>' + html;
    }
    return html;
}

function _mtIfacePickerHtml(current, gid) {
    var curName = current || 'blackhole';
    var curDesc = '';
    for (var i = 0; i < MT_STATE.interfaces.length; i++) {
        var item = MT_STATE.interfaces[i];
        if (_mtIfaceName(item) === curName) {
            curDesc = _mtIfaceDesc(item) || '';
            break;
        }
    }
    var displayName = curName === 'blackhole' ? 'Блокировать' : curName;
    var descStyle = curDesc ? '' : 'display:none;';
    return '<div class="mt-iface-picker" data-gid="' + _mtEsc(gid) + '">'
        + '<select class="mt-group-iface" title="Интерфейс" tabindex="-1" aria-hidden="true">'
        + '<option value="blackhole" data-name="Блокировать" data-desc=""' + (curName === 'blackhole' ? ' selected' : '') + '>Блокировать</option>'
        + _mtIfaceOptions(curName)
        + '</select>'
        + '<button type="button" class="mt-iface-display" aria-label="Выбрать интерфейс группы" aria-haspopup="menu" aria-expanded="false">'
        + '<div class="mt-iface-name">' + _mtEsc(displayName) + '</div>'
        + '<div class="mt-iface-desc" style="' + descStyle + '">' + _mtEsc(curDesc) + '</div>'
        + '</button>'
        + '</div>';
}

var OPTIRAY_ROUTING_ICONS = {
    drag: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/></svg>',
    delete: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"/></svg>',
    bulk: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h12M8 10h12M8 15h5M4 5h.01M4 10h.01M4 15h.01M18 14v8m-4-4h8"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
    toggle: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>'
};

function _mtRuleHtml(gid, r) {
    var off = (r.enable === false) ? ' mt-rule-off' : '';
    var labels = {namespace: 'Domain', wildcard: 'Domain wildcard', subnet: 'IP, CIDR'};
    var typeOpts = Object.keys(labels).map(function(t) {
        return '<option value="' + t + '"' + (t === r.type ? ' selected' : '') + '>' + labels[t] + '</option>';
    }).join('');
    return '<div class="mt-rule' + off + '" data-cat="mt" data-gid="' + _mtEsc(gid) + '" data-rid="' + _mtEsc(r.id) + '">'
        + '<span class="mt-rule-drag" title="Перетащить"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/></svg></span>'
        + '<label class="rt-check" title="Включить"><input type="checkbox" class="mt-rule-enable"' + (r.enable !== false ? ' checked' : '') + '></label>'
        + '<input type="text" class="mt-rule-input" value="' + _mtEsc(r.rule || '') + '" placeholder="example.com / 1.2.3.0/24">'
        + '<div class="mt-rule-controls" role="group" aria-label="Тип и удаление правила">'
        + '<select class="mt-rule-type">' + typeOpts + '</select>'
        + '<button type="button" class="rt-icon-btn rt-rule-del" title="Удалить">' + OPTIRAY_ROUTING_ICONS.delete + '</button>'
        + '</div>'
        + '</div>';
}

function _mtGroupRulesHtml(g) {
    var rulesHtml = '';
    var rs = g.rules || [];
    var geo = g.geo_source;
    if (geo) {
        rulesHtml = '<div class="mt-geo-preview"><strong>' + _mtEsc(geo) + '</strong>'
            + '<div class="mt-geo-tools"><button type="button" onclick="syncRoutingGeoGroups()">Обновить из базы</button>'
            + '<button type="button" onclick="detachRoutingGeoGroup(&quot;' + _mtEsc(g.id) + '&quot;)">Сделать обычной группой</button>'
            + (g.geo_notice ? '<button type="button" onclick="replaceRoutingGeoGroup(&quot;' + _mtEsc(g.id) + '&quot;)">Загрузить доступные правила</button>' : '')
            + '</div><ul>'
            + rs.map(function(r){return '<li data-geo-rule-key="' + _mtEsc(String(r.type || 'namespace').toLowerCase() + ':' + String(r.rule).trim().toLowerCase().replace(/\.+$/, '')) + '">' + _mtEsc(r.rule) + '</li>';}).join('')
            + '</ul></div>';
    }
    if (!rs.length) rs = [{id: _mtNewId(), type: 'namespace', rule: '', enable: true}];
    if (!geo) for (var i = 0; i < rs.length; i++) rulesHtml += _mtRuleHtml(g.id, rs[i]);
    return rulesHtml;
}

function _mtEnsureGroupRules(card) {
    if (!card || card.dataset.rulesDeferred !== '1') return;
    var group = (MT_STATE.config?.groups || []).find(function(g) { return g.id === card.dataset.gid; });
    if (!group) return;
    var rules = card.querySelector('.mt-rules');
    rules.innerHTML = _mtGroupRulesHtml(group);
    delete card.dataset.rulesDeferred;
    if (window.optirayEnhanceSelect) rules.querySelectorAll('select.mt-rule-type').forEach(window.optirayEnhanceSelect);
    if (window.__mtScanRuleTypes) window.__mtScanRuleTypes(card);
    if (window.__mtScheduleDups) window.__mtScheduleDups();
}

function _mtGroupHtml(g) {
    var isCollapsed = !!(MT_UI && MT_UI.collapsed && MT_UI.collapsed[g.id]);
    var collapsed = isCollapsed ? ' collapsed' : '';
    var off = (g.enable === false) ? ' mt-group-off' : '';
    var geo = g.geo_source;
    var rulesHtml = isCollapsed ? '' : _mtGroupRulesHtml(g);
    return '<div class="mt-group-card' + collapsed + off + '" style="--rule-group-color:' + (/^#[0-9a-f]{6}$/i.test(g.color || '') ? g.color : '#888888') + '" data-gid="' + _mtEsc(g.id) + '"' + (isCollapsed ? ' data-rules-deferred="1"' : '') + '>'
        + '<div class="mt-group-head">'
        +   '<span class="mt-group-drag" title="Перетащить"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/></svg></span>'
        +   '<label class="rt-check" title="Включить группу"><input type="checkbox" class="mt-group-enable"' + (g.enable !== false ? ' checked' : '') + '></label>'
        +   '<span aria-hidden="true"></span><input type="color" class="mt-group-color" value="' + _mtEsc(g.color || '#888888') + '" title="Цвет"' + (geo ? ' disabled' : '') + '>'
        +   '<input type="text" class="mt-group-name" value="' + _mtEsc(g.geo_source || g.name || '') + '" placeholder="Имя группы"' + (geo ? ' readonly tabindex="-1" title="Группа из геобазы"' : '') + '>'
        +   '<div class="mt-group-controls" role="group" aria-label="Интерфейс и действия группы">'
        +   _mtIfacePickerHtml(g.interface || '', g.id)
        +   '<div class="mt-group-actions">' + (geo ? '' : '<button type="button" class="rt-icon-btn mt-add-rule" title="Добавить правило" aria-label="Добавить правило"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>'
        +   '<button type="button" class="rt-icon-btn mt-group-bulk" title="Добавить правила списком">' + OPTIRAY_ROUTING_ICONS.bulk + '</button>'
        +   '<button type="button" class="rt-icon-btn mt-group-copy" title="Копировать группу в буфер">' + OPTIRAY_ROUTING_ICONS.copy + '</button>')
        +   '<button type="button" class="rt-icon-btn rt-group-del" title="Удалить группу">' + OPTIRAY_ROUTING_ICONS.delete + '</button>'
        +   '</div>'
        +   '</div>'
        +   '<button type="button" class="rt-icon-btn mt-group-toggle" title="Свернуть/Развернуть">'
        +       OPTIRAY_ROUTING_ICONS.toggle
        +   '</button>'
        + '</div>'
        + (g.geo_notice ? '<div class="mt-geo-notice" role="status">' + _mtEsc(g.geo_notice) + '</div>' : '')
        + '<div class="mt-group-body">'
        +   '<div class="mt-rules">' + rulesHtml + '</div>'
        
        + '</div>'
        + '</div>';
}

function mtRenderGroups() {
 mtUpdatePowerUi();
    var cont = document.getElementById('mt_groups_container');
    if (!cont) return;
    var cfg = MT_STATE.config || {};
    var groups = cfg.groups || [];
    if (!groups.length) {
        cont.innerHTML = '<div style="text-align:center;color:var(--text-2);padding:20px;font-size:var(--text-size);">Групп нет. Нажмите «+ Добавить группу».</div>';
        if (window.__mtScheduleDups) window.__mtScheduleDups();
        return;
    }
    var html = '';
    var failed = 0;
    for (var i = 0; i < groups.length; i++) {
        try {
            html += _mtGroupHtml(groups[i]);
        } catch (e) {
            failed++;
            if (window.console && console.error) {
                console.error('mtRenderGroups: group failed', i, groups[i], e);
            }
            html += '<div class="mt-group-card"><div class="mt-group-head" style="padding:8px;">'
                + '<span style="color:var(--btn-danger-text);font-size:var(--text-size);">⚠ Ошибка рендера группы #' + i + ': '
                + _mtEsc(e.message || e) + '</span></div></div>';
        }
    }
    cont.innerHTML = html;
    mtFilterGroups();
    if (window.__mtScanRuleTypes) window.__mtScanRuleTypes();
    if (window.__mtScheduleDups) window.__mtScheduleDups();
    if (failed > 0) {
        _mtSetStatus('Внимание: ' + failed + ' групп(ы) не отрендерились. Не сохраняйте до исправления!', 'err');
    }
}

function _mtCollectFromUi(silent) {
    var cfg = MT_STATE.config;
    if (!cfg) return true;

    // global
    var app = cfg.app || (cfg.app = {});
    app.showAllInterfaces = !!(document.getElementById('mt_show_all') || {}).checked;
    var dns = app.dnsProxy || (app.dnsProxy = {});
    var dnsHost = dns.host || (dns.host = {});
    dnsHost.port = parseInt((document.getElementById('mt_dns_port') || {}).value, 10) || 3553;
    var web = app.httpWeb || (app.httpWeb = {});
    var webHost = web.host || (web.host = {});
    webHost.port = parseInt((document.getElementById('mt_web_port') || {}).value, 10) || 8080;
    app.logLevel = (document.getElementById('mt_loglevel') || {}).value || 'info';

    // groups — защита от потери
    var cont = document.getElementById('mt_groups_container');
    if (!cont) return true;

    var cardsInDom = cont.querySelectorAll('.mt-group-card').length;
    var groupsInCfg = (cfg.groups || []).length;

    // Считаем "сломанные" карточки — те, что отрендерились с ошибкой
    var brokenCards = 0;
    cont.querySelectorAll('.mt-group-card').forEach(function(c) {
        if (!c.getAttribute('data-gid')) brokenCards++;
    });

    if (brokenCards > 0) {
        if (!silent) {
            _mtSetStatus('⚠ Есть ' + brokenCards + ' сломанных групп — сохранение отменено', 'err');
        }
        return false;
    }
    if (cardsInDom !== groupsInCfg) {
        if (!silent) {
            _mtSetStatus('⚠ Расхождение: DOM ' + cardsInDom + ' vs данные ' + groupsInCfg + ' — сохранение отменено', 'err');
        }
        return false;
    }

    var newGroups = [];
    cont.querySelectorAll('.mt-group-card').forEach(function(card) {
        var gid = card.getAttribute('data-gid');
        var g = null;
        for (var i = 0; i < (cfg.groups || []).length; i++) {
            if (cfg.groups[i].id === gid) { g = cfg.groups[i]; break; }
        }
        if (!g) g = { id: gid, name: '', color: '#888888', interface: '', enable: true, rules: [] };
        g.name = g.geo_source || (card.querySelector('.mt-group-name') || {}).value || '';
        g.color = (card.querySelector('.mt-group-color') || {}).value || '#888888';
        g.interface = (card.querySelector('.mt-group-iface') || {}).value || '';
        g.enable = !!(card.querySelector('.mt-group-enable') || {}).checked;
        // collapsed НЕ пишем в config (иначе OptiRout не загрузит файл) —
        // держим только в UI-состоянии MT_UI.collapsed
        if (MT_UI && MT_UI.collapsed) {
            MT_UI.collapsed[gid] = card.classList.contains('collapsed');
        }
        if (g.geo_source || card.dataset.rulesDeferred === '1') { newGroups.push(g); return; }
        var newRules = [];
        card.querySelectorAll('.mt-rule').forEach(function(rEl) {
            var rid = rEl.getAttribute('data-rid');
            var r = { id: rid, name: '', type: 'namespace', rule: '', enable: true };
            for (var j = 0; j < (g.rules || []).length; j++) {
                if (g.rules[j].id === rid) {
                    r.name = g.rules[j].name || '';
                    break;
                }
            }
            r.type = (rEl.querySelector('.mt-rule-type') || {}).value || 'namespace';
            r.rule = (rEl.querySelector('.mt-rule-input') || {}).value || '';
            r.enable = !!(rEl.querySelector('.mt-rule-enable') || {}).checked;
            if (r.rule.trim()) newRules.push(r);
        });
        g.rules = newRules.length ? newRules : [{ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true }];
        newGroups.push(g);
    });
    cfg.groups = newGroups;
    return true;
}

window.mtAddGroup = function() {
    _mtCollectFromUi();
    var cfg = MT_STATE.config;
    if (!cfg) return;
    cfg.groups = cfg.groups || [];
    cfg.groups.unshift({
        id: _mtNewId(),
        name: 'Новая группа',
        color: randomRoutingGroupColor(),
        interface: 'blackhole',
        enable: true,
        collapsed: false,
        rules: [{ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true }]
    });
    mtRenderGroups();
    MT_STATE.dirty = true;
};

window.mtExport = function() {
    _mtCollectFromUi();
    var cfg = MT_STATE.config || {};
    fetch('/api/optirout_export', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({config: cfg})
    }).then(function(r) {
        if (!r.ok) { alert('Ошибка экспорта: HTTP ' + r.status); return; }
        return r.blob().then(function(blob) {
            var fname = backupDownloadFilename(r, 'optirout_routing.xlsx');
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url; a.download = fname;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(function() { try { URL.revokeObjectURL(url); } catch(e) {} }, 3000);
        });
    }).catch(function(e) { alert('Сеть: ' + e.message); });
};

window.mtImportFile = function(inp) {
    if (!inp || !inp.files || !inp.files[0]) return;
    var file = inp.files[0];
    if (!confirm('Импортировать правила из "' + file.name + '"?\n\nВсе текущие группы будут заменены.')) {
        inp.value = ''; return;
    }
    var r = new FileReader();
    r.onload = function() {
        var s = String(r.result || '');
        var c = s.indexOf(',');
        var b64 = c >= 0 ? s.slice(c + 1) : s;
        fetch('/api/optirout_import', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({file_b64: b64})
        }).then(function(resp) {
            return resp.json().then(function(d) {
                inp.value = '';
                if (!resp.ok || !d.ok) {
                    alert('Ошибка импорта: ' + ((d && d.error) || ('HTTP ' + resp.status)));
                    return;
                }
                MT_STATE.config.groups = d.groups || [];
                mtRenderGroups();
                _mtSetStatus('Импорт: ' + ruCount(MT_STATE.config.groups.length, 'группа', 'группы', 'групп'), 'ok');
                MT_STATE.dirty = true;
            });
        }).catch(function(e) { alert('Сеть: ' + e.message); inp.value = ''; });
    };
    r.readAsDataURL(file);
};

window.saveMtConfig = function() {
    if(window.__mtScanRuleTypes)window.__mtScanRuleTypes();
    if(window.mtRuleValidationError) {
        var deferred = Array.from(document.querySelectorAll('#mt_groups_container .mt-group-card[data-rules-deferred="1"]'));
        for (var card of deferred) {
            var group = (MT_STATE.config?.groups || []).find(function(g) { return g.id === card.dataset.gid; });
            if (!group || group.geo_source) continue;
            if ((group.rules || []).some(function(rule) { return window.mtRuleValidationError(rule.type || 'namespace', rule.rule); })) {
                _mtEnsureGroupRules(card);
                card.classList.remove('collapsed');
                MT_UI.collapsed[card.dataset.gid] = false;
                break;
            }
        }
    }
    var invalid=document.querySelector('#mt_groups_container .mt-rule-input[aria-invalid="true"]');
    if(invalid){alert('Проверь подсвеченное правило: '+invalid.title);invalid.focus();return;}

    if(!MT_STATE.dirty)return;
    if (!_mtCollectFromUi(false)) {
        // _mtCollectFromUi вернул false — есть расхождение, показали ошибку, не сохраняем
        return;
    }
    var cfg = MT_STATE.config;
    if (!cfg) return;
    var btn = document.getElementById('mt_save_btn');
    var orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }
    _mtSetStatus('Сохранение и перезапуск OptiRout...', '');
    fetch('/api/optirout_config', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({config: cfg, restart: true})
    }).then(function(r) {
        return r.json().then(function(d) {
            if (btn) { btn.disabled = false; btn.textContent = orig; }
            if (!r.ok || !d.ok) {
                _mtSetStatus('Ошибка: ' + ((d && d.error) || ('HTTP ' + r.status)), 'err');
                return;
            }
            window.refreshRoutingDuplicateBadge?.();
        _mtSetStatus(d.restarted ? 'Сохранено. OptiRout запущен.' : 'Сохранено. OptiRout не запущен.', 'ok');
            MT_STATE.dirty = false;
        });
    }).catch(function(e) {
        if (btn) { btn.disabled = false; btn.textContent = orig; }
        _mtSetStatus('Сеть: ' + e.message, 'err');
    });
};

window.mtOpenGlobalIface = function(btn) {
    if (!MT_STATE.interfaces || !MT_STATE.interfaces.length) {
        alert('Нет доступных интерфейсов');
        return;
    }
    if (!btn) {
        btn = document.querySelector('#mt_modal .mt-global-iface-btn');
    }
    if (!btn) return;

    var dd = document.getElementById('mt_global_iface_dd');
    if (!dd) return;

    /* Если уже открыт — закрываем (toggle) */
    if (dd.style.display === 'block') {
        _mtCloseGlobalIface();
        return;
    }

    /* Строим список */
    var html = '';
    for (var i = 0; i < MT_STATE.interfaces.length; i++) {
        var item = MT_STATE.interfaces[i];
        var n = _mtIfaceName(item);
        if (!n || isLocalSegmentInterface(n)) continue;
        var d = _mtIfaceDesc(item) || '';
        var isCur = (n === MT_UI.globalIface);
        html += '<button type="button" role="menuitemradio" aria-checked="' + String(isCur) + '" class="mt-global-iface-dd-item' + (isCur ? ' is-current' : '') + '"'
             +  ' data-iface="' + _mtEsc(n) + '">'
             +  '<div class="mt-global-iface-dd-name">' + _mtEsc(n) + '</div>'
             +  (d ? '<div class="mt-global-iface-dd-desc">' + _mtEsc(d) + '</div>' : '')
             +  '</button>';
    }
    if (!html) {
        alert('Нет доступных интерфейсов');
        return;
    }
    dd.innerHTML = html;
    dd.classList.add('is-attached');
    dd.setAttribute('role','menu');
    dd.setAttribute('aria-label','Интерфейс для всех групп');
    btn.setAttribute('aria-haspopup','menu');
    btn.setAttribute('aria-expanded','true');

    /* Позиционируем под кнопкой */
    var rect = btn.getBoundingClientRect();
    dd.style.display = 'block';
    var buttonTop = rect.top - (btn.offsetHeight - rect.height) / 2;
    var buttonBottom = buttonTop + btn.offsetHeight;
    var ddH = dd.offsetHeight;
    var ddW = dd.offsetWidth;
    var spaceBelow = window.innerHeight - buttonBottom;
    var top;
    if (spaceBelow >= ddH + 12) {
        top = buttonBottom;
        dd.dataset.side = 'below';
    } else {
        top = buttonTop - ddH;
        dd.dataset.side = 'above';
        if (top < 8) top = 8;
    }
    var left = rect.left - (btn.offsetWidth - rect.width) / 2;
    if (left + ddW > window.innerWidth - 8) {
        left = window.innerWidth - ddW - 8;
    }
    if (left < 8) left = 8;
    dd.style.top = top + 'px';
    dd.style.left = left + 'px';

    /* Обработчик клика вне */
    setTimeout(function() {
        document.addEventListener('click', _mtGlobalIfaceOutsideClick, true);
        window.addEventListener('scroll', _mtCloseGlobalIface, true);
        window.addEventListener('resize', _mtCloseGlobalIface, true);
    }, 0);
};

function _mtGlobalIfaceOutsideClick(e) {
    var dd = document.getElementById('mt_global_iface_dd');
    if (!dd || dd.style.display !== 'block') return;
    if (dd.contains(e.target)) return;
    if (e.target.closest && e.target.closest('.mt-global-iface-btn')) return;
    _mtCloseGlobalIface();
}

function _mtCloseGlobalIface() {
    var dd = document.getElementById('mt_global_iface_dd');
    if (dd) dd.style.display = 'none';
    var btn = document.querySelector('#mt_modal .mt-global-iface-btn');
    if (btn) btn.setAttribute('aria-expanded','false');
    document.removeEventListener('click', _mtGlobalIfaceOutsideClick, true);
    window.removeEventListener('scroll', _mtCloseGlobalIface, true);
    window.removeEventListener('resize', _mtCloseGlobalIface, true);
}

window.mtApplyGlobalIface = function(chosen) {
    if (!chosen) return;
    MT_UI.globalIface = chosen;
    try { localStorage.setItem('optiray_mt_global_iface', chosen); } catch(e) {}
    var cfg = MT_STATE.config;
    if (!cfg) return;
    var groups = cfg.groups || [];
    for (var i = 0; i < groups.length; i++) {
        groups[i].interface = chosen;
    }
    mtRenderGroups();
    MT_STATE.dirty = true;
    if (typeof _mtSetStatus === 'function') {
        _mtSetStatus('Интерфейс \u00ab' + chosen + '\u00bb установлен для ' + groups.length + ' групп', 'ok');
    }
};

/* Клик по пункту dropdown */
document.addEventListener('click', function(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var item = t.closest('.mt-global-iface-dd-item');
    if (!item) return;
    var iface = item.getAttribute('data-iface');
    if (!iface) return;
    e.stopPropagation();
    e.preventDefault();
    window.mtApplyGlobalIface(iface);
    _mtCloseGlobalIface();
}, true);

/* Esc — закрыть dropdown */
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        _mtCloseGlobalIface();
    }
}, true);

window.mtReloadConfig = async function(btn) {
    var orig = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; }
    _mtSetStatus('Перезагрузка конфига...', '');
    try {
        var r1 = await fetch('/api/optirout_config', {cache:'no-store'});
        var d1 = await r1.json();
        if (!d1.ok) {
            _mtSetStatus('Ошибка: ' + (d1.error || 'unknown'), 'err');
            return;
        }
        MT_STATE.config = d1.config;
        window.OPTIRAY_OPTIROUT_SAVE_BACKUPS = d1.save_backups === true;
        _mtToggleBackupBtn();
 var power=document.getElementById("mt_enabled");if(power)power.checked=MT_STATE.config.enabled!==false;

        var r2 = await fetch('/api/optirout_interfaces');
        var d2 = await r2.json();
        MT_STATE.interfaces = (d2 && d2.interfaces) || [];

        /* Все группы заново сворачиваем */
        MT_UI.collapsed = {};
        var _grps = MT_STATE.config.groups || [];
        for (var _gi = 0; _gi < _grps.length; _gi++) {
            if (_grps[_gi] && _grps[_gi].id) MT_UI.collapsed[_grps[_gi].id] = true;
        }

        mtRenderGlobal();
        mtRenderGroups();
        MT_STATE.dirty = false;
        _mtSetStatus('Перезагружено. ' + ruCount((MT_STATE.config.groups || []).length, 'группа', 'группы', 'групп'), 'ok');
    } catch (e) {
        _mtSetStatus('Сеть: ' + e.message, 'err');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = orig;
        }
    }
};

window.mtResetRules = async function(btn) {
    var msg = 'Сбросить ВСЕ правила и группы OptiRout?\n\n' +
              'Что произойдёт:\n' +
              '  1. Все группы и правила будут удалены\n' +
              '  2. config.json будет восстановлен по умолчанию\n' +
              '  3. OptiRout будет перезапущен\n\n' +
              (window.OPTIRAY_OPTIROUT_SAVE_BACKUPS ? 'Текущая конфигурация сохранится в бэкап.\n' : '') +
              'Отменить это действие нельзя.\n\n' +
              'Продолжить?';
    if (!confirm(msg)) return;

    var orig = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; }
    _mtSetStatus('Сброс правил и восстановление config.json...', '');

    try {
        var res = await fetch('/api/optirout_reset', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({})
        });
        var d = {};
        try { d = await res.json(); } catch(e) {}
        if (!res.ok || !d.ok) {
            _mtSetStatus('Ошибка сброса: ' + ((d && d.error) || ('HTTP ' + res.status)), 'err');
            return;
        }
        if (d.restarted) {
            _mtSetStatus('Сброс выполнен. OptiRout перезапущен', 'ok');
        } else {
            _mtSetStatus('Сброс выполнен. Файл восстановлен по умолчанию', 'ok');
        }
        /* Перечитываем конфиг и перерисовываем список групп */
        try {
            var r1 = await fetch('/api/optirout_config', {cache:'no-store'});
            var d1 = await r1.json();
            if (d1 && d1.ok) {
                MT_STATE.config = d1.config;
        window.OPTIRAY_OPTIROUT_SAVE_BACKUPS = d1.save_backups === true;
        _mtToggleBackupBtn();
 var power=document.getElementById("mt_enabled");if(power)power.checked=MT_STATE.config.enabled!==false;
                MT_UI.collapsed = {};
                mtRenderGroups();
                MT_STATE.dirty = false;
            }
        } catch(e) {}
    } catch(e) {
        _mtSetStatus('Сеть: ' + e.message, 'err');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = orig;
        }
    }
};

window.mtOpenBackups = async function() {
    try {
        var r = await fetch('/api/optirout_backups');
        var d = await r.json();
        if (!d.ok) { alert('Ошибка: ' + (d.error || 'unknown')); return; }
        if (!d.backups || !d.backups.length) { alert('Бэкапов нет.'); return; }
        var lines = d.backups.map(function(b, i) {
            return (i+1) + '. ' + b.name + ' (' + b.size + ' B)';
        });
        var sel = prompt('Выберите номер бэкапа для восстановления:\n\n' + lines.join('\n'), '1');
        if (!sel) return;
        var idx = parseInt(sel, 10) - 1;
        if (idx < 0 || idx >= d.backups.length) { alert('Неверный номер.'); return; }
        var name = d.backups[idx].name;
        if (!confirm('Восстановить конфиг из "' + name + '"?\n\nТекущий конфиг тоже будет забэкаплен.')) return;
        var r2 = await fetch('/api/optirout_restore_backup', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({name: name})
        });
        var d2 = await r2.json();
        if (!d2.ok) { alert('Ошибка: ' + (d2.error || 'unknown')); return; }
        alert('OK: восстановлено из ' + name);
        location.reload();
    } catch(e) { alert('Сеть: ' + e.message); }
};

/* ==== OptiRout: drag&drop групп и правил ==== */
(function() {
    'use strict';
    if (window.__MT_DND_INSTALLED) return;
    window.__MT_DND_INSTALLED = true;

    /* ---------- Группы ---------- */
    var dragCard = null;

    function clearGroupHints() {
        var els = document.querySelectorAll(
            '#mt_groups_container .mt-group-card.drag-over-top, ' +
            '#mt_groups_container .mt-group-card.drag-over-bottom'
        );
        for (var i = 0; i < els.length; i++) {
            els[i].classList.remove('drag-over-top');
            els[i].classList.remove('drag-over-bottom');
        }
    }

    function markDirty() {
        try { MT_STATE.dirty = true; } catch(e) {}
        try { _mtCollectFromUi(true); } catch(e) {}
    }

    /* draggable=true ставим только при mousedown на ручке группы */
    document.addEventListener('mousedown', function(e) {
        var h = e.target.closest && e.target.closest('#mt_modal .mt-group-drag');
        if (!h) return;
        var card = h.closest('#mt_groups_container .mt-group-card');
        if (!card) return;
        card.setAttribute('draggable', 'true');
    }, true);

    document.addEventListener('dragstart', function(e) {
        if (dragRule) return;   // правило уже тащат — не перебиваем
        var card = e.target.closest && e.target.closest('#mt_groups_container .mt-group-card');
        if (!card || card.getAttribute('draggable') !== 'true') return;
        dragCard = card;
        card.classList.add('dragging');
        try {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'mt-group');
        } catch(_) {}
    }, true);

    document.addEventListener('dragover', function(e) {
        if (!dragCard) return;
        var target = e.target.closest && e.target.closest('#mt_groups_container .mt-group-card');
        if (!target || target === dragCard) return;
        if (target.parentNode !== dragCard.parentNode) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearGroupHints();
        var rect = target.getBoundingClientRect();
        var after = e.clientY > rect.top + rect.height / 2;
        target.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
        var parent = target.parentNode;
        parent.insertBefore(dragCard, after ? target.nextSibling : target);
    });

    document.addEventListener('drop', function(e) {
        if (!dragCard) return;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    function finishGroup() {
        clearGroupHints();
        if (dragCard) {
            dragCard.classList.remove('dragging');
            dragCard.removeAttribute('draggable');
        }
        dragCard = null;
        markDirty();
    }

    document.addEventListener('dragend', function(e) {
        if (!dragCard) return;
        finishGroup();
    });

    document.addEventListener('mouseup', function() {
        var cards = document.querySelectorAll('#mt_groups_container .mt-group-card[draggable="true"]:not(.dragging)');
        for (var i = 0; i < cards.length; i++) cards[i].removeAttribute('draggable');
    }, true);

    /* ---------- Правила (внутри одной группы) ---------- */
    var dragRule = null;

    function clearRuleHints() {
        var els = document.querySelectorAll(
            '#mt_modal .mt-rule.drag-over-top, ' +
            '#mt_modal .mt-rule.drag-over-bottom'
        );
        for (var i = 0; i < els.length; i++) {
            els[i].classList.remove('drag-over-top');
            els[i].classList.remove('drag-over-bottom');
        }
    }

    document.addEventListener('mousedown', function(e) {
        var h = e.target.closest && e.target.closest('#mt_modal .mt-rule-drag');
        if (!h) return;
        var rule = h.closest('.mt-rule');
        if (!rule) return;
        rule.setAttribute('draggable', 'true');
    }, true);

    document.addEventListener('dragstart', function(e) {
        if (dragCard) return;   // группу уже тащат — не перебиваем
        var rule = e.target.closest && e.target.closest('#mt_modal .mt-rule');
        if (!rule || rule.getAttribute('draggable') !== 'true') return;
        dragRule = rule;
        rule.classList.add('dragging');
        try {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', 'mt-rule');
        } catch(_) {}
        e.stopPropagation();
    }, true);

    document.addEventListener('dragover', function(e) {
        if (!dragRule) return;
        var targetRule = e.target.closest && e.target.closest('#mt_modal .mt-rule');
        if (!targetRule || targetRule === dragRule) return;
        var parent = targetRule.parentNode;
        if (!parent || !parent.classList.contains('mt-rules')) return;
        if (parent !== dragRule.parentNode) return;   // только внутри своей группы
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearRuleHints();
        var rect = targetRule.getBoundingClientRect();
        var after = e.clientY > rect.top + rect.height / 2;
        targetRule.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
        parent.insertBefore(dragRule, after ? targetRule.nextSibling : targetRule);
    });

    document.addEventListener('drop', function(e) {
        if (!dragRule) return;
        e.preventDefault();
        e.stopPropagation();
    }, true);

    function finishRule() {
        clearRuleHints();
        if (dragRule) {
            dragRule.classList.remove('dragging');
            dragRule.removeAttribute('draggable');
        }
        dragRule = null;
        markDirty();
    }

    document.addEventListener('dragend', function(e) {
        if (!dragRule) return;
        finishRule();
    });

    document.addEventListener('mouseup', function() {
        var rules = document.querySelectorAll('#mt_modal .mt-rule[draggable="true"]:not(.dragging)');
        for (var i = 0; i < rules.length; i++) rules[i].removeAttribute('draggable');
    }, true);
})();


// Перехватываем изменения полей — метим dirty + live-recount
document.addEventListener('input', function(e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('#mt_modal')) return;
    if (t.id === 'mt_group_search' || t.id === 'mt_group_filter' || t.closest('#routing_modal')) return;
    MT_STATE.dirty = true;
}, true);
document.addEventListener('change', function(e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('#mt_modal')) return;
    if (t.id === 'mt_group_search' || t.id === 'mt_group_filter' || t.closest('#routing_modal')) return;
    MT_STATE.dirty = true;
    // toggle группы/правила → применить CSS-класс
    if (t.matches('.mt-group-enable')) {
        var card = t.closest('.mt-group-card');
        if (card) card.classList.toggle('mt-group-off', !t.checked);
    } else if (t.matches('.mt-rule-enable')) {
        var rl = t.closest('.mt-rule');
        if (rl) rl.classList.toggle('mt-rule-off', !t.checked);
    }
}, true);

// Клики: добавить правило, удалить правило/группу, свернуть группу
document.addEventListener('click', function(e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('#mt_modal')) return;

    var ar = t.closest('.mt-add-rule');
    if (ar) {
        var card = ar.closest('.mt-group-card');
        if (!card) return;
        _mtCollectFromUi();
        var gid = card.getAttribute('data-gid');
        var g = null;
        for (var i = 0; i < (MT_STATE.config.groups || []).length; i++) {
            if (MT_STATE.config.groups[i].id === gid) { g = MT_STATE.config.groups[i]; break; }
        }
        if (!g) return;
        g.rules = g.rules || [];
        g.rules.unshift({ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true });
        g.collapsed = false; if (typeof MT_UI !== "undefined" && MT_UI.collapsed) MT_UI.collapsed[g.id] = false;
        mtRenderGroups();
        MT_STATE.dirty = true;
        var addedCard = document.querySelector('.mt-group-card[data-gid="' + gid + '"]');
        var addedInput = addedCard && addedCard.querySelector('.mt-rule-input');
        if (addedInput) addedInput.focus();
        return;
    }

    var rd = t.closest('.rt-rule-del');
    if (rd) {
        var rEl = rd.closest('.mt-rule');
        if (!rEl) return;
        var gcard = rEl.closest('.mt-group-card');
        if (!gcard) return;
        _mtCollectFromUi();
        var gid2 = gcard.getAttribute('data-gid');
        var rid = rEl.getAttribute('data-rid');
        var g2 = null;
        for (var j = 0; j < (MT_STATE.config.groups || []).length; j++) {
            if (MT_STATE.config.groups[j].id === gid2) { g2 = MT_STATE.config.groups[j]; break; }
        }
        if (!g2) return;
        g2.rules = (g2.rules || []).filter(function(r) { return r.id !== rid; });
        if (!g2.rules.length) g2.rules = [{ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true }];
        mtRenderGroups();
        MT_STATE.dirty = true;
        return;
    }

    var gd = t.closest('.mt-group-card .rt-group-del');
    if (gd) {
        var card2 = gd.closest('.mt-group-card');
        if (!card2) return;
        var gid3 = card2.getAttribute('data-gid');
        var gName = (card2.querySelector('.mt-group-name') || {}).value || gid3;
        if (!confirm('Удалить группу "' + gName + '"?')) return;
        _mtCollectFromUi();
        MT_STATE.config.groups = (MT_STATE.config.groups || []).filter(function(g) { return g.id !== gid3; });
        mtRenderGroups();
        MT_STATE.dirty = true;
        return;
    }

    var gt = t.closest('.mt-group-toggle');
    if (gt) {
        var card3 = gt.closest('.mt-group-card');
        if (!card3) return;
        var gid4 = card3.getAttribute('data-gid');
        if (!gid4) return;
        /* FIX: перед rerender сохранить введённый в поля текст.
           Если collect не удался (рассинхрон DOM/config, битые группы) —
           НЕ перерисовываем, иначе потеряем правки пользователя. */
        if (typeof _mtCollectFromUi === 'function') {
            if (!_mtCollectFromUi()) return;
        }
        if (card3.dataset.animating) return;
        var opening = card3.classList.contains('collapsed');
        var startHeight = card3.offsetHeight;
        if (opening) _mtEnsureGroupRules(card3);
        var body = card3.querySelector('.mt-group-body');
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !body) {
            card3.classList.toggle('collapsed', !opening);
            MT_UI.collapsed[gid4] = !opening;
            return;
        }
        if (opening) {
            card3.classList.remove('collapsed');
            MT_UI.collapsed[gid4] = false;
        }
        var endHeight = opening ? card3.offsetHeight : startHeight - body.offsetHeight;
        card3.dataset.animating = 'true';
        var motion = card3.animate([
            { height: startHeight + 'px', overflow: 'hidden' },
            { height: endHeight + 'px', overflow: 'hidden' }
        ], { duration: 200, easing: 'ease-in-out', fill: 'both' });
        motion.finished.then(function() {
            card3.classList.toggle('collapsed', !opening);
            MT_UI.collapsed[gid4] = !opening;
            delete card3.dataset.animating;
            motion.cancel();
        });
        return;
    }
}, true);

async function routingExport() {
    if (!window.__rt_get_data) { alert('Модуль маршрутизации ещё не загружен'); return; }
    var data = window.__rt_get_data();
    var resp;
    try {
        resp = await fetch('/api/routing_export', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({groups: data})
        });
    } catch (e) { alert('Сеть: ' + e.message); return; }
    if (!resp.ok) { alert('Ошибка экспорта: HTTP ' + resp.status); return; }
    var blob = await resp.blob();
    var fname = backupDownloadFilename(resp, 'optiray_routing.xlsx');
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ try { URL.revokeObjectURL(url); } catch (e) {} }, 3000);
}

async function routingImportFile(inp) {
    if (!inp || !inp.files || !inp.files[0]) return;
    var file = inp.files[0];
    if (!confirm('Импортировать правила из "' + file.name + '"?\n\n'
                 + 'Все текущие правила в этом окне будут заменены.')) {
        inp.value = ''; return;
    }
    var b64;
    try {
        b64 = await new Promise(function(resolve, reject) {
            var r = new FileReader();
            r.onload = function() {
                var s = String(r.result || '');
                var c = s.indexOf(',');
                resolve(c >= 0 ? s.slice(c + 1) : s);
            };
            r.onerror = function() { reject(new Error('FileReader error')); };
            r.readAsDataURL(file);
        });
    } catch (e) { alert('Не удалось прочитать файл: ' + e.message); inp.value = ''; return; }
    var resp;
    try {
        resp = await fetch('/api/routing_import', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({file_b64: b64})
        });
    } catch (e) { alert('Сеть: ' + e.message); inp.value = ''; return; }
    var payload = {};
    try { payload = await resp.json(); } catch (e) {}
    inp.value = '';
    if (!resp.ok || !payload || !payload.ok) {
        alert('Ошибка импорта: ' + ((payload && payload.error) || ('HTTP ' + resp.status)));
        return;
    }
    if (!window.__rt_set_data) { alert('Модуль маршрутизации не загружен'); return; }
    window.__rt_set_data(payload.groups || {});
    var total = 0;
    ['block','direct','proxy'].forEach(function(c){
        total += ((payload.groups || {})[c] || []).reduce(function(n, g){
            return n + ((g.rules || []).length);
        }, 0);
    });
    alert('Импорт выполнен: ' + total + ' правил(а).\n\n'
          + 'Не забудьте нажать «Сохранить», чтобы применить.');
}


