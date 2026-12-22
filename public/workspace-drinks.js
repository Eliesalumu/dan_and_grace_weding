(() => {
 const $=s=>document.querySelector(s),panel=$('[data-panel="drinks"]'),status=$('#drinks-staff-status'),inventoryForm=$('#drinks-inventory-form'),inventoryGrid=$('#drinks-inventory-grid'),inventoryStatus=$('#drinks-inventory-status'),stats=$('#drinks-stats'),summary=$('#drinks-summary'),list=$('#drinks-list'),filter=$('#drinks-filter'),search=$('#drinks-search');
 let data=null,loading=false,busy=false,inventoryControls=[];
 const request=async(url,method='GET',body)=>{const response=await fetch(url,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const result=await response.json();if(!response.ok)throw Error(result.error||'Une erreur est survenue.');return result};
 const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node};
 const accessControl=el('section',undefined,'drinks-order-control'),accessCopy=el('div',undefined,'drinks-order-control-copy'),accessLabel=el('span','COMMANDES DES INVITÉS','drinks-order-control-label'),accessTitle=el('strong','Chargement…'),accessDescription=el('small','Vérification de l’accès aux commandes.'),accessButton=el('button','Modifier','button drinks-order-control-button');
 accessButton.type='button';accessCopy.append(accessLabel,accessTitle,accessDescription);accessControl.append(accessCopy,accessButton);panel.prepend(accessControl);
 const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
 const ordersOf=person=>person.orders||[];
 const seatLabel=person=>person.seat?'Siège '+person.seat:'Siège non attribué';
 const visual=item=>{const art=el('span',undefined,'drink-mini-art');art.setAttribute('data-art',item?.art||'water');if(item?.image){art.className+=' has-brand-image';const image=el('img');image.src=item.image;image.alt='';image.loading='lazy';image.addEventListener('error',()=>{image.hidden=true;art.className='drink-mini-art'});art.append(image)}return art};
 const orderSummary=person=>{const counts=new Map();ordersOf(person).forEach(order=>counts.set(order.drink,(counts.get(order.drink)||0)+1));return [...counts].map(([drink,count])=>(count>1?count+' × ':'')+drink).join(' · ')};
 function renderAccess(){
  if(!data)return;const open=data.orderingOpen!==false;accessControl.setAttribute('data-state',open?'open':'closed');accessTitle.textContent=open?'Commandes ouvertes':'Commandes fermées';accessDescription.textContent=open?'Les invités peuvent commander depuis leur invitation.':'Aucune nouvelle commande invitée ne peut être envoyée.';accessButton.textContent=open?'Fermer les commandes':'Rouvrir les commandes';accessButton.className='button '+(open?'button-outline':'button-dark')+' drinks-order-control-button';accessButton.disabled=busy;
 }
 function renderInventory(){
  inventoryGrid.replaceChildren();inventoryControls=[];const groups=new Map();data.menu.forEach(item=>{if(!groups.has(item.category))groups.set(item.category,[]);groups.get(item.category).push(item)});
  groups.forEach((items,category)=>{const section=el('fieldset',undefined,'drinks-inventory-group');section.append(el('legend',category));items.forEach(item=>{const card=el('label',undefined,'drinks-inventory-item'+(item.available===false?' is-out':'')),toggle=el('input'),copy=el('span',undefined,'drinks-inventory-copy'),quantity=el('input');toggle.type='checkbox';toggle.checked=item.available!==false;toggle.setAttribute('aria-label',item.label+' disponible');quantity.type='number';quantity.min='0';quantity.max='100000';quantity.step='1';quantity.inputMode='numeric';quantity.placeholder='Qté facultative';quantity.value=item.quantity===null||item.quantity===undefined?'':String(item.quantity);quantity.setAttribute('aria-label','Quantité de '+item.label);copy.append(el('strong',item.label),el('small',item.available===false?'Épuisée':item.quantity===null||item.quantity===undefined?'Disponible · sans compteur':item.quantity+' restante'+(item.quantity>1?'s':'')));card.append(toggle,copy,quantity);section.append(card);inventoryControls.push({item,toggle,quantity})});inventoryGrid.append(section)});
  const available=data.menu.filter(item=>item.available!==false).length;inventoryStatus.textContent=available+' disponible'+(available>1?'s':'')+' · '+(data.menu.length-available)+' épuisée'+(data.menu.length-available>1?'s':'');
 }
 function render(){
  if(!data)return;const all=data.people,allOrders=all.flatMap(person=>ordersOf(person));
  renderAccess();
  renderInventory();
  const missing=all.filter(person=>!ordersOf(person).length),pending=allOrders.filter(order=>!order.servedAt),served=allOrders.filter(order=>order.servedAt);
  stats.replaceChildren();[['Arrivés',all.length,'arrived'],['À demander',missing.length,'missing'],['À servir',pending.length,'pending'],['Servies',served.length,'served']].forEach(([label,count,tone])=>{const box=el('div',undefined,'drinks-stat drinks-stat-'+tone);box.append(el('strong',String(count)),el('span',label));stats.append(box)});
  summary.replaceChildren();const tables=new Map();
  all.forEach(person=>{const table=person.table||'Sans table attribuée';if(!tables.has(table))tables.set(table,[]);tables.get(table).push(person)});
  if(!tables.size)summary.append(el('p','Aucune arrivée enregistrée pour le moment.','drinks-empty'));
  [...tables.entries()].sort((a,b)=>a[0].localeCompare(b[0],'fr')).forEach(([table,people])=>{
   const card=el('article',undefined,'drinks-table-card'),header=el('header',undefined,'drinks-table-head');header.append(el('h4',table==='Sans table attribuée'?table:'Table '+table));card.append(header);
   const waiting=people.filter(person=>!ordersOf(person).length).length,quantities=new Map();
   people.flatMap(person=>ordersOf(person)).forEach(order=>{const key=norm(order.drink),item=quantities.get(key)||{name:order.drink,count:0,pending:0};item.count++;if(!order.servedAt)item.pending++;quantities.set(key,item)});
   const items=[...quantities.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr')),toServe=items.filter(item=>item.pending),badge=el('span',toServe.reduce((sum,item)=>sum+item.pending,0)+' à apporter','drinks-table-badge');header.append(badge);
   const orders=el('div',undefined,'drinks-table-orders');
   if(toServe.length)toServe.forEach(item=>{const order=el('div',undefined,'drinks-order'),art=visual(data.menu.find(menu=>norm(menu.label)===norm(item.name)));order.append(art,el('strong',String(item.pending)+' ×'),el('span',item.name));orders.append(order)});else orders.append(el('p','Service à jour','drinks-table-clear'));
   card.append(orders);
   const guests=el('div',undefined,'drinks-table-guests');people.sort((a,b)=>(Number(a.seat)||999)-(Number(b.seat)||999)||a.name.localeCompare(b.name,'fr')).forEach(person=>{const personOrders=ordersOf(person),row=el('div',undefined,'drinks-table-guest'),identity=el('span',undefined,'drinks-table-identity'),seat=el('b',seatLabel(person),'drinks-seat-badge'),choice=el('strong',personOrders.length?orderSummary(person):'Choix à demander');identity.append(seat,el('span',person.name));if(personOrders.length&&personOrders.every(order=>order.servedAt))row.className+=' is-served';else if(!personOrders.length)row.className+=' is-missing';row.append(identity,choice);guests.append(row)});card.append(guests);
   const servedCount=people.flatMap(person=>ordersOf(person)).filter(order=>order.servedAt).length;card.append(el('small',(waiting?waiting+' choix à demander':'Tous les invités ont commandé')+' · '+servedCount+' boisson(s) servie(s)'));summary.append(card);
  });
  list.replaceChildren();const query=norm(search.value.trim());
  const visible=all.filter(person=>{const personOrders=ordersOf(person),matches=!query||norm(person.name+' '+(person.table||'')+' '+seatLabel(person)).includes(query);return matches&&(filter.value==='all'||(filter.value==='missing'&&!personOrders.length)||(filter.value==='pending'&&personOrders.some(order=>!order.servedAt))||(filter.value==='served'&&personOrders.length&&personOrders.every(order=>order.servedAt)))});
  if(!visible.length)list.append(el('p','Aucune personne dans cette liste.','drinks-empty'));
  visible.sort((a,b)=>Number(!!ordersOf(a).length)-Number(!!ordersOf(b).length)||a.name.localeCompare(b.name,'fr')).forEach(person=>{
   const personOrders=ordersOf(person),card=el('article',undefined,'drinks-person-card'),main=el('div',undefined,'drinks-person-main');
   const placement=el('div',undefined,'drinks-person-placement');placement.append(el('span',person.table?'Table '+person.table:'Table non attribuée'),el('strong',seatLabel(person)));
   main.append(el('h4',person.name),placement);
   const orderList=el('div',undefined,'drinks-person-orders');
   if(!personOrders.length)orderList.append(el('strong','Choix à demander','drink-state-missing'));
   personOrders.forEach((order,index)=>{const row=el('div',undefined,'drinks-person-order'),art=visual(data.menu.find(item=>norm(item.label)===norm(order.drink))),state=el('strong',(index+1)+'. '+order.drink+' · '+(order.servedAt?'Servie':'À servir'),order.servedAt?'drink-state-served':'drink-state-pending'),toggle=el('button',order.servedAt?'Annuler servi':'Marquer servi','button button-outline');toggle.type='button';toggle.addEventListener('click',()=>update('/api/staff/drinks/served','POST',{id:person.id,person:person.person,orderId:order.id,served:!order.servedAt}));row.append(art,state,toggle);orderList.append(row)});
   main.append(orderList);card.append(main);
   const controls=el('div',undefined,'drinks-person-controls'),details=el('details'),title=el('summary',personOrders.length?'Ajouter une commande':'Noter sa boisson');details.append(title);
   const form=el('form',undefined,'drinks-staff-form'),select=el('select'),empty=el('option','Choisir une boisson');select.setAttribute('aria-label','Boisson pour '+person.name);empty.value='';select.append(empty);
   data.menu.forEach(item=>{const option=el('option',item.label+(item.available===false?' · épuisée':''));option.value=item.label;option.disabled=item.available===false;select.append(option)});
   const customOption=el('option','Autre boisson');customOption.value='__other__';select.append(customOption);
   const input=el('input');input.maxLength=60;input.placeholder='Préciser la boisson';input.setAttribute('aria-label','Autre boisson pour '+person.name);input.hidden=true;
   select.addEventListener('change',()=>{input.hidden=select.value!=='__other__';if(!input.hidden)input.focus()});
   const submit=el('button','Ajouter','button button-dark');submit.type='submit';form.append(select,input,submit);form.addEventListener('submit',event=>{event.preventDefault();const drink=(select.value==='__other__'?input.value:select.value).trim();if(!drink){status.textContent='Choisissez ou précisez une boisson.';return}update('/api/staff/drinks','PUT',{id:person.id,person:person.person,drink})});
   details.append(form);controls.append(details);card.append(controls);list.append(card);
  });
 }
 async function load(quiet=false){if(loading||busy)return;loading=true;if(!quiet)status.textContent='Actualisation…';try{data=await request('/api/staff/drinks');render();status.textContent='Mis à jour à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'.'}catch(error){status.textContent=error.message||'Impossible de charger les boissons.'}finally{loading=false}}
 async function update(url,method,body){if(busy)return;busy=true;status.textContent='Enregistrement…';try{await request(url,method,body);busy=false;await load()}catch(error){busy=false;status.textContent=error.message||'Impossible d’enregistrer.';if(error.message.includes('Actualisez'))await load()}}
 accessButton.addEventListener('click',async()=>{if(!data||busy)return;const open=data.orderingOpen===false;busy=true;renderAccess();status.textContent=open?'Réouverture des commandes…':'Fermeture des commandes…';try{const result=await request('/api/staff/drinks/access','PUT',{open});data.orderingOpen=result.orderingOpen;render();status.textContent=open?'Les invités peuvent de nouveau commander.':'Commandes invitées fermées. Les commandes déjà reçues restent visibles.'}catch(error){status.textContent=error.message||'Impossible de modifier les commandes.'}finally{busy=false;renderAccess()}});
 inventoryForm.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;const items=[];for(const control of inventoryControls){const raw=String(control.quantity.value).trim(),quantity=raw===''?null:Number(raw);if(quantity!==null&&(!Number.isInteger(quantity)||quantity<0)){inventoryStatus.textContent='Les quantités doivent être des nombres entiers positifs.';return}items.push({drink:control.item.label,available:!!control.toggle.checked,quantity})}busy=true;inventoryStatus.textContent='Enregistrement du stock…';try{const result=await request('/api/staff/drinks/inventory','PUT',{items});data.menu=result.menu;render();inventoryStatus.textContent='Stock enregistré. Les choix invités sont déjà à jour.'}catch(error){inventoryStatus.textContent=error.message||'Impossible d’enregistrer le stock.'}finally{busy=false}});
 $('#drinks-refresh').addEventListener('click',()=>load());filter.addEventListener('change',render);search.addEventListener('input',render);
 document.querySelector('[data-tab="drinks"]').addEventListener('click',()=>load());
 const canRefresh=()=>!panel.hidden&&!panel.querySelector('details[open]');
 setInterval(()=>{if(document.visibilityState!=='hidden'&&canRefresh())load(true)},15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&canRefresh())load(true)});
})();
