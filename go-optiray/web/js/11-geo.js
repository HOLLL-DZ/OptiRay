/* Xray geo categories and separate address/IP editors share the existing rule format. */
(function(){
 'use strict';
 var cats=['block','direct','proxy'],catalog=null,catalogRevision=0,picker=null,pickerState=null;
 function canonical(cat){return document.querySelector('#routing_modal [name="routing_'+cat+'_rules"]');}
 function isIPRule(value){
  var s=value.trim();if(/^(?:geoip|ip|ext-ip):/i.test(s))return true;
  var v4='(?:\\d{1,3}\\.){3}\\d{1,3}';
  if(new RegExp('^'+v4+'(?:/\\d{1,2}|\\s*-\\s*'+v4+')?$').test(s))return true;
  return s.indexOf(':')>=0&&/^[0-9a-f:.]+(?:\/\d{1,3})?$/i.test(s);
 }
 function splitRules(value){var result={addresses:[],ips:[]};String(value||'').split(/\r?\n/).forEach(function(line){(isIPRule(line)?result.ips:result.addresses).push(line);});return result;}
 function splitBox(cat){return document.querySelector('.xr-split-fields[data-cat="'+cat+'"]');}
 window.syncXraySplitFields=function(){
  cats.forEach(function(cat){var original=canonical(cat),box=splitBox(cat);if(!original||!box||box.dataset.serialized===original.value)return;
   var parts=splitRules(original.value);box.querySelector('[data-rule-side="addresses"]').value=parts.addresses.join('\n');box.querySelector('[data-rule-side="ips"]').value=parts.ips.join('\n');box.dataset.serialized=original.value;
  });
 };
 function combine(cat){
  var box=splitBox(cat),original=canonical(cat);if(!box||!original)return;
  var left=box.querySelector('[data-rule-side="addresses"]').value,right=box.querySelector('[data-rule-side="ips"]').value;
  original.value=[left,right].filter(function(v){return v.trim();}).join('\n');box.dataset.serialized=original.value;
  original.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function geoReference(value){var match=String(value||'').trim().match(/^(geosite|geoip):(!?)([^\s@]+)((?:@[^\s@]+)*)$/i);return match?{kind:match[1].toLowerCase(),code:match[3].toLowerCase(),attrs:match[4].split('@').filter(Boolean).map(function(v){return v.toLowerCase();})}:null;}
 function missingReference(ref){
  if(!catalog||!ref)return '';
  var file=catalog[ref.kind];if(!file||!file.exists)return 'Не установлен '+ref.kind+'.dat';
  if(file.error)return file.error;
  var category=(file.categories||[]).find(function(item){return item.code===ref.code;});
  if(!category)return 'В '+ref.kind+'.dat нет категории '+ref.code;
  if(ref.attrs.some(function(attr){return (category.attributes||[]).indexOf(attr)<0;}))return 'В категории '+ref.code+' отсутствует выбранный атрибут';
  return '';
 }
 window.validateXrayGeoReferences=function(){
  document.querySelectorAll('#routing_modal .rt-rule-input').forEach(function(input){
   var row=input.closest('.rt-rule'),ref=geoReference(input.value),badge=row.querySelector('.xr-geo-badge'),warning=missingReference(ref);
   if(ref){if(!badge){badge=document.createElement('span');badge.className='xr-geo-badge';input.after(badge);}var text=ref.kind==='geoip'?'GeoIP':'GeoSite';if(badge.textContent!==text)badge.textContent=text;badge.title=warning||ref.kind+':'+ref.code;}
   else if(badge)badge.remove();
   row.classList.toggle('xr-geo-missing',!!warning);if(warning)input.title=warning;else if(input.dataset.geoWarning)input.removeAttribute('title');input.dataset.geoWarning=warning;
  });
  document.querySelectorAll('#routing_modal .rt-group-card').forEach(function(card){
   var missing=card.querySelector('.xr-geo-missing'),heading=card.querySelector('.rt-group-head');card.classList.toggle('xr-geo-group-missing',!!missing);
   if(heading){if(missing){heading.title='В группе есть отсутствующие категории геобазы';heading.dataset.geoWarning='true';}else if(heading.dataset.geoWarning){heading.removeAttribute('title');delete heading.dataset.geoWarning;}}
  });
  var duplicates=window.xrayDuplicateEntries?window.xrayDuplicateEntries():[];
  document.querySelectorAll('.xr-split-fields textarea').forEach(function(input){
   var warnings=[];input.value.split(/\r?\n/).forEach(function(line){var warning=missingReference(geoReference(line));if(warning&&warnings.indexOf(warning)<0)warnings.push(warning);});
   var duplicateNames=duplicates.filter(function(entry){return entry.input===input;}).map(function(entry){return entry.value;});if(duplicateNames.length)warnings.unshift('Повторяющиеся правила: '+Array.from(new Set(duplicateNames)).slice(0,3).join(', '));
   var message=input.parentNode.querySelector('.xr-geo-list-warning');message.textContent=warnings.slice(0,3).join('; ')+(warnings.length>3?'…':'');message.hidden=!warnings.length;input.classList.toggle('xr-geo-missing',!!warnings.length);
  });
  document.querySelectorAll('#routing_modal .rt-rule-input').forEach(function(input){var repeated=duplicates.some(function(entry){return entry.input===input;});input.classList.toggle('xr-rule-duplicate',repeated);if(repeated)input.title='Повторяющееся правило';else if(input.dataset.duplicateWarning&&!input.dataset.geoWarning)input.removeAttribute('title');input.dataset.duplicateWarning=repeated?'true':'';});
 };
 window.refreshXrayGeoCategories=async function(){
  var revision=++catalogRevision;
  try{var response=await fetch('/api/geo_categories',{cache:'no-store'}),data=await response.json();if(!response.ok||!data.ok)throw Error('Не удалось прочитать геобазы');if(revision!==catalogRevision)return;catalog=data;window.validateXrayGeoReferences();return true;}
  catch(error){if(pickerState){picker.querySelector('.geo-picker-message').textContent=error.message;}return false;}
 };
 function existingRules(cat){
  var values=new Set(),data=window.__rt_get_data?window.__rt_get_data():{};
  cats.forEach(function(category){
   (canonical(category).value||'').split(/\r?\n/).forEach(function(v){var key=xrayRuleKey(v);if(key)values.add(key);});
   (data[category]||[]).forEach(function(group){(group.rules||[]).forEach(function(rule){var key=xrayRuleKey(typeof rule==='string'?rule:rule.value);if(key)values.add(key);});});
  });return values;
 }
 function closePicker(){if(!pickerState)return;var target=pickerState.returnFocus;pickerState=null;picker.hidden=true;if(target&&target.isConnected)target.focus();}
 function drawPicker(){
  if(!pickerState)return;
  var state=pickerState,kind=state.kind,file=catalog&&catalog[kind],list=picker.querySelector('.geo-picker-list'),message=picker.querySelector('.geo-picker-message'),query=picker.querySelector('input[type="search"]').value.trim().toLowerCase();list.replaceChildren();message.textContent='';
  picker.querySelectorAll('[data-geo-kind]').forEach(function(button){button.setAttribute('aria-pressed',String(button.dataset.geoKind===kind));});
  if(!file||!file.exists)message.textContent='Файл '+kind+'.dat не установлен. Добавьте его в Настройки → Маршрутизация.';
  else if(file.error)message.textContent=file.error;
  else {
   var entries=[];(file.categories||[]).forEach(function(item){entries.push({code:item.code,count:item.count});(item.attributes||[]).forEach(function(attr){entries.push({code:item.code+'@'+attr,count:null});});});
   var visible=entries.filter(function(item){return item.code.indexOf(query)>=0;});
   if(!visible.length)message.textContent='Категории не найдены';
   var fragment=document.createDocumentFragment();visible.forEach(function(item){
    var rule=kind+':'+item.code,label=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span'),detail=document.createElement('small');label.className='geo-picker-item';check.type='checkbox';check.checked=state.selected.has(rule)||state.existing.has(xrayRuleKey(rule));check.disabled=state.existing.has(xrayRuleKey(rule));text.textContent=item.code;detail.textContent=check.disabled?'Уже добавлено':item.count===null?'Атрибут':item.count+' записей';
    check.addEventListener('change',function(){if(check.checked)state.selected.add(rule);else state.selected.delete(rule);updatePickerButton();});var mark=document.createElement('span');mark.className='geo-picker-check';mark.setAttribute('aria-hidden','true');mark.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 3 3 7-7"/></svg>';label.append(check,mark,text,detail);fragment.append(label);
   });list.append(fragment);
  }
  updatePickerButton();
 }
 function updatePickerButton(){var button=picker.querySelector('.geo-picker-add');button.disabled=!pickerState||pickerState.loading||!pickerState.selected.size;button.textContent=pickerState&&pickerState.selected.size?'Добавить ('+pickerState.selected.size+')':'Добавить';}
 function ensurePicker(){
  if(picker)return;
  picker=document.createElement('div');picker.className='geo-picker-modal';picker.hidden=true;picker.setAttribute('role','dialog');picker.setAttribute('aria-modal','true');picker.setAttribute('aria-labelledby','geo_picker_title');
  picker.innerHTML='<div class="geo-picker-card"><div class="geo-picker-header modal-header"><span class="modal-title" id="geo_picker_title">Из геобазы</span><button type="button" class="geo-picker-close modal-close" aria-label="Закрыть"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="geo-picker-content"><div class="geo-picker-tabs" role="group" aria-label="Тип базы"><button type="button" data-geo-kind="geosite">GeoSite</button><button type="button" data-geo-kind="geoip">GeoIP</button></div><input type="search" placeholder="Поиск категории" aria-label="Поиск категории"><div class="geo-picker-message" role="status"></div><div class="geo-picker-list"></div></div><div class="geo-picker-footer"><button type="button" class="geo-picker-settings">Настройки баз</button><button type="button" class="geo-picker-cancel">Отмена</button><button type="button" class="geo-picker-add" disabled>Добавить</button></div></div>';
  document.body.append(picker);
  picker.querySelector('.geo-picker-close').onclick=closePicker;picker.querySelector('.geo-picker-cancel').onclick=closePicker;picker.addEventListener('click',function(event){if(event.target===picker)closePicker();});
  picker.querySelectorAll('[data-geo-kind]').forEach(function(button){button.onclick=function(){pickerState.kind=button.dataset.geoKind;drawPicker();};});picker.querySelector('input[type="search"]').oninput=drawPicker;
  picker.querySelector('.geo-picker-add').onclick=function(){
   if(!pickerState || pickerState.loading)return;
   if(pickerState.cat==='optirout'){addOptiroutGeo(pickerState);return;}
   var cat=pickerState.cat,existing=existingRules(cat),selected=Array.from(pickerState.selected).filter(function(rule){return !existing.has(xrayRuleKey(rule));});
   if(selected.length){var original=canonical(cat);original.value=selected.join('\n')+(original.value?'\n'+original.value:'');var box=splitBox(cat);if(box)delete box.dataset.serialized;window.syncXraySplitFields();original.dispatchEvent(new Event('input',{bubbles:true}));}
   closePicker();window.validateXrayGeoReferences();
  };
  picker.querySelector('.geo-picker-settings').onclick=async function(){
   closePicker();var routing=document.getElementById('mt_modal');routing.style.display='none';window.optirayGeoReturnRouting=true;
   await window.openSettingsModal();var settings=document.getElementById('settings_modal');
   if(settings.style.display==='flex')window.selectSettingsTab('routing');else{routing.style.display='flex';window.optirayGeoReturnRouting=false;}
  };
  window.addEventListener('keydown',function(event){
   if(!pickerState)return;
   if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();closePicker();}
   if(event.key==='Tab'){var fields=Array.from(picker.querySelectorAll('button,input')).filter(function(el){return !el.disabled&&el.getClientRects().length;});var first=fields[0],last=fields[fields.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}event.stopImmediatePropagation();}
  },true);
 }
 async function addOptiroutGeo(state){
  state.loading=true;
  updatePickerButton();
  var groups=[], errors=[];
  for(var source of Array.from(state.selected)){
   try {
    var response=await fetch('/api/optirout_geo_rules?source='+encodeURIComponent(source),{cache:'no-store'});
    var data=await response.json();
    if(pickerState!==state)return;
    if(!response.ok||!data.ok)throw Error(data.error||'Не удалось прочитать категорию');
    if(data.skipped&&!confirm(source+' — пропустить неподдерживаемые записи ('+data.skipped+')?'))continue;
    groups.push({source:source,rules:data.rules});
   } catch(error){errors.push(source+' — '+error.message);}
  }
  if(pickerState!==state)return;
  if(groups.length){
   _mtCollectFromUi();
   for(var entry of groups){
    var id=_mtNewId();
    MT_UI.collapsed[id]=true;
    MT_STATE.config.groups.unshift({id:id,name:entry.source,geo_source:entry.source,color:randomRoutingGroupColor(),
     interface: 'blackhole',enable:true,
     rules:entry.rules.map(function(rule){return {id:_mtNewId(),name:'',enable:true,type:rule.type,rule:rule.rule};})});
   }
   mtRenderGroups();
   MT_STATE.dirty=true;
   window.__mtScanDups?.();
   closePicker();
  } else {
   state.loading=false;
   updatePickerButton();
  }
  if(errors.length)alert(errors.join('\n'));
 }
 async function openPicker(cat,button){
  ensurePicker();
  var existing = cat === 'optirout'
   ? new Set((MT_STATE.config?.groups || []).filter(function(group){return group.geo_source;}).map(function(group){return xrayRuleKey(group.geo_source);}))
   : existingRules(cat);
  pickerState={cat:cat,kind:'geosite',selected:new Set(),existing:existing,returnFocus:button};picker.hidden=false;picker.querySelector('#geo_picker_title').textContent='Из геобазы — '+({optirout:'OptiRout',block:'Блокировать',direct:'Напрямую',proxy:'Через прокси'}[cat]);picker.querySelector('input[type="search"]').value='';picker.querySelector('input[type="search"]').focus();picker.querySelector('.geo-picker-message').textContent='Чтение категорий…';
  var state=pickerState;picker.querySelector('.geo-picker-list').replaceChildren();var loaded=await window.refreshXrayGeoCategories();if(pickerState===state&&loaded)drawPicker();
 }
 document.addEventListener('DOMContentLoaded',function(){
  var add=document.querySelector('.mt-groups-toolbar .mt-add-group');
  if(add){
   var menu=document.createElement('div');
   menu.className='mt-add-menu';menu.popover='auto';
   menu.innerHTML='<button type="button">Группа</button><button type="button">Из геобазы</button>';
   document.body.append(menu);
   var buttons=menu.querySelectorAll('button');
   buttons[0].onclick=function(){menu.hidePopover();window.mtAddGroup();add.focus();};
   buttons[1].onclick=function(){menu.hidePopover();if(MT_STATE.config)openPicker('optirout',add);};
   add.openOptiroutMenu=add.onclick=function(){
    if(menu.matches(':popover-open')){menu.hidePopover();return;}
    var rect=add.getBoundingClientRect();
    menu.style.left=rect.left+'px';menu.style.top=rect.bottom+'px';
    menu.showPopover();buttons[0].focus();
   };
   add.setAttribute('aria-expanded','false');
   menu.addEventListener('toggle',function(){add.setAttribute('aria-expanded',String(menu.matches(':popover-open')));});
  }
  cats.forEach(function(cat){var original=canonical(cat);if(!original)return;original.classList.add('xr-combined-rules');
   var box=document.createElement('div');box.className='xr-split-fields';box.dataset.cat=cat;
   ['addresses','ips'].forEach(function(side){var field=document.createElement('div'),label=document.createElement('label'),input=document.createElement('textarea'),warning=document.createElement('div');field.className='xr-split-field';label.textContent=side==='ips'?'IP':'Адреса';input.id='xr_'+cat+'_'+side;label.htmlFor=input.id;input.dataset.ruleSide=side;input.className='setting-input';input.rows=4;input.spellcheck=false;input.placeholder=side==='ips'?'IP, подсети, geoip:…':'Домены, geosite:…';warning.className='xr-geo-list-warning';warning.hidden=true;input.addEventListener('input',function(){combine(cat);window.validateXrayGeoReferences();});field.append(label,input,warning);box.append(field);});original.after(box);
   var row=document.getElementById('rt_groups_'+cat).parentNode.querySelector('.rt-add-group-row'),button=document.createElement('button');button.type='button';button.className='xr-add-geo';button.textContent='Из геобазы';button.addEventListener('click',function(){openPicker(cat,button);});var tools=document.createElement('div');tools.className='xr-rule-tools';row.before(tools);tools.append(row,button);
  });
  window.syncXraySplitFields();
  var editor=document.getElementById('routing_modal');['input','change'].forEach(function(name){editor.addEventListener(name,function(){window.validateXrayGeoReferences();});});
  var close=window.closeSettingsModal;window.closeSettingsModal=function(){var result=close.apply(this,arguments);if(result===false)return false;if(window.optirayGeoReturnRouting){window.optirayGeoReturnRouting=false;document.getElementById('mt_modal').style.display='flex';if(window.optiraySettingsReturnFocus)window.optiraySettingsReturnFocus.focus();}};
 });
})();

function xrayRuleKey(value){
 var text=String(value||'').trim();if(!text||text[0]==='#')return '';
 var lower=text.toLowerCase();if(lower.indexOf('regexp:')===0)return 'regexp:'+text.slice(7);
 if(lower.indexOf('ip:')===0)lower=lower.slice(3).trim();
 if(/^[0-9a-f:.]+$/i.test(lower)&&lower.indexOf(':')>=0){try{return 'ip:'+new URL('http://['+lower+']/').hostname.slice(1,-1);}catch(error){}}
 if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(lower))return 'ip:'+lower;
 if(lower.indexOf('domain:')===0)lower=lower.slice(7).trim();
 if(lower.indexOf(':')<0)lower=lower.replace(/^\*\./,'').replace(/\.+$/,'');return lower;
}
window.xrayGeoRulesFirst=function(value){var geo=[],other=[];String(value||'').split(/\r?\n/).forEach(function(line){(/^(?:geosite|geoip):/i.test(line.trim())?geo:other).push(line);});return geo.concat(other).join('\n');};
window.xrayDuplicateEntries=function(){
 var entries=[],map=new Map();
 function add(value,cat,input){var key=xrayRuleKey(value);if(!key)return;var entry={value:value.trim(),cat:cat,input:input};if(!map.has(key))map.set(key,[]);map.get(key).push(entry);}
 ['block','direct','proxy'].forEach(function(cat){
  document.querySelectorAll('.xr-split-fields[data-cat="'+cat+'"] textarea').forEach(function(input){input.value.split(/\r?\n/).forEach(function(line){add(line,cat,input);});});
  document.querySelectorAll('#rt_groups_'+cat+' .rt-rule-input').forEach(function(input){var row=input.closest('.rt-rule'),group=input.closest('.rt-group-card');if(row.classList.contains('rt-rule-off')||group.classList.contains('rt-group-off'))return;add(input.value,cat,input);});
 });
 map.forEach(function(values){if(values.length>1)entries.push.apply(entries,values);});return entries;
};

// Compare persisted routing values; UI expansion, generated IDs and empty rows do not count.
function routingConfigSignature(kind,value){
 var data=JSON.parse(JSON.stringify(value||{}));
 function cleanGroup(group){
  delete group.id;delete group.collapsed;delete group._collapsed;
  if(kind==='optirout')group.enable=group.enable!==false;else group.enabled=group.enabled!==false;
  group.rules=(group.rules||[]).map(function(rule){
   if(typeof rule==='string')return {value:rule.trim(),enabled:true};
   delete rule.id;delete rule.collapsed;
   if(kind==='optirout'){rule.rule=String(rule.rule||'').trim();rule.enable=rule.enable!==false;}
   else{rule.value=String(rule.value||'').trim();rule.enabled=rule.enabled!==false;}
   return rule;
  }).filter(function(rule){return !!(kind==='optirout'?rule.rule:rule.value);});return group;
 }
 // Engine power is applied immediately, outside the Save transaction.
 delete data.enabled;
 if(kind==='optirout'){
  data.groups=(data.groups||[]).map(cleanGroup);
 }
 else{
  ['block','direct','proxy'].forEach(function(cat){
   if(data.groups_ui&&data.groups_ui[cat])data.groups_ui[cat]=data.groups_ui[cat].map(cleanGroup);
   data[cat+'_rules']=String(data[cat+'_rules']||'').split(/\r?\n/).map(function(line){return line.trim();}).filter(Boolean).join('\n');
  });
 }
 function stable(item){if(Array.isArray(item))return item.map(stable);if(item&&typeof item==='object'){var result={};Object.keys(item).sort().forEach(function(key){result[key]=stable(item[key]);});return result;}return item;}
 return JSON.stringify(stable(data));
}

(function(){
 var loading=false,timer=null;
 function badge(parent,visible,title,corner){
  if(!parent)return;var item=parent.querySelector(':scope > .core-update-badge');
  if(!item){item=document.createElement('span');item.className='core-update-badge'+(corner?' core-update-corner':'');item.setAttribute('role','img');item.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12V4m-4 4 4-4 4 4"/></svg>';parent.append(item);}
  item.hidden=!visible;item.title=title;item.setAttribute('aria-label',title);
 }
 function render(data){
  var any=false,titles=[];
  ['xray','hysteria'].forEach(function(kind){var core=data[kind]||{},visible=!!core.update_available;
   var title='Доступна новая версия '+(kind==='xray'?'Xray':'Hysteria')+': v'+(core.latest||'');
   var heading=document.querySelector('.settings-core-heading[data-core-kind="'+kind+'"]');
   if(heading){var oldBadge=heading.querySelector(':scope > .core-update-badge');if(oldBadge)oldBadge.remove();var notice=heading.querySelector('.core-update-label');if(!notice){notice=document.createElement('span');notice.className='core-update-label';notice.textContent='Доступно обновление';heading.append(notice);}notice.hidden=!visible;notice.title=title;}
   if(visible){any=true;titles.push(title);}
  });
  var title=titles.join('; ');badge(document.getElementById('settings_open_button'),any,title,true);badge(document.querySelector('#settings_modal [data-settings-tab="cores"]'),any,title,false);
 }
 window.refreshCoreUpdateBadges=async function(){
  if(loading||document.hidden)return;loading=true;clearTimeout(timer);
  try{var response=await fetch('/api/core_update_status',{cache:'no-store'});if(response.ok){var data=await response.json();if(data.ok)render(data);}}
  catch(error){}finally{loading=false;if(!document.hidden)timer=setTimeout(window.refreshCoreUpdateBadges,60000);}
 };
 document.addEventListener('DOMContentLoaded',window.refreshCoreUpdateBadges);
 document.addEventListener('visibilitychange',function(){clearTimeout(timer);if(!document.hidden)window.refreshCoreUpdateBadges();});
})();

(function(){
    var revision = 0;
    window.refreshRoutingDuplicateBadge = async function(){
        var current = ++revision;
        var button = document.querySelector('a[data-routing-engine]');
        if (!button) return;
        try {
            var response = await fetch('/api/optirout_config', {cache:'no-store'});
            var data = await response.json();
            if (!response.ok || !data.ok || current !== revision) return;
            var seen = new Map(), duplicate = false, conflict = false;
            var notice = (data.config.groups || []).some(function(group){return !!group.geo_notice;});
            for (var group of data.config.groups || []) {
                if (group.enable === false) continue;
                for (var rule of group.rules || []) {
                    if (rule.enable === false) continue;
                    var value = String(rule.rule || '').trim().toLowerCase().replace(/\.+$/, '');
                    if (!value) continue;
                    var key = (rule.type || 'namespace') + ':' + value;
                    if (seen.has(key)) {
                        duplicate = true;
                        if (seen.get(key) !== (group.interface || 'blackhole')) conflict = true;
                    } else seen.set(key, group.interface || 'blackhole');
                }
            }
            var badge = button.querySelector('.routing-duplicate-badge');
            if(document.querySelector('[name="hide_routing_duplicates"]')?.defaultChecked && !conflict) duplicate=false;
            if ((duplicate || notice) && !badge) {
                badge = document.createElement('span');
                badge.className = 'routing-duplicate-badge';
                badge.textContent = '!';
                badge.setAttribute('aria-hidden','true');
                button.append(badge);
            }
            if (!duplicate && !notice && badge) badge.remove();
            if (badge) badge.classList.toggle('routing-conflict-badge', conflict);

            button.title = conflict ? 'Маршрутизация — конфликт направлений правил' : notice ? 'Маршрутизация — проверь группы из геобазы' : duplicate ? 'Маршрутизация — в конфиге есть дубли правил' : 'Маршрутизация';
            button.setAttribute('aria-label',button.title);
        } catch (error) {}
    };
    document.addEventListener('DOMContentLoaded', window.refreshRoutingDuplicateBadge);
    window.addEventListener('focus', window.refreshRoutingDuplicateBadge);
})();

window.syncRoutingGeoGroups = async function(){
    if (MT_STATE.dirty && !confirm('Есть несохранённые изменения. Загрузить сохранённый конфиг и обновить геогруппы?')) return;
    try {
        var response = await fetch('/api/optirout_geo_sync', {method:'POST'});
        var data = await response.json();
        if (!response.ok || !data.ok) throw Error(data.error || 'Не удалось обновить группы');
        await window.mtReloadConfig();
        window.refreshRoutingDuplicateBadge?.();
    } catch(error) { alert(error.message); }
};
window.detachRoutingGeoGroup = function(id){
    if (!confirm('Сделать группу обычной? Текущие правила сохранятся, их можно будет редактировать вручную.')) return;
    _mtCollectFromUi();
    var group = MT_STATE.config.groups.find(function(g){return g.id === id;});
    delete group.geo_source;
    delete group.geo_notice;
    mtRenderGroups();
    MT_STATE.dirty = true;
};
window.replaceRoutingGeoGroup = async function(id){
    var group = MT_STATE.config.groups.find(function(g){return g.id === id;});
    try {
        var response = await fetch('/api/optirout_geo_rules?source=' + encodeURIComponent(group.geo_source), {cache:'no-store'});
        var data = await response.json();
        if (!response.ok || !data.ok) throw Error(data.error || 'Категория недоступна');
        if (!confirm('Заменить сохранённые правила доступными из базы? Неподдерживаемых записей: ' + data.skipped + '. Изменения вступят в силу после сохранения.')) return;
        _mtCollectFromUi();
        group.rules = data.rules.map(function(rule){return {id:_mtNewId(),name:'',enable:true,type:rule.type,rule:rule.rule};});
        delete group.geo_notice;
        mtRenderGroups();
        MT_STATE.dirty = true;
    } catch(error) { alert(error.message); }
};

