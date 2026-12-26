(() => {
 const $=s=>document.querySelector(s),welcome=$('#arrival-welcome'),picker=$('.drink-picker'),people=$('#drink-people'),options=$('#drink-options'),loading=$('#drink-loading'),status=$('#drink-status'),otherForm=$('#drink-other-form'),other=$('#drink-other'),search=$('#drink-search'),categories=$('#drink-categories'),selection=$('#drink-selection'),selectionSummary=$('#drink-selection-summary'),confirmation=$('#drink-confirmation'),confirmationArt=$('#drink-confirmation-art'),confirmationCopy=$('#drink-confirmation-copy');
 let arrived=false,data=null,active='primary',busy=false,syncing=false,generation=0,category='Populaires',expanded=true,previewObserver=null,previewTimers=[],previewFrame=0,previewRun=0,previewArmed=true,previewInView=false;
 const beacon=document.createElement('div');beacon.className='drink-order-beacon';beacon.innerHTML='<span class="drink-order-beacon-step" aria-hidden="true">ICI</span><div><p class="eyebrow">COMMANDE À TABLE</p><h3>Commandez vos boissons ici</h3><p>Pas besoin d’appeler le protocole : votre choix arrive directement à notre équipe.</p></div><span class="drink-order-beacon-arrow" aria-hidden="true">↓</span>';picker.prepend(beacon);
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
 const stopPreviewCue=(reset=false)=>{previewRun++;if(typeof clearTimeout==='function')previewTimers.forEach(clearTimeout);previewTimers=[];if(previewFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(previewFrame);previewFrame=0;if(reset&&typeof options.scrollTo==='function')options.scrollTo({left:0,behavior:'auto'})};
 const animatePreview=(target,duration,run,done)=>{const from=options.scrollLeft,change=target-from;let started=0;const step=time=>{if(run!==previewRun)return;if(!started)started=time;const progress=Math.min(1,(time-started)/duration),eased=-(Math.cos(Math.PI*progress)-1)/2;options.scrollLeft=from+change*eased;if(progress<1)previewFrame=requestAnimationFrame(step);else{previewFrame=0;if(done)done()}};previewFrame=requestAnimationFrame(step)};
 const runPreviewCue=()=>{
  if(expanded||!previewArmed||typeof options.scrollTo!=='function')return;
  if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){previewArmed=false;return}
  const distance=options.scrollWidth-options.clientWidth;if(distance<40)return;previewArmed=false;stopPreviewCue(true);const run=previewRun,outDuration=Math.min(6500,Math.max(4200,distance*4.5)),backDuration=Math.min(5000,Math.max(3200,distance*3.4));
  previewTimers.push(setTimeout(()=>animatePreview(distance,outDuration,run,()=>previewTimers.push(setTimeout(()=>animatePreview(0,backDuration,run),550))),500));
 };
 const cuePreview=()=>{
  if(previewObserver||typeof options.scrollTo!=='function')return;
  if(typeof IntersectionObserver==='function'){previewObserver=new IntersectionObserver(entries=>{const entry=entries.find(item=>item.target===options)||entries[0];if(!entry)return;const visible=entry.isIntersecting&&entry.intersectionRatio>=.55;if(visible&&!previewInView){previewInView=true;runPreviewCue()}else if((!entry.isIntersecting||entry.intersectionRatio<.15)&&previewInView){previewInView=false;previewArmed=true;stopPreviewCue(true)}},{threshold:[0,.15,.55]});previewObserver.observe(options)}else runPreviewCue();
 };
 const updateSelection=()=>{
  selection.open=true;selection.setAttribute('data-expanded',String(expanded));selectionSummary.setAttribute('aria-expanded',String(expanded));
  options.setAttribute('aria-label',expanded?'Boissons disponibles':'Boissons populaires. Faites glisser vers la gauche pour en découvrir davantage.');
  selectionSummary.textContent=expanded?'Revenir à l’aperçu':'Voir toutes les boissons';
 };
 const renderClosed=()=>{
  stopPreviewCue(true);beacon.hidden=true;selection.hidden=true;confirmation.hidden=true;loading.hidden=false;loading.className='drink-order-closed';loading.replaceChildren();
  const title=document.createElement('strong');title.textContent='Commandes momentanément fermées';const message=document.createElement('span');message.textContent='Le service a suspendu les nouvelles commandes. Vous pourrez vérifier ici dès leur réouverture.';const retry=document.createElement('button');retry.type='button';retry.className='dark-button';retry.textContent='Vérifier la réouverture';retry.addEventListener('click',async()=>{retry.disabled=true;retry.textContent='Vérification…';try{data=await request();render()}catch{retry.disabled=false;retry.textContent='Réessayer'}});loading.append(title,message,retry);
 };
 function render(){
  if(!data)return;
  people.replaceChildren();options.replaceChildren();categories.replaceChildren();
  if(data.orderingOpen===false){renderClosed();return}
  beacon.hidden=false;loading.hidden=true;loading.className='';selection.hidden=false;
  const isCouple=data.people.length===2;
  if(active==='both'&&!isCouple)active='primary';
  if(active!=='both'&&!data.people.some(person=>person.person===active))active='primary';
  const selectedPeople=active==='both'?data.people:data.people.filter(person=>person.person===active),selected=selectedPeople[0],selectedLatest=selectedPeople.length&&selectedPeople.every(person=>latestOf(person)?.drink===latestOf(selectedPeople[0])?.drink)?latestOf(selectedPeople[0]):null;
  updateSelection();
  if(isCouple){
   const both=document.createElement('button');both.type='button';both.className='drink-person drink-person-both';both.disabled=busy;both.setAttribute('aria-pressed',String(active==='both'));
   const bothTitle=document.createElement('strong');bothTitle.textContent='Pour nous deux';const bothHint=document.createElement('small');bothHint.textContent='La même boisson pour vos deux places';both.append(bothTitle,bothHint);
   both.addEventListener('click',()=>{active='both';otherForm.hidden=true;confirmation.hidden=true;status.textContent='';render()});people.append(both);
   data.people.forEach(person=>{
    const count=ordersOf(person).length,button=document.createElement('button');button.type='button';button.className='drink-person';button.textContent=person.name+' seulement'+(count?' · '+count:'');button.disabled=busy;button.setAttribute('aria-pressed',String(person.person===active));button.addEventListener('click',()=>{active=person.person;otherForm.hidden=true;confirmation.hidden=true;status.textContent='';render()});people.append(button);
   });
  }
  const popular=['Eau','Castel','Likofi','Beaufort','Heineken','Primus','Turbo King','Tembo','Maltina','Energy Malt','Vital\u2019O','Coca-Cola','Fanta','XXL Energy','Sprite','Top Orange','Top Tropical','Top Grenadine','Doppel Energy Malt','M\u00fctzig Lager'],popularRank=new Map(popular.map((label,index)=>[label,index]));
  const categoryOrder=['Eau et jus','Bières','Sucrés','Malts','Vins'],categoryLabels={'Eau et jus':'Eau & jus'};
  ['Populaires',...categoryOrder.filter(name=>data.menu.some(item=>item.category===name)),'Tout'].forEach(name=>{
   const button=document.createElement('button');button.type='button';button.className='drink-category';button.textContent=categoryLabels[name]||name;button.setAttribute('aria-pressed',String(category===name));button.addEventListener('click',()=>{category=name;search.value='';render()});categories.append(button);
  });
  const term=search.value.trim().toLocaleLowerCase('fr');
const visible=data.menu.filter(item=>term?item.label.toLocaleLowerCase('fr').includes(term):(category==='Tout'||(category==='Populaires'?popularRank.has(item.label):item.category===category))).sort((first,second)=>category==='Populaires'&&!term?Number(first.available===false)-Number(second.available===false)||popularRank.get(first.label)-popularRank.get(second.label):0);
  visible.forEach(item=>{
   const button=document.createElement('button');button.type='button';button.className='drink-option'+(item.available===false?' is-unavailable':'');button.disabled=busy||item.available===false;button.setAttribute('aria-pressed',String(selectedLatest?.drink===item.label));
   const art=visual(item),copy=document.createElement('span');copy.className='drink-option-copy';const label=document.createElement('strong');label.textContent=item.label;const categoryLabel=document.createElement('small');categoryLabel.textContent=item.available===false?'Épuisée · faites un autre choix':item.isWater?'Disponible à tout moment':item.category;copy.append(label,categoryLabel);
   const check=document.createElement('span');check.className='drink-option-check';check.setAttribute('aria-hidden','true');check.textContent='✓';button.append(art,copy,check);button.addEventListener('click',()=>choose(item));options.append(button);
  });
  const another=document.createElement('button');another.type='button';another.className='drink-option drink-option-other';another.disabled=busy;another.setAttribute('aria-pressed','false');
  const symbol=document.createElement('span');symbol.className='drink-other-icon';symbol.setAttribute('aria-hidden','true');symbol.textContent='✦';const label=document.createElement('span');label.textContent='Autre';another.append(symbol,label);
  another.addEventListener('click',()=>{otherForm.hidden=false;other.value='';other.focus()});options.append(another);
  if(selectedLatest&&!status.textContent&&confirmation.hidden){const count=selectedPeople.reduce((sum,person)=>sum+ordersOf(person).length,0);status.textContent=active==='both'?count+' commandes enregistrées pour vous deux.':count+' commande'+(count>1?'s':'')+' enregistrée'+(count>1?'s':'')+' pour '+selected.name+'.'}
  cuePreview();
 }
 search.addEventListener('input',render);
 options.addEventListener('pointerdown',()=>{previewArmed=false;stopPreviewCue()},{passive:true});options.addEventListener('wheel',()=>{previewArmed=false;stopPreviewCue()},{passive:true});
 selectionSummary.addEventListener('click',event=>{event.preventDefault();stopPreviewCue();expanded=!expanded;if(!expanded){search.value='';category='Populaires';otherForm.hidden=true}render();if(!expanded&&previewInView){previewArmed=true;runPreviewCue()}});
 async function load(){
  const current=++generation;loading.hidden=false;loading.textContent='Chargement des boissons…';
  try{const result=await request();if(current!==generation||!arrived)return;data=result;const missing=data.people.filter(person=>!ordersOf(person).length);active=data.people.length===2&&(missing.length===0||missing.length===2)?'both':missing[0]?.person||'primary';expanded=true;loading.hidden=true;selection.hidden=false;selection.open=true;confirmation.hidden=true;status.textContent='';render()}
  catch{if(current!==generation||!arrived)return;loading.textContent='Les boissons sont momentanément indisponibles. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Réessayer';retry.addEventListener('click',load);loading.append(retry)}
 }
 async function choose(item){
  if(busy)return;const selectedPeople=active==='both'?data.people:data.people.filter(person=>person.person===active),blocked=selectedPeople.map(person=>person.nextOrderAt).filter(nextOrderAt=>!item.isWater&&nextOrderAt&&new Date(nextOrderAt).getTime()>Date.now()).sort().at(-1);
  if(blocked){status.setAttribute('data-state','error');status.textContent=waitText(blocked);return}
  busy=true;generation++;confirmation.hidden=true;status.setAttribute('data-state','pending');status.textContent='Notre équipe reçoit votre commande…';render();
  try{const person=active,result=await request('PUT',{person,drink:item.label});if(!arrived)return;data=result;otherForm.hidden=true;const missing=person==='both'?null:data.people.find(entry=>entry.person!==person&&!ordersOf(entry).length);active=missing?.person||person;confirmationArt.replaceChildren(visual(item,'drink-confirmation-product'));confirmationCopy.textContent=person==='both'?'À votre soif ! Notre équipe prépare 2 × '+item.label+' pour vous deux.':'À votre soif ! Notre équipe prépare '+item.label+'.';confirmation.hidden=false;search.value='';category='Populaires';expanded=true;if(missing){status.setAttribute('data-state','success');status.textContent='Commande enregistrée. '+missing.name+', à vous de choisir.'}else{selectionSummary.focus({preventScroll:true});status.setAttribute('data-state','');status.textContent=''}}
  catch(error){if(error.orderingOpen===false)data.orderingOpen=false;if(error.unavailable){const unavailable=data.menu.find(entry=>entry.label===item.label);if(unavailable)unavailable.available=false;expanded=true;render()}status.setAttribute('data-state','error');status.textContent=error.nextOrderAt?waitText(error.nextOrderAt):(error.message||'Impossible d’enregistrer votre choix. Réessayez.')}
  finally{busy=false;render();if(!confirmation.hidden&&typeof confirmation.scrollIntoView==='function')confirmation.scrollIntoView({behavior:'smooth',block:'center'})}
 }
 async function sync(){
  if(syncing||busy||!data||!otherForm.hidden)return;syncing=true;const current=generation;
  try{const result=await request();if(current===generation&&arrived&&!busy&&data&&(result.orderingOpen!==data.orderingOpen||JSON.stringify(result.people)!==JSON.stringify(data.people))){data=result;status.textContent='';render()}}catch{}finally{syncing=false}
 }
 otherForm.addEventListener('submit',event=>{event.preventDefault();if(other.value.trim())choose({label:other.value.trim(),art:'water',isWater:isWaterLabel(other.value)})});
 document.addEventListener('wedding:guest',event=>{
  const present=!!(event.detail?.arrivedAt||event.detail?.experienceOpen);welcome.hidden=!present;
  if(present&&!arrived){arrived=true;load()}
  else if(present&&arrived)sync();
  else if(!present&&arrived){arrived=false;expanded=false;stopPreviewCue(true);if(previewObserver)previewObserver.disconnect();previewObserver=null;previewArmed=true;previewInView=false;generation++;data=null;people.replaceChildren();options.replaceChildren();otherForm.hidden=true;selection.hidden=true;confirmation.hidden=true;status.textContent=''}
 });
})();
