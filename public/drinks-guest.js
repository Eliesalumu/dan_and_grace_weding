(() => {
 const $=s=>document.querySelector(s),welcome=$('#arrival-welcome'),people=$('#drink-people'),options=$('#drink-options'),loading=$('#drink-loading'),status=$('#drink-status'),otherForm=$('#drink-other-form'),other=$('#drink-other'),search=$('#drink-search'),categories=$('#drink-categories'),selection=$('#drink-selection'),selectionSummary=$('#drink-selection-summary'),confirmation=$('#drink-confirmation'),confirmationArt=$('#drink-confirmation-art'),confirmationCopy=$('#drink-confirmation-copy');
 let arrived=false,data=null,active='primary',busy=false,syncing=false,generation=0,category='Populaires';
 const request=async(method='GET',body)=>{
  const response=await fetch('/api/drinks',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.getItem('wedding-invitation')||'')},...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Réessayez dans un instant.');return result;
 };
 const visual=(item,className='drink-option-art')=>{
  const art=document.createElement('span');art.className=className;art.setAttribute('data-art',item?.art||'water');art.setAttribute('aria-hidden','true');
  if(item?.image){art.className+=' has-brand-image';const image=document.createElement('img');image.src=item.image;image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.hidden=true;art.className=className});art.append(image)}
  return art;
 };
 function render(){
  if(!data)return;
  people.replaceChildren();options.replaceChildren();categories.replaceChildren();
  if(!data.people.some(p=>p.person===active))active='primary';
  const selected=data.people.find(p=>p.person===active);
  const complete=data.people.every(person=>person.drink);
  selectionSummary.textContent=complete?(data.people.length===1?'Commande reçue · '+selected.drink:'Commandes reçues · Voir ou modifier'):'Choisir '+(data.people.length===1?'ma boisson':'nos boissons');
  if(data.people.length>1)data.people.forEach(person=>{
   const button=document.createElement('button');button.type='button';button.className='drink-person';button.textContent=person.name+(person.drink?' ✓':'');button.disabled=busy;button.setAttribute('aria-pressed',String(person.person===active));button.addEventListener('click',()=>{active=person.person;otherForm.hidden=true;confirmation.hidden=true;status.textContent='';render()});people.append(button);
  });
  const popular=['Castel','Neuf','Primus','Maltina','Eau','Coca-Cola','Fanta','Sprite','Jus de fruits'];
  ['Populaires',...new Set(data.menu.map(item=>item.category)),'Tout'].forEach(name=>{
   const button=document.createElement('button');button.type='button';button.className='drink-category';button.textContent=name;button.setAttribute('aria-pressed',String(category===name));button.addEventListener('click',()=>{category=name;search.value='';render()});categories.append(button);
  });
  const term=search.value.trim().toLocaleLowerCase('fr');
  const visible=data.menu.filter(item=>term?item.label.toLocaleLowerCase('fr').includes(term):(category==='Tout'||(category==='Populaires'?popular.includes(item.label):item.category===category)));
  visible.forEach(item=>{
   const button=document.createElement('button');button.type='button';button.className='drink-option';button.disabled=busy;button.setAttribute('aria-pressed',String(selected.drink===item.label));
   const art=visual(item);
   const copy=document.createElement('span');copy.className='drink-option-copy';const label=document.createElement('strong');label.textContent=item.label;const categoryLabel=document.createElement('small');categoryLabel.textContent=item.category;copy.append(label,categoryLabel);
   const check=document.createElement('span');check.className='drink-option-check';check.setAttribute('aria-hidden','true');check.textContent='✓';button.append(art,copy,check);button.addEventListener('click',()=>choose(item.label));options.append(button);
  });
  const another=document.createElement('button');another.type='button';another.className='drink-option drink-option-other';another.disabled=busy;another.setAttribute('aria-pressed',String(!!selected.drink&&!data.menu.some(item=>item.label===selected.drink)));
  const symbol=document.createElement('span');symbol.className='drink-other-icon';symbol.setAttribute('aria-hidden','true');symbol.textContent='✦';const label=document.createElement('span');label.textContent='Autre';another.append(symbol,label);
  another.addEventListener('click',()=>{otherForm.hidden=false;other.value='';other.focus()});options.append(another);
  if(selected.drink&&!status.textContent&&confirmation.hidden)status.textContent=selected.servedAt?'Votre '+selected.drink+' a été servie.':'Notre équipe a reçu votre commande : '+selected.drink+'.';
 }
 search.addEventListener('input',render);
 async function load(){
  const current=++generation;loading.hidden=false;loading.textContent='Chargement des boissons…';
  try{const result=await request();if(current!==generation||!arrived)return;data=result;active=data.people.find(p=>!p.drink)?.person||'primary';loading.hidden=true;selection.hidden=false;selection.open=!data.people.every(person=>person.drink);confirmation.hidden=true;status.textContent='';render()}
  catch{if(current!==generation||!arrived)return;loading.textContent='Les boissons sont momentanément indisponibles. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Réessayer';retry.addEventListener('click',load);loading.append(retry)}
 }
 async function choose(drink){
  if(busy)return;busy=true;generation++;confirmation.hidden=true;status.setAttribute('data-state','pending');status.textContent='Notre équipe reçoit votre commande…';render();
  try{const person=active,result=await request('PUT',{person,drink});if(!arrived)return;data=result;otherForm.hidden=true;const missing=data.people.find(p=>p.person!==person&&!p.drink);active=missing?.person||person;if(missing){search.value='';category='Populaires';status.setAttribute('data-state','success');status.textContent='Choix enregistré. '+missing.name+', à vous de choisir.'}else{selection.open=false;selectionSummary.focus({preventScroll:true});const item=data.menu.find(entry=>entry.label===drink)||{label:drink,art:'water'};confirmationArt.replaceChildren(visual(item,'drink-confirmation-product'));confirmationCopy.textContent='À votre soif ! Notre équipe prépare '+drink+'.';status.setAttribute('data-state','');status.textContent='';confirmation.hidden=false}}
  catch(error){status.setAttribute('data-state','error');status.textContent=error.message||'Impossible d’enregistrer votre choix. Réessayez.'}
  finally{busy=false;render()}
 }
 async function sync(){
  if(syncing||busy||!data||!otherForm.hidden)return;syncing=true;const current=generation;
  try{const result=await request();if(current===generation&&arrived&&!busy&&data&&JSON.stringify(result.people)!==JSON.stringify(data.people)){data=result;status.textContent='';render()}}catch{}finally{syncing=false}
 }
 otherForm.addEventListener('submit',event=>{event.preventDefault();if(other.value.trim())choose(other.value.trim())});
 document.addEventListener('wedding:guest',event=>{
  const now=!!event.detail?.arrivedAt;welcome.hidden=!now;
  if(now&&!arrived){arrived=true;load()}
  else if(now&&arrived)sync();
  else if(!now&&arrived){arrived=false;generation++;data=null;people.replaceChildren();options.replaceChildren();otherForm.hidden=true;selection.hidden=true;confirmation.hidden=true;status.textContent=''}
 });
})();
