fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'site'})}).catch(()=>{});
if(location.hash.startsWith('#invitation='))location.replace('/invitation.html'+location.hash);
const form=document.querySelector('#recovery');
form.addEventListener('submit',async e=>{
 e.preventDefault();const message=form.querySelector('.form-message');message.textContent='Recherche en cours…';
 try{const response=await fetch('/api/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});const data=await response.json();if(!response.ok)throw Error(data.error);location.href='/invitation.html#invitation='+encodeURIComponent(data.token)}
 catch(error){message.textContent=error.message||'Impossible de retrouver votre invitation.'}
});
fetch('/api/event').then(response=>{if(!response.ok)throw Error();return response.json()}).then(event=>{
 const put=(id,value)=>{document.querySelector('#'+id).textContent=value||''};
 put('home-date',new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Kinshasa'}).format(new Date(event.date)));
 put('home-venue',event.venue);put('home-address',event.address);put('home-city',event.city);put('home-reference',event.reference);
 if(event.addressNote){put('home-note',event.addressNote);document.querySelector('#home-note-details').hidden=false}
 try{const url=new URL(event.mapUrl);if(url.protocol==='https:'){const link=document.querySelector('#home-map');link.href=url.href;link.hidden=false}}catch{}
}).catch(()=>{document.querySelector('#home-date').textContent='Informations momentanément indisponibles.'});
