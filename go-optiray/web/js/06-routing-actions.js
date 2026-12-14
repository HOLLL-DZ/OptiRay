/* ==== OptiRout-style interface picker: sync display on change ==== */
(function() {
    'use strict';
    if (window.__MT_IFACE_PICKER_JS) return;
    window.__MT_IFACE_PICKER_JS = true;

    function _mtSyncPicker(sel) {
        var picker = sel.closest && sel.closest('.mt-iface-picker');
        if (!picker) return;
        var opt = sel.options && sel.options[sel.selectedIndex];
        var nameEl = picker.querySelector('.mt-iface-name');
        var descEl = picker.querySelector('.mt-iface-desc');
        if (!nameEl) return;
        var name = '';
        var desc = '';
        if (opt) {
            name = opt.getAttribute('data-name') || opt.value || '';
            desc = opt.getAttribute('data-desc') || '';
        }
        nameEl.textContent = name || 'Интерфейс';
        if (descEl) {
            if (desc) {
                descEl.textContent = desc;
                descEl.style.display = '';
            } else {
                descEl.textContent = '';
                descEl.style.display = 'none';
            }
        }
    }

    document.addEventListener('change', function(e) {
        var t = e.target;
        if (!t || !t.matches || !t.matches('.mt-iface-picker .mt-group-iface')) return;
        _mtSyncPicker(t);
    }, true);

    window.__mtSyncIfacePickers = function() {
        var sels = document.querySelectorAll('.mt-iface-picker .mt-group-iface');
        for (var i = 0; i < sels.length; i++) _mtSyncPicker(sels[i]);
    };

    if (window.console && console.log) {
        console.log('optiray: mt-iface-picker installed');
    }
})();

/* ==== OptiRout: подсветка дубликатов (по всем группам) ==== */
(function() {
    'use strict';
    if (window.__MT_DUPS) return;
    window.__MT_DUPS = true;

    function normRule(type, val) {
        var v = String(val == null ? '' : val).trim().toLowerCase();
        if (!v) return '';
        var t = String(type || 'namespace').toLowerCase();
        v = v.replace(/\.+$/, '');
        return t + ':' + v;
    }

    function scan() {
        var modal = document.getElementById('mt_modal');
        if (!modal || modal.style.display !== 'flex') return;
        var entries = new Map();
        var groups = new Map((MT_STATE.config?.groups || []).map(g => [g.id,g]));
        modal.querySelectorAll('.mt-dup-badge-group').forEach(el => el.remove());
        modal.querySelectorAll('.mt-group-card').forEach(card => {
            ['data-has-dup','data-has-conf','data-has-geo-dup'].forEach(k => card.removeAttribute(k));
            card.querySelectorAll('.mt-rule-input,.mt-geo-preview li').forEach(el => {
                el.classList.remove('mt-dup','mt-dup-x','mt-geo-duplicate','mt-geo-rule-duplicate','mt-repeat');
                el.removeAttribute('title');
            });
            if (!card.querySelector('.mt-group-enable')?.checked) return;
            var group = groups.get(card.dataset.gid);
            var iface = card.querySelector('.mt-group-iface');
            var direction = iface?.value || group?.interface || 'blackhole';
            var name = card.querySelector('.mt-group-name').value;
            function add(key,el) {
                if (!key || key.endsWith(':')) return;
                if (!entries.has(key)) entries.set(key,[]);
                entries.get(key).push({card,el,direction,name});
            }
            if (group?.geo_source) {
                var items = new Map([...card.querySelectorAll('[data-geo-rule-key]')].map(el => [el.dataset.geoRuleKey,el]));
                group.rules.filter(r => r.enable !== false).forEach(r => {
                    var key = normRule(r.type,r.rule);
                    add(key,items.get(key));
                });
            } else card.querySelectorAll('.mt-rule').forEach(row => {
                if (!row.querySelector('.mt-rule-enable')?.checked) return;
                var el = row.querySelector('.mt-rule-input');
                if(el) add(normRule(row.querySelector('.mt-rule-type')?.value,el.value),el);
            });
        });
        var hideRepeats=!!document.querySelector('[name="hide_routing_duplicates"]')?.defaultChecked;
        var summaries = new Map();
        function countLabel(count, forms) {
            var last = count % 10, lastTwo = count % 100;
            return count + ' ' + forms[lastTwo >= 11 && lastTwo <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
        }

        entries.forEach(matches => {
            if(matches.length < 2) return;
            var conflict = new Set(matches.map(m => m.direction)).size > 1;
            if(hideRepeats && !conflict)return;
            var description = [...new Set(matches.map(m => m.name+' → '+(m.direction === 'blackhole' ? 'Блокировать' : m.direction)))].join('\n');
            matches.forEach(m => {
                var info = summaries.get(m.card) || {repeat:0,conflict:0,details:new Set()};
                info[conflict?'conflict':'repeat']++;
                info.details.add(description);
                summaries.set(m.card,info);
                if(m.el) {
                    m.el.classList.add(conflict?'mt-dup-x':'mt-repeat');
                    m.el.title = (conflict?'Конфликт направлений':'Повтор с одинаковым направлением')+'\n'+description;
                }
            });
        });
        var summary = document.getElementById('mt_duplicate_summary');
        if (!summary) {
            summary = document.createElement('span');
            summary.id = 'mt_duplicate_summary';
            summary.setAttribute('role','status');
            document.getElementById('mt_status_bar')?.after(summary);
        }
        var repeats = 0, conflicts = 0;
        entries.forEach(matches => {
            if(matches.length < 2) return;
            if(new Set(matches.map(m => m.direction)).size > 1) conflicts++;
            else if(!hideRepeats) repeats++;
        });
        summary.replaceChildren();
        [[repeats,'Повторы','mt-summary-repeat'],[conflicts,'Конфликты','mt-summary-conflict']].forEach(([count,label,style]) => {
            if(!count) return;
            var item = document.createElement('span');
            item.className = style;
            item.textContent = label + ': ' + count;
            item.title = 'Количество совпадающих правил';
            summary.append(item);
        });
        summary.hidden = !repeats && !conflicts;
        summaries.forEach((info,card) => {
            card.setAttribute(info.conflict?'data-has-conf':'data-has-dup','1');
            var badge=document.createElement('span');
            badge.className='mt-dup-badge-group'+(info.conflict?' mt-dup-badge-group-x':' mt-repeat');
            badge.textContent=[info.repeat ? countLabel(info.repeat,['повтор','повтора','повторов']) : '',info.conflict ? '⚠ '+countLabel(info.conflict,['конфликт','конфликта','конфликтов']) : ''].filter(Boolean).join(' / ');
            badge.title=[...info.details].join('\n\n');
            card.querySelector('.mt-group-name').after(badge);
        });
    }

    function schedule() {
        if (schedule._t) return;
        schedule._t = setTimeout(function() {
            schedule._t = 0;
            scan();
        }, 80);
    }

    document.addEventListener('input', function(e) {
        var t = e.target;
        if (t && t.classList && t.classList.contains('mt-rule-input') &&
            t.closest && t.closest('#mt_modal')) schedule();
    }, true);

    document.addEventListener('change', function(e) {
        var t = e.target;
        if (!t || !t.closest || !t.closest('#mt_modal')) return;
        if (t.classList && (t.classList.contains('mt-rule-type') ||
                            t.classList.contains('mt-rule-enable') ||
                            t.classList.contains('mt-group-enable') || t.classList.contains('mt-group-iface'))) {
            schedule();
        }
    }, true);

    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest || !t.closest('#mt_modal')) return;
        if (t.closest('.mt-add-rule') || t.closest('.rt-rule-del') ||
            t.closest('.mt-group-card .rt-group-del') ||
            t.closest('.mt-group-toggle') || t.closest('.mt-add-group')) {
            schedule();
        }
    }, true);

    document.addEventListener('dragend', function(e) {
        if (!e.target || !e.target.closest || !e.target.closest('#mt_modal')) return;
        schedule();
    }, true);

    function installObserver() {
        var modal = document.getElementById('mt_modal');
        if (!modal) { setTimeout(installObserver, 300); return; }
        if (!window.MutationObserver) return;
        try {
            var mo = new MutationObserver(function(muts) {
                for (var i = 0; i < muts.length; i++) {
                    var added = muts[i].addedNodes || [];
                    for (var j = 0; j < added.length; j++) {
                        var n = added[j];
                        if (n.nodeType !== 1) continue;
                        if (n.classList && (n.classList.contains('mt-group-card') ||
                                            n.classList.contains('mt-rule') ||
                                            n.classList.contains('mt-rule-input') ||
                                            n.classList.contains('mt-rules'))) {
                            schedule();
                            return;
                        }
                    }
                }
            });
            mo.observe(modal, {childList: true, subtree: true});
        } catch(e) {}
    }
    installObserver();

    var _origOpen = window.openMtModal;
    window.openMtModal = function() {
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        setTimeout(scan, 150);
        return r;
    };

    setInterval(function() {
        var modal = document.getElementById('mt_modal');
        if (modal && modal.style.display === 'flex') scan();
    }, 2000);

    // Экспорт для внешних проверок (save guard)
    window.__mtScanDups = scan;

    if (window.console && console.log) {
        console.log('optiray: MT duplicate highlighter installed');
    }
})();

/* ==== OptiRout: запрет сохранения при дублях ==== */
(function() {
    'use strict';
    if (window.__MT_SAVE_GUARD) return;
    window.__MT_SAVE_GUARD = true;

    function _mtCountDups() {
        var modal = document.getElementById('mt_modal');
        if (!modal || modal.style.display !== 'flex') return { dups: 0, confs: 0 };

        // Форсируем свежий пересчёт, чтобы не было race с debounce
        if (typeof window.__mtScanDups === 'function') {
            try { window.__mtScanDups(); } catch(e) {}
        }
        return {
            dups: 0,
            confs: modal.querySelectorAll('[data-has-conf]').length
        };
    }

    function _mtShowBlockAlert(dups, confs) {
        var parts = [];
        if (dups > 0)  parts.push(dups  + ' \u0434\u0443\u0431\u043B\u0438\u043A\u0430\u0442(\u043E\u0432) \u0432\u043D\u0443\u0442\u0440\u0438 \u0433\u0440\u0443\u043F\u043F');
        if (confs > 0) parts.push(confs + ' \u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442(\u043E\u0432) \u043C\u0435\u0436\u0434\u0443 \u0433\u0440\u0443\u043F\u043F\u0430\u043C\u0438');
        var msg =
            '\u26A0 \u041D\u0435\u043B\u044C\u0437\u044F \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043A\u043E\u043D\u0444\u0438\u0433\n\n' +
            '\u041E\u0431\u043D\u0430\u0440\u0443\u0436\u0435\u043D\u043E: ' + parts.join(', ') + '.\n\n' +
            '\u041F\u043E\u0434\u0441\u0432\u0435\u0447\u0435\u043D\u043D\u044B\u0435 \u0441\u0442\u0440\u043E\u043A\u0438 ' +
            '(\u043A\u0440\u0430\u0441\u043D\u044B\u043C \u2014 \u0434\u0443\u0431\u043B\u0438\u043A\u0430\u0442\u044B, \u043E\u0440\u0430\u043D\u0436\u0435\u0432\u044B\u043C \u2014 \u043A\u043E\u043D\u0444\u043B\u0438\u043A\u0442\u044B) ' +
            '\u043D\u0443\u0436\u043D\u043E \u0443\u0434\u0430\u043B\u0438\u0442\u044C, \u0438\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u0438\u043B\u0438 \u043E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C.';
        alert(msg);
    }

    // Обновить визуальное состояние кнопки «Сохранить»
    function _mtRefreshSaveBtn() {
        var btn = document.getElementById('mt_save_btn');
        if (!btn) return;
        var dialog = document.getElementById('mt_modal');
        if (dialog && dialog.dataset.ruleEngine === 'xray') {
            btn.classList.remove('mt-blocked', 'mt-has-dups');
            btn.removeAttribute('aria-disabled');
            btn.title = '';
            return;
        }
        var r = _mtCountDups();
        var blocked = (r.dups > 0 || r.confs > 0);

        btn.classList.toggle('mt-blocked', blocked);
        btn.classList.toggle('mt-has-dups', blocked);

        if (blocked) {
            var parts = [];
            if (r.dups > 0)  parts.push(r.dups  + ' \u0434\u0443\u0431\u043B.');
            if (r.confs > 0) parts.push(r.confs + ' \u043A\u043E\u043D\u0444\u043B.');
            btn.title = '\u26A0 \u041D\u0435\u043B\u044C\u0437\u044F \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C: ' + parts.join(', ');
            btn.setAttribute('aria-disabled', 'true');
        } else {
            btn.title = '';
            btn.removeAttribute('aria-disabled');
        }
    }
    window.__mtRefreshSaveBtn = _mtRefreshSaveBtn;

    // Основная защита: перехват saveMtConfig
    function _mtInstallGuard() {
        if (typeof window.saveMtConfig !== 'function') {
            // Функция ещё не определена — подождём
            setTimeout(_mtInstallGuard, 200);
            return;
        }
        if (window.saveMtConfig.__mtGuarded) return;

        var _orig = window.saveMtConfig;
        var guarded = function() {
            var r = _mtCountDups();
            if (r.dups > 0 || r.confs > 0) {
                _mtShowBlockAlert(r.dups, r.confs);
                _mtRefreshSaveBtn();
                return;
            }
            return _orig.apply(this, arguments);
        };
        guarded.__mtGuarded = true;
        window.saveMtConfig = guarded;
    }
    _mtInstallGuard();

    // Резервная защита: перехват submit формы (на случай нестандартного пути)
    document.addEventListener('submit', function(e) {
        var f = e.target;
        if (!f || !f.closest || !f.closest('#mt_modal')) return;
        var r = _mtCountDups();
        if (r.dups > 0 || r.confs > 0) {
            e.preventDefault();
            e.stopImmediatePropagation();
            _mtShowBlockAlert(r.dups, r.confs);
        }
    }, true);

    // Live-обновление кнопки: слушаем изменения в модалке
    document.addEventListener('input', function(e) {
        if (!e.target || !e.target.closest || !e.target.closest('#mt_modal')) return;
        setTimeout(_mtRefreshSaveBtn, 100);
    }, true);

    document.addEventListener('change', function(e) {
        if (!e.target || !e.target.closest || !e.target.closest('#mt_modal')) return;
        setTimeout(_mtRefreshSaveBtn, 100);
    }, true);

    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest || !t.closest('#mt_modal')) return;
        if (t.closest('.mt-add-rule') || t.closest('.rt-rule-del') ||
            t.closest('.mt-group-card .rt-group-del') ||
            t.closest('.mt-group-toggle') || t.closest('.mt-add-group')) {
            setTimeout(_mtRefreshSaveBtn, 120);
        }
    }, true);

    // Пересчёт при открытии модалки
    var _origOpen = window.openMtModal;
    window.openMtModal = function() {
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        setTimeout(_mtRefreshSaveBtn, 250);
        return r;
    };

    // Периодический пересчёт (страховка от пропущенных событий)
    setInterval(function() {
        var modal = document.getElementById('mt_modal');
        if (modal && modal.style.display === 'flex') _mtRefreshSaveBtn();
    }, 1500);

    if (window.console && console.log) {
        console.log('optiray: MT save guard installed');
    }
})();

/* ==== OptiRout: копирование группы в буфер ==== */
(function() {
    'use strict';
    if (window.__MT_COPY_GROUP) return;
    window.__MT_COPY_GROUP = true;

    function _mtCopyText(text) {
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
                ok ? resolve() : reject(new Error('copy failed'));
            } catch (e) { reject(e); }
        });
    }

    function _mtFlashCopyBtn(btn, ok) {
        if (!btn) return;
        var orig = btn.innerHTML;
        var svgOk  = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
        var svgErr = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
        btn.innerHTML = ok ? svgOk : svgErr;
        btn.classList.add(ok ? 'mt-copy-ok' : 'mt-copy-err');
        setTimeout(function() {
            btn.innerHTML = orig;
            btn.classList.remove('mt-copy-ok', 'mt-copy-err');
        }, 900);
    }

    function _mtFindGroup(gid) {
        var cfg = MT_STATE && MT_STATE.config;
        if (!cfg) return null;
        var list = cfg.groups || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].id === gid) return list[i];
        }
        return null;
    }

    function _mtCopyGroup(btn, gid) {
        /* Перед копированием — забрать актуальные значения из DOM,
           чтобы пользователь получил в буфере то, что видит. */
        if (typeof _mtCollectFromUi === 'function') {
            _mtCollectFromUi(true);
        }
        var g = _mtFindGroup(gid);
        if (!g) { _mtFlashCopyBtn(btn, false); return; }

        var lines = [];
        var name = String(g.name || '').trim();
        lines.push(name || 'Группа');

        var rs = g.rules || [];
        for (var i = 0; i < rs.length; i++) {
            var v = String((rs[i] && rs[i].rule) || '').trim();
            if (v) lines.push(v);
        }

        var text = lines.join('\n');
        _mtCopyText(text).then(function() {
            _mtFlashCopyBtn(btn, true);
            if (window.console) {
                console.log('optiray: скопирована группа:\n' + text);
            }
        }).catch(function(e) {
            _mtFlashCopyBtn(btn, false);
            if (window.console) console.warn('optiray: copy failed:', e);
            alert('Не удалось скопировать в буфер обмена.\n\n' + (e && e.message ? e.message : e));
        });
    }

    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var cp = t.closest('.mt-group-copy');
        if (!cp) return;
        var card = cp.closest('.mt-group-card');
        if (!card) return;
        var gid = card.getAttribute('data-gid');
        if (!gid) return;
        e.stopPropagation();
        _mtCopyGroup(cp, gid);
    }, true);

    if (window.console && console.log) {
        console.log('optiray: MT group copy installed');
    }
})();

/* ==== OptiRout: автораспознавание типа правила ==== */
(function() {
    'use strict';
    if (window.__MT_TYPE_AUTODETECT) return;
    window.__MT_TYPE_AUTODETECT = true;

    var LABELS = {
        namespace: 'namespace (домен: youtube.com)',
        wildcard:  'wildcard (*.youtube.com или *)',
        subnet:    'subnet (IP / CIDR / диапазон)'
    };

    function mtDetectRuleType(val) {
        var v = String(val || '').trim();
        if (!v) return null;

        // Wildcard: *.example.com или одиночная *
        if (v.indexOf('*') >= 0) return 'wildcard';

        // IPv4 (с необязательным CIDR)
        if (/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(v)) return 'subnet';

        // Диапазон IPv4: 1.2.3.4-1.2.3.10
        if (/^\d{1,3}(\.\d{1,3}){3}-\d{1,3}(\.\d{1,3}){3}$/.test(v)) return 'subnet';

        // IPv6 (с необязательным CIDR)
        if (v.indexOf(':') >= 0 && /^[0-9a-fA-F:]+(\/\d{1,3})?$/.test(v)) return 'subnet';

        // Домен: минимум одна точка, буквы/цифры/дефис
        if (/^[a-zA-Z0-9]([a-zA-Z0-9\-_]{0,62}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-_]{0,62}[a-zA-Z0-9])?)+$/.test(v)) {
            return 'namespace';
        }

        // Одиночное слово без точки — тоже namespace (OptiRout это допускает)
        if (/^[a-zA-Z0-9]([a-zA-Z0-9\-_]{0,62}[a-zA-Z0-9])?$/.test(v)) return 'namespace';

        return null;
    }

    function validAddress(value) {
        var parts=value.split('/'),host=parts[0];
        if(parts.length>2)return false;
        if(host.includes(':')){
            try { new URL('http://['+host+']/'); } catch(e){return false;}
            return parts.length===1 || (/^\d+$/.test(parts[1]) && Number(parts[1])<=128);
        }
        return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host.split('.').every(n=>Number(n)<=255) &&
            (parts.length===1 || (/^\d+$/.test(parts[1]) && Number(parts[1])<=32));
    }
    window.mtRuleValidationError=function(type,value){
        value=String(value||'').trim();
        if(!value)return '';
        if(type==='subnet'||type==='subnet6'){
            if(validAddress(value))return '';
            var range=value.split('-');
            if(type==='subnet' && range.length===2 && range.every(v=>!v.includes('/')&&!v.includes(':')&&validAddress(v))){
                var number=v=>v.split('.').reduce((a,n)=>a*256+Number(n),0);
                if(number(range[0])<=number(range[1]))return '';
            }
            return 'Укажи корректный IP, CIDR или диапазон адресов.';
        }
        if(validAddress(value)||/^\d{1,3}(\.\d{1,3}){3}(?:\/.*)?$/.test(value)||value.includes(':'))
            return 'Для IP-адреса или сети выбери IP, CIDR.';
        if(type==='wildcard')return /^[a-z0-9_*?.-]+$/i.test(value)?'':'Некорректная маска домена.';
        return value.length<=253 && value.replace(/\.$/,'').split('.').every(part=>/^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/i.test(part))?'':'Укажи домен без протокола, пути и маски.';
    };

    function mtApplyDetection(ruleEl, autoSwitch) {
        var inputEl = ruleEl.querySelector('.mt-rule-input');
        var typeEl = ruleEl.querySelector('.mt-rule-type');
        if (!inputEl || !typeEl) return;

        var raw = inputEl.value;
        var detected = mtDetectRuleType(raw);
        var manual = typeEl.getAttribute('data-manual') === '1';

        // Пусто → снять ручной флаг и подсветку
        if (!String(raw).trim()) {
            typeEl.removeAttribute('data-manual');
            typeEl.classList.remove('mt-type-mismatch');
            typeEl.removeAttribute('title');
            return;
        }

        // Автопереключение (только при вводе и без ручного выбора)
        if (autoSwitch && !manual && detected && detected !== typeEl.value) {
            typeEl.value = detected;
            // Вспышка — пользователь видит, что тип переключился
            typeEl.classList.remove('mt-type-flash');
            void typeEl.offsetWidth;
            typeEl.classList.add('mt-type-flash');
            setTimeout(function() { typeEl.classList.remove('mt-type-flash'); }, 900);
            if (typeof window.__mtScanDups === 'function') {
                setTimeout(window.__mtScanDups, 60);
            }
        }

        var error=window.mtRuleValidationError(typeEl.value,raw);
        inputEl.setAttribute('aria-invalid',String(!!error));
        inputEl.classList.toggle('mt-invalid-rule',!!error);
        inputEl.title=error;
        // Подсветка расхождения
        if (error || (detected && detected !== typeEl.value)) {
            typeEl.classList.add('mt-type-mismatch');
            typeEl.title = 'Похоже на тип «' + (LABELS[detected] || detected) + '»';
        } else {
            typeEl.classList.remove('mt-type-mismatch');
            typeEl.removeAttribute('title');
        }
    }

    // Ввод в поле правила — автопереключение разрешено
    document.addEventListener('input', function(e) {
        var t = e.target;
        if (!t || !t.classList || !t.classList.contains('mt-rule-input')) return;
        if (!t.closest || !t.closest('#mt_modal')) return;
        var ruleEl = t.closest('.mt-rule');
        if (!ruleEl) return;
        mtApplyDetection(ruleEl, true);
    }, true);

    // Пользователь вручную меняет тип — ставим флаг manual
    document.addEventListener('change', function(e) {
        var t = e.target;
        if (!t || !t.classList || !t.classList.contains('mt-rule-type')) return;
        if (!t.closest || !t.closest('#mt_modal')) return;
        var ruleEl = t.closest('.mt-rule');
        if (!ruleEl) return;
        t.setAttribute('data-manual', '1');
        mtApplyDetection(ruleEl, false);
    }, true);

    // При открытии/перерисовке — только подсветка, без автопереключения
    function scanAll() {
        var modal = document.getElementById('mt_modal');
        if (!modal || modal.style.display !== 'flex') return;
        var rules = modal.querySelectorAll('.mt-rule');
        for (var i = 0; i < rules.length; i++) {
            mtApplyDetection(rules[i], false);
        }
    }
    window.__mtScanRuleTypes = scanAll;

    var _origOpen = window.openMtModal;
    window.openMtModal = function() {
        var r = (typeof _origOpen === 'function')
            ? _origOpen.apply(this, arguments)
            : undefined;
        setTimeout(scanAll, 250);
        return r;
    };

    setInterval(function() {
        var modal = document.getElementById('mt_modal');
        if (modal && modal.style.display === 'flex') scanAll();
    }, 2000);

    window.mtDetectRuleType = mtDetectRuleType;
    window.mtParseImportedRule = function(value) {
        var rule = String(value || '').trim();
        var explicit = /^(namespace|wildcard|subnet)\s*:\s*(.*)$/i.exec(rule);
        return { rule: explicit ? explicit[2].trim() : rule,
            type: explicit ? explicit[1].toLowerCase() : (mtDetectRuleType(rule) || 'namespace') };
    };
    if (window.console && console.log) console.log('optiray: MT rule type autodetect installed');
})();


/* ==== OptiRout: добавление правил списком ==== */
(function() {
    'use strict';
    if (window.__MT_BULK_RULES) return;
    window.__MT_BULK_RULES = true;

    function _mtSplitRules(raw) {
        var parts = String(raw == null ? '' : raw).split(/[\r\n\t;]+/);
        var out = [], seen = {};
        for (var i = 0; i < parts.length; i++) {
            var v = String(parts[i] || '').replace(/^\s+|\s+$/g, '');
            if (!v) continue;
            if (v.charAt(0) === '#') continue;
            if (seen[v]) continue;
            seen[v] = 1;
            out.push(v);
        }
        return out;
    }

    function _mtFindGroupById(gid) {
        var cfg = MT_STATE && MT_STATE.config;
        if (!cfg) return null;
        var list = cfg.groups || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].id === gid) return list[i];
        }
        return null;
    }

    function _mtHint(text) {
        var h = document.getElementById('mt_bulk_rules_hint');
        if (h) h.textContent = text || '';
    }

    window.mtOpenBulkRules = function(gid) {
        if (!gid) return;
        var m = document.getElementById('mt_bulk_rules_modal');
        var ta = document.getElementById('mt_bulk_rules_textarea');
        if (!m || !ta) { alert('Модалка не найдена'); return; }
        ta.value = '';
        _mtHint('');
        window.__mt_bulk_ctx = { gid: gid };
        m.style.display = 'flex';
        setTimeout(function() { try { ta.focus(); } catch(e) {} }, 60);
    };

    window.closeMtBulkRulesModal = function() {
        var m = document.getElementById('mt_bulk_rules_modal');
        if (m) m.style.display = 'none';
        window.__mt_bulk_ctx = null;
        _mtHint('');
    };

    function _mtUncollapseGroup(gid) {
        if (!MT_UI || !MT_UI.collapsed) return;
        var card = document.querySelector('#mt_groups_container .mt-group-card[data-gid="' + gid + '"]');
        if (!card) return;
        if (card.classList.contains('collapsed')) {
            MT_UI.collapsed[gid] = false;
            /* Снимаем collapsed с DOM напрямую — быстрее, чем полный rerender */
            card.classList.remove('collapsed');
            var tgl = card.querySelector('.mt-group-toggle');
            if (tgl) tgl.setAttribute('title', 'Свернуть');
        }
    }

    window.mtApplyBulkRules = function() {
        if (document.getElementById('mt_bulk_rules_modal_replace').checked) return window.mtApplyBulkRulesReplace();
        var ctx = window.__mt_bulk_ctx;
        if (!ctx) { window.closeMtBulkRulesModal(); return; }
        var ta = document.getElementById('mt_bulk_rules_textarea');
        if (!ta) { window.closeMtBulkRulesModal(); return; }
        var parsed = _mtSplitRules(ta.value);
        if (!parsed.length) { _mtHint('Нет правил для добавления.'); return; }

        if (typeof _mtCollectFromUi === 'function') _mtCollectFromUi(true);
        var g = _mtFindGroupById(ctx.gid);
        if (!g) { window.closeMtBulkRulesModal(); return; }

        g.rules = (g.rules || []).filter(function(r) {
            return String((r && r.rule) || '').trim() !== '';
        });
        var existing = {};
        for (var i = 0; i < g.rules.length; i++) {
            existing[String(g.rules[i].rule || '').trim()] = 1;
        }

        var added = 0;
        var incoming = [];
        for (var j = 0; j < parsed.length; j++) {
            if (existing[parsed[j]]) continue;
            var type = 'namespace';
            if (typeof window.mtDetectRuleType === 'function') {
                var detected = window.mtParseImportedRule(parsed[j]);
                parsed[j] = detected.rule; type = detected.type;
            }
            incoming.push({
                id: _mtNewId(),
                name: '',
                type: type,
                rule: parsed[j],
                enable: true
            });
            existing[parsed[j]] = 1;
            added++;
        }
        g.rules = incoming.concat(g.rules);
        if (!g.rules.length) {
            incoming.push({ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true });
        }
        if (added === 0) { _mtHint('Все правила уже есть в группе.'); return; }

        /* Авторазворот свёрнутой группы, чтобы пользователь сразу увидел результат */
        _mtUncollapseGroup(ctx.gid);
        mtRenderGroups();
        MT_STATE.dirty = true;
        window.closeMtBulkRulesModal();
        /* После rerender — ещё раз убедиться, что группа развёрнута (на случай гонок) */
        setTimeout(function() { _mtUncollapseGroup(ctx.gid); }, 0);
        if (typeof _mtSetStatus === 'function') {
            _mtSetStatus('Добавлено правил: ' + added, 'ok');
        }
        if (typeof window.__mtScanDups === 'function') setTimeout(window.__mtScanDups, 100);
        if (typeof window.__mtScanRuleTypes === 'function') setTimeout(window.__mtScanRuleTypes, 150);
    };

    window.mtApplyBulkRulesReplace = function() {
        var ctx = window.__mt_bulk_ctx;
        if (!ctx) { window.closeMtBulkRulesModal(); return; }
        var ta = document.getElementById('mt_bulk_rules_textarea');
        if (!ta) { window.closeMtBulkRulesModal(); return; }
        var parsed = _mtSplitRules(ta.value);

        if (!parsed.length) {
            if (!confirm('Список пуст. Очистить все правила в этой группе?')) return;
        }

        if (typeof _mtCollectFromUi === 'function') _mtCollectFromUi(true);
        var g = _mtFindGroupById(ctx.gid);
        if (!g) { window.closeMtBulkRulesModal(); return; }

        var newRules = [];
        for (var i = 0; i < parsed.length; i++) {
            var type = 'namespace';
            if (typeof window.mtDetectRuleType === 'function') {
                var detected = window.mtParseImportedRule(parsed[i]);
                parsed[i] = detected.rule; type = detected.type;
            }
            newRules.push({
                id: _mtNewId(),
                name: '',
                type: type,
                rule: parsed[i],
                enable: true
            });
        }
        if (!newRules.length) {
            newRules.push({ id: _mtNewId(), name: '', type: 'namespace', rule: '', enable: true });
        }
        g.rules = newRules;
        /* Авторазворот свёрнутой группы */
        _mtUncollapseGroup(ctx.gid);
        mtRenderGroups();
        MT_STATE.dirty = true;
        window.closeMtBulkRulesModal();
        setTimeout(function() { _mtUncollapseGroup(ctx.gid); }, 0);
        if (typeof _mtSetStatus === 'function') {
            _mtSetStatus('Заменено на ' + parsed.length + ' правил', 'ok');
        }
        if (typeof window.__mtScanDups === 'function') setTimeout(window.__mtScanDups, 100);
        if (typeof window.__mtScanRuleTypes === 'function') setTimeout(window.__mtScanRuleTypes, 150);
    };

    // Клик по кнопке в шапке группы
    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var btn = t.closest('.mt-group-bulk');
        if (!btn) return;
        var card = btn.closest('.mt-group-card');
        if (!card) return;
        var gid = card.getAttribute('data-gid');
        if (!gid) return;
        e.stopPropagation();
        window.mtOpenBulkRules(gid);
    }, true);

    // Горячие клавиши в модалке
    document.addEventListener('keydown', function(e) {
        var m = document.getElementById('mt_bulk_rules_modal');
        if (!m || m.style.display !== 'flex') return;
        if (e.key === 'Escape') {
            e.preventDefault();
            window.closeMtBulkRulesModal();
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'Enter' || e.keyCode === 13)) {
            e.preventDefault();
            window.mtApplyBulkRulesReplace();
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.keyCode === 13)) {
            e.preventDefault();
            window.mtApplyBulkRules();
        }
    }, true);

    if (window.console && console.log) {
        console.log('optiray: MT bulk rules installed');
    }
})();


