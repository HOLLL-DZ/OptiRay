document.addEventListener('DOMContentLoaded', function () {
 const root=document.querySelector('.ping-url-controls');
 if(!root)return;
 const input=root.querySelector('[name="test_url"]'), label=root.querySelector('[name="ping_custom_label"]'), url=root.querySelector('[name="ping_custom_url"]');
 const pick=root.querySelector('#ping_custom_pick'),edit=root.querySelector('#ping_custom_edit'),editor=root.querySelector('#ping_custom_editor'),error=root.querySelector('#ping_custom_error');
 function sync(){
  pick.textContent=label.value.trim()||'Свой';
  pick.title=url.value.trim()||'Настрой свою проверку';
  for(const b of root.querySelectorAll('[data-ping-url]'))b.setAttribute('aria-pressed',String(input.value.trim()===b.dataset.pingUrl));
  pick.setAttribute('aria-pressed',String(!!url.value.trim()&&input.value.trim()===url.value.trim()));
 }
 function show(open){
  if(!open){editor.hidePopover();edit.focus({preventScroll:true});return;}
  editor.showPopover();
  const r=edit.getBoundingClientRect();
  editor.style.left=Math.max(8,Math.min(r.right-editor.offsetWidth,innerWidth-editor.offsetWidth-8))+'px';
  editor.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-editor.offsetHeight-8))+'px';
  label.focus({preventScroll:true});
 }
 editor.addEventListener('toggle',()=>edit.setAttribute('aria-expanded',String(editor.matches(':popover-open'))));
 root.querySelector('#ping_custom_close').onclick=()=>show(false);
 function apply(value){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));sync();}
 for(const b of root.querySelectorAll('[data-ping-url]')){b.title=b.dataset.pingUrl;b.onclick=()=>apply(b.dataset.pingUrl);}
 edit.onclick=()=>show(!editor.matches(':popover-open'));
 pick.onclick=()=>{if(url.value.trim())apply(url.value.trim());else show(true);};
 root.querySelector('#ping_custom_apply').onclick=()=>{
  try{const u=new URL(url.value.trim());if(!['http:','https:'].includes(u.protocol)||!u.hostname)throw Error();}
  catch(e){error.textContent='Укажи полный HTTP или HTTPS адрес';url.focus();return;}
  error.textContent='';apply(url.value.trim());show(false);
 };
 input.addEventListener('input',sync);
 label.addEventListener('input',sync);
 sync();
});

/* Сохраняем native select как источник значения и существующих change-обработчиков. */
(function(){
 var menu,trigger;
 function close(restore){
  if(menu){menu.hidden=true;menu.style.display='none';}
  if(trigger){var old=trigger;old.setAttribute('aria-expanded','false');old.classList.remove('is-menu-attached');delete old.dataset.menuSide;trigger=null;if(restore)old.focus();}
 }
 function open(button,select){
  if(trigger===button){close(true);return;}
  close(false);
  if(typeof _mtCloseGlobalIface==='function')_mtCloseGlobalIface();
  if(typeof _mtCloseGroupIface==='function')_mtCloseGroupIface();
  trigger=button;
  if(!menu){menu=document.createElement('div');menu.id='optiray_select_dd';menu.setAttribute('role','menu');document.body.appendChild(menu);}
  var ruleType = select.matches('select.mt-rule-type');
  var attached = ruleType || select.id === 'mt_group_filter' || select.id === 'xr_group_filter' || select.id === 'server_filter' || select.id === 'server_sort' || !!select.closest('#settings_modal,#router_dns_modal');
  menu.classList.toggle('is-attached',attached);
  menu.classList.toggle('is-rule-type',ruleType);
  menu.style.removeProperty('width');
  delete menu.dataset.side;
  menu.replaceChildren();menu.setAttribute('aria-label',select.getAttribute('aria-label')||'Выбор');
  Array.from(select.options).forEach(function(option){
   if(option.dataset.separator === 'true'){var separator=document.createElement('div');separator.className='optiray-select-separator';separator.setAttribute('role','separator');menu.appendChild(separator);}
   var item=document.createElement('button');item.type='button';
   item.className='mt-group-iface-dd-item'+(option.selected?' is-current':'');
   item.disabled=option.disabled;item.setAttribute('role','menuitemradio');item.setAttribute('aria-checked',String(option.selected));
   var name=document.createElement('div');name.className='mt-global-iface-dd-name';name.textContent=option.textContent;item.appendChild(name);
   item.addEventListener('click',function(){select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));close(true);});
   menu.appendChild(item);
  });
  var owner=select.closest('.modal-overlay,.dns-templates-overlay');
  var ownerLayer=owner?parseInt(getComputedStyle(owner).zIndex,10)||0:0;
  menu.style.setProperty('z-index',String(Math.max(12000,ownerLayer+10)),'important');
  menu.hidden=false;menu.style.display='block';
  var fullList = select.id === 'xray_version_select';
  menu.style.maxHeight = fullList ? 'none' : Math.min(300,innerHeight-24)+'px';
  menu.style.overflowY = fullList ? 'visible' : 'auto';
  var anchor=ruleType?(button.closest('.mt-rule-controls')||button):button;
  var rect=anchor.getBoundingClientRect(),height=menu.offsetHeight;
  if(attached){
   // Press feedback scales the button; anchor to its unscaled layout box.
   var width=anchor.offsetWidth,buttonHeight=anchor.offsetHeight;
   var left=rect.left-(width-rect.width)/2,top=rect.top-(buttonHeight-rect.height)/2,bottom=top+buttonHeight;
   // Keep the trigger sized to its label while allowing all options to fit.
   menu.style.width='max-content';
   var optionWidth=Array.from(menu.querySelectorAll('.mt-global-iface-dd-name')).reduce(function(w,name){return Math.max(w,Math.ceil(name.scrollWidth)+68);},0);
   width=Math.min(Math.max(width,optionWidth,Math.ceil(menu.scrollWidth)+12),innerWidth-24);
   menu.style.width=width+'px';
   left=Math.max(12,Math.min(left,innerWidth-width-12));
   var below=Math.max(0,innerHeight-bottom-12),above=Math.max(0,top-12);
   var side=below>=menu.scrollHeight||below>=above?'below':'above';
   menu.dataset.side=side;button.dataset.menuSide=side;button.classList.add('is-menu-attached');
   menu.style.maxHeight=(side==='below'?below:above)+'px';
   height=menu.offsetHeight;
   menu.style.left=left+'px';
   menu.style.top=(side==='below'?bottom-(ruleType?1:0):top-height+(ruleType?1:0))+'px';
  }else{
   menu.style.left=Math.max(12,Math.min(rect.left,innerWidth-menu.offsetWidth-12))+'px';
   menu.style.top=Math.max(12,rect.bottom+height+8<innerHeight?rect.bottom+6:rect.top-height-6)+'px';
  }
  button.setAttribute('aria-expanded','true');
  (menu.querySelector('[aria-checked="true"]')||menu.firstElementChild).focus();
 }
 window.optirayEnhanceSelect=function(select){
   if(!select||select.dataset.optirayEnhanced)return;
   select.dataset.optirayEnhanced='1';
   var button=document.createElement('button');button.type='button';button.className='optiray-select-trigger';button.dataset.selectId=select.id;
   var filterCount=select.id==='mt_group_filter'?document.getElementById('mt_filter_count'):select.id==='xr_group_filter'?document.getElementById('xr_filter_count'):select.id==='server_filter'?document.getElementById('server_results_count'):null;
   button.setAttribute('aria-label',select.getAttribute('aria-label'));button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','optiray_select_dd');
   function sync(){button.replaceChildren();var text=document.createElement('span');text.textContent=(select.selectedOptions[0]||select.options[0]||{textContent:''}).textContent;button.appendChild(text);if(filterCount)button.appendChild(filterCount);button.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');}
   select.hidden=true;select.style.display='none';select.after(button);sync();
   select.addEventListener('change',sync);
   if(select.matches('.mt-rule-type')) {
    button.style.setProperty('--rule-type-width','145px');
    select.optiraySyncLabel=sync;
   } else {
    new MutationObserver(sync).observe(select,{childList:true,subtree:true,characterData:true});
   }
   button.addEventListener('click',function(e){e.stopPropagation();open(button,select);});
   button.addEventListener('keydown',function(e){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open(button,select);}});
 };
 document.addEventListener('DOMContentLoaded',function(){
  ['server_filter','server_sort','mt_group_filter','xray_version_select','hysteria_version_select','subscription_client_profile'].forEach(function(id){window.optirayEnhanceSelect(document.getElementById(id));});
  function enhanceRuleTypes(root){
   if(root.nodeType!==1 && root.nodeType!==9)return;
   if(root.matches && root.matches('select.mt-rule-type'))window.optirayEnhanceSelect(root);
   root.querySelectorAll('select.mt-rule-type').forEach(window.optirayEnhanceSelect);
  }
  enhanceRuleTypes(document);
  new MutationObserver(function(records){
   records.forEach(function(record){record.addedNodes.forEach(enhanceRuleTypes);});
  }).observe(document.getElementById('mt_modal'),{childList:true,subtree:true});
 });
 document.addEventListener('click',function(e){if(trigger&&!menu.contains(e.target)&&!trigger.contains(e.target))close(false);});
 document.addEventListener('keydown',function(e){
  if(!trigger||!menu||menu.hidden)return;
  if(e.key==='Escape'){e.preventDefault();close(true);}
  else if(e.key==='Tab')close(false);
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
   var items=Array.from(menu.querySelectorAll('button:not(:disabled)')),i=items.indexOf(document.activeElement);
   i=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
   items[i].focus();e.preventDefault();
  }
 });
 window.addEventListener('resize',function(){close(false);});
 window.addEventListener('scroll',function(e){if(!menu||!menu.contains(e.target))close(false);},true);
})();

document.addEventListener('DOMContentLoaded', function () {
 document.querySelectorAll('.keenetic-connections-link').forEach(function (link) {
  const destination = new URL('/otherConnections', location.href);
  destination.port = '';
  link.href = destination.href;
 });
 document.querySelectorAll('.active-socks-name').forEach(function (name) {
  const link = document.createElement('a');
  const destination = new URL('/otherConnections', location.href);
  destination.port = '';
  link.href = destination.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = name.className;
  link.textContent = name.textContent;
  link.title = 'Настройки подключений Keenetic';
  name.replaceWith(link);
 });
});

document.addEventListener('DOMContentLoaded',function(){
 var card=document.querySelector('.header-right > .active-status-card');
 if(!card)return;
 var anchor=card.parentElement,pinned=false,scheduled=false;
 function release(){
  card.classList.remove('is-pinned');card.style.removeProperty('width');card.style.removeProperty('right');
  anchor.style.removeProperty('width');anchor.style.removeProperty('height');pinned=false;
 }
 function update(){
  scheduled=false;
  var rect=anchor.getBoundingClientRect();
  if(rect.top<12){
   if(!pinned){
    var size=card.getBoundingClientRect();
    anchor.style.width=rect.width+'px';anchor.style.height=rect.height+'px';
    card.style.width=size.width+'px';card.classList.add('is-pinned');pinned=true;
   }
   card.style.right=Math.max(12,innerWidth-rect.right)+'px';
  }else if(pinned)release();
 }
 window.addEventListener('scroll',function(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}},{passive:true});
 window.addEventListener('resize',function(){release();update();});
 var contentResizeQueued=false;
 new MutationObserver(function(){
  if(contentResizeQueued)return;
  contentResizeQueued=true;
  requestAnimationFrame(function(){
   contentResizeQueued=false;
   release();
   update();
  });
 }).observe(card,{childList:true,characterData:true,subtree:true});
 update();
});

// A sticky header moves below its normal position only while its section scrolls.
document.addEventListener('DOMContentLoaded', function () {
 const headers = '#servers_container .sub-section > .sub-header, #mt_modal .mt-group-head, #mt_modal .rt-group-head';
 let pending = false;
 function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(function () {
   pending = false;
   const changes = [];
   document.querySelectorAll(headers).forEach(function (head) {
    const section = head.parentElement;
    // Collapsed subscriptions can still show favorites and the active server.
    const stuck = (section.classList.contains('sub-section') || !section.classList.contains('collapsed')) &&
     head.getBoundingClientRect().top > section.getBoundingClientRect().top + section.clientTop + 1;
    if (stuck !== head.classList.contains('is-stuck')) changes.push([head, stuck]);
   });
   for (const [head, stuck] of changes) head.classList.toggle('is-stuck', stuck);
  });
 }
 document.addEventListener('scroll', schedule, {capture:true, passive:true});
 window.addEventListener('resize', schedule);
 const observer = new MutationObserver(schedule);
 for (const root of document.querySelectorAll('#servers_container, #mt_modal')) {
  observer.observe(root, {subtree:true, childList:true, attributes:true, attributeFilter:['class','hidden']});
 }
 schedule();
});

function syncXrayOutboundOrder() {
 var editor=document.getElementById('routing_modal');if(!editor)return;
 var checked=editor.querySelector('input[name="routing_mode"]:checked');
 var sections={};
 ['block','direct','proxy'].forEach(function(cat){
  var groups=editor.querySelector('#rt_groups_'+cat);
  if(groups)sections[cat]=groups.closest('.xr-outbound')||groups.closest('.setting-field');
 });
 if(!sections.block||!sections.direct||!sections.proxy)return;
 var parent=sections.block.parentNode;
 if(sections.direct.parentNode!==parent||sections.proxy.parentNode!==parent)return;
 var order=checked&&checked.value==='direct_default'?['proxy','direct']:['direct','proxy'];
 parent.insertBefore(sections[order[0]],sections.block.nextSibling);
 parent.insertBefore(sections[order[1]],sections[order[0]].nextSibling);
}
document.addEventListener('change',function(event){
 if(event.target.matches('#routing_modal input[name="routing_mode"]'))syncXrayOutboundOrder();
});

(function(){
 var mode='optirout',xrayDirty=false,busy=false,xrayBaseline=null;
 function xraySignature(){
  var editor=document.getElementById('routing_modal'),routing={groups_ui:window.__rt_get_data?window.__rt_get_data():{}};
  var order=editor.querySelector('[name="routing_mode"]:checked');routing.direct_default=!!(order&&order.value==='direct_default');
  ['block','direct','proxy'].forEach(function(cat){routing[cat+'_rules']=editor.querySelector('[name="routing_'+cat+'_rules"]').value;});
  return routingConfigSignature('xray',routing);
 }
 var originalOpenMt=openMtModal,originalCloseMt=closeMtModal;
 function refresh(){
  var modal=document.getElementById('mt_modal');if(!modal)return;
  if(mode==='xray'&&xrayBaseline!==null)xrayDirty=xraySignature()!==xrayBaseline;
  modal.dataset.ruleEngine=mode; syncRoutingHeaderActions(mode);
  var heading=document.getElementById('mt_dialog_title');
  if(heading && heading.tagName!=='BUTTON') {
   var titleButton=document.createElement('button');
   titleButton.type='button';titleButton.id='mt_dialog_title';
   titleButton.className='power-status-button routing-title-power';
   titleButton.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9M6.4 5.6a8 8 0 1 0 11.2 0"/></svg><span></span><span class="power-status-dot" aria-hidden="true"></span>';
   titleButton.onclick=function(){powerButtonClick(this);};
   heading.replaceWith(titleButton);heading=titleButton;
  }
  if(heading){heading.dataset.powerTarget=mode==='xray'?'xray_routing_enabled':'mt_enabled';syncPowerButtons();}
  var editor=document.getElementById('routing_modal');if(editor)editor.hidden=mode!=='xray';
  if(editor)editor.inert=busy;
  var reload=document.getElementById('xr_reload_btn');if(reload)reload.disabled=busy;
  modal.querySelectorAll('[data-rule-mode]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.ruleMode===mode));b.disabled=busy;});
  var save=document.getElementById('mt_save_btn');
  if(save&&mode==='xray'){save.disabled=busy||!xrayDirty;save.setAttribute('aria-disabled',String(save.disabled));save.classList.toggle('mt-save-idle',!xrayDirty);save.classList.remove('mt-blocked','mt-has-dups');save.style.opacity='';}
  if(save&&mode==='optirout'){_mtSetSaveDirty(MT_STATE.dirty);if(window.__mtRefreshSaveBtn)window.__mtRefreshSaveBtn();}
  if(save&&busy){save.disabled=true;save.setAttribute('aria-disabled','true');}
  if(mode==='xray'){var notice=document.getElementById('mt_dirty_notice');if(notice)notice.textContent=xrayDirty?'Есть несохранённые изменения':'';_mtSetStatus(xrayDirty?'Есть несохранённые изменения':'Правила Xray','ok');}
  else if(MT_STATE.config)_mtSetStatus('Конфиг загружен. '+ruCount((MT_STATE.config.groups||[]).length,'группа','группы','групп'),'ok');
 }
 async function loadXrayConfig(){
  var response=await fetch('/api/xray_routing_config',{cache:'no-store'});
  var payload=await response.json();
  if(!response.ok||!payload.ok)throw new Error(payload.error||'Не удалось загрузить правила Xray');
  var backupToggle=document.getElementById('xr_backup_enabled');if(backupToggle)backupToggle.checked=payload.save_backups===true;
  var routing=payload.routing;
  if(!routing||typeof routing!=='object'||Array.isArray(routing))throw new Error('Некорректная конфигурация Xray');
  var groups=JSON.parse(JSON.stringify(routing.groups_ui||{}));
  ['block','direct','proxy'].forEach(function(cat){
   if(groups[cat]!==undefined&&!Array.isArray(groups[cat]))throw new Error('Некорректный список групп Xray');
   if(routing[cat+'_rules']!==undefined&&typeof routing[cat+'_rules']!=='string')throw new Error('Некорректный список правил Xray');
   (groups[cat]||[]).forEach(function(group){if(group&&typeof group==='object')group.collapsed=true;});
  });
  if(!window.__rt_set_data)throw new Error('Редактор правил ещё не готов');
  var editor=document.getElementById('routing_modal');
  editor.querySelector('[name="routing_enabled"]').checked=!!routing.enabled;syncPowerButtons();
  editor.querySelectorAll('[name="routing_mode"]').forEach(function(input){input.checked=input.value===(routing.direct_default?'direct_default':'proxy_default');});
  ['block','direct','proxy'].forEach(function(cat){editor.querySelector('[name="routing_'+cat+'_rules"]').value=routing[cat+'_rules']||'';});
  window.__rt_set_data(groups,{clean:true});syncXrayOutboundOrder();xrayBaseline=xraySignature();xrayDirty=false;
  if(window.refreshXrayGeoCategories)window.refreshXrayGeoCategories();window.refreshRoutingDuplicateBadge?.();
  if(window.filterXrayGroups)window.filterXrayGroups();
  if(window._optirayRoutingKick)window._optirayRoutingKick();
 }
 window.setRoutingPower=async function(toggle,engine){
  var wanted=toggle.checked,previous=!wanted;
  if(busy){toggle.checked=previous;syncPowerButtons();return;}
  busy=true;toggle.disabled=true;refresh();syncPowerButtons();
  try{
   var response=await fetch('/api/routing_power',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({engine:engine,enabled:wanted})});
   var result=await response.json();if(!response.ok||!result.ok)throw new Error(result.error||'Не удалось переключить маршрутизацию');
   toggle.checked=result.enabled;
   if(engine==='optirout'&&MT_STATE.config)MT_STATE.config.enabled=result.enabled;
  }catch(error){toggle.checked=previous;alert(error.message);}
  finally{busy=false;toggle.disabled=false;if(engine==='optirout')mtUpdatePowerUi();refresh();syncPowerButtons();}
 };
 window.setXrayBackupEnabled=async function(toggle){
  if(busy)return;
  var previous=!toggle.checked,error;busy=true;refresh();
  try{
   var response=await fetch('/api/xray_backup_settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:toggle.checked})});
   var result=await response.json();if(!response.ok||!result.ok)throw new Error(result.error||'Не удалось сохранить настройку');
   toggle.checked=result.enabled;
  }catch(e){toggle.checked=previous;error=e.message;}
  finally{busy=false;refresh();if(error)_mtSetStatus(error,'err');}
 };
 window.resetXrayRules=async function(){
  if(busy||!confirm('Сбросить все группы и правила Xray? Конфигурация маршрутизации будет восстановлена по умолчанию.'))return;
  var error;busy=true;refresh();_mtSetStatus('Сброс правил Xray...','');
  try{
   var response=await fetch('/api/xray_reset',{method:'POST'});var result=await response.json();
   if(!response.ok||!result.ok)throw new Error(result.error||'Не удалось сбросить правила');
   await loadXrayConfig();
  }catch(e){error=e.message;}
  finally{busy=false;refresh();if(error)_mtSetStatus(error,'err');else _mtSetStatus('Правила Xray сброшены','ok');}
 };
 window.reloadXrayConfig=async function(){
  if(busy)return;
  if(xrayDirty&&!confirm('Обновить правила из файла? Несохранённые изменения будут потеряны.'))return;
  var error;
  busy=true;refresh();_mtSetStatus('Загрузка правил Xray...','');
  try{await loadXrayConfig();}catch(e){error=e.message;}
  finally{busy=false;refresh();if(error)_mtSetStatus(error,'err');}
 };
 async function openUnified(){
  var searchModal=document.getElementById('mt_modal');
  if(searchModal && searchModal.style.display!=='flex'){
   ['mt_group_search','xr_group_search'].forEach(function(id){var input=document.getElementById(id);if(input)input.value='';});
   ['mt_group_filter','xr_group_filter'].forEach(function(id){
    var sel=document.getElementById(id);
    if(sel && sel.value!=='all'){sel.value='all';sel.dispatchEvent(new Event('change',{bubbles:true}));}
   });
   searchModal.querySelectorAll('details.mt-maintenance').forEach(function(d){d.open=false;});
   var root=searchModal.querySelector('.mt-root');
   if(root)root.scrollTop=0;
   mtFilterGroups();if(window.filterXrayGroups)window.filterXrayGroups();
  }
  if(mode==='optirout')await originalOpenMt();
  else{
   var modal=document.getElementById('mt_modal');
   if(modal.style.display==='flex')return;
   modal.style.display='flex';await window.reloadXrayConfig();
   var xrRoot=modal.querySelector('.mt-root');
   if(xrRoot)xrRoot.scrollTop=0;
   return;
  }
  refresh();
  var finalRoot=searchModal&&searchModal.querySelector('.mt-root');
  if(finalRoot)finalRoot.scrollTop=0;
  if(mode==='xray'&&window._optirayRoutingKick)window._optirayRoutingKick();
 }
 window.handleRoutingClick=function(){openUnified();};
 window.openRoutingModal=openUnified;window.openMtModal=openUnified;
 window.closeMtModal=function(){
  if(busy)return;
  if(mode==='xray'&&xrayDirty&&!confirm('Правила Xray ещё не сохранены. Закрыть редактор?'))return;
  if(mode==='xray'){
   xrayDirty=false;
   document.getElementById('mt_modal').style.display='none';
   return;
  }
  originalCloseMt();
 };
 window.closeRoutingModal=function(){closeMtModal();};
 window.switchRoutingRules=async function(engine){
  if(engine===mode||busy)return;
  if(mode==='xray'&&xrayDirty&&!confirm('Переключить движок? Несохранённые правила Xray будут потеряны.'))return;
  busy=true;refresh();_mtSetStatus('Переключение правил...','');
  try{
   var response=await fetch('/api/routing_rules_mode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({engine:engine})});
   var result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось переключить правила');
   mode=result.engine;
   if(mode==='optirout'&&!MT_STATE.config)await originalOpenMt();
   if(mode==='xray')await loadXrayConfig();
  }catch(error){alert(error.message);}
  finally{busy=false;refresh();}
 };
 window.saveUnifiedRouting=async function(){
  if(busy)return;
  if(mode==='optirout'){if(MT_STATE.dirty)await saveMtConfig();return;}
  if(busy||!xrayDirty)return;
  var editor=document.getElementById('routing_modal');
  function value(name){var input=editor.querySelector('[name="'+name+'"]');return input?input.value:'';}
  var checked=editor.querySelector('[name="routing_mode"]:checked');
  var routing={enabled:editor.querySelector('[name="routing_enabled"]').checked,direct_default:checked&&checked.value==='direct_default',groups_ui:window.__rt_get_data?window.__rt_get_data():{}};
  ['routing_block_rules','routing_direct_rules','routing_proxy_rules'].forEach(function(name){routing[name.replace('routing_','')]=value(name);});
  if(window.xrayDuplicateEntries&&window.xrayDuplicateEntries().length){window.validateXrayGeoReferences();alert('В правилах есть дубли или совпадения между разделами. Уберите подсвеченные повторы перед сохранением.');return;}
  ['block','direct','proxy'].forEach(function(cat){if(window.xrayGeoRulesFirst)routing[cat+'_rules']=window.xrayGeoRulesFirst(routing[cat+'_rules']);});
  busy=true;refresh();_mtSetStatus('Сохранение правил Xray...','');
  try{
   var response=await fetch('/api/routing_rules_mode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({engine:'xray',routing:routing})});
   var result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось сохранить правила');
   ['block','direct','proxy'].forEach(function(cat){editor.querySelector('[name="routing_'+cat+'_rules"]').value=routing[cat+'_rules'];});
   if(window.syncXraySplitFields)window.syncXraySplitFields();
   if(window.validateXrayGeoReferences)window.validateXrayGeoReferences();
   xrayBaseline=xraySignature();xrayDirty=false;
  }catch(error){alert(error.message);}
  finally{busy=false;refresh();}
 };
 document.addEventListener('DOMContentLoaded',function(){
  var link=document.querySelector('.subs-header-actions [data-routing-engine]');
  mode=link&&link.dataset.routingEngine==='xray'?'xray':'optirout';
  var modal=document.getElementById('mt_modal'),editor=document.getElementById('routing_modal');
  editor.className='unified-xray-editor';editor.removeAttribute('onclick');editor.removeAttribute('role');editor.hidden=true;
  var oldHeader=editor.querySelector('.modal-header');
  oldHeader.querySelector('.modal-title').remove();oldHeader.querySelector('.modal-close').remove();oldHeader.querySelector('#routing_save_btn').remove();
  modal.querySelector('.modal-content').insertBefore(editor,modal.querySelector('.mt-modal-footer'));
  var bar=document.createElement('div');bar.className='unified-routing-mode';
  bar.innerHTML='<div class="unified-rule-switch" role="group" aria-label="Движок правил маршрутизации"><button type="button" data-rule-mode="optirout" onclick="switchRoutingRules(this.dataset.ruleMode)">Правила OptiRout</button><button type="button" data-rule-mode="xray" onclick="switchRoutingRules(this.dataset.ruleMode)">Правила Xray</button></div>';
  var headerActions=modal.querySelector('.mt-sticky-top > .modal-header .routing-header-actions');
  headerActions.insertBefore(bar,headerActions.firstChild);
  var xrayIO=oldHeader.querySelector('.rt-io-group');
  xrayIO.classList.add('xray-header-io');
  xrayIO.querySelectorAll('.rt-import-export-btn').forEach(function(button){button.removeAttribute('style');});
  headerActions.insertBefore(xrayIO,bar.nextSibling);
  oldHeader.remove();
  var root=editor.querySelector('.rt-routing-root');
  var toolbar=document.createElement('div');toolbar.className='xr-toolbar mt-sticky-bar';
  var searchToolbar=document.createElement('div');searchToolbar.className='mt-search-toolbar';
  searchToolbar.innerHTML='<input type="search" id="xr_group_search" placeholder="Поиск групп и правил" aria-label="Поиск групп и правил">'+
   '<select id="xr_group_filter" aria-label="Фильтр групп"><option value="all">Все</option><option value="enabled">Включённые</option><option value="disabled">Выключенные</option></select><span class="xr-filter-count" id="xr_filter_count" aria-live="polite"></span>';
  toolbar.append(searchToolbar);
  root.before(toolbar);
  var enable=editor.querySelector('[name="routing_enabled"]').closest('.setting-field');
  enable.classList.add('xr-enable','mt-groups-toolbar');toolbar.prepend(enable);
  var reload=document.createElement('button');reload.type='button';reload.id='xr_reload_btn';reload.className='xr-reload-btn mt-reload-btn';
  reload.title='Перезагрузить конфиг из файла';reload.setAttribute('aria-label','Перезагрузить конфиг');
  reload.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.2 6.2A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.8 5.8"/></svg>';
  reload.addEventListener('click',function(){window.reloadXrayConfig();});searchToolbar.append(reload);
  modal.querySelector('.mt-search-toolbar').append(modal.querySelector('.mt-reload-btn'));
  if(window.optirayEnhanceSelect)window.optirayEnhanceSelect(document.getElementById('xr_group_filter'));
  Array.from(root.children).forEach(function(child){
   var groups=child.querySelector('.rt-groups');
   if(groups){
    child.classList.add('xr-outbound');child.dataset.cat=groups.id.replace('rt_groups_','');
    var body=document.createElement('div');body.className='xr-outbound-body';
    Array.from(child.children).forEach(function(element){if(!element.classList.contains('setting-label'))body.append(element);});
    child.append(body);
    var heading=child.querySelector(':scope > .setting-label');
    if(heading){
     var toggle=document.createElement('button');toggle.type='button';toggle.className='xr-outbound-toggle';
     toggle.setAttribute('aria-label','Свернуть или развернуть аутбаунд');
     body.id='xr_outbound_body_'+child.dataset.cat;toggle.setAttribute('aria-controls',body.id);
     toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
     var key='optiray_xray_outbound_collapsed_'+child.dataset.cat;
     function apply(collapsed){child.classList.toggle('xr-collapsed',collapsed);toggle.setAttribute('aria-expanded',String(!collapsed));}
     var saved=false;try{saved=localStorage.getItem(key)==='1';}catch(e){}apply(saved);
     toggle.addEventListener('click',function(event){
      event.preventDefault();event.stopPropagation();var collapsed=!child.classList.contains('xr-collapsed');
      apply(collapsed);try{localStorage.setItem(key,collapsed?'1':'0');}catch(e){}
     });
     heading.prepend(toggle);
    }
   }
  });
  var maintenance=document.createElement('details');maintenance.className='mt-maintenance xr-maintenance';
  maintenance.innerHTML='<summary>Обслуживание</summary>'+ 
   '<label style="display:flex;align-items:center;gap:8px;margin:16px 0 8px;cursor:pointer;color:var(--text);"><input type="checkbox" id="xr_backup_enabled" onchange="setXrayBackupEnabled(this)">Сохранять резервные копии конфигурации Xray</label>'+ 
   '<p>При включении сохраняются копии перед изменением конфигурации и правил. Хранятся последние 10 копий.</p>'+ 
   '<button type="button" class="btn mt-reset-btn" onclick="resetXrayRules()">Сбросить правила</button>'+ 
   '<p>Восстановление конфигурации маршрутизации Xray по умолчанию.</p>';
  root.append(maintenance);
  syncXrayOutboundOrder();
  var empty=document.createElement('div');empty.className='xr-empty';empty.hidden=true;empty.textContent='Группы не найдены';root.append(empty);
  window.filterXrayGroups=function(){
   var query=document.getElementById('xr_group_search').value.trim().toLowerCase();
   var filter=document.getElementById('xr_group_filter').value;
   var cards=editor.querySelectorAll('.rt-group-card'),visible=0;
   cards.forEach(function(card){
    var values=Array.from(card.querySelectorAll('.rt-group-title,.rt-rule-input')).map(function(input){return input.value;}).join(' ').toLowerCase();
    var matchedRule=false;
    card.querySelectorAll('.rt-group-title,.rt-rule-input').forEach(function(input){
     var match=!!query && input.value.toLowerCase().includes(query);
     input.classList.toggle('routing-search-match',match);
     if(match && input.classList.contains('rt-rule-input'))matchedRule=true;
    });
    if(query && !card.dataset.searchCollapseSaved){card.dataset.searchCollapseSaved='1';card.dataset.searchWasCollapsed=String(card.classList.contains('collapsed'));}
    if(query && matchedRule){card.classList.remove('collapsed');var section=card.closest('.xr-outbound');if(section)section.classList.remove('xr-collapsed');}
    if(!query && card.dataset.searchCollapseSaved){card.classList.toggle('collapsed',card.dataset.searchWasCollapsed==='true');delete card.dataset.searchCollapseSaved;delete card.dataset.searchWasCollapsed;}
    var enabled=card.querySelector('.rt-group-enabled').checked;
    card.hidden=(query&&values.indexOf(query)<0)||(filter==='enabled'&&!enabled)||(filter==='disabled'&&enabled)||(filter==='blocked'&&card.dataset.cat!=='block')||(['block','direct','proxy'].indexOf(filter)>=0&&card.dataset.cat!==filter);
    if(!card.hidden)visible++;
    var count=card.querySelector('.xr-group-count');
    if(count)count.textContent=ruCount(Array.from(card.querySelectorAll('.rt-rule-input')).filter(function(input){return input.value.trim();}).length,'правило','правила','правил');
   });
   editor.querySelectorAll('.xr-outbound').forEach(function(section){
    var categoryMismatch=['block','direct','proxy'].indexOf(filter)>=0&&section.dataset.cat!==filter;
    var matchingGroup=Array.from(section.querySelectorAll('.rt-group-card')).some(function(card){return !card.hidden;});
    var listMatches=query&&section.querySelector('textarea').value.toLowerCase().indexOf(query)>=0;
    section.hidden=categoryMismatch||((query||filter==='enabled'||filter==='disabled'||filter==='blocked')&&!matchingGroup&&!listMatches);
   });
   document.getElementById('xr_filter_count').textContent=visible+'/'+cards.length;
   if(mode==='xray')document.getElementById('mt_filter_count').textContent=visible+'/'+cards.length;
   empty.hidden=Array.from(editor.querySelectorAll('.xr-outbound')).some(function(section){return !section.hidden;});
  };
  ['input','change'].forEach(function(name){editor.addEventListener(name,function(event){
   if(event.optirayValidationOnly||event.target.id==='xr_backup_enabled')return;
   if(event.target.name==='routing_enabled'){if(name==='change')window.setRoutingPower(event.target,'xray');return;}
   window.filterXrayGroups();
   if(event.target.closest('.xr-toolbar')&&event.target.name!=='routing_enabled')return;
   xrayDirty=true;refresh();
  });});
  editor.addEventListener('click',function(event){
   if(event.target.closest('.rt-add-group,.rt-add-group-paste,.rt-add-rule,.rt-rule-del,.rt-group-del')){xrayDirty=true;refresh();}
  });
  window.filterXrayGroups();
  refresh();
 });
})();


function selectPasteMode(button, replace) {
 var toggle=button.closest('.paste-mode-toggle');
 var input=toggle.querySelector('input');input.checked=replace;
 toggle.querySelectorAll('button').forEach(function(item,index){
  item.setAttribute('aria-pressed',String(index===(replace?1:0)));
 });
 input.dispatchEvent(new Event('change',{bubbles:true}));
}

document.addEventListener('DOMContentLoaded',function(){
 var modal=document.getElementById('mt_modal');if(!modal)return;
 var header=modal.querySelector('.mt-sticky-top .routing-header-actions');
 var tools=modal.querySelector('.mt-groups-toolbar'),xrTools=modal.querySelector('.xr-toolbar');
 var search=modal.querySelector('.mt-search-toolbar');
 if(!header||!tools||!xrTools)return;
 var entries=Array.from(header.children).filter(function(el){return el.matches('.rt-io-group,.mt-io-backup');});
 entries.forEach(function(el){var marker=document.createComment('routing action position');el.before(marker);el.__mobilePosition=marker;});
 var media=window.matchMedia('(max-width:760px)');
 function arrange(){entries.forEach(function(el){if(media.matches){if(el.classList.contains('rt-io-group')){header.appendChild(el);}else{(el.classList.contains('xray-header-io')?xrTools:tools).appendChild(el);}}else{el.__mobilePosition.after(el);}});}
 arrange();media.addEventListener('change',arrange);
});

document.addEventListener('DOMContentLoaded',function(){
 var media=window.matchMedia('(max-width:760px)');
 function arrangeModalScroll(){
  ['mt_modal','settings_modal','router_dns_modal','dns_templates_modal'].forEach(function(id){
   var modal=document.getElementById(id);if(!modal)return;
   var content=modal.querySelector(':scope > .modal-content');if(!content)return;
   var wrapper=content.querySelector(':scope > .mobile-modal-scroll');
   if(media.matches&&!wrapper){
    var footer=content.querySelector(':scope > .mt-modal-footer,:scope > .modal-footer-btns');
    if(!footer)return;
    wrapper=document.createElement('div');wrapper.className='mobile-modal-scroll';
    var children=Array.from(content.children).filter(function(child){return child!==footer;});
    content.insertBefore(wrapper,footer);children.forEach(function(child){wrapper.appendChild(child);});
   }else if(!media.matches&&wrapper){while(wrapper.firstChild)content.insertBefore(wrapper.firstChild,wrapper);wrapper.remove();}
  });
 }
 arrangeModalScroll();media.addEventListener('change',arrangeModalScroll);
});

document.addEventListener('DOMContentLoaded',function(){
 var names=document.getElementById('subs_names_container'),row=document.querySelector('.subs-header-row');
 if(!names||!row)return;
 var chips=names.querySelectorAll('.subs-name-chip');
 chips.forEach(function(chip){chip.title=chip.textContent.trim();});
 var track=document.createElement('div');track.className='subs-ticker-track';
 chips.forEach(function(chip){track.appendChild(chip);});names.appendChild(track);
 names.classList.add('subs-ticker');
 var copies=Array.from(chips).map(function(chip){
  var copy=chip.cloneNode(true);copy.setAttribute('aria-hidden','true');
  copy.classList.add('subs-ticker-copy');track.appendChild(copy);return copy;
 });
 var distance=0,offset=0,paused=false,lastTime=0;
 function measureTicker(){
  var total=Array.from(chips).reduce(function(width,chip){return width+chip.getBoundingClientRect().width;},0);
  var style=getComputedStyle(names);
  var border=style.boxSizing==='border-box'?(parseFloat(style.borderLeftWidth)||0)+(parseFloat(style.borderRightWidth)||0):0;
  names.style.setProperty('--subs-content-width',(total+border)+'px');
  // clientWidth is rounded and excludes the border; a subpixel difference is not overflow.
  distance=total>names.clientWidth+1&&names.clientWidth>0&&!reducedMotion.matches?total:0;
  copies.forEach(function(copy){copy.hidden=!distance;});
  if(!distance){offset=0;track.style.transform='none';}
 }
 var tickerResize=new ResizeObserver(measureTicker);
 tickerResize.observe(names);
 chips.forEach(function(chip){tickerResize.observe(chip);});
 new MutationObserver(function(records){
  records.forEach(function(record){var index=Array.from(chips).indexOf(record.target);if(index>=0)copies[index].setAttribute('style',chips[index].getAttribute('style')||'');});
 }).observe(track,{attributes:true,subtree:true,attributeFilter:['style']});
 names.addEventListener('mouseenter',function(){paused=true;});
 names.addEventListener('mouseleave',function(){paused=false;});
 var reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 reducedMotion.addEventListener('change',measureTicker);
 function tick(time){
  var elapsed=lastTime?Math.min(time-lastTime,100):0;lastTime=time;
  if(distance&&!paused&&!reducedMotion.matches&&names.offsetWidth){
   offset=(offset+elapsed*.025)%distance;
   track.style.transform='translateX(-'+offset+'px)';
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
 var marker=document.createComment('subscription labels original position');names.before(marker);
 var toggle=document.getElementById('subs_collapse_btn');
 if(!toggle)return;
 var group=document.createElement('div');group.className='subs-header-group';
 group.setAttribute('role','group');group.setAttribute('aria-label','Подписки');
 row.insertBefore(group,toggle);
 var media=window.matchMedia('(min-width:761px)');
 function arrange(){
  group.hidden=!media.matches;
  if(media.matches){group.append(toggle,names);}
  else{row.insertBefore(toggle,group);marker.after(names);}
 }
 arrange();media.addEventListener('change',arrange);
});

function ruCount(number,one,few,many){
 var n=Math.abs(Number(number)),last=n%10,lastTwo=n%100;
 return number+' '+(lastTwo>=11&&lastTwo<=14?many:last===1?one:last>=2&&last<=4?few:many);
}

document.addEventListener('DOMContentLoaded',function(){
 var panel=document.querySelector('.active-status-card'),name=document.getElementById('active-srv-name'),flag=document.getElementById('active-server-flag');
 if(!panel||!name||!flag)return;
 function clean(value){return value.replace(/^[\u{1F1E6}-\u{1F1FF}]{2}[\uFE0F\u200D]*\s*/u,'');}
 function update(){
  var raw=name.textContent.trim(),label=clean(raw);
  var card=Array.from(document.querySelectorAll('#servers_container .server-card')).find(function(el){return el.dataset.name===raw||clean(el.dataset.name||'')===label;});
  if(card){
   var section=card.closest('.sub-section'),image=card.querySelector('.srv-flag');
   if(section&&/^#[0-9a-f]{6}$/i.test(section.dataset.subcolor||''))panel.style.setProperty('--active-subscription-color',section.dataset.subcolor);
   flag.replaceChildren();if(image)flag.appendChild(image.cloneNode(true));
  }
  if(raw!==label)name.textContent=label;
 }
 update();new MutationObserver(update).observe(name,{childList:true,characterData:true,subtree:true});
});

async function toggleOptirayPower(toggle){
 if(toggle.disabled)return;var wanted=toggle.checked,status=document.getElementById('optiray_power_status');toggle.disabled=true;syncPowerButtons();var label=document.getElementById('optiray_power_label');if(label)label.textContent=wanted?'OptiRay вкл.':'OptiRay выкл.';if(status)status.textContent=wanted?'Включение…':'Отключение…';
 try{var response=await fetch('/api/optiray_enabled',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:wanted})});var data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||'Ошибка переключения');if(status)status.textContent=wanted?'OptiRay включён':'OptiRay выключен';await new Promise(function(resolve){setTimeout(resolve,3000)});window.location.reload();}
 catch(error){toggle.checked=!wanted;if(label)label.textContent=toggle.checked?'OptiRay вкл.':'OptiRay выкл.';if(status)status.textContent=error.message;await new Promise(function(resolve){setTimeout(resolve,3000)});toggle.disabled=false;syncPowerButtons();}
}

function mtUpdatePowerUi(){
 var enabled=!MT_STATE.config||MT_STATE.config.enabled!==false;
 var toggle=document.getElementById('mt_enabled'),label=document.getElementById('mt_power_label'),groups=document.getElementById('mt_groups_container');
 if(toggle)toggle.checked=enabled;if(label)label.textContent=enabled?'OptiRout вкл.':'OptiRout выкл.';
 if(groups)groups.classList.toggle('optirout-disabled',!enabled);syncPowerButtons();
}
function mtPowerChanged(toggle){if(!MT_STATE.config)return;window.setRoutingPower(toggle,'optirout');}

function syncPowerButtons(){
 document.querySelectorAll('[data-power-target]').forEach(function(button){
  var input=document.getElementById(button.dataset.powerTarget);if(!input)return;
  var name=button.dataset.powerTarget==='optiray_power'?'OptiRay':button.dataset.powerTarget==='mt_enabled'?'OptiRout':'Xray Routing';
  button.setAttribute('aria-pressed',String(input.checked));button.disabled=input.disabled;if(button.classList.contains('routing-title-power'))button.title=name+': '+(input.checked?'Включён':'Выключен');
  button.querySelector('span').textContent=button.classList.contains('routing-title-power')?name:name+(input.checked?' вкл.':' выкл.');
  button.setAttribute('aria-label',(input.checked?'Выключить ':'Включить ')+name);
 });
}
function powerButtonClick(button){
 var input=document.getElementById(button.dataset.powerTarget);if(!input||button.disabled)return;
 input.checked=!input.checked;syncPowerButtons();
 if(input.id==='optiray_power'){toggleOptirayPower(input);}
 else if(input.id==='mt_enabled'){mtPowerChanged(input);}
 else{input.dispatchEvent(new Event('change',{bubbles:true}));}
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',syncPowerButtons);}else{syncPowerButtons();}

function subscriptionDisclosureIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="12" height="16" rx="2"/><path d="M5 8h6M5 12h6M5 16h3"/><path class="subs-disclosure-chevron" d="m17 9 3 3-3 3"/></svg>';
}
// Anchor the native color picker to the subscription accent.
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('#subs_container .sub-row').forEach(function (row) {
        var picker = row.querySelector('.color-btn');
        if (!picker) return;
        row.appendChild(picker);
        var oldControls = row.querySelector('.color-picker-group');
        if (oldControls) oldControls.remove();
        picker.setAttribute('aria-label', 'Выбрать цвет подписки');
        picker.addEventListener('input', function () {
            previewSubscriptionColor(Number(row.dataset.subId), picker.value);
        });
    });
});
