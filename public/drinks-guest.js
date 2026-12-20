(() => {
 const $=s=>document.querySelector(s),welcome=$('#arrival-welcome'),people=$('#drink-people'),options=$('#drink-options'),loading=$('#drink-loading'),status=$('#drink-status'),otherForm=$('#drink-other-form'),other=$('#drink-other'),search=$('#drink-search'),categories=$('#drink-categories'),selection=$('#drink-selection'),selectionSummary=$('#drink-selection-summary'),confirmation=$('#drink-confirmation'),confirmationArt=$('#drink-confirmation-art'),confirmationCopy=$('#drink-confirmation-copy');
 let arrived=false,data=null,active='primary',busy=false,syncing=false,generation=0,category='Populaires';
 const request=async(method='GET',body)=>{
  const response=await fetch('/api/drinks',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.getItem('wedding-invitation')||'')},...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();if(!response.ok){const error=Error(result.error||'Réessayez dans un instant.');Object.assign(error,result);throw error}return result;
 };
 const visual=(item,className='drink-option-art')=>{
  const art=document.createElement('span');art.className=className;art.setAttribute('data-art',item?.art||'water');art.setAttribute('aria-hidden','true');
  if(item?.image){art.className+=' has-brand-image';const image=document.createElement('img');image.src=item.image;image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.hidden=true;art.className=className});art.append(image)}
  return art;
 };
 const ordersOf=person=>person.orders||[];
 const latestOf=person=>ordersOf(person).at(-1)||null;
 const isWaterLabel=value=>/^(eau(?:\s+.+)?|cristal)$/i.test(String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim());
 const waitText=nextOrderAt=>{const seconds=Math.max(1,Math.ceil((new Date(nextOrderAt).getTime()-Date.now())/1000));return seconds>60?'Patientez encore '+Math.ceil(seconds/60)+' min avant une autre boisson. L’eau reste disponible.':'Patientez encore '+seconds+' s avant une autre boisson. L’eau reste disponible.'};
 function render(){
  if(!data)return;
  people.replaceChildren();options.replaceChildren();categories.replaceChildren();
  if(!data.people.some(person=>person.person===active))active='primary';
  const selected=data.people.find(person=>person.person===active),selectedLatest=latestOf(selected),complete=data.people.every(person=>ordersOf(person).length);
  const total=data.people.reduce((sum,person)=>sum+ordersOf(person).length,0);
  selectionSummary.textContent=complete?'Commander à nouveau · '+total+' commande'+(total>1?'s':''):'Choisir '+(data.people.length===1?'ma boisson':'nos boissons');
  if(data.people.length>1)data.people.forEach(person=>{
   const count=ordersOf(person).length,button=document.createElement('button');button.type='button';button.className='drink-person';button.textContent=person.name+(count?' · '+count:'');button.disabled=busy;button.setAttribute('aria-pressed',String(person.person===active));button.addEventListener('click',()=>{active=person.person;otherForm.hidden=true;confirmation.hidden=true;status.textContent='';render()});people.append(button);
  });
  const popular=['Castel','Neuf','Primus','Maltina','Eau','Coca-Cola','Fanta','Sprite','Jus de fruits'];
  ['Populaires',...new Set(data.menu.map(item=>item.category)),'Tout'].forEach(name=>{
   const button=document.createElement('button');button.type='button';button.className='drink-category';button.textContent=name;button.setAttribute('aria-pressed',String(category===name));button.addEventListener('click',()=>{category=name;search.value='';render()});categories.append(button);
  });
  const term=search.value.trim().toLocaleLowerCase('fr');
  const visible=data.menu.filter(item=>term?item.label.toLocaleLowerCase('fr').includes(term):(category==='Tout'||(category==='Populaires'?popular.includes(item.label):item.category===category)));
  visible.forEach(item=>{
   const button=document.createElement('button');button.type='button';button.className='drink-option';button.disabled=busy;button.setAttribute('aria-pressed',String(selectedLatest?.drink===item.label));
   const art=visual(item),copy=document.createElement('span');copy.className='drink-option-copy';const label=document.createElement('strong');label.textContent=item.label;const categoryLabel=document.createElement('small');categoryLabel.textContent=item.isWater?'Disponible à tout moment':item.category;copy.append(label,categoryLabel);
   const check=document.createElement('span');check.className='drink-option-check';check.setAttribute('aria-hidden','true');check.textContent='✓';button.append(art,copy,check);button.addEventListener('click',()=>choose(item));options.append(button);
  });
  const another=document.createElement('button');another.type='button';another.className='drink-option drink-option-other';another.disabled=busy;another.setAttribute('aria-pressed','false');
  const symbol=document.createElement('span');symbol.className='drink-other-icon';symbol.setAttribute('aria-hidden','true');symbol.textContent='✦';const label=document.createElement('span');label.textContent='Autre';another.append(symbol,label);
  another.addEventListener('click',()=>{otherForm.hidden=false;other.value='';other.focus()});options.append(another);
  if(selectedLatest&&!status.textContent&&confirmation.hidden){const count=ordersOf(selected).length;status.textContent=count+' commande'+(count>1?'s':'')+' enregistrée'+(count>1?'s':'')+' pour '+selected.name+'.'}
 }
 search.addEventListener('input',render);
 async function load(){
  const current=++generation;loading.hidden=false;loading.textContent='Chargement des boissons…';
  try{const result=await request();if(current!==generation||!arrived)return;data=result;active=data.people.find(person=>!ordersOf(person).length)?.person||'primary';loading.hidden=true;selection.hidden=false;selection.open=data.people.some(person=>!ordersOf(person).length);confirmation.hidden=true;status.textContent='';render()}
  catch{if(current!==generation||!arrived)return;loading.textContent='Les boissons sont momentanément indisponibles. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Réessayer';retry.addEventListener('click',load);loading.append(retry)}
 }
 async function choose(item){
  if(busy)return;const selected=data.people.find(person=>person.person===active);
  if(!item.isWater&&selected.nextOrderAt&&new Date(selected.nextOrderAt).getTime()>Date.now()){status.setAttribute('data-state','error');status.textContent=waitText(selected.nextOrderAt);return}
  busy=true;generation++;confirmation.hidden=true;status.setAttribute('data-state','pending');status.textContent='Notre équipe reçoit votre commande…';render();
  try{const person=active,result=await request('PUT',{person,drink:item.label});if(!arrived)return;data=result;otherForm.hidden=true;const missing=data.people.find(entry=>entry.person!==person&&!ordersOf(entry).length);active=missing?.person||person;confirmationArt.replaceChildren(visual(item,'drink-confirmation-product'));confirmationCopy.textContent='À votre soif ! Notre équipe prépare '+item.label+'.';confirmation.hidden=false;if(missing){search.value='';category='Populaires';selection.open=true;status.setAttribute('data-state','success');status.textContent='Commande enregistrée. '+missing.name+', à vous de choisir.'}else{selection.open=false;selectionSummary.focus({preventScroll:true});status.setAttribute('data-state','');status.textContent=''}}
  catch(error){status.setAttribute('data-state','error');status.textContent=error.nextOrderAt?waitText(error.nextOrderAt):(error.message||'Impossible d’enregistrer votre choix. Réessayez.')}
  finally{busy=false;render()}
 }
 async function sync(){
  if(syncing||busy||!data||!otherForm.hidden)return;syncing=true;const current=generation;
  try{const result=await request();if(current===generation&&arrived&&!busy&&data&&JSON.stringify(result.people)!==JSON.stringify(data.people)){data=result;status.textContent='';render()}}catch{}finally{syncing=false}
 }
 otherForm.addEventListener('submit',event=>{event.preventDefault();if(other.value.trim())choose({label:other.value.trim(),art:'water',isWater:isWaterLabel(other.value)})});
 document.addEventListener('wedding:guest',event=>{
  const present=!!event.detail?.arrivedAt;welcome.hidden=!present;
  if(present&&!arrived){arrived=true;load()}
  else if(present&&arrived)sync();
  else if(!present&&arrived){arrived=false;generation++;data=null;people.replaceChildren();options.replaceChildren();otherForm.hidden=true;selection.hidden=true;confirmation.hidden=true;status.textContent=''}
 });
})();
