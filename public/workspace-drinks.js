(() => {
 const $=s=>document.querySelector(s),panel=$('[data-panel="drinks"]'),status=$('#drinks-staff-status'),stats=$('#drinks-stats'),summary=$('#drinks-summary'),list=$('#drinks-list'),filter=$('#drinks-filter'),search=$('#drinks-search');
 let data=null,loading=false,busy=false;
 const request=async(url,method='GET',body)=>{const response=await fetch(url,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const result=await response.json();if(!response.ok)throw Error(result.error||'Une erreur est survenue.');return result};
 const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node};
 const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
 const visual=item=>{const art=el('span',undefined,'drink-mini-art');art.setAttribute('data-art',item?.art||'water');if(item?.image){art.className+=' has-brand-image';const image=el('img');image.src=item.image;image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.hidden=true;art.className='drink-mini-art'});art.append(image)}return art};
 function render(){
  if(!data)return;const all=data.people;
  const missing=all.filter(p=>!p.drink),pending=all.filter(p=>p.drink&&!p.servedAt),served=all.filter(p=>p.servedAt);
  stats.replaceChildren();[['Arrivés',all.length,'arrived'],['À demander',missing.length,'missing'],['À servir',pending.length,'pending'],['Servis',served.length,'served']].forEach(([label,count,tone])=>{const box=el('div',undefined,'drinks-stat drinks-stat-'+tone);box.append(el('strong',String(count)),el('span',label));stats.append(box)});
  summary.replaceChildren();const tables=new Map();
  all.forEach(person=>{const table=person.table||'Sans table attribuée';if(!tables.has(table))tables.set(table,[]);tables.get(table).push(person)});
  if(!tables.size)summary.append(el('p','Aucune arrivée enregistrée pour le moment.','drinks-empty'));
  [...tables.entries()].sort((a,b)=>a[0].localeCompare(b[0],'fr')).forEach(([table,people])=>{
   const card=el('article',undefined,'drinks-table-card'),header=el('header',undefined,'drinks-table-head');header.append(el('h4',table==='Sans table attribuée'?table:'Table '+table));card.append(header);
   const waiting=people.filter(p=>!p.drink).length;const quantities=new Map();
   people.filter(p=>p.drink).forEach(p=>{const key=norm(p.drink),item=quantities.get(key)||{name:p.drink,count:0,pending:0};item.count++;if(!p.servedAt)item.pending++;quantities.set(key,item)});
   const items=[...quantities.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
   const toServe=items.filter(item=>item.pending),badge=el('span',toServe.reduce((sum,item)=>sum+item.pending,0)+' à apporter','drinks-table-badge');header.append(badge);
   const orders=el('div',undefined,'drinks-table-orders');
   if(toServe.length)toServe.forEach(item=>{const order=el('div',undefined,'drinks-order'),art=visual(data.menu.find(menu=>norm(menu.label)===norm(item.name)));order.append(art,el('strong',String(item.pending)+' ×'),el('span',item.name));orders.append(order)});else orders.append(el('p','Service à jour','drinks-table-clear'));
   card.append(orders);
   const guests=el('div',undefined,'drinks-table-guests');people.sort((a,b)=>a.name.localeCompare(b.name,'fr')).forEach(person=>{const row=el('div',undefined,'drinks-table-guest'),identity=el('span',person.name),choice=el('strong',person.drink||'Choix à demander');if(person.servedAt)row.className+=' is-served';else if(!person.drink)row.className+=' is-missing';row.append(identity,choice);guests.append(row)});card.append(guests);
   card.append(el('small',(waiting?waiting+' choix à demander':'Tous les choix sont connus')+' · '+people.filter(p=>p.servedAt).length+' servi(s)'));summary.append(card);
  });
  list.replaceChildren();const query=norm(search.value.trim());
  const visible=all.filter(p=>{
   const matches=!query||norm(p.name+' '+(p.table||'')).includes(query);
   return matches&&(filter.value==='all'||(filter.value==='missing'&&!p.drink)||(filter.value==='pending'&&p.drink&&!p.servedAt)||(filter.value==='served'&&p.servedAt));
  });
  if(!visible.length)list.append(el('p','Aucune personne dans cette liste.','drinks-empty'));
  visible.sort((a,b)=>Number(!!a.drink)-Number(!!b.drink)||Number(!!a.servedAt)-Number(!!b.servedAt)||a.name.localeCompare(b.name,'fr')).forEach(person=>{
   const card=el('article',undefined,'drinks-person-card'),main=el('div',undefined,'drinks-person-main');
   main.append(el('h4',person.name),el('p',(person.table?'Table '+person.table:'Sans table attribuée')+(person.seat?' · siège '+person.seat:'')));
   const drinkLine=el('div',undefined,'drinks-person-drink'),art=visual(data.menu.find(item=>norm(item.label)===norm(person.drink)));const state=el('strong',person.drink?(person.drink+' · '+(person.servedAt?'Servi':'À servir')):'Choix à demander',person.drink?(person.servedAt?'drink-state-served':'drink-state-pending'):'drink-state-missing');drinkLine.append(art,state);main.append(drinkLine);card.append(main);
   const controls=el('div',undefined,'drinks-person-controls');
   if(person.drink){const toggle=el('button',person.servedAt?'Annuler servi':'Marquer servi','button button-outline');toggle.type='button';toggle.addEventListener('click',()=>update('/api/staff/drinks/served','POST',{id:person.id,person:person.person,drink:person.drink,served:!person.servedAt}));controls.append(toggle)}
   const details=el('details'),title=el('summary',person.drink?'Modifier le choix':'Noter sa boisson');details.append(title);
   const form=el('form',undefined,'drinks-staff-form'),select=el('select'),empty=el('option','Choisir une boisson');select.setAttribute('aria-label','Boisson pour '+person.name);empty.value='';select.append(empty);
   data.menu.forEach(item=>{const option=el('option',item.label);option.value=item.label;if(person.drink===item.label)option.selected=true;select.append(option)});
   const customOption=el('option','Autre boisson');customOption.value='__other__';select.append(customOption);
   const input=el('input');input.maxLength=60;input.placeholder='Préciser la boisson';input.setAttribute('aria-label','Autre boisson pour '+person.name);input.hidden=person.drink?data.menu.some(item=>item.label===person.drink):true;
   if(person.drink&&!data.menu.some(item=>item.label===person.drink)){select.value='__other__';input.value=person.drink}
   select.addEventListener('change',()=>{input.hidden=select.value!=='__other__';if(!input.hidden)input.focus()});
   const submit=el('button','Enregistrer','button button-dark');submit.type='submit';form.append(select,input,submit);form.addEventListener('submit',event=>{event.preventDefault();const drink=(select.value==='__other__'?input.value:select.value).trim();if(!drink){status.textContent='Choisissez ou précisez une boisson.';return}update('/api/staff/drinks','PUT',{id:person.id,person:person.person,drink})});
   details.append(form);controls.append(details);card.append(controls);list.append(card);
  });
 }
 async function load(quiet=false){
  if(loading||busy)return;loading=true;if(!quiet)status.textContent='Actualisation…';
  try{data=await request('/api/staff/drinks');render();status.textContent='Mis à jour à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'.'}
  catch(error){status.textContent=error.message||'Impossible de charger les boissons.'}finally{loading=false}
 }
 async function update(url,method,body){
  if(busy)return;busy=true;status.textContent='Enregistrement…';
  try{await request(url,method,body);busy=false;await load()}catch(error){busy=false;status.textContent=error.message||'Impossible d’enregistrer.';if(error.message.includes('Actualisez'))await load()}
 }
 $('#drinks-refresh').addEventListener('click',()=>load());filter.addEventListener('change',render);search.addEventListener('input',render);
 document.querySelector('[data-tab="drinks"]').addEventListener('click',()=>load());
 const canRefresh=()=>!panel.hidden&&!panel.querySelector('details[open]');
 setInterval(()=>{if(document.visibilityState!=='hidden'&&canRefresh())load(true)},15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&canRefresh())load(true)});
})();
