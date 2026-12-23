let dnsCardAction=null,dnsInterfaceList=[];
let dnsBusy=false,dnsLoaded=false,dnsOriginalTransit=true,dnsLoadSequence=0;
function dnsUpdateSave(){document.getElementById("dns_add").disabled=dnsBusy||!dnsLoaded;document.getElementById("dns_save").disabled=dnsBusy||!dnsLoaded||(dnsCardAction===null&&document.getElementById("dns_editor").hidden&&document.getElementById("dns_transit").checked===dnsOriginalTransit);}
const dnsTemplates={
 yandex:{ipv4:'77.88.8.8',ipv6:'2a02:6b8::feed:0ff',sni:'common.dot.dns.yandex.net',doh:'https://common.dot.dns.yandex.net/dns-query'},
 google:{ipv4:'8.8.8.8',ipv6:'2001:4860:4860::8888',sni:'dns.google',doh:'https://dns.google/dns-query'},
 cloudflare:{ipv4:'1.1.1.1',ipv6:'2606:4700:4700::1111',sni:'cloudflare-dns.com',doh:'https://cloudflare-dns.com/dns-query'},
 quad9:{ipv4:'9.9.9.10',ipv6:'2620:fe::10',sni:'dns10.quad9.net',doh:'https://dns10.quad9.net/dns-query'},
 comss:{doh:'https://dns.comss.one/dns-query'}
};
function dnsBuiltinServer(id,kind){
 const template=dnsTemplates[id];
 if(!template)return null;
 if(!template.ipv4)kind='https';
 const address=kind==='https'?template.doh:kind==='ipv6'?template.ipv6:template.ipv4;
 return {kind,address,sni:kind==='tls'?template.sni:''};
}
function closeRouterDNS(){if(!dnsBusy){dnsLoadSequence++;document.getElementById('router_dns_modal').hidden=true;document.getElementById('dns_editor').hidden=true;document.getElementById('dns_save').disabled=true;}}
function openRouterDNS(){document.getElementById('dns_templates_modal').hidden=true;document.querySelectorAll('#dns_editor select').forEach(e=>{if(window.optirayEnhanceSelect)window.optirayEnhanceSelect(e)});dnsCardAction=null;document.getElementById('dns_preset').value='custom';document.getElementById('dns_kind').value='default';for(const id of ['dns_spki','dns_domain'])document.getElementById(id).value='';dnsTypeFields();dnsSyncSelects();document.getElementById('dns_address').value='';document.getElementById('dns_sni').value='';document.getElementById('dns_sni').disabled=false;document.getElementById('router_dns_modal').hidden=false;document.getElementById('dns_editor').hidden=true;dnsCardAction=null;document.getElementById('dns_save').disabled=true;loadRouterDNS();loadDNSUserTemplates().catch(e=>{document.getElementById('dns_status').textContent=e.message;});}
function addRouterDNS(){if(dnsBusy||!dnsLoaded)return;dnsCardAction=null;document.querySelector("#dns_editor>b").textContent="Новый сервер";document.getElementById('dns_editor').hidden=false;dnsUpdateSave();document.getElementById('dns_status').textContent='Новый сервер будет добавлен после сохранения';document.getElementById('dns_editor').scrollIntoView({block:'nearest',behavior:'smooth'});}
function refreshRouterDNS(){if(dnsBusy)return;if((dnsCardAction||!document.getElementById('dns_editor').hidden||(dnsLoaded&&document.getElementById('dns_transit').checked!==dnsOriginalTransit))&&!confirm('Отменить несохранённое добавление и обновить список DNS?'))return;document.getElementById('dns_editor').hidden=true;dnsCardAction=null;document.getElementById('dns_save').disabled=true;loadRouterDNS();}

function dnsTypeFields(){const kind=document.getElementById('dns_kind').value;document.getElementById('dns_sni').required=kind==='tls';document.getElementById('dns_sni_field').hidden=kind!=='tls';document.getElementById('dns_spki_field').hidden=!['tls','https'].includes(kind);document.getElementById('dns_address_caption').textContent=kind==='https'?'URL сервера DNS':'Адрес сервера DNS';document.getElementById('dns_address').placeholder=kind==='https'?'https://…/dns-query':kind==='ipv6'?'IPv6-адрес':kind==='tls'?'Сервер[:TLS-порт]':'IP-адрес[:порт]';}
function dnsPreset(){
 const id=document.getElementById('dns_preset').value;
 const own=dnsUserTemplates.find(v=>v.id===id);
 if(own){applyDNSUserTemplate(own);return;}
 const kind=document.getElementById('dns_kind');
 const server=dnsBuiltinServer(id,kind.value);
 if(!server){dnsTypeFields();return;}
 const changedKind=kind.value!==server.kind;
 kind.value=server.kind;
 document.getElementById('dns_address').value=server.address;
 document.getElementById('dns_sni').value=server.sni;
 for(const field of ['dns_spki','dns_domain'])document.getElementById(field).value='';
 if(dnsCardAction)dnsCardAction.format='';
 dnsTypeFields();
 if(changedKind)dnsSyncSelects();
 dnsValidateFields(false);
 if(id==='comss')document.getElementById('dns_status').textContent='Comss: DNS-over-HTTPS с фильтрацией рекламы и вредоносных сайтов';
}
async function loadRouterDNS(afterSave=false){if(document.getElementById('dns_editor').hidden)dnsValidateFields(false);const sequence=++dnsLoadSequence;dnsLoaded=false;document.getElementById('dns_transit').disabled=true;dnsUpdateSave();const status=document.getElementById('dns_status');status.textContent='Загрузка…';try{const r=await fetch('/api/router_dns',{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);if(sequence!==dnsLoadSequence)return;dnsOriginalTransit=d.transit===true;document.getElementById('dns_transit').checked=dnsOriginalTransit;dnsInterfaceList=d.interfaces;const list=document.getElementById('dns_servers');list.replaceChildren();for(const v of d.servers){const card=document.createElement('div');card.className='dns-card';for(const [field,text] of [['type',({default:'DNS',ipv6:'IPv6',tls:'DoT',https:'DoH'}[v.kind]||v.kind)],['interface',v.interface?dnsInterfaceName(v.interface):'Любой интерфейс'],['address',dnsFormatAddress(v.address,v.port)],['domain',v.sni]]){if(!text)continue;const line=document.createElement('div');line.className='dns-card-'+field;line.textContent=text;card.append(line);}const actions=document.createElement('div');actions.className='dns-card-actions mt-group-actions';for(const [action,title,svg] of [['edit','Редактировать','<path d="m15 4 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14Z"/>'],['delete','Удалить','<path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/>']]){const button=document.createElement('button');button.type='button';button.className='rt-icon-btn'+(action==='delete'?' rt-group-del':'');button.title=title;button.setAttribute('aria-label',title);button.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+svg+'</svg>';button.onclick=()=>dnsEditCard(v,action,card);actions.append(button);}card.append(actions);list.append(card);}if(!d.servers.length)list.textContent='Серверы DoT и DoH не настроены';const select=document.getElementById('dns_iface'),old=select.value;select.replaceChildren(new Option('Любой интерфейс',''));for(const i of d.interfaces){select.add(new Option(i.name,i.id));}select.value=dnsInterfaceID(old);dnsSyncSelects();
document.getElementById('dns_transit').disabled=false;
dnsLoaded=true;
dnsUpdateSave();
status.textContent=afterSave?'Настройки DNS сохранены в Keenetic':'Актуальные настройки Keenetic';
}catch(e){
 if(sequence!==dnsLoadSequence)return;
 status.textContent=afterSave?'DNS сохранён, но перечитать настройки не удалось. Нажми «Обновить».':e.message;
}}
async function saveRouterDNS(){if(dnsBusy||!dnsLoaded)return;if(!dnsValidateFields(true))return;dnsBusy=true;dnsUpdateSave();const status=document.getElementById('dns_status');status.textContent='Сохранение…';try{const server={kind:document.getElementById('dns_kind').value,address:document.getElementById('dns_address').value.trim(),sni:document.getElementById('dns_sni').value.trim(),interface:document.getElementById('dns_iface').value,port:0,spki:['tls','https'].includes(document.getElementById('dns_kind').value)?document.getElementById('dns_spki').value.trim():'',domain:document.getElementById('dns_domain').value.trim(),format:document.getElementById('dns_kind').value==='https'?(dnsCardAction?.format||''):''};if(['default','tls'].includes(server.kind)){const parts=dnsSplitAddress(server.address);server.address=parts.address;server.port=parts.port;}if(server.kind!=='tls')server.sni='';const r=await fetch('/api/router_dns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...(document.getElementById('dns_transit').checked!==dnsOriginalTransit?{transit:document.getElementById('dns_transit').checked}:{}),...(dnsCardAction?{action:dnsCardAction.action,original:dnsCardAction.original}:{}),...(!document.getElementById('dns_editor').hidden?{server}:{})})}),d=await r.json();if(!r.ok)throw Error(d.error);dnsCardAction=null;document.getElementById('dns_editor').hidden=true;await loadRouterDNS(true);}catch(e){status.textContent=e.message;}finally{dnsBusy=false;dnsUpdateSave();}}

function dnsEditCard(v,action,card){
 if(dnsBusy||!dnsLoaded)return;
 if(dnsCardAction&&!confirm('Отменить предыдущее несохранённое изменение?'))return;
 dnsCardAction={action,original:v.command,format:v.format||''};document.querySelector('#dns_editor>b').textContent=action==='edit'?'Редактировать сервер':'Новый сервер';
 document.querySelectorAll('#dns_servers .dns-card').forEach(e=>e.classList.remove('dns-card-pending'));
 card.classList.add('dns-card-pending');
 const editor=document.getElementById('dns_editor');editor.hidden=action==='delete';
 if(action==='edit'){document.getElementById('dns_preset').value='custom';document.getElementById('dns_kind').value=v.kind;document.getElementById('dns_address').value=dnsFormatAddress(v.address,v.port);document.getElementById('dns_sni').value=v.sni||'';document.getElementById('dns_sni').disabled=false;document.getElementById('dns_spki').value=v.spki||'';document.getElementById('dns_domain').value=v.domain||'';dnsTypeFields();const iface=document.getElementById('dns_iface');const selected=dnsInterfaceID(v.interface||'');if(selected&&!Array.from(iface.options).some(o=>o.value===selected))iface.add(new Option(v.interface+' (текущее подключение)',selected));iface.value=selected;dnsSyncSelects();editor.scrollIntoView({block:'nearest',behavior:'smooth'});}
 document.getElementById('dns_status').textContent=action==='delete'?'Сервер будет удалён после сохранения':'Изменения сервера применятся после сохранения';dnsUpdateSave();
}

function dnsInterfaceName(id){const i=dnsInterfaceList.find(i=>i.id===id||i.canonical_id===id);return i?i.name:id;}
function dnsInterfaceID(id){const i=dnsInterfaceList.find(i=>i.id===id||i.canonical_id===id);return i?i.id:id;}

function dnsFormatAddress(address,port){return port?(address.includes(':')?'['+address+']':address)+':'+port:address;}
function dnsSplitAddress(text){const bracket=text.match(/^\[([^\]]+)\]:(\d+)$/);const ipv4=text.match(/^([^:]+):(\d+)$/);const match=bracket||ipv4;if(match){const port=Number(match[2]);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Порт должен быть от 1 до 65535');return {address:match[1],port};}return {address:text,port:0};}

function dnsSyncSelects(){document.querySelectorAll("#dns_editor select").forEach(e=>{const h=e.onchange;e.onchange=null;e.dispatchEvent(new Event("change",{bubbles:true}));e.onchange=h;});}

function dnsChangeType(){
 for(const id of ['dns_address','dns_sni','dns_spki','dns_domain'])document.getElementById(id).value='';
 document.getElementById('dns_preset').value='custom';document.getElementById('dns_iface').value='';
 if(dnsCardAction)dnsCardAction.format='';
 dnsTypeFields();dnsSyncSelects();dnsUpdateSave();
 document.getElementById('dns_status').textContent='Тип DNS изменён. Заполни параметры сервера заново.';
}

function dnsValidateFields(required=false){
 const errors={};const value=id=>document.getElementById(id).value.trim();const kind=value('dns_kind');
 const domain=s=>{if(s.length>253)return false;s=s.replace(/\.$/,'');return s.length>0&&s.split('.').every(p=>p.length>0&&p.length<=63&&/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(p));};
 const ipv4=s=>/^\d+\.\d+\.\d+\.\d+$/.test(s)&&s.split('.').every(p=>Number(p)<=255);
 const ipv6=s=>{try{return s.includes(':')&&new URL('http://['+s+']/').hostname.startsWith('[');}catch(e){return false;}};
 const address=value('dns_address');
 if(!document.getElementById('dns_editor').hidden){
 if(!address){if(required)errors.dns_address='Укажи адрес сервера DNS';}
 else if(kind==='https'){try{const u=new URL(address);if(u.protocol!=='https:'||!u.hostname||u.username||u.password||u.hash||/[\s"'\\;]/.test(address))throw Error();}catch(e){errors.dns_address='Для DNS-over-HTTPS нужен URL вида https://сервер/dns-query';}}
 else {try{const parts=kind==='ipv6'?{address,port:0}:dnsSplitAddress(address);if(kind==='default'?!ipv4(parts.address):kind==='ipv6'?!ipv6(parts.address):!(ipv4(parts.address)||ipv6(parts.address)))errors.dns_address=kind==='ipv6'?'Укажи корректный IPv6-адрес':'Укажи IP-адрес сервера; порт можно добавить через двоеточие';}catch(e){errors.dns_address=e.message;}}
 const sni=value('dns_sni');if(kind==='tls'&&!sni&&required)errors.dns_sni='Укажи доменное имя TLS';if(kind==='tls'&&sni&&!domain(sni))errors.dns_sni='Доменное имя TLS указывается без tls://, https://, порта и пути';
 const d=value('dns_domain');if(d&&!domain(d))errors.dns_domain='Укажи домен без протокола, порта, пути и пробелов';
 const spki=value('dns_spki');if(['tls','https'].includes(kind)&&spki&&!/^[A-Za-z0-9+/=_:-]+$/.test(spki))errors.dns_spki='Сигнатура SPKI содержит недопустимые символы';
 }
 for(const id of ['dns_address','dns_sni','dns_spki','dns_domain']){const field=document.getElementById(id),message=errors[id];field.classList.toggle('dns-invalid-field',!!message);if(message){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','dns_status');field.title=message;}else{field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');field.removeAttribute('title');}}
 const status=document.getElementById('dns_status'),messages=Object.values(errors);status.classList.toggle('dns-validation-error',messages.length>0);
 if(messages.length){status.textContent=messages[0];if(required)document.getElementById(Object.keys(errors)[0]).focus();}
 else if(status.dataset.validationActive==='true'){status.textContent='Параметры DNS корректны';}
 status.dataset.validationActive=String(messages.length>0);
 return messages.length===0;
}
document.addEventListener('input',function(e){if(e.target.matches('#dns_editor input'))dnsValidateFields(false);});
document.addEventListener('change',function(e){if(e.target.matches('#dns_editor select'))dnsValidateFields(false);});

