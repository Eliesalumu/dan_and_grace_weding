(() => {
 const form=document.querySelector('#guestbook-form'),field=document.querySelector('#guestbook-message'),status=document.querySelector('#guestbook-status'),button=form.querySelector('button');
 const details=document.querySelector('#guestbook-details'),availability=document.querySelector('#guestbook-availability'),check=document.querySelector('#guestbook-check');
 const cover=document.querySelector('#guestbook-open'),openingSound=document.querySelector('#guestbook-opening-sound'),coverLabel=document.querySelector('.guestbook-action-label');
 let opened=false,loading=false,loadedMessage=false;
 cover?.addEventListener('click',event=>{
  if(!opened){event.preventDefault();return}
  if(details.open||details.hidden||!openingSound)return;
  try{openingSound.volume=.4;openingSound.currentTime=0;const playback=openingSound.play();if(playback&&typeof playback.catch==='function')playback.catch(()=>{})}catch{}
 });
 const request=async(options={})=>{
  const response=await fetch('/api/guestbook',{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.getItem('wedding-invitation')||'')}});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Une erreur est survenue.');return data;
 };
 async function refresh(){
  if(loading||opened)return;loading=true;button.disabled=true;field.disabled=true;
  try{
   const data=await request();opened=data.open!==false;
   if(opened){
    details.hidden=false;availability.hidden=true;check.hidden=true;button.disabled=false;field.disabled=false;
    cover?.setAttribute?.('aria-disabled','false');if(coverLabel)coverLabel.textContent='OUVRIR LE LIVRE';
    if(!loadedMessage){field.value=data.message||'';loadedMessage=true;if(data.message)status.textContent='Votre mot est enregistr\u00e9. Vous pouvez le modifier.'}
   }else{
    details.hidden=false;details.open=false;availability.hidden=false;check.hidden=false;
    cover?.setAttribute?.('aria-disabled','true');if(coverLabel)coverLabel.textContent='BIENTÔT DISPONIBLE';
    const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Africa/Kinshasa'}).format(new Date(data.opensAt));
    availability.textContent='Le livre d\u2019or ouvrira le '+date+' \u00e0 minuit (heure de Kinshasa), ou d\u00e8s votre arriv\u00e9e enregistr\u00e9e.';
   }
  }catch{availability.hidden=false;check.hidden=false;availability.textContent='Impossible de charger le livre d\u2019or. R\u00e9essayez.'}
  finally{loading=false}
 }
 check.addEventListener('click',refresh);refresh();
 setInterval(()=>{if(!opened&&document.visibilityState!=='hidden')refresh()},30000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!opened)refresh()});
 document.addEventListener('wedding:arrival',()=>{if(!opened)refresh()});
 document.addEventListener('wedding:experience-closed',()=>{opened=false;details.hidden=true;refresh()});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!field.value.trim()){status.textContent='\u00c9crivez quelques mots avant d\u2019envoyer.';field.focus();return}
  button.disabled=true;field.disabled=true;status.textContent='Enregistrement\u2026';
  try{await request({method:'PUT',body:JSON.stringify({message:field.value})});field.value='';status.textContent='Merci ! Votre mot a bien \u00e9t\u00e9 enregistr\u00e9 pour Daniel et Grace.'}
  catch(error){status.textContent=error.message||'Votre mot n\u2019a pas pu \u00eatre enregistr\u00e9. R\u00e9essayez.'}
  finally{button.disabled=false;field.disabled=false}
 });
})();
