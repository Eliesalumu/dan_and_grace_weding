(() => {
 const tab=document.querySelector('[data-tab="guestbook"]'),list=document.querySelector('#guestbook-list'),status=document.querySelector('#guestbook-admin-status');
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
 tab.addEventListener('click',load);
 document.querySelector('#guestbook-refresh').addEventListener('click',load);
})();
