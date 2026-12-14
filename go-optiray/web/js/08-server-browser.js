function setServerView(view) {
 var root=document.getElementById('servers_container'); if(!root)return;
 root.classList.toggle('server-view-list',view!=='cards'); root.classList.toggle('server-view-cards',view==='cards');
 document.querySelectorAll('[data-server-view]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.serverView===view));});
 try {localStorage.setItem('optiray_server_view',view);}catch(e){}
}
var serverBrowseTimer=null,serverBrowseSaved=null,serverBrowseWrites=Promise.resolve();
function saveServerBrowse(force) {
 var preference=document.getElementById('settings_remember_server_browse');
 if(!preference || (!force && !preference.defaultChecked))return Promise.resolve();
  var state=JSON.stringify({filter:document.getElementById('server_filter').value,sort:document.getElementById('server_sort').value});
 clearTimeout(serverBrowseTimer);
 function write(){
  if(state===serverBrowseSaved)return serverBrowseWrites;
  serverBrowseWrites=serverBrowseWrites.catch(function(){}).then(async function(){
   if(state===serverBrowseSaved)return;
   try{var response=await fetch('/api/server_browse',{method:'POST',headers:{'Content-Type':'application/json'},body:state,keepalive:true});if(!response.ok)throw Error('Не удалось сохранить отбор серверов');serverBrowseSaved=state;}
   catch(error){console.warn(error.message);}
  });return serverBrowseWrites;
 }
 if(force)return write();
 serverBrowseTimer=setTimeout(write,500);return Promise.resolve();
}
function restoreServerBrowse() {
 var preference=document.getElementById('settings_remember_server_browse');
 if(!preference || !preference.defaultChecked)return;
 try {
  var state=JSON.parse(preference.dataset.serverBrowse||'{}');
  if(!state.filter){try{state=JSON.parse(localStorage.getItem('optiray_server_browse')||'{}');}catch(e){}}
  else serverBrowseSaved=JSON.stringify({filter:state.filter,sort:state.sort});
  if(!state || typeof state!=='object')return;
  [['server_filter','filter'],['server_sort','sort']].forEach(function(pair){var field=document.getElementById(pair[0]);if(Array.from(field.options).some(function(option){return option.value===state[pair[1]];}))field.value=state[pair[1]];});
  try{localStorage.removeItem('optiray_server_browse');}catch(e){}
 }catch(e){}
}
window.addEventListener('pagehide',function(){var preference=document.getElementById('settings_remember_server_browse');if(preference&&(preference.defaultChecked||preference.checked))saveServerBrowse(true);});
function browseServers() {
 var root=document.getElementById('servers_container');if(!root)return;
 var query=document.getElementById('server_search').value.trim().toLowerCase();
 var filter=document.getElementById('server_filter').value,sort=document.getElementById('server_sort').value;
 var alwaysFavorites=!!document.querySelector('[name="always_show_favorites"]')?.defaultChecked;
 var priorityFavorites=!!document.querySelector('[name="prioritize_favorites"]')?.defaultChecked;
 saveServerBrowse(false);
 root.classList.toggle('server-browse-active',!!query||filter!=='all');
 var visible=0,total=0,visibleSections=0;
 root.querySelectorAll('.sub-section').forEach(function(section){
  var grid=section.querySelector('.server-grid'); if(!grid)return;
  var cards=Array.from(grid.querySelectorAll('.server-card')),matched=0;
  function latency(card){var badge=card.querySelector('.ping-badge');var value=badge?parseFloat(badge.textContent):NaN;return Number.isFinite(value)&&value>0?value:Infinity;}
  cards.forEach(function(card){
   var match=(!query||(card.dataset.name+' '+section.dataset.subname).toLowerCase().includes(query))&&(filter!=='favorites'||card.dataset.fav==='1')&&(filter!=='available'||latency(card)!==Infinity);
   if(alwaysFavorites && card.dataset.fav==='1')match=true;
   card.classList.toggle('browse-hidden',!match);total++;if(match){matched++;visible++;}
  });
  var keepSection=matched>0||filter==='available';
  section.classList.toggle('browse-hidden',!keepSection);if(keepSection)visibleSections++;
  var empty=section.querySelector('.server-filter-empty');
  if(!empty){empty=document.createElement('p');empty.className='server-filter-empty settings-description';empty.textContent='Нет доступных серверов по текущему отбору. Запусти или повтори замер.';grid.after(empty);}
  empty.hidden=matched>0||filter!=='available';
  cards.sort(function(a,b){var favorite=Number(b.dataset.fav==='1')-Number(a.dataset.fav==='1');if(priorityFavorites&&favorite)return favorite;var active=Number(b.dataset.active==='1')-Number(a.dataset.active==='1');if(active)return active;if(sort==='name')return a.dataset.name.localeCompare(b.dataset.name,'ru');if(sort==='latency')return latency(a)-latency(b)||Number(a.dataset.browseOrder)-Number(b.dataset.browseOrder);return favorite||Number(a.dataset.browseOrder)-Number(b.dataset.browseOrder);});
  cards.forEach(function(card){grid.appendChild(card);});
 });
 document.getElementById('server_results_count').textContent=visible+'/'+total;
 document.getElementById('server_results_empty').hidden=visibleSections>0||total===0;
}
document.addEventListener('DOMContentLoaded',function(){
 var root=document.getElementById('servers_container');if(!root)return;
 var toolbar=document.querySelector('.server-browser-toolbar');if(toolbar)toolbar.id='server_browser_toolbar';
 root.querySelectorAll('.sub-section').forEach(function(section){
  var color=section.dataset.subcolor;if(/^#[0-9a-f]{6}$/i.test(color||''))section.style.setProperty('--subscription-color',color);
  var fav=section.querySelector('.btn-sub-fav-ping');if(fav){fav.title='HTTP-проверка избранных серверов';fav.setAttribute('aria-label',fav.title);fav.lastChild.textContent='Избранные';}
 });
 root.querySelectorAll('.server-card').forEach(function(card,index){
  card.dataset.browseOrder=card.dataset.sourceOrder!==undefined?card.dataset.sourceOrder:index;
  var name=card.querySelector('.server-name'),ping=card.querySelector('.ping-badge'),subtitle=card.querySelector('.server-subtitle'),action=card.querySelector('.action-slot');
  if(!name||!ping||!subtitle||!action)return;
  var identity=name.parentElement;identity.className='server-identity';identity.removeAttribute('style');
  var main=document.createElement('div');main.className='server-row-main';main.append(identity,subtitle);
  card.replaceChildren(main,ping,action);ping.title='Нажмите для HTTP-проверки задержки';
 });
 restoreServerBrowse();
 var view='list';try{view=localStorage.getItem('optiray_server_view')||'list';}catch(e){}setServerView(view==='cards'?'cards':'list');browseServers();
 var scheduled=false;
 new MutationObserver(function(records){
  if(!records.some(function(r){var el=r.target.nodeType===1?r.target:r.target.parentElement;return el&&(el.closest('.ping-badge')||(r.type==='attributes'&&(r.attributeName==='data-fav'||r.attributeName==='data-active')));}))return;
  if(scheduled)return;scheduled=true;setTimeout(function(){scheduled=false;browseServers();},250);
 }).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-fav','data-active']});
});

function serverChevron(collapsed) {
 return '<svg class="server-chevron'+(collapsed?'':' is-open')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
}
function renderSubscriptionToggle(section, button, closed) {
 var sibling=button.nextElementSibling;
 var oldName=button.querySelector('.subscription-toggle-name');
 var label=section.dataset.subname || (oldName && oldName.textContent) ||
  (sibling && sibling.tagName==='SPAN' && !sibling.className ? sibling.textContent : '');
 var name=document.createElement('span');
 name.className='subscription-toggle-name';
 name.textContent=label;
 button.innerHTML=serverChevron(closed);
 button.appendChild(name);
 if(sibling && sibling.tagName==='SPAN' && !sibling.className) sibling.remove();
 button.title=closed?'Развернуть подписку':'Свернуть подписку';
 button.setAttribute('aria-label',button.title+': '+label);
 button.setAttribute('aria-expanded',String(!closed));
}
document.addEventListener('DOMContentLoaded',function(){
 var root=document.getElementById('servers_container');if(!root)return;
 root.querySelectorAll('.sub-section').forEach(function(section){
  var button=section.querySelector('.btn-toggle-collapse');
  var test=section.querySelector('.btn-test-site'),actions=section.querySelector('.sub-actions');
  if(test&&actions)actions.prepend(test);
  if(button){
   var closed=section.classList.contains('collapsed');
   renderSubscriptionToggle(section, button, closed);
  }
 });
 var icons=[
 ['.btn-sub-fav-ping','HTTP-проверка избранных','<path d="'+favoriteBookmarkPath+'"/>'],
 ['.btn-sub-tcppool','TCP-проверка соединения','<path d="M7 8h10M7 16h10M3 3v18M21 3v18"/><path d="m14 5 3 3-3 3m-4 2-3 3 3 3"/>'],
 ['.btn-sub-ping','HTTP-проверка задержки','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>'],
 ['.btn-sub-stop','Остановить проверки','<rect x="3" y="3" width="18" height="18" rx="3"/>']
 ];
 icons.forEach(function(item){root.querySelectorAll(item[0]).forEach(function(button){button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+item[2]+'</svg>';button.title=item[1];button.setAttribute('aria-label',item[1]);});});
});

document.addEventListener('DOMContentLoaded',function(){
 document.querySelectorAll('.sub-row').forEach(function(row,index){
  var input=row.querySelector('input[type="color"]');if(!input)return;
  row.style.setProperty('--subscription-color',input.value);
  var chip=document.querySelectorAll('.subs-name-chip')[index];if(chip)chip.style.setProperty('--subscription-color',input.value);
 });
});

document.addEventListener('toggle',function(event){
 var details=event.target;
 if(!details.matches || !details.matches('#mt_modal .mt-maintenance') || !details.open)return;
 requestAnimationFrame(function(){
  var scroller=details.closest('.rt-routing-root')||details.closest('.unified-xray-editor')||details.closest('.mt-root');if(!scroller)return;
  var box=scroller.getBoundingClientRect(),panel=details.getBoundingClientRect();
  var delta=panel.height>scroller.clientHeight-24 ? panel.top-box.top-12 : panel.bottom-box.bottom+12;
  if(delta>0)scroller.scrollTo({top:scroller.scrollTop+delta,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 });
},true);

document.addEventListener('input',function(event){
 var input=event.target;
 if(!input.matches('.mt-group-color,.xr-group-color'))return;
 var card=input.closest('.mt-group-card,.rt-group-card');
 if(card)card.style.setProperty('--rule-group-color',input.value);
});

document.addEventListener('DOMContentLoaded',function(){
 document.querySelectorAll('#servers_container .fav-btn').forEach(function(button){
  button.innerHTML='<svg viewBox="0 0 18 26" width="14" height="18" fill="none" stroke="currentColor" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M1 0H17V25L9 20L1 25Z"/></svg>';
  syncFavoriteButton(button,button.classList.contains('active'));
 });
 document.querySelectorAll('.sub-row .dice-btn').forEach(function(button){
  button.innerHTML=OPTIRAY_AUTO_COLOR_ICON;
  button.title='Выбрать другой случайный цвет';button.setAttribute('aria-label',button.title);
 });
});

