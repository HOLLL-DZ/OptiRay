/* Automatic server selection uses a wand icon. */
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('#servers_container .sub-actions .btn-auto-select').forEach(function (button) {
        if (button.querySelector('.auto-select-icon')) return;
        button.insertAdjacentHTML('afterbegin', '<svg class="action-icon auto-select-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>');
    });
});

// Engine icons for the header mode switch.
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('#mt_modal .unified-rule-switch > button').forEach(function (button) {
        var path = button.dataset.ruleMode === 'optirout'
            ? '<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="16" width="5" height="5" rx="1"/><path d="M5.5 8v3.5h13V8M12 11.5V16"/>'
            : '<path d="m13 2-9 12h7l-1 8 10-12h-7Z"/>';
        button.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>');
    });
});

// Files entering/leaving the panel and a restore history icon.
document.addEventListener('DOMContentLoaded', function () {
    var icons = {
        '.mt-io-import': ['Восстановить из файла', '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/>'],
        '.mt-io-export': ['Сохранить в файл', '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"/><path d="M14 2v6h6M12 18v-7m-3 3 3-3 3 3"/>'],
        '.mt-io-backup': ['Восстановить правила из резервной копии', '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/><path d="M12 7v5l3 2"/>']
    };
    Object.keys(icons).forEach(function (selector) {
        document.querySelectorAll('#mt_modal .routing-header-actions ' + selector).forEach(function (button) {
            button.title=icons[selector][0];button.setAttribute('aria-label',button.title);
            button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[selector][1]+'</svg>';
        });
    });
});

// Labeled routing toolbar actions.
document.addEventListener('DOMContentLoaded', function () {
    var actions = {
        '.mt-add-group':['Добавить','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>'],
        '.mt-global-iface-btn':['Интерфейс','<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="16" width="5" height="5" rx="1"/><path d="M5.5 8v3h13V8M12 11v5"/>'],
        '.mt-paste-group-btn':['Вставить','<path d="M8 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-3M10 3v4h6V3M2 12h10m-4-4 4 4-4 4"/>'],
        '.mt-reload-btn':['Обновить','<path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/>']
    };
    Object.keys(actions).forEach(function(selector){
        document.querySelectorAll('#mt_modal .mt-sticky-bar '+selector).forEach(function(button){
            button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+actions[selector][1]+'</svg><span>'+actions[selector][0]+'</span>';
        });
    });
});

// Place clipboard import directly after adding a routing group.
document.addEventListener('DOMContentLoaded', function () {
    var add=document.querySelector('#mt_modal .mt-groups-toolbar .mt-add-group');
    var paste=document.querySelector('#mt_modal .mt-groups-toolbar .mt-paste-group-btn');
    if(add && paste){
        add.after(paste);
        var label=paste.querySelector('span');
        if(label)label.textContent='Из буфера';
    }
});

document.addEventListener('DOMContentLoaded', function () {
    var button=document.querySelector('#mt_modal .mt-global-iface-btn');
    if(button){var icon=button.querySelector('svg');if(icon)icon.innerHTML='<path d="M5 4h14v12l-3 4H8l-3-4Z"/><path d="M8 4v5M11 4v5M14 4v5M17 4v5M9 20v2M15 20v2"/>';}
});

// Add a subscription beside its disclosure control, retaining collapse visibility.
document.addEventListener('DOMContentLoaded', function () {
    var row=document.getElementById('subs_add_row');
    var group=document.querySelector('.subs-header-group');
    if(!row || !group)return;
    group.after(row);
    var button=row.querySelector('button');
    button.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v8M8 12h8"/></svg><span>Добавить подключение</span>';
    var subscriptions=document.getElementById('subs_container');
    row.style.display=subscriptions && subscriptions.style.display==='none'?'none':'';
});

// Keep the add action inside the same compact group as the disclosure.
document.addEventListener('DOMContentLoaded', function () {
    var toggle=document.getElementById('subs_collapse_btn');
    var add=document.getElementById('subs_add_row');
    if(toggle && add)toggle.after(add);
});

document.addEventListener('DOMContentLoaded', function () {
    var actions=document.querySelector('#mt_modal .routing-header-actions');
    var toggle=actions && actions.querySelector('.unified-routing-mode');
    if(actions && toggle){
        Array.from(actions.children).filter(function(el){return el.classList.contains('rt-io-group') || el.classList.contains('xray-header-io');}).forEach(function(el){actions.insertBefore(el,toggle);});
    }
    var close=document.querySelector('#mt_modal .mt-sticky-top > .modal-header > button.modal-close');
    if(close)close.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
});

document.addEventListener('DOMContentLoaded', function () {
    var actions=document.querySelector('#mt_modal .routing-header-actions');
    var toggle=actions && actions.querySelector('.unified-routing-mode');
    if(!toggle)return;
    Array.from(actions.children).filter(function(el){return el.classList.contains('rt-io-group');}).forEach(function(button){
        actions.insertBefore(button,toggle);
    });
});

function syncSharedXraySearch(){
 var search=document.getElementById('xr_group_search'),filter=document.getElementById('xr_group_filter');
 if(!search||!filter)return;
 search.value=document.getElementById('mt_group_search').value;
 var selectedFilter=document.getElementById('mt_group_filter').value;
 if(selectedFilter==='blocked')selectedFilter='all';
 filter.value=selectedFilter;
 if(window.filterXrayGroups)window.filterXrayGroups();
}
function syncRoutingHeaderActions(mode){
 var sharedFilter=document.getElementById('mt_group_filter');
 if(sharedFilter){
  var blockedOption=sharedFilter.querySelector('option[value=blocked]');
  if(mode==='xray' && blockedOption){
   if(sharedFilter.value==='blocked')sharedFilter.value='all';
   blockedOption.remove();
   sharedFilter.dispatchEvent(new Event('change',{bubbles:true}));
  }else if(mode!=='xray' && !blockedOption){
   var option=document.createElement('option');option.value='blocked';option.textContent='Заблокированные';sharedFilter.appendChild(option);
  }
 }
 var toolbar=document.querySelector('#mt_modal .mt-groups-toolbar');if(!toolbar)return;
 var add=toolbar.querySelector('.mt-add-group'),paste=toolbar.querySelector('.mt-paste-group-btn'),iface=toolbar.querySelector('.mt-global-iface-btn'),reload=document.querySelector('#mt_modal .mt-sticky-bar .mt-reload-btn');
 if(!add.dataset.originalClick){add.dataset.originalClick=add.getAttribute('onclick');paste.dataset.originalClick=paste.getAttribute('onclick');reload.dataset.originalClick=reload.getAttribute('onclick');}
 if(mode==='xray'){
  add.onclick=function(){document.querySelector('#routing_modal .rt-add-group')?.click();};
  paste.onclick=function(){document.querySelector('#routing_modal .rt-add-group-paste')?.click();};
  reload.onclick=function(){window.reloadXrayConfig();};
  iface.style.setProperty('display','none','important');
  syncSharedXraySearch();
 }else{
  if(add.openOptiroutMenu)add.onclick=add.openOptiroutMenu;else add.setAttribute('onclick',add.dataset.originalClick);paste.setAttribute('onclick',paste.dataset.originalClick);reload.setAttribute('onclick',reload.dataset.originalClick);
  iface.style.removeProperty('display');
 }
}
document.addEventListener('DOMContentLoaded', function () {
    var icons={
        '.btn-pingfav':'<path d="'+favoriteBookmarkPath+'"/>',
        '.btn-pingtcp':'<rect x="2" y="8" width="5" height="8" rx="1"/><rect x="17" y="8" width="5" height="8" rx="1"/><path d="M7 10h10M7 14h10M4 5v3M20 5v3"/>',
        '.btn-pingall':'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>',
        '.btn-stop':'<rect x="5" y="5" width="14" height="14" rx="2"/>'
    };
    Object.keys(icons).forEach(function(selector){var svg=document.querySelector('#global_ping_row '+selector+' svg');if(svg){svg.setAttribute('stroke-width','1.7');svg.innerHTML=icons[selector];}});
});

function showMaintenanceWait(mode,title,status){
 var modal=document.getElementById('wait_modal');
 var animation=modal.querySelector('.update-spinner');
 if(!animation.dataset.originalMarkup)animation.dataset.originalMarkup=animation.innerHTML;
 modal.dataset.operation=mode;
 animation.classList.add('maintenance-animation');
 animation.innerHTML='<svg viewBox="0 0 160 80" fill="none"><g class="maintenance-file"><path d="M20 14h25l12 12v35H20Z"/><path d="M45 14v12h12M28 34h20M28 42h20M28 50h12"/></g><path class="maintenance-link" d="M64 40h28"/><circle class="maintenance-data" cx="65" cy="40" r="3"/><g class="maintenance-router"><rect x="98" y="34" width="46" height="28" rx="7"/><path d="M105 34V19M137 34V19M108 44h26"/><circle cx="110" cy="53" r="1.5"/><circle cx="117" cy="53" r="1.5"/></g><path class="maintenance-reset" d="M119 14a14 14 0 1 1-11 22M104 23v13h13"/></svg>';
 showWaitModal(title,status);
}
function setXraySubscriptionAvailability(installed){
 window.optirayXrayInstalled=!!installed;
 document.querySelectorAll('#subs_add_row button,.btn-refresh-icon,button[name="action"][value="update"]').forEach(function(button){button.disabled=!installed;if(!installed)button.title='Установите ядро Xray в настройках';});
 var card=document.querySelector('.active-status-card');
 if(card)card.classList.toggle('xray-missing',!installed);
 var notice=document.querySelector('.xray-install-notice');if(notice)notice.hidden=installed;
}
document.addEventListener('DOMContentLoaded',function(){
 setXraySubscriptionAvailability(document.getElementById('xray_available')?.value==='true');
});
document.addEventListener('DOMContentLoaded',function(){
    var icons=document.querySelectorAll('#settings_modal .settings-backup-icon');
    var paths=[
        '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/>',
        '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"/><path d="M14 2v6h6M12 18v-7m-3 3 3-3 3 3"/>'
    ];
    icons.forEach(function(icon,index){if(paths[index])icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[index]+'</svg>';});
});

document.addEventListener('click',function(event){
 var button=event.target.closest('.config-edit-link');if(!button)return;
 var modal=document.getElementById('config_edit_modal');
 if(!modal){modal=document.createElement('div');modal.id='config_edit_modal';modal.className='modal-overlay';modal.innerHTML='<div class="modal-content" style="width:600px;max-width:calc(100vw - 32px)"><div class="modal-header"><span class="config-editor-heading">Редактирование конфигурации <span class="config-editor-name"></span></span><button type="button" class="modal-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><div style="padding:16px 24px"><textarea class="setting-input" rows="6" style="width:100%;box-sizing:border-box;resize:vertical" aria-label="Ссылка конфигурации"></textarea><div class="config-edit-error" role="alert" style="color:var(--danger);margin-top:8px"></div></div><div class="modal-footer-btns"><button type="button" class="btn config-delete-btn">Удалить</button><button type="button" class="btn modal-footer-cancel">Отмена</button><button type="button" class="btn core-btn core-btn-install">Сохранить</button></div></div>';document.body.appendChild(modal);
 var close=function(){modal.style.display='none';};modal.querySelector('.modal-close').onclick=close;modal.querySelector('.modal-footer-cancel').onclick=close;modal.addEventListener('click',function(e){if(e.target===modal)close();});modal.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
 modal.querySelector('.core-btn-install').onclick=async function(){var save=this;save.disabled=true;try{var body=new URLSearchParams({action:'edit_config',sub_id:modal.dataset.subId,config_index:modal.dataset.index,config_link:modal.querySelector('textarea').value});var response=await fetch('/manage',{method:'POST',body:body});if(!response.ok){var data=await response.json();throw Error(data.error||'Не удалось сохранить');}location.reload();}catch(error){modal.querySelector('.config-edit-error').textContent=error.message;}finally{save.disabled=false;}};
 }
 modal.querySelector('.config-editor-name').textContent=button.textContent.trim();
 modal.querySelector('.config-delete-btn').onclick=async function(){
  if(!confirm('Удалить конфигурацию «'+button.textContent.trim()+'»?'))return;
  this.disabled=true;
  var finishDeletion=showConfigDeletion(button.textContent.trim());
  try{var response=await fetch('/manage',{method:'POST',body:new URLSearchParams({action:'delete_config',sub_id:modal.dataset.subId,config_index:modal.dataset.index})});if(!response.ok){var data=await response.json();throw Error(data.error||'Не удалось удалить');}location.reload();}catch(error){finishDeletion();this.disabled=false;modal.querySelector('.config-edit-error').textContent=error.message;}
 };
 modal.dataset.subId=button.dataset.subId;modal.dataset.index=button.dataset.configIndex;modal.querySelector('textarea').value=button.dataset.configLink;modal.querySelector('.config-edit-error').textContent='';modal.style.display='flex';modal.querySelector('textarea').focus();
});
function showConfigDeletion(name,title){
 var overlay=document.createElement('div');overlay.className='modal-overlay config-deletion-overlay';overlay.style.display='flex';overlay.tabIndex=-1;
 overlay.innerHTML='<div class="config-deletion-card" role="alertdialog" aria-modal="true" aria-labelledby="config_deletion_title" aria-busy="true"><svg class="config-deletion-icon" viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="config-deletion-orbit" cx="32" cy="32" r="28" stroke-dasharray="70 106"/><g class="config-deletion-bin"><path d="M23 25h18l-2 23H25l-2-23Zm-3 0h24M28 20h8l2 5M29 31v11m6-11v11"/></g></svg><div id="config_deletion_title">Удаление конфигурации</div><div class="config-deletion-name"></div><div class="config-deletion-hint" role="status">Подождите, удаление выполняется…</div></div>';
 overlay.querySelector('.config-deletion-name').textContent=name;
 if(title)overlay.querySelector('#config_deletion_title').textContent=title;
 var previous=document.activeElement,locked=[];
 Array.from(document.body.children).forEach(function(element){if(!element.inert){element.inert=true;locked.push(element);}});
 document.body.appendChild(overlay);overlay.focus();
 function block(event){if(event.key==='Escape'||event.key==='Tab'){event.preventDefault();event.stopImmediatePropagation();}}
 document.addEventListener('keydown',block,true);
 return function(){document.removeEventListener('keydown',block,true);overlay.remove();locked.forEach(function(element){element.inert=false;});if(previous&&previous.isConnected)previous.focus();};
}
// The native confirmation runs first; keep the page locked while deleting the source.
document.addEventListener('submit',async function(event){
 var button=event.submitter;
 if(!button || button.name!=='action' || !/^del_\d+$/.test(button.value) || !button.closest('#subs_container'))return;
 event.preventDefault();
 var form=event.target;if(form.dataset.deletionBusy==='1')return;
 var row=button.closest('.sub-row');
 var name=row.querySelector('.sub-title-badge')?.textContent.trim()||'Подписка';
 var configurations=!!row.querySelector('.config-edit-link')||name==='Конфигурации';
 var body=new URLSearchParams();new FormData(form).forEach(function(value,key){if(typeof value==='string')body.append(key,value);});body.set('action',button.value);
 form.dataset.deletionBusy='1';
 var finish=showConfigDeletion(name,configurations?'Удаление всех конфигураций':'Удаление подписки');
 try{
  var response=await fetch(form.getAttribute('action')||'/manage',{method:'POST',body:body});
  if(!response.ok){var data=await response.json();throw Error(data.error||'Не удалось удалить');}
  location.reload();
 }catch(error){finish();delete form.dataset.deletionBusy;alert('Ошибка удаления: '+error.message);}
},true);
// A single busy policy covers configuration writes and existing operation dialogs.
(function(){
 var originalFetch=window.fetch.bind(window), pending=0, finishBusy=null;
 var mutations=new Set(['/manage','/select','/api/auto_select','/api/restore','/api/reset_defaults','/api/xray_action','/api/hysteria_action','/api/optirout_import','/api/optirout_config','/api/optirout_reset','/api/optirout_restore_backup','/api/routing_import','/api/xray_reset','/api/routing_rules_mode','/api/routing_power','/api/optiray_enabled','/api/reorder_subs','/api/optirout_backup_settings','/api/xray_backup_settings']);
 function operationVisible(){return document.querySelector('.config-deletion-overlay,#wait_modal.active,#update_overlay.active');}
 window.fetch=async function(input,options){
  var path;try{path=new URL(typeof input==='string'?input:input.url,location.href).pathname;}catch(_){return originalFetch(input,options);}
  var method=((options&&options.method)||(input&&input.method)||'GET').toUpperCase();
  if(method==='GET'||!mutations.has(path))return originalFetch(input,options);
  if(!pending&&!operationVisible()){
   finishBusy=showConfigDeletion('',path==='/select'?'Применение конфигурации':'Сохранение изменений');
   var overlay=document.querySelector('.config-deletion-overlay');overlay.classList.add('config-write-overlay');
   overlay.querySelector('.config-deletion-hint').textContent='Подождите, операция выполняется…';
   overlay.querySelector('.config-deletion-bin').innerHTML='<path d="m23 33 6 6 13-14"/>';
  }
  pending++;
  try{var response=await originalFetch(input,options);await response.clone().arrayBuffer();return response;}
  finally{pending--;if(!pending&&finishBusy){finishBusy();finishBusy=null;}}
 };
 var locked=[],active=null;
 function sync(){
  var next=operationVisible();if(next===active)return;
  locked.forEach(function(el){el.inert=false;});locked=[];active=next;
  if(!next)return;
  Array.from(document.body.children).forEach(function(el){if(el!==next&&!el.contains(next)&&!el.inert){el.inert=true;locked.push(el);}});
 }
 new MutationObserver(sync).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style']});
 document.addEventListener('keydown',function(e){if(operationVisible()&&(e.key==='Escape'||e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopImmediatePropagation();}},true);
 // Standard form navigation also needs immediate feedback, before the next page arrives.
 document.addEventListener('submit',function(e){
  if(e.defaultPrevented||e.target.getAttribute('action')!=='/manage')return;
  if(operationVisible()){e.preventDefault();return;}
  var value=e.submitter&&e.submitter.value;
  showConfigDeletion('',value==='add'?'Добавление подключения':'Сохранение настроек');
  var overlay=document.querySelector('.config-deletion-overlay');overlay.classList.add('config-write-overlay');overlay.querySelector('.config-deletion-hint').textContent='Подождите, операция выполняется…';overlay.querySelector('.config-deletion-bin').innerHTML='<path d="m23 33 6 6 13-14"/>';
 });
 window.addEventListener('pageshow',function(e){if(e.persisted)location.reload();});
})();
function validRouterIPv4(value,partial){
 if(!/^[0-9.]*$/.test(value)||value.length>15)return false;
 var parts=value.split('.');if(parts.length>4||(!partial&&parts.length!==4))return false;
 return parts.every(function(part,index){return (partial&&index===parts.length-1&&part==='')||(/^\d{1,3}$/.test(part)&&Number(part)<=255);});
}
document.addEventListener('DOMContentLoaded',function(){
 var field=document.querySelector('#settings_modal input[name="proxy_host"]');if(!field)return;
 field.inputMode='decimal';field.maxLength=15;
 var previous=validRouterIPv4(field.value,true)?field.value:'';
 function validate(){field.setCustomValidity(validRouterIPv4(field.value,false)?'':'Введите IPv4: четыре числа от 0 до 255, например 192.168.1.1');}
 field.addEventListener('beforeinput',function(event){
  if(!event.inputType.startsWith('insert')||event.data==null)return;
  var next=field.value.slice(0,field.selectionStart)+event.data+field.value.slice(field.selectionEnd);
  if(!validRouterIPv4(next,true))event.preventDefault();
 });
 field.addEventListener('paste',function(event){
  var text=event.clipboardData.getData('text').trim();
  var next=field.value.slice(0,field.selectionStart)+text+field.value.slice(field.selectionEnd);
  if(!validRouterIPv4(next,true)){event.preventDefault();}
 });
 field.addEventListener('input',function(){
  if(!validRouterIPv4(field.value,true)){var pos=field.selectionStart;field.value=previous;field.setSelectionRange(Math.max(0,pos-1),Math.max(0,pos-1));}
  else previous=field.value;
  validate();
 });
 field.addEventListener('blur',validate);
});
document.addEventListener('DOMContentLoaded',function(){
 var field=document.querySelector('#settings_modal input[name="proxy_port"]');if(!field)return;
 field.min='1';field.max='65535';field.step='1';field.inputMode='numeric';
 var previous=field.value;
 function partial(value){return value===''||(/^\d{1,5}$/.test(value)&&Number(value)<=65535);}
 function validate(){field.setCustomValidity(/^\d{1,5}$/.test(field.value)&&Number(field.value)>=1&&Number(field.value)<=65535?'':'Введите порт от 1 до 65535');}
 field.addEventListener('keydown',function(e){if(['e','E','+','-','.',','].includes(e.key))e.preventDefault();});
 field.addEventListener('paste',function(e){var value=e.clipboardData.getData('text').trim();if(!/^\d{1,5}$/.test(value)||Number(value)<1||Number(value)>65535)e.preventDefault();});
 field.addEventListener('input',function(){if(!partial(field.value))field.value=previous;else previous=field.value;validate();});
 field.addEventListener('blur',validate);
});
document.addEventListener('DOMContentLoaded',function(){
 var field=document.getElementById('ping_timeout_input');if(!field)return;
 field.min='0.5';field.max='20';field.step='0.5';field.inputMode='decimal';
 var previous=field.value;
 function allowed(value){return value===''||(/^\d{1,2}(?:\.\d*)?$/.test(value)&&Number(value)<=20);}
 function validate(){var value=Number(field.value);field.setCustomValidity(field.value!==''&&Number.isFinite(value)&&value>=0.5&&value<=20?'':'Введите таймаут от 0,5 до 20 секунд');}
 field.addEventListener('keydown',function(event){if(['-','+','e','E'].includes(event.key))event.preventDefault();});
 field.addEventListener('paste',function(event){var text=event.clipboardData.getData('text').trim();if(!allowed(text))event.preventDefault();});
 field.addEventListener('input',function(){if(!allowed(field.value))field.value=previous;else previous=field.value;validate();});
 field.addEventListener('blur',validate);
});
// Connected status doubles as the disconnect control, including newly rendered cards.
(function(){
 function enhance(root){
  if(!root.querySelectorAll)return;
  var items=Array.from(root.querySelectorAll('.badge-connected:not(button)'));
  if(root.matches&&root.matches('.badge-connected:not(button)'))items.unshift(root);
  items.forEach(function(status){var button=document.createElement('button');button.type='button';button.className=status.className+' disconnect-optiray';button.setAttribute('aria-label','Отключить OptiRay');button.title='Отключить OptiRay';button.innerHTML='<span class="connected-caption">Подключено</span><span class="disconnect-caption">Отключить</span>';status.replaceWith(button);});
 }
 document.addEventListener('DOMContentLoaded',function(){var root=document.getElementById('servers_container');if(!root)return;enhance(root);new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(enhance);});}).observe(root,{childList:true,subtree:true});});
 document.addEventListener('click',async function(event){
  var button=event.target.closest('.disconnect-optiray');if(!button)return;
  event.preventDefault();event.stopPropagation();var toggle=document.getElementById('optiray_power');if(!toggle||toggle.disabled||button.disabled)return;
  button.disabled=true;toggle.checked=false;
  var finish=showConfigDeletion('','Отключение OptiRay');
  var overlay=document.querySelector('.config-deletion-overlay');overlay.classList.add('config-write-overlay');overlay.querySelector('.config-deletion-hint').textContent='Остановка подключения…';overlay.classList.add('disconnect-operation');overlay.querySelector('.config-deletion-icon').outerHTML='<svg class="disconnect-link-animation" viewBox="0 0 160 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="disconnect-router"><rect x="8" y="30" width="36" height="26" rx="6"/><path d="M15 30V18m22 12V18M17 44h1m6 0h1m6 0h5"/></g><g class="disconnect-server"><rect x="116" y="20" width="35" height="40" rx="6"/><path d="M123 31h20m-20 10h20m-20 10h10"/><circle cx="141" cy="51" r="1"/></g><g class="disconnect-left-wire"><path d="M49 40h25m0-4v8"/></g><g class="disconnect-right-wire"><path d="M86 40h25m-25-4v8"/></g><circle class="disconnect-packet packet-a" cx="56" cy="40" r="2.5" fill="currentColor" stroke="none"/><circle class="disconnect-packet packet-b" cx="68" cy="40" r="2.5" fill="currentColor" stroke="none"/><circle class="disconnect-packet packet-c" cx="99" cy="40" r="2.5" fill="currentColor" stroke="none"/></svg>';
  try{await toggleOptirayPower(toggle);if(toggle.checked){finish();button.disabled=false;var status=document.getElementById('optiray_power_status');alert(status?status.textContent:'Не удалось отключить OptiRay');}}
  catch(error){finish();button.disabled=false;alert(error.message);}
 });
})();
// Display connection state instead of the remembered server when the core is stopped.
document.addEventListener('DOMContentLoaded',function(){
 var panel=document.querySelector('.active-status-card'),dot=document.getElementById('active-status-dot');if(!panel||!dot)return;
 var text=panel.querySelector('.active-status-text');if(!text)return;
 var message=document.createElement('div');message.className='connection-absent-message';message.textContent='Соединение отсутствует';text.appendChild(message);
 function sync(){var disconnected=!dot.classList.contains('connected');panel.classList.toggle('connection-absent',disconnected);if(disconnected)panel.style.setProperty('--active-subscription-color','#6c757d');}
 sync();new MutationObserver(sync).observe(dot,{attributes:true,attributeFilter:['class']});
});
(function(){
 var menu,anchor,dialog;
 function closeMenu(){
  var closing=menu;menu=null;
  if(anchor)anchor.setAttribute('aria-expanded','false');
  if(!closing)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){closing.remove();return;}
  closing.style.pointerEvents='none';
  var animation=closing.animate([{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(-5px) scale(.98)'}],{duration:150,easing:'ease-in',fill:'forwards'});
  animation.finished.then(function(){closing.remove();},function(){closing.remove();});
 }
 function enhance(root){if(!root.querySelectorAll)return;var cards=Array.from(root.querySelectorAll('.server-card'));if(root.matches&&root.matches('.server-card'))cards.unshift(root);cards.forEach(function(card){if(card.querySelector('.server-menu-trigger'))return;var button=document.createElement('button');button.type='button';button.className='server-menu-trigger';button.setAttribute('aria-label','Действия с сервером');button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';card.appendChild(button);});}
 var requestId=0, noticeTimer;
 async function configText(card){
  const response=await fetch('/api/server_config?sid='+encodeURIComponent(card.dataset.sid),{cache:'no-store'});
  const data=await response.json();
  if(!response.ok || data.config==null) throw Error(data.error||'Не удалось загрузить конфиг');
  return JSON.stringify(data.config,null,2);
 }
 function notifyCopy(message){
  let notice=document.getElementById('server_copy_notice');
  if(!notice){
   notice=document.createElement('div');
   notice.id='server_copy_notice';
   notice.setAttribute('role','status');
   document.body.appendChild(notice);
  }
  notice.textContent=message;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>notice.remove(),2200);
 }
 async function copyConfig(card){
  closeMenu();
  let text;
  try {
   text=card ? await configText(card) : dialog.querySelector('textarea').value;
   await copyOptirayText(text);
   notifyCopy('Конфиг скопирован');
  } catch(error){
   notifyCopy(text ? 'Не удалось скопировать конфиг' : 'Не удалось загрузить конфиг');
  }
 }
 async function viewConfig(card){
  const current=++requestId;
  closeMenu();
  if(!dialog){dialog=document.createElement('div');dialog.className='modal-overlay';dialog.id='server_config_viewer';dialog.innerHTML='<div class="modal-content"><div class="modal-header"><div class="server-config-heading"><span class="server-config-subscription"></span><span class="server-config-name"></span></div><button type="button" class="btn-settings-icon server-config-copy" title="Копировать все" aria-label="Копировать все" disabled><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/></svg></button><button type="button" class="modal-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><div class="server-config-body"><textarea readonly spellcheck="false" aria-label="Конфигурация сервера"></textarea><div class="server-config-error" role="alert"></div></div></div>';document.body.appendChild(dialog);dialog.querySelector('.modal-close').onclick=function(){dialog.style.display='none';if(anchor)anchor.focus();};dialog.addEventListener('click',function(e){if(e.target===dialog)dialog.querySelector('.modal-close').click();});}
  const section=card.closest('.sub-section');
  const subscription=dialog.querySelector('.server-config-subscription');
  const name=dialog.querySelector('.server-config-name');
  subscription.title=subscription.textContent=section?.dataset.subname || '';
  const flag=card.querySelector('.srv-flag');
  name.title=card.dataset.name || '';
  name.textContent=flag ? (card.querySelector('.server-name')?.textContent || name.title) : name.title;
  if(flag) name.prepend(flag.cloneNode(true),' ');
  dialog.querySelector('textarea').value='Загрузка…';dialog.querySelector('.server-config-error').textContent='';dialog.style.display='flex';dialog.querySelector('.modal-close').focus();
  const copy=dialog.querySelector('.server-config-copy');
  copy.disabled=true;
  copy.onclick=()=>copyConfig();
  try{
   const text=await configText(card);
   if(current!==requestId)return;
   dialog.querySelector('textarea').value=text;
   copy.disabled=false;
  }catch(error){
   if(current!==requestId)return;
   dialog.querySelector('textarea').value='';
   dialog.querySelector('.server-config-error').textContent=error.message;
  }
 }
 document.addEventListener('DOMContentLoaded',function(){var root=document.getElementById('servers_container');if(!root)return;enhance(root);new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(enhance);});}).observe(root,{subtree:true,childList:true});});
 document.addEventListener('click',function(e){var button=e.target.closest('.server-menu-trigger');if(button){e.preventDefault();e.stopPropagation();if(menu&&anchor===button){closeMenu();return;}closeMenu();anchor=button;menu=document.createElement('div');menu.id='server_actions_menu';menu.setAttribute('role','menu');var item=document.createElement('button');item.type='button';item.textContent='Просмотр конфига';item.setAttribute('role','menuitem');item.onclick=function(){viewConfig(button.closest('.server-card'));};menu.appendChild(item);
 var copy=item.cloneNode(false);
 copy.textContent='Скопировать конфиг';
 copy.onclick=()=>copyConfig(button.closest('.server-card'));
 menu.appendChild(copy);
 document.body.appendChild(menu);button.setAttribute('aria-expanded','true');var rect=button.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(rect.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=(rect.bottom+menu.offsetHeight+6<innerHeight?rect.bottom+6:rect.top-menu.offsetHeight-6)+'px';item.focus();}else if(menu&&!menu.contains(e.target))closeMenu();});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(menu){closeMenu();if(anchor)anchor.focus();}else if(dialog&&dialog.style.display!=='none'){dialog.querySelector('.modal-close').click();}}});
 window.addEventListener('resize',closeMenu);document.addEventListener('scroll',closeMenu,true);
})();
/* Keep protocol summaries compact without repeating protocol as transport. */
document.addEventListener('DOMContentLoaded',function(){
 function updateSubtitles(){
  document.querySelectorAll('#servers_container .server-card .server-subtitle').forEach(function(line){
   var card=line.closest('.server-card'),protocol=(card.dataset.protocol||'').toUpperCase();
   var parts=line.textContent.split('/').map(function(value){return value.trim();}).filter(Boolean);
   var result=[];
   parts.forEach(function(value,index){
    if(index===0&&protocol)value=protocol;
    if(result.length&&value===result[result.length-1])return;
    if(index===1&&/^HYSTERIA2?$/.test(protocol)&&/^HYSTERIA2?$/.test(value))return;
    result.push(value);
   });
   var fragment=document.createDocumentFragment();
   result.forEach(function(value,index){
    if(index)fragment.appendChild(document.createTextNode(' / '));
    var badgeClass=value==='GRPC'?'badge-tr-grpc':/^HYSTERIA2?$/.test(value)?'badge-tr-hysteria':value==='BALANCER'?'badge-tr-balancer':'';
    if(badgeClass){var badge=document.createElement('span');badge.className='tr-badge '+badgeClass;badge.textContent=value;fragment.appendChild(badge);}
    else fragment.appendChild(document.createTextNode(value));
   });
   var holder=document.createElement('div');holder.appendChild(fragment);
   if(line.innerHTML!==holder.innerHTML)line.replaceChildren.apply(line,Array.from(holder.childNodes));
  });
 }
 updateSubtitles();
 var container=document.getElementById('servers_container');
 if(container)new MutationObserver(updateSubtitles).observe(container,{childList:true,subtree:true});
});

/* One OptiRout group-paste handler for button and keyboard submission. */
(function(){
 var routingApply=window.applyPasteGroup;
 function close(){
  var modal=document.getElementById('paste_group_modal');if(modal){modal.style.display='none';delete modal.dataset.newGroup;}
  window.__mt_paste_ctx=null;window.__paste_group_ctx=null;
 }
 function open(button){
  window.__paste_group_ctx=null;window.__mt_paste_ctx={isMt:true,btn:button||null};
  var modal=document.getElementById('paste_group_modal');
  modal.querySelector('textarea').value='';
  selectPasteMode(modal.querySelector('.paste-mode-toggle button'),false);
  modal.dataset.newGroup='true';
  document.getElementById('paste_group_name').value='';
  document.getElementById('paste_group_hint').textContent='Если имя пустое — «Новая группа». Ctrl+Enter — добавить.';
  modal.style.display='flex';setTimeout(function(){modal.querySelector('textarea').focus();},60);
 }
 function apply(){
  if(!window.__mt_paste_ctx||!window.__mt_paste_ctx.isMt){if(routingApply)return routingApply();return;}
  var hint=document.getElementById('paste_group_hint');
  var lines=document.getElementById('paste_group_textarea').value.split(/\r\n|\n|\r/).map(function(v){return v.trim();}).filter(function(v){return v&&v[0]!=='#';});
  if(!lines.length){hint.textContent='Укажите хотя бы одно правило.';return;}
  var name=document.getElementById('paste_group_name').value.trim()||'Новая группа',rules=[],seen=new Set();
  lines.forEach(function(value){var parsed=window.mtParseImportedRule?window.mtParseImportedRule(value):{rule:value,type:'namespace'};var key=parsed.type+'\n'+parsed.rule;if(!seen.has(key)){seen.add(key);rules.push({id:_mtNewId(),name:'',type:parsed.type,rule:parsed.rule,enable:true});}});
  if(typeof _mtCollectFromUi==='function')_mtCollectFromUi(true);
  var state=window.MT_STATE,config=state&&state.config;
  if(!config){hint.textContent='Конфиг OptiRout не загружен.';return;}
  config.groups=config.groups||[];
  var group=null;
  var replace=document.getElementById('paste_group_modal_replace').checked;
  if(group){
   if(replace)group.rules=rules;
   else {var existing=new Set((group.rules||[]).map(function(r){return r.type+'\n'+r.rule;}));group.rules=(group.rules||[]).concat(rules.filter(function(r){return !existing.has(r.type+'\n'+r.rule);}));}
   group.collapsed=false;
  }else{
   var iface=state.interfaces&&state.interfaces[0];
   config.groups.unshift({id:_mtNewId(),name:name,color:randomRoutingGroupColor(),interface:'blackhole',enable:true,rules:rules});
  }
  state.dirty=true;mtRenderGroups();close();
  _mtSetStatus('Группа «'+name+'» обновлена. Нажмите «Сохранить» для применения.','ok');
  if(window.__mtScanDups)setTimeout(window.__mtScanDups,150);
 }
 window.mtOpenPasteModal=open;window.mtPasteGroupFromClipboard=open;
 window.applyPasteGroupMt=apply;window.applyPasteGroupAny=apply;window.applyPasteGroup=apply;
 var previousClose=window.closePasteGroupModal;
 window.closePasteGroupModal=function(){if(previousClose)previousClose();window.__mt_paste_ctx=null;};
})();

document.addEventListener('DOMContentLoaded',function(){
 var status=document.querySelector('.header-right > .active-status-card');if(!status)return;
 var panel=document.createElement('div');panel.className='router-metrics-card';panel.innerHTML='<div class="router-model">Роутер</div><div class="router-metric"><span>ЦП</span><meter min="0" max="100" value="0"></meter><span class="router-cpu">—</span></div><div class="router-metric"><span>ОЗУ</span><meter min="0" max="100" value="0"></meter><span class="router-memory">—</span></div>';
 status.before(panel);var timer=null;
 function unavailable(){panel.querySelector('.router-cpu').textContent='Нет данных';panel.querySelector('.router-memory').textContent='Нет данных';panel.querySelectorAll('meter').forEach(function(m){m.value=0;});}
 async function update(){if(document.hidden)return;var controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},2500);try{var response=await fetch('/api/router_metrics',{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();var data=await response.json();if(!data.ok)throw Error();var model=panel.querySelector('.router-model');model.textContent=data.model;var uptime=document.createElement('span');uptime.className='router-uptime';var seconds=Math.floor(data.uptime_seconds||0),days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60);uptime.textContent=' ('+(days?days+' д. ':'')+hours+' ч. '+minutes+' мин.)';model.appendChild(uptime);var meters=panel.querySelectorAll('meter');meters[0].value=data.cpu_percent||0;meters[1].value=data.memory_percent;panel.querySelector('.router-cpu').textContent=data.cpu_percent==null?'…':Math.round(data.cpu_percent)+'%';var memory=panel.querySelector('.router-memory');memory.textContent=Math.round(data.memory_percent)+'%';var amount=document.createElement('span');amount.className='router-memory-amount';amount.textContent=' ('+data.memory_used_mb+' / '+data.memory_total_mb+' МБ)';memory.appendChild(amount);panel.querySelector('.router-memory').title=data.memory_used_mb+' / '+data.memory_total_mb+' МБ';}catch(e){unavailable();}finally{clearTimeout(timeout);if(!document.hidden)timer=setTimeout(update,3000);}}
 document.addEventListener('visibilitychange',function(){clearTimeout(timer);if(!document.hidden)update();});update();
});

/* Router actions are read-only until the explicit reboot confirmation. */
document.addEventListener('DOMContentLoaded',function(){
 var model=document.querySelector('.router-model');if(!model)return;
 model.tabIndex=0;model.setAttribute('role','button');model.setAttribute('aria-haspopup','menu');model.setAttribute('aria-label','Действия с роутером');
 var menu=document.createElement('div');menu.className='router-actions-popup';menu.hidden=true;menu.setAttribute('role','menu');
 var link=document.createElement('a');link.textContent='Открыть панель Keenetic';link.target='_blank';link.rel='noopener noreferrer';
 var host=document.querySelector('input[name="proxy_host"]');try{var address=new URL('http://'+(host&&host.value||location.hostname));if(address.protocol==='http:'&&!address.username&&!address.password)link.href=address.origin;}catch(e){link.href='http://'+location.hostname;}
 var reboot=document.createElement('button');reboot.type='button';reboot.textContent='Перезагрузить роутер';var externalIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/></svg>';var restartIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 0-2 6"/></svg>';link.insertAdjacentHTML('afterbegin',externalIcon);reboot.insertAdjacentHTML('afterbegin',restartIcon);menu.append(link,reboot);document.body.appendChild(menu);
 var timer;function close(){menu.hidden=true;model.setAttribute('aria-expanded','false');}function open(){clearTimeout(timer);menu.hidden=false;model.setAttribute('aria-expanded','true');var r=model.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=(r.bottom+6)+'px';}function later(){timer=setTimeout(close,180);}
 model.addEventListener('click',()=>menu.hidden?open():close());model.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open();link.focus();}});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!model.contains(e.target))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});window.addEventListener('scroll',close,true);
 link.addEventListener('click',close);
 reboot.onclick=async function(){close();if(!confirm('Перезагрузить роутер? Интернет временно отключится.'))return;reboot.disabled=true;try{var response=await fetch('/api/router_reboot',{method:'POST',headers:{'X-OptiRay-Action':'reboot'}});var data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Не удалось отправить команду');close();alert('Команда перезагрузки отправлена. Дождитесь восстановления связи с роутером.');}catch(e){alert(e.message);}finally{reboot.disabled=false;}};
});

/* Reopen settings from persisted values; never carry an abandoned edit forward. */
(function(){
 var originalOpen=window.openSettingsModal,originalClose=window.closeSettingsModal;
 var revision=0,baseline=[];
 function controls(){return Array.from(document.querySelectorAll('#settings_modal input,#settings_modal select,#settings_modal textarea')).filter(function(e){return e.type!=='file'&&e.name;});}
 function changed(){return baseline.some(function(item){var e=item.element;return e.isConnected&&((e.type==='checkbox'||e.type==='radio')?e.checked!==item.checked:e.value!==item.value);});}
 function updateSaveState(){var button=document.querySelector('#settings_modal button[name="action"][value="save_settings"]');if(!button)return;var dirty=changed();button.disabled=!dirty;button.setAttribute('aria-disabled',String(!dirty));button.classList.toggle('settings-has-changes',dirty);button.classList.toggle('settings-no-changes',!dirty);button.title=dirty?'Сохранить изменения':'Нет несохранённых изменений';}
 function capture(){baseline=controls().map(function(e){return {element:e,value:e.value,checked:e.checked};});updateSaveState();}
 function syncSelect(e){if(e.tagName!=='SELECT'||!e.id)return;var button=Array.from(document.querySelectorAll('#settings_modal .optiray-select-trigger')).find(function(b){return b.dataset.selectId===e.id;});if(button){var label=button.querySelector('span');if(label)label.textContent=e.selectedOptions[0]?e.selectedOptions[0].textContent:'';}}
 function restore(){baseline.forEach(function(item){var e=item.element;e.value=item.value;e.checked=item.checked;e.setCustomValidity('');syncSelect(e);});updateSaveState();}
 document.addEventListener('DOMContentLoaded',capture);
 ['input','change'].forEach(function(name){document.addEventListener(name,function(event){if(event.target.closest&&event.target.closest('#settings_modal'))updateSaveState();});});
 async function loadWifiSegments(){
  const responses = await Promise.all(['/api/optirout_interfaces','/api/optirout_config'].map(url => fetch(url,{cache:'no-store'})));
  if(responses.some(response => !response.ok)) throw Error('Не удалось загрузить сегменты');
  const [interfaces, routing] = await Promise.all(responses.map(response => response.json()));
  if(!Array.isArray(interfaces.interfaces) || !routing.ok) throw Error('Не удалось загрузить сегменты');
  return {interfaces:interfaces.interfaces.filter(item => /^br[0-9]+$/.test(_mtIfaceName(item))), links:routing.config.app.link || []};
 }
 function renderWifiSegments(data){
  const target = document.getElementById('settings_wifi_segments');
  target.replaceChildren();
  if(!data?.interfaces.length){
   target.textContent = data ? 'Сегменты сети не найдены.' : 'Не удалось загрузить сегменты.';
   return;
  }
  const marker = document.createElement('input');
  marker.type='hidden';marker.name='wifi_segments_present';marker.value='1';
  target.append(marker);
  for(const item of data.interfaces){
   const label=document.createElement('label');
   label.className='setting-label';
   const input=document.createElement('input');
   input.type='checkbox';input.name='wifi_segment';input.value=_mtIfaceName(item);
   input.defaultChecked=data.links.includes(input.value);
   label.append(input,document.createTextNode(' '+_mtIfaceLabel(item)));
   target.append(label);
  }
 }
 document.getElementById('settings_modal')?.closest('form')?.addEventListener('formdata',function(event){
  const segments=Array.from(document.querySelectorAll('#settings_wifi_segments input[type="checkbox"]'));
  if(!segments.some(input=>input.checked!==input.defaultChecked)){
   event.formData.delete('wifi_segments_present');
   event.formData.delete('wifi_segment');
  }
 });
 window.openSettingsModal=async function(){
  var current=++revision;restore();
  const wifiSegments=loadWifiSegments().catch(()=>null);
  try{
   var response=await fetch('/',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);
   var page=new DOMParser().parseFromString(await response.text(),'text/html');
   if(current!==revision)return;
   var saved=Array.from(page.querySelectorAll('#settings_modal input,#settings_modal select,#settings_modal textarea'));
   if(!saved.length)throw Error('Не удалось получить сохранённые настройки');
   controls().forEach(function(e){var source=saved.find(function(s){return s.name===e.name&&s.type===e.type&&(e.type!=='radio'||s.value===e.value);});if(!source)return;e.value=source.value;e.checked=source.checked;e.setCustomValidity('');syncSelect(e);});
   const segments=await wifiSegments;
   if(current!==revision)return;
   renderWifiSegments(segments);
   capture();originalOpen();
  }catch(e){if(current===revision)alert('Не удалось загрузить настройки: '+e.message);}
 };
 window.closeSettingsModal=function(){
  var modal=document.getElementById('settings_modal');
  if(modal&&modal.style.display==='flex'&&changed()&&!confirm('Есть несохранённые изменения. Закрыть настройки без сохранения?'))return false;
  revision++;restore();
  window.optiraySettingsInfoRevision=(window.optiraySettingsInfoRevision||0)+1;
  document.querySelectorAll('#settings_modal .core-versions-notice,#geo_data_status').forEach(function(el){el.textContent='';el.hidden=true;});
  originalClose();return true;
 };
})();

function syncGeoSource(){
 var standard=document.getElementById('geo_data_source').value==='standard';
 document.querySelectorAll('.geo-file-url').forEach(function(input){input.disabled=standard||!!window.optirayGeoBusy;});
}
function geoFieldError(input,message){input.setCustomValidity(message);if(message)input.reportValidity();return !message;}
function validateGeoURLs(name){
 var inputs=Array.from(document.querySelectorAll('.geo-file-url'));
 inputs.forEach(function(input){input.setCustomValidity('');});
 var input=document.querySelector('[data-geo-name="'+name+'"] .geo-file-url'),url;
 if(!input.value.trim())return geoFieldError(input,'Укажите прямую HTTPS-ссылку на '+name);
 try{url=new URL(input.value.trim());}catch(error){return geoFieldError(input,'Некорректная ссылка');}
 if(url.protocol!=='https:'||url.username||url.password||url.hash)return geoFieldError(input,'Нужна прямая HTTPS-ссылка на DAT-файл');
 var filename=decodeURIComponent(url.pathname.split('/').pop()).toLowerCase();
 if((filename==='geoip.dat'||filename==='geosite.dat')&&filename!==name)return geoFieldError(input,'Это ссылка на '+filename+'. Здесь нужен '+name);
 var other=inputs.find(function(field){return field!==input;});
 if(other&&other.value.trim()===input.value.trim())return geoFieldError(input,'Для GeoIP и GeoSite нужны разные ссылки');
 return true;
}
function renderGeoData(data,restoreFields){
 var source=document.getElementById('geo_data_source');
 if(restoreFields){source.value=data.source||'standard';source.dispatchEvent(new Event('change'));}
 (data.files||[]).forEach(function(file){
  var card=document.querySelector('[data-geo-name="'+file.name+'"]');if(!card)return;
  if(restoreFields){card.querySelector('.geo-file-url').value=file.url||'';card.querySelector('.geo-file-url').setCustomValidity('');}
  var size=file.size>=1048576?(file.size/1048576).toFixed(2)+' МБ':Math.ceil(file.size/1024)+' КБ';
  card.querySelector('.geo-data-file-info').textContent=file.exists?'Последнее обновление: '+new Date(file.updated_at).toLocaleString('ru-RU')+' · '+size:'Файл не установлен';
  card.querySelector('.geo-data-path').textContent=file.path;
 });syncGeoSource();
}
async function loadGeoData(){
 var infoRevision=window.optiraySettingsInfoRevision||0;
 if(window.optirayGeoBusy)return;
 var revision=window.optirayGeoRevision=(window.optirayGeoRevision||0)+1;
 document.getElementById('geo_data_status').textContent='';
 try{var response=await fetch('/api/geo_data',{cache:'no-store'});var data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Не удалось прочитать информацию о базах');if(revision===window.optirayGeoRevision)renderGeoData(data,true);}
 catch(error){setSettingsInfo(document.getElementById('geo_data_status'),error.message,infoRevision);}
}
async function updateGeoData(button){
 if(MT_STATE.dirty){alert('Сначала сохрани или отмени изменения правил маршрутизации, затем обнови базы.');return;}

 var infoRevision=window.optiraySettingsInfoRevision||0;
 if(window.optirayGeoBusy)return;
 var source=document.getElementById('geo_data_source'),ip=document.getElementById('geo_geoip_url'),site=document.getElementById('geo_geosite_url'),status=document.getElementById('geo_data_status');
 if(source.value!=='standard'&&(!validateGeoURLs('geoip.dat')||!validateGeoURLs('geosite.dat')))return;
 window.optirayGeoBusy=true;window.optirayGeoRevision=(window.optirayGeoRevision||0)+1;
 button.disabled=source.disabled=true;document.querySelectorAll('.geo-file-url').forEach(function(field){field.disabled=true;});
 var trigger=document.querySelector('[data-select-id="geo_data_source"]');if(trigger)trigger.disabled=true;
 setSettingsInfo(status,'Скачивание и применение GeoIP и GeoSite…',infoRevision);
 var progress=document.getElementById('geo_download_progress');
 if(!progress){
  progress=document.createElement('div');progress.id='geo_download_progress';
  progress.innerHTML='<progress aria-label="Обновление GeoIP и GeoSite"></progress><span role="status" aria-live="polite"></span>';
  status.before(progress);
 }
 progress.hidden=false;
 var started=Date.now();
 function showElapsed(){
  progress.querySelector('span').textContent='Скачивание и применение баз · '+Math.floor((Date.now()-started)/1000)+' сек.';
 }
 showElapsed();
 var progressPolling=false;
 async function loadDownloadProgress(){
  if(progressPolling)return;
  progressPolling=true;
  try {
   var res=await fetch('/api/geo_download_progress',{cache:'no-store'});
   if(!res.ok)return;
   var data=await res.json(),bar=progress.querySelector('progress'),label=progress.querySelector('span');
   if(data.phase==='download'){
    if(data.total>0){bar.max=data.total;bar.value=data.downloaded;}else bar.removeAttribute('value');
    var size=(data.downloaded/1048576).toFixed(1)+' МБ';
    label.textContent=data.file+' · '+size+(data.total>0?' / '+(data.total/1048576).toFixed(1)+' МБ · '+Math.floor(data.downloaded*100/data.total)+'%':'');
   } else if(data.phase==='apply'){bar.removeAttribute('value');label.textContent='Проверка и применение баз…';}
  }catch(error){}finally{progressPolling=false;}
 }
 var progressTimer=setInterval(loadDownloadProgress,600);

 try{var response=await fetch('/api/geo_data',{method:'POST',body:new URLSearchParams({source:source.value,geoip_url:ip.value.trim(),geosite_url:site.value.trim()})});var data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Не удалось обновить базы');renderGeoData(data,false);setSettingsInfo(status,'GeoIP и GeoSite обновлены',infoRevision);if(window.refreshXrayGeoCategories)window.refreshXrayGeoCategories();window.refreshRoutingDuplicateBadge?.();if(MT_STATE.config)await window.mtReloadConfig();}
 catch(error){setSettingsInfo(status,error.message,infoRevision);}
 finally{clearInterval(progressTimer);progress.hidden=true;window.optirayGeoBusy=false;button.disabled=source.disabled=false;if(trigger)trigger.disabled=false;syncGeoSource();}
}
document.addEventListener('DOMContentLoaded',function(){
 if(window.optirayEnhanceSelect)window.optirayEnhanceSelect(document.getElementById('geo_data_source'));
 document.querySelectorAll('.geo-file-url').forEach(function(input){input.addEventListener('input',function(){document.querySelectorAll('.geo-file-url').forEach(function(field){field.setCustomValidity('');});});});
});

async function refreshCoreVersions(kind,button){
 if((kind==='xray'&&xrayVersionsLoading)||(kind==='hysteria'&&hysteriaVersionsLoading))return;
 button.disabled=true;button.classList.add('is-loading');
 try{if(kind==='xray')await loadXrayVersions(true);else await checkHysteria(true);}
 finally{button.disabled=false;button.classList.remove('is-loading');}
}

function setSettingsInfo(element,message,revision){
 if(!element)return;
 var modal=document.getElementById('settings_modal');
 if(!modal||modal.style.display!=='flex'||revision!==(window.optiraySettingsInfoRevision||0))return;
 element.textContent=message;element.hidden=!message;
}

