/* ==== Touch-based drag&drop для групп и правил ==== */
(function() {
    'use strict';
    if (window.__TOUCH_DND_INSTALLED) return;
    window.__TOUCH_DND_INSTALLED = true;

    var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (!isTouch) return;

    var drag = null;

    /* --- Поиск drag-ручки под пальцем --- */
    function findHandle(x, y) {
        var el = document.elementFromPoint(x, y);
        if (!el || !el.closest) return null;

        // OptiRout: группа
        var h = el.closest('#mt_modal .mt-group-drag');
        if (h) {
            var c = h.closest('#mt_groups_container .mt-group-card');
            if (c) return { handle: h, item: c, kind: 'mt-group' };
        }
        // OptiRout: правило
        h = el.closest('#mt_modal .mt-rule-drag');
        if (h) {
            var r = h.closest('.mt-rule');
            if (r) return { handle: h, item: r, kind: 'mt-rule' };
        }
        // Routing: группа
        h = el.closest('#routing_modal .rt-group-drag');
        if (h) {
            var g = h.closest('.rt-group-card');
            if (g) return { handle: h, item: g, kind: 'rt-group' };
        }
        // Routing: правило
        h = el.closest('#routing_modal .rt-rule-drag');
        if (h) {
            var rr = h.closest('.rt-rule');
            if (rr) return { handle: h, item: rr, kind: 'rt-rule' };
        }
        return null;
    }

    /* --- Селектор "братьев" (куда можно бросить) --- */
    function sibSelector(kind) {
        if (kind === 'mt-group') return '#mt_groups_container > .mt-group-card';
        if (kind === 'mt-rule')  return '.mt-rules > .mt-rule';
        if (kind === 'rt-group') return '.rt-groups > .rt-group-card';
        if (kind === 'rt-rule')  return '.rt-rules > .rt-rule';
        return null;
    }

    /* --- Поиск цели под пальцем (исключая dragged элемент) --- */
    function findTarget(x, y, state) {
        var prevPE = state.item.style.pointerEvents;
        state.item.style.pointerEvents = 'none';
        var el = document.elementFromPoint(x, y);
        state.item.style.pointerEvents = prevPE || '';
        if (!el || !el.closest) return null;

        var sel = sibSelector(state.kind);
        if (!sel) return null;
        var t = el.closest(sel);
        if (!t || t === state.item) return null;
        if (t.parentNode !== state.item.parentNode) return null;
        return t;
    }

    function clearHints(kind) {
        var modal = (kind.indexOf('mt-') === 0) ? '#mt_modal' : '#routing_modal';
        var els = document.querySelectorAll(
            modal + ' .drag-over-top, ' + modal + ' .drag-over-bottom');
        for (var i = 0; i < els.length; i++) {
            els[i].classList.remove('drag-over-top');
            els[i].classList.remove('drag-over-bottom');
        }
    }

    function markDirty(kind) {
        if (kind.indexOf('mt-') === 0) {
            try { MT_STATE.dirty = true; } catch(e) {}
            try { _mtCollectFromUi(true); } catch(e) {}
            return;
        }
        var btn = document.getElementById('routing_save_btn');
        if (btn && !btn.classList.contains('routing-dirty')) {
            btn.classList.add('routing-dirty');
        }
    }

    /* --- touchstart --- */
    document.addEventListener('touchstart', function(e) {
        if (e.touches.length !== 1) return;
        var t = e.touches[0];
        var found = findHandle(t.clientX, t.clientY);
        if (!found) return;

        // Блокируем emulated mousedown/click по ручке —
        // иначе сработают HTML5-обработчики, которые только мешают
        if (e.cancelable) e.preventDefault();

        drag = {
            item: found.item,
            kind: found.kind,
            startX: t.clientX,
            startY: t.clientY,
            active: false,
            lastTarget: null
        };
    }, { passive: false, capture: true });

    /* --- touchmove --- */
    document.addEventListener('touchmove', function(e) {
        if (!drag) return;
        if (e.touches.length !== 1) return;
        var t = e.touches[0];

        // Если DOM перерисовался (например, periodic scan) — прекращаем drag
        if (!drag.item || !drag.item.isConnected) {
            drag = null;
            return;
        }

        // Активация после сдвига >6px
        if (!drag.active) {
            var dx = t.clientX - drag.startX;
            var dy = t.clientY - drag.startY;
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
            drag.active = true;
            drag.item.classList.add('dragging');
            drag.item.style.pointerEvents = 'none';
            if (navigator.vibrate) {
                try { navigator.vibrate(12); } catch(_) {}
            }
        }

        if (e.cancelable) e.preventDefault();

        clearHints(drag.kind);
        var target = findTarget(t.clientX, t.clientY, drag);
        if (target) {
            var rect = target.getBoundingClientRect();
            var after = t.clientY > rect.top + rect.height / 2;
            target.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
            var parent = target.parentNode;
            parent.insertBefore(drag.item,
                after ? target.nextSibling : target);
            drag.lastTarget = target;
        }
    }, { passive: false, capture: true });

    /* --- touchend / touchcancel --- */
    function endTouch() {
        if (!drag) return;
        var d = drag;
        drag = null;
        if (d.active) {
            clearHints(d.kind);
            if (d.item) {
                d.item.classList.remove('dragging');
                d.item.style.pointerEvents = '';
            }
            markDirty(d.kind);
            if (navigator.vibrate) {
                try { navigator.vibrate(8); } catch(_) {}
            }
        }
    }
    document.addEventListener('touchend', endTouch, { passive: true, capture: true });
    document.addEventListener('touchcancel', endTouch, { passive: true, capture: true });

    if (window.console && console.log) {
        console.log('optiray: touch DnD installed (groups + rules)');
    }
})();

function selectSettingsTab(key) {
    var modal = document.getElementById('settings_modal');
    if (!modal) return;
    window.optiraySettingsTab = key;
    modal.querySelectorAll('.settings-panel').forEach(function(panel) {
        panel.hidden = panel.id !== 'settings_panel_' + key;
    });
    modal.querySelectorAll('[data-settings-tab]').forEach(function(button) {
        if (button.dataset.settingsTab === key) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
    modal.querySelector('.settings-scroll').scrollTop = 0;
    if (key === 'cores') { loadXrayVersions(); checkHysteria(); }
    if (key === 'routing') loadGeoData();
    if (key === 'themes') syncAppearanceChoices();
}
document.addEventListener('keydown', function(event) {
    var modal = document.getElementById('settings_modal');
    if (!modal || modal.style.display !== 'flex') return;
    if (event.key === 'Escape') { closeSettingsModal(); return; }
    if (event.key !== 'Tab') return;
    var items = Array.from(modal.querySelectorAll('button, input, select, textarea, a[href]')).filter(function(el) {
        return !el.disabled && el.getClientRects().length > 0;
    });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
    }
});

function mtFilterGroups() {
 if(document.getElementById('mt_modal')?.dataset.ruleEngine==='xray'){syncSharedXraySearch();return;}
 var cont = document.getElementById('mt_groups_container');
 if (!cont) return;
 var search = document.getElementById('mt_group_search');
 var filter = document.getElementById('mt_group_filter');
 var query = (search ? search.value : '').trim().toLowerCase();
 var mode = filter ? filter.value : 'all';
 var cards = cont.querySelectorAll('.mt-group-card');
 var visible = 0;
 cards.forEach(function(card) {
  var name = card.querySelector('.mt-group-name');
  var check = card.querySelector('.mt-group-enable');
  var enabled = !check || check.checked;
  var group = MT_STATE.config?.groups?.find(function(g){return g.id === card.dataset.gid;});
  var ruleInputs = Array.from(card.querySelectorAll('.mt-rule-input'));
  var values = card.dataset.rulesDeferred === '1' ? (group?.rules || []).map(function(rule) { return String(rule.rule || ''); }) : ruleInputs.map(function(input) { return input.value; });
  if (group?.geo_source) values = (group.rules || []).map(function(rule) { return String(rule.rule || ''); });
  var ruleMatch = !!query && values.some(function(value) { return value.toLowerCase().includes(query); });
  if (ruleMatch && card.dataset.rulesDeferred === '1') {
   _mtEnsureGroupRules(card);
   ruleInputs = Array.from(card.querySelectorAll('.mt-rule-input'));
  }
  ruleInputs.forEach(function(input) { input.classList.toggle('routing-search-match', !!query && input.value.toLowerCase().includes(query)); });
  if(name)name.classList.toggle('routing-search-match', !!query && name.value.toLowerCase().includes(query));
  if(query && !card.dataset.searchCollapseSaved){
   card.dataset.searchCollapseSaved='1';card.dataset.searchWasCollapsed=String(card.classList.contains('collapsed'));
  }
  if(query && ruleMatch){card.classList.remove('collapsed');}
  if(!query && card.dataset.searchCollapseSaved){
   card.classList.toggle('collapsed',card.dataset.searchWasCollapsed==='true');
   delete card.dataset.searchCollapseSaved;delete card.dataset.searchWasCollapsed;
  }
  var toggle=card.querySelector('.mt-group-toggle');
  if(toggle){toggle.title=card.classList.contains('collapsed')?'Развернуть':'Свернуть';toggle.setAttribute('aria-expanded',String(!card.classList.contains('collapsed')));}
  var text = ((name ? name.value : '') + ' ' + values.join(' ')).toLowerCase();
  card.hidden = !!((query && text.indexOf(query) < 0) || (mode === 'enabled' && !enabled) || (mode === 'disabled' && enabled) || (mode === 'blocked' && card.querySelector('.mt-group-iface')?.value !== 'blackhole'));
  if (!card.hidden) visible++;
  var head = card.querySelector('.mt-group-head');
  if (head && name) {
   var badge = head.querySelector('.mt-group-rule-count');
   if (!badge) { badge = document.createElement('span'); badge.className = 'mt-group-rule-count'; name.after(badge); }
   var count = group?.geo_source ? group.rules.length : values.filter(function(value) { return value.trim(); }).length;
   var n = count % 100, last = count % 10;
   badge.textContent = count + ' ' + (n >= 11 && n <= 14 ? 'правил' : last === 1 ? 'правило' : last >= 2 && last <= 4 ? 'правила' : 'правил');
  }
 });
 var summary = document.getElementById('mt_filter_count');
 if (summary) summary.textContent = visible + '/' + cards.length;
 var empty = document.getElementById('mt_filter_empty');
 if (empty) empty.hidden = cards.length === 0 || visible > 0;
}
document.addEventListener('DOMContentLoaded', function() {
 var cont = document.getElementById('mt_groups_container');
 if (!cont) return;
 new MutationObserver(mtFilterGroups).observe(cont, {childList:true});
});
document.addEventListener('change', function(event) {
 if (event.target.matches('.mt-group-enable')) mtFilterGroups();
});

(function() {
 var trigger = null, menu = null;
 window._mtCloseGroupIface = close;
 function close() {
  if (menu) menu.style.display = 'none';
  if (trigger) {
   trigger.setAttribute('aria-expanded', 'false');
   trigger.classList.remove('is-menu-attached');
   delete trigger.dataset.menuSide;
  }
  trigger = null;
 }
 function open(button) {
  if (trigger === button) { close(); return; }
  close();
  if (typeof _mtCloseGlobalIface === 'function') _mtCloseGlobalIface();
  trigger = button;
  var select = button.closest('.mt-iface-picker').querySelector('.mt-group-iface');
  if (!menu) {
   menu = document.createElement('div'); menu.id = 'mt_group_iface_dd';
   menu.className = 'mt-global-iface-dd is-attached'; menu.setAttribute('role','menu');
   menu.setAttribute('aria-label','Интерфейс группы'); document.body.appendChild(menu);
  }
  menu.replaceChildren();
  Array.from(select.options).forEach(function(option) {
   if (option.hidden) return;
   var item = document.createElement('button'); item.type = 'button';
   item.className = 'mt-group-iface-dd-item' + (option.selected ? ' is-current' : '');
   item.setAttribute('role','menuitemradio'); item.setAttribute('aria-checked', String(option.selected));
   var name = document.createElement('div'); name.className = 'mt-global-iface-dd-name';
   name.textContent = option.dataset.name || option.value || 'Не выбрано'; item.appendChild(name);
   if (option.dataset.desc) {
    var desc = document.createElement('div'); desc.className = 'mt-global-iface-dd-desc';
    desc.textContent = option.dataset.desc; item.appendChild(desc);
   }
   item.addEventListener('click', function() {
    select.value = option.value; select.dispatchEvent(new Event('change', {bubbles:true}));
    var restore = trigger; close(); if (restore) restore.focus();
   }); menu.appendChild(item);
  });
  button.classList.add('is-menu-attached');
  var group = button.closest('.mt-group-controls');
  var rect = (group || button).getBoundingClientRect();
  menu.style.display = 'block';
  menu.style.width = 'max-content';
  menu.style.maxHeight = Math.min(300,innerHeight - 24) + 'px';
  var optionWidth = Array.from(menu.querySelectorAll('.mt-global-iface-dd-name,.mt-global-iface-dd-desc')).reduce(function(width,label) {
   return Math.max(width,label.scrollWidth + 48);
  },0);
  var width = Math.min(Math.max(button.offsetWidth + 2,220,optionWidth),innerWidth - 24);
  menu.style.width = width + 'px';
  var below = Math.max(0,innerHeight - rect.bottom - 12);
  var above = Math.max(0,rect.top - 12);
  var side = menu.offsetHeight <= below || below >= above ? 'below' : 'above';
  menu.dataset.side = side;
  button.dataset.menuSide = side;
  menu.style.maxHeight = Math.min(300,side === 'below' ? below : above) + 'px';
  menu.style.left = Math.max(12,Math.min(rect.left,innerWidth - width - 12)) + 'px';
  menu.style.top = (side === 'below' ? rect.bottom - 1 : rect.top - menu.offsetHeight + 1) + 'px';
  button.setAttribute('aria-expanded','true');
  (menu.querySelector('[aria-checked="true"]') || menu.firstElementChild).focus();
 }
 document.addEventListener('click', function(event) {
  var button = event.target.closest('#mt_modal button.mt-iface-display');
  if (button) { open(button); return; }
  if (!menu || !menu.contains(event.target)) close();
 });
 document.addEventListener('keydown', function(event) {
  if (!trigger || !menu || menu.style.display === 'none') return;
  if (event.key === 'Escape') { var restore = trigger; close(); restore.focus(); event.preventDefault(); }
  if (event.key === 'Tab') close();
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
   var items = Array.from(menu.querySelectorAll('button'));
   var i = items.indexOf(document.activeElement);
   items[(i + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); event.preventDefault();
  }
 });
 window.addEventListener('resize',close);
 window.addEventListener('scroll',function(event) { if (!menu || !menu.contains(event.target)) close(); },true);
})();


document.addEventListener('DOMContentLoaded', function () {
 const bar = document.querySelector('#settings_modal .settings-sidebar');
 if (!bar) return;
 let drag = null, suppressClick = false;
 bar.addEventListener('pointerdown', function (e) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || !matchMedia('(max-width:760px)').matches) return;
  drag = {id:e.pointerId,x:e.clientX,scroll:bar.scrollLeft,moved:false};
  suppressClick = false;
 });
 bar.addEventListener('pointermove', function (e) {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.moved && Math.abs(e.clientX-drag.x)<5) return;
  if (!drag.moved) {drag.moved=true;bar.setPointerCapture(e.pointerId);bar.classList.add('is-dragging');}
  bar.scrollLeft=drag.scroll-(e.clientX-drag.x);
  e.preventDefault();
 });
 const end = function(e) {
  if (!drag || drag.id!==e.pointerId) return;
  suppressClick=drag.moved;
  if(bar.hasPointerCapture(e.pointerId))bar.releasePointerCapture(e.pointerId);
  bar.classList.remove('is-dragging');drag=null;
  setTimeout(()=>{suppressClick=false;},0);
 };
 bar.addEventListener('pointerup',end);
 bar.addEventListener('pointercancel',end);
 bar.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)drag=null;});
 bar.addEventListener('click',function(e){if(suppressClick){e.preventDefault();e.stopImmediatePropagation();}},true);
 bar.addEventListener('wheel',function(e){
  if(!matchMedia('(max-width:760px)').matches || bar.scrollWidth<=bar.clientWidth)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  const old=bar.scrollLeft;bar.scrollLeft+=delta;
  if(bar.scrollLeft!==old)e.preventDefault();
 },{passive:false});
});
