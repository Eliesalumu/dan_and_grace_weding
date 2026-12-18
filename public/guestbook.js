(() => {
 const form=document.querySelector('#guestbook-form'),field=document.querySelector('#guestbook-message'),status=document.querySelector('#guestbook-status'),button=form.querySelector('button');
 const request=async(options={})=>{
  const response=await fetch('/api/guestbook',{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.getItem('wedding-invitation')||'')}});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Une erreur est survenue.');return data;
 };
 button.disabled=true;field.disabled=true;
 request().then(data=>{field.value=data.message;if(data.message)status.textContent='Votre mot est enregistré. Vous pouvez le modifier.'})
  .catch(()=>{status.textContent='Impossible de charger votre mot. Actualisez la page pour réessayer.';return false})
  .then(ok=>{if(ok!==false){button.disabled=false;field.disabled=false}});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!field.value.trim()){status.textContent='Écrivez quelques mots avant d’envoyer.';field.focus();return}
  button.disabled=true;status.textContent='Enregistrement…';
  try{const saved=await request({method:'PUT',body:JSON.stringify({message:field.value})});field.value=saved.message;status.textContent='Merci ! Votre mot a bien été enregistré pour Daniel et Grace.'}
  catch(error){status.textContent=error.message||'Votre mot n’a pas pu être enregistré. Réessayez.'}
  finally{button.disabled=false}
 });
})();
