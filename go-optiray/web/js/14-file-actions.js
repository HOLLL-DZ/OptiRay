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
