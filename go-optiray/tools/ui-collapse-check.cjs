const fs=require('fs');
const {chromium}=require('C:/Users/Roman/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try {
 const p=await b.newPage({viewport:{width:390,height:844}});
 await p.setContent('<div id="servers_container" class="server-view-list"><div class="sub-section collapsed"><div class="server-card" data-fav="0"></div><div class="server-card" data-fav="1"></div><div class="server-card" data-fav="0" data-active="1"></div><div class="server-card browse-hidden" data-fav="1"></div></div></div>');
 await p.addStyleTag({path:'assets/style.css'});
 for(const appearance of ['optiray','keenetic','lagoon','obsidian']){
 const result=await p.evaluate(a=>{
 document.documentElement.dataset.appearance=a;
 const sec=document.querySelector('.sub-section');
 const displays=()=>[...document.querySelectorAll('.server-card')].map(e=>getComputedStyle(e).display!=='none');
 const closed=displays();sec.classList.remove('collapsed');const open=displays();sec.classList.add('collapsed');
 return {closed,open};
 },appearance);
 if(JSON.stringify(result)!==JSON.stringify({closed:[false,true,true,false],open:[true,true,true,false]}))throw Error(appearance+JSON.stringify(result));
 }
 console.log('Mobile list collapse, expand, favorites, active and filtered visibility OK in all themes');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
