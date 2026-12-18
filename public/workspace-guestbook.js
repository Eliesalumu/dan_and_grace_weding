(() => {
 const tab=document.querySelector('[data-tab="guestbook"]'),list=document.querySelector('#guestbook-list'),status=document.querySelector('#guestbook-admin-status');

 const accessStatus=document.querySelector('#guestbook-access-status'),accessButton=document.querySelector('#guestbook-access-toggle');
 let access=null;
 function renderAccess(){
  accessButton.disabled=false;
  if(access.manual){accessStatus.textContent='Ouvert manuellement pour tous les invit\u00e9s.';accessButton.textContent='Revenir \u00e0 l\u2019ouverture automatique'}
  else{accessStatus.textContent=access.open?'Ouvert automatiquement pour tous les invit\u00e9s.':'Ouverture automatique pr\u00e9vue le jour du mariage ; les invit\u00e9s arriv\u00e9s peuvent d\u00e9j\u00e0 \u00e9crire.';accessButton.textContent='Ouvrir le livre d\u2019or maintenant'}
 }
 async function loadAccess(){try{access=await api('/api/admin/guestbook-access');renderAccess()}catch(error){accessButton.disabled=true;accessStatus.textContent=error.message||'Impossible de charger l\u2019acc\u00e8s.'}}
 accessButton.addEventListener('click',async()=>{
  if(!access)return;accessButton.disabled=true;
  try{access=await api('/api/admin/guestbook-access',{method:'PUT',body:JSON.stringify({manual:!access.manual})});renderAccess()}
  catch(error){accessStatus.textContent=error.message||'Impossible de modifier l\u2019acc\u00e8s.';accessButton.disabled=false}
 });
 async function load(){
  status.textContent='Chargement des mots…';list.replaceChildren();
  try{
   const notes=await api('/api/admin/guestbook');
   status.textContent=notes.length?notes.length+' mot'+(notes.length>1?'s':'')+' reçu'+(notes.length>1?'s':'')+'.':'Aucun mot reçu pour le moment.';
   notes.forEach(note=>{
    const article=document.createElement('article');article.className='guestbook-note';
    const name=document.createElement('h3');name.textContent=note.name;
    const date=document.createElement('time');date.dateTime=note.updatedAt;date.textContent=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Africa/Kinshasa'}).format(new Date(note.updatedAt))+' · Kinshasa';
    const message=document.createElement('p');message.textContent=note.message;article.append(name,date,message);list.append(article);
   });
  }catch(error){status.textContent=error.message||'Impossible de charger les mots.'}
 }
 tab.addEventListener('click',()=>{loadAccess();load()});
 document.querySelector('#guestbook-refresh').addEventListener('click',load);
})();
