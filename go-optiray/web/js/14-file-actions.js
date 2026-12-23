// File actions share labels and glyphs across routing and DNS template dialogs.
document.addEventListener('DOMContentLoaded',function(){
 document.querySelectorAll('.modal-overlay button').forEach(function(button){
  const action=button.getAttribute('onclick')||'';
  const restore=button.classList.contains('mt-io-import')||action.includes('dns_template_import');
  const save=button.classList.contains('mt-io-export')||action.includes('exportDNSTemplates()');
  if(!restore&&!save)return;
  button.title=restore?'Восстановить из файла':'Сохранить в файл';button.setAttribute('aria-label',button.title);
 });
});

function copyOptirayInput(inputId,button){
 const input=document.getElementById(inputId);
 const text=input?String(input.value||'').trim():'';
 if(!text)return;
 const done=()=>{
  if(!button)return;
  button.classList.add('is-copied');
  clearTimeout(button._copyTimer);
  button._copyTimer=setTimeout(()=>button.classList.remove('is-copied'),1400);
 };
 if(navigator.clipboard&&navigator.clipboard.writeText){
  navigator.clipboard.writeText(text).then(done).catch(()=>{
   if(input){input.select();document.execCommand('copy');done();}
  });
  return;
 }
 if(input){input.select();document.execCommand('copy');done();}
}
