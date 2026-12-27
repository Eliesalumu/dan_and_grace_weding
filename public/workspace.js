const $=s=>document.querySelector(s);
const api=async(url,options={})=>{const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});const data=await response.json();if(!response.ok){const error=new Error(data.error||'Une erreur est survenue.');error.data=data;error.status=response.status;throw error}return data};
let role='',guests=[],stream,scanning=false,visitData=null;
let scanGeneration=0,pendingPass='';
if(location.hash.startsWith('#pass=')){
 try{pendingPass=new URLSearchParams(location.hash.slice(1)).get('pass')||'';if(pendingPass)sessionStorage.setItem('wedding-pass-to-check',pendingPass)}catch{}
 history.replaceState(null,'',location.pathname+location.search);
}
pendingPass=pendingPass||sessionStorage.getItem('wedding-pass-to-check')||'';
if(pendingPass){$('#login').elements.role.value='staff';$('#login-pass-hint').hidden=false}
const formData=form=>Object.fromEntries(new FormData(form));
const guestName=g=>g.displayName||g.name||'Invité';
function invitationLink(g,token){
 const names=[g.name,g.partnerName].filter(Boolean).join('-et-');
 const slug=names.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'invite';
 const hex=String(g.id||'').replace(/-/g,'');
 if(/^[a-f0-9]{32}$/i.test(hex))return location.origin+'/i/'+slug+'-'+hex.slice(0,12).toLowerCase()+'#'+encodeURIComponent(token);
 return location.origin+'/i/'+slug+'#invitation='+encodeURIComponent(token)
}
function whatsappLink(g,link){return 'https://wa.me/?text='+encodeURIComponent(guestName(g)+',\n\nDaniel & Grace ont la joie de vous inviter à célébrer leur union. ✨\n\nDécouvrez votre invitation personnelle :\n'+link)}
async function getInvitation(g){
 try{return await api('/api/admin/invitation-link',{method:'POST',body:JSON.stringify({id:g.id})})}
 catch(error){if(!error.data?.renewRequired||!confirm('L’ancien lien ne peut pas être retrouvé. Créer un nouveau lien désactivera le précédent. Continuer ?'))throw error;return api('/api/admin/invitation-link',{method:'POST',body:JSON.stringify({id:g.id,renew:true})})}
}
async function copyInvitation(g){
 try{const result=await getInvitation(g),link=invitationLink(result.guest,result.token);try{await navigator.clipboard.writeText(link);showMessage('Lien copié pour '+guestName(result.guest)+'.')}catch{prompt('Copiez le lien personnel de '+guestName(result.guest)+' :',link)}}catch(error){showMessage(error.message||'Impossible de récupérer le lien.')}
}
async function shareInvitation(g){
 const popup=window.open('','_blank');if(popup)popup.opener=null;
 try{const result=await getInvitation(g),url=whatsappLink(result.guest,invitationLink(result.guest,result.token));if(popup)popup.location.href=url;else{showMessage('Autorisez les fenêtres contextuelles pour partager sur WhatsApp.');prompt('Copiez ce lien WhatsApp dans votre navigateur :',url)}}catch(error){if(popup)popup.close();showMessage(error.message||'Impossible de préparer le partage.')}
}
async function openWorkspace(result){role=result.role;$('#login-view').hidden=true;$('#app-view').hidden=false;$('#session-control').hidden=false;$('#session-role').textContent=role==='admin'?'Administration':'Protocole';$('#workspace-title').textContent=role==='admin'?'Tableau de bord':'Accueil des invités';document.querySelectorAll('[data-admin]').forEach(x=>x.hidden=role!=='admin');await refresh();if(role==='admin')await loadExperience();if(pendingPass){const token=pendingPass;pendingPass='';sessionStorage.removeItem('wedding-pass-to-check');await resolvePass(token)}}
$('#login').addEventListener('submit',async e=>{e.preventDefault();const msg=e.currentTarget.querySelector('.message');try{const result=await api('/api/login',{method:'POST',body:JSON.stringify(formData(e.currentTarget))});await openWorkspace(result)}catch(error){msg.textContent=error.message}});
$('#logout').addEventListener('click',async()=>{const button=$('#logout');button.disabled=true;try{await api('/api/logout',{method:'POST'})}finally{stopScan();role='';$('#session-control').hidden=true;$('#app-view').hidden=true;$('#login-view').hidden=false;$('#login').reset();button.disabled=false}});
window.addEventListener('load',async()=>{try{await openWorkspace(await api('/api/session'))}catch{}});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===button));document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==button.dataset.tab);if(button.dataset.tab==='settings')loadSettings();if(button.dataset.tab==='audit')loadAudit();if(button.dataset.tab==='plan')loadPlan();if(button.dataset.tab==='create')await loadTableOptions()}));
function node(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
function action(label,fn){const b=node('button',label);b.type='button';b.addEventListener('click',fn);return b}
function showMessage(text){$('#guest-message').textContent=text}
async function refresh(){
 guests=await api('/api/staff/guests');if(role==='admin'){try{visitData=await api('/api/admin/visits')}catch{visitData=null}}renderTableFilter();renderStats();renderGuests();
}
let experienceOpen=false;
async function loadExperience(){try{const state=await api('/api/admin/experience');experienceOpen=state.open;renderExperience()}catch(error){$('#experience-status').textContent=error.message;$('#experience-toggle').disabled=true}}
function renderExperience(){$('#experience-status').textContent=experienceOpen?'La version soirée est visible par tous. Seules les arrivées enregistrées sont comptées.':'La version soirée apparaît après l’enregistrement de l’arrivée.';$('#experience-toggle').textContent=experienceOpen?'Revenir à l’affichage après arrivée':'Afficher la version soirée à tous';$('#experience-toggle').disabled=false}
$('#experience-toggle').addEventListener('click',async()=>{const button=$('#experience-toggle');button.disabled=true;try{const state=await api('/api/admin/experience',{method:'PUT',body:JSON.stringify({open:!experienceOpen})});experienceOpen=state.open;renderExperience()}catch(error){$('#experience-status').textContent=error.message||'Impossible de modifier l’affichage.';button.disabled=false}});
function renderStats(){const container=$('#stats');container.hidden=role==='admin';container.replaceChildren();if(role==='admin')return;const count=items=>items.reduce((n,g)=>n+(g.guestCount||1),0),active=guests.filter(g=>!g.revoked);const values=[['PERSONNES',count(active)],['PERSONNES CONFIRMÉES',count(active.filter(g=>g.rsvp==='confirmed'))],['PERSONNES ARRIVÉES',count(active.filter(g=>g.arrivedAt))],['PERSONNES INSTALLÉES',count(active.filter(g=>g.seatedAt))],['PERSONNES SANS TABLE',count(active.filter(g=>!g.table))]];values.forEach(([label,value])=>{const card=node('div','','stat');card.append(node('span',label),node('strong',String(value)));container.append(card)})}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const guestTableKey=name=>String(name||'').normalize('NFC').toLocaleLowerCase('fr');
function renderTableFilter(){
 const select=$('#guest-table-filter'),previous=select.value,names=new Map();
 guests.forEach(g=>{if(g.table&&!names.has(guestTableKey(g.table)))names.set(guestTableKey(g.table),g.table)});
 const all=node('option','Toutes les tables');all.value='';select.replaceChildren(all);
 [...names.entries()].sort((a,b)=>a[1].localeCompare(b[1],'fr',{numeric:true})).forEach(([key,name])=>{const option=node('option',name);option.value=key;select.append(option)});
 select.value=names.has(previous)?previous:'';
}
function renderGuests(){
 const q=norm($('#search').value.trim());const tbody=$('#guest-rows');tbody.replaceChildren();
 const filter=$('#guest-filter').value,selectedTable=$('#guest-table-filter').value,visits=new Map((visitData?.visits||[]).map(v=>[v.guest_id,v]));const visited=v=>!!(v?.views||v?.opens);
 const filtered=guests.filter(g=>{
  if(!norm(guestName(g)).includes(q)||(selectedTable&&guestTableKey(g.table)!==selectedTable))return false;
  if(filter==='all')return true;
  if(g.revoked)return false;
  const v=visits.get(g.id);
  return filter==='active'||(filter==='unassigned'&&!g.table)||(filter==='couple'&&!!g.partnerName)||(filter==='individual'&&!g.partnerName)||(filter==='highlighted'&&g.highlightWhatsapp)||(['confirmed','pending','declined'].includes(filter)&&g.rsvp===filter)||(filter==='viewed'&&visitData&&visited(v))||(filter==='opened'&&visitData&&v?.opens)||(filter==='unviewed'&&visitData&&!visited(v));
 });
 if(selectedTable)filtered.sort((a,b)=>(a.seat||Infinity)-(b.seat||Infinity)||guestName(a).localeCompare(guestName(b),'fr'));
 $('#whatsapp-guest-count').textContent='('+guests.filter(g=>g.highlightWhatsapp&&!g.revoked).length+')';$('#show-whatsapp-guests').setAttribute('aria-pressed',String(filter==='highlighted'));$('#visit-summary').textContent=filtered.length+' invitation'+(filtered.length===1?'':'s')+' affichée'+(filtered.length===1?'':'s')+'.';
 if(role==='admin')renderGuestOverview(filter,visits,visited);
 filtered.forEach(g=>{
  const seats=g.partnerName?g.seat+' & '+(g.partnerSeat||'—'):g.seat;const tr=document.createElement('tr'),placement=document.createElement('td');if(g.table)placement.textContent=g.table+' · siège'+(g.partnerName?'s ':' ')+seats+(g.seatedAt?' · Installé(e)':'');else placement.append(node('span','Sans table','guest-unassigned'));tr.append(node('td',guestName(g)+(g.partnerName?' · 2 personnes':'')),node('td',g.revoked?'Révoqué':({pending:'En attente',confirmed:'Confirmé',declined:'Décliné'}[g.rsvp])),placement,node('td',g.arrivedAt?new Date(g.arrivedAt).toLocaleString('fr-FR'):'Pas encore arrivé'));
  if(role==='admin'){const v=visits.get(g.id),note=document.createElement('small');note.className='guest-visit';note.textContent=!visitData?'Suivi des consultations indisponible':visited(v)?'Consultée'+(v?.views?' '+v.views+' fois':'')+(v?.opens?' · portes ouvertes '+v.opens+' fois':' · portes pas encore ouvertes')+(v?.last_view?' · dernière consultation '+new Date(v.last_view).toLocaleString('fr-FR'):''):'Invitation non consultée';tr.firstChild.append(note)}
  const td=document.createElement('td');
  if(role==='staff'){const view=action('Voir la fiche',()=>showArrivalResult(g,!!g.arrivedAt,true));view.className='protocol-view';td.append(view)}
  else if(!g.revoked&&!g.arrivedAt)td.append(action('Confirmer l’arrivée',()=>checkin(g)));
  else if(!g.revoked&&g.arrivedAt)td.append(action('Voir l’accueil',()=>showArrivalResult(g,true)));
  if(role==='admin'){
   if(!g.revoked){td.append(action('Copier le lien',()=>copyInvitation(g)));const whatsapp=action('WhatsApp',()=>shareInvitation(g));if(g.highlightWhatsapp){whatsapp.classList.add('whatsapp-highlight');whatsapp.setAttribute('aria-label','WhatsApp : invitation de la nouvelle liste à envoyer manuellement')}td.append(whatsapp)}
   if(!g.revoked)td.append(action('Modifier',()=>openGuestEditor(g)));
   td.append(action('Supprimer',async()=>{if(!confirm('Supprimer '+g.name+' ? Son invitation, son pass, ses commandes et son mot dans le livre d’or seront supprimés.'))return;try{await api('/api/admin/guest',{method:'DELETE',body:JSON.stringify({id:g.id})});document.dispatchEvent(new CustomEvent('wedding:guest-deleted',{detail:{id:g.id}}));showMessage('Invité supprimé.');await refresh()}catch(e){showMessage(e.message)}}));
   if(g.arrivedAt)td.append(action('Annuler arrivée',async()=>{const reason=prompt('Motif obligatoire pour annuler cette arrivée :');if(!reason)return;try{await api('/api/admin/undo-checkin',{method:'POST',body:JSON.stringify({id:g.id,reason})});showMessage('Arrivée annulée et enregistrée dans le journal.');await refresh()}catch(e){showMessage(e.message)}}));
   if(!g.revoked)td.append(action('Révoquer',async()=>{if(!confirm('Révoquer cette invitation et son pass ?'))return;await api('/api/admin/revoke',{method:'POST',body:JSON.stringify({id:g.id})});showMessage('Invitation révoquée.');await refresh()}));
  }tr.append(td);tbody.append(tr)
 });if(!filtered.length){const tr=document.createElement('tr'),td=node('td','Aucun invité trouvé.');td.colSpan=5;tr.append(td);tbody.append(tr)}
}
function renderGuestOverview(filter,visits,visited){
 const active=guests.filter(g=>!g.revoked),count=predicate=>active.filter(predicate).length,people=items=>items.reduce((sum,g)=>sum+(g.guestCount|| (g.partnerName?2:1)),0),persons=n=>n+' personne'+(n===1?'':'s');
 const revoked=guests.length-active.length;$('#overview-total-note').textContent=revoked?guests.length+' invitations créées au total, dont '+revoked+' révoquée'+(revoked===1?'':'s')+'.':'';
 const groups=[['#invitation-overview',[
  ['active','Invitations actives',active.length,persons(people(active))+' au total'],['individual','Invitations individuelles',count(g=>!g.partnerName),persons(people(active.filter(g=>!g.partnerName)))],['couple','Invitations pour couples',count(g=>!!g.partnerName),persons(people(active.filter(g=>g.partnerName)))],['unassigned','Invitations sans table',count(g=>!g.table),persons(people(active.filter(g=>!g.table)))+' à placer']
 ]],['#response-overview',[
  ['confirmed','Invitations confirmées',count(g=>g.rsvp==='confirmed'),persons(people(active.filter(g=>g.rsvp==='confirmed')))+' au total'],['pending','Invitations en attente',count(g=>g.rsvp==='pending'),persons(people(active.filter(g=>g.rsvp==='pending')))+' au total'],['declined','Invitations déclinées',count(g=>g.rsvp==='declined'),persons(people(active.filter(g=>g.rsvp==='declined')))+' au total']
 ]],['#visit-overview',[
  ['viewed','Lien consulté',visitData?count(g=>visited(visits.get(g.id))):null],['opened','Portes ouvertes',visitData?count(g=>!!visits.get(g.id)?.opens):null],['unviewed','Lien pas encore consulté',visitData?count(g=>!visited(visits.get(g.id))):null]
 ]]];
 for(const [selector,items] of groups){const container=$(selector);container.replaceChildren();for(const [value,label,total,detail] of items){const button=node('button','','guest-overview-card'+(value==='unassigned'?' guest-overview-unassigned':''));button.type='button';button.disabled=total===null;button.setAttribute('aria-pressed',String(filter===value));button.append(node('strong',total===null?'—':String(total)),node('span',label));if(detail)button.append(node('small',detail));button.addEventListener('click',()=>{$('#search').value='';$('#guest-table-filter').value='';$('#guest-filter').value=filter===value?'all':value;renderGuests();$('#guest-filter').scrollIntoView?.({behavior:'smooth',block:'nearest'})});container.append(button)}}
 $('#overview-arrival').textContent='Accueil : '+people(active.filter(g=>g.arrivedAt))+' personne(s) arrivée(s) · '+people(active.filter(g=>g.seatedAt))+' installée(s) · '+people(active.filter(g=>!g.table))+' sans table.';
 $('#visit-overview-note').textContent=visitData?'Le lien a été consulté lorsque la page a chargé. Les portes sont ouvertes lorsque l’invité les a fait glisser. Une même invitation peut apparaître dans les deux chiffres.':'Suivi des consultations indisponible. Actualisez la page pour réessayer.';
}
$('#show-whatsapp-guests').addEventListener('click',()=>{const filter=$('#guest-filter');filter.value=filter.value==='highlighted'?'all':'highlighted';$('#search').value='';$('#guest-table-filter').value='';renderGuests()});
$('#search').addEventListener('input',renderGuests);$('#guest-filter').addEventListener('change',renderGuests);$('#guest-table-filter').addEventListener('change',renderGuests);
let arrivalGuest=null;
function showArrivalResult(g,alreadyArrived=false,preview=false,forcePlan=false){
 arrivalGuest=g;$('#arrival-result').hidden=false;$('#arrival-result').classList.remove('arrival-error');$('#arrival-result').classList.toggle('protocol-result',role==='staff');
 $('#arrival-title').textContent=preview?'Fiche de l’invité':alreadyArrived?'Arrivée déjà enregistrée':'Bienvenue, arrivée enregistrée';
 $('#arrival-name').textContent=guestName(g)+(g.partnerName?' · 2 personnes':'');
 $('#arrival-table').textContent=g.table||'À attribuer';$('#arrival-seat').textContent=g.table&&g.seat?(g.partnerName?g.seat+' & '+(g.partnerSeat||'—'):String(g.seat)):'—';
 $('#arrival-status').textContent=g.revoked?'Invitation révoquée : contactez l’organisation.':g.seatedAt?(g.partnerName?'Couple indiqué comme installé':'Invité installé à sa place'):g.table&&g.seat?(g.partnerName&&g.partnerSeat?g.name+' : siège '+g.seat+' · '+g.partnerName+' : siège '+g.partnerSeat:g.partnerName?'Le siège de la deuxième personne reste à attribuer.':'À accompagner à sa place'):'Aucune place attribuée : contactez l’organisation.';
 $('#arrival-rsvp').textContent=({confirmed:'Présence confirmée',pending:'Réponse en attente',declined:'Avait indiqué ne pas venir'}[g.rsvp]||'')+' · '+(g.arrivedAt?'Arrivée enregistrée':'Arrivée non enregistrée');
 const button=$('#arrival-seated');button.hidden=!!(g.revoked||!g.arrivedAt||g.seatedAt||!g.table||!g.seat||(g.partnerName&&!g.partnerSeat));button.disabled=false;
 $('#arrival-confirm').hidden=!!g.revoked||!!g.arrivedAt;$('#arrival-confirm').disabled=false;
 $('#arrival-undo').hidden=!!g.revoked||!g.arrivedAt;$('#arrival-undo').disabled=false;
 window.updateProtocolPlan?.(g,preview||forcePlan);
 $('#arrival-result').scrollIntoView?.({behavior:'smooth',block:'nearest'});
}
function showArrivalError(message){arrivalGuest=null;window.updateProtocolPlan?.(null);$('#arrival-result').hidden=false;$('#arrival-result').classList.add('arrival-error');$('#arrival-result').classList.toggle('protocol-result',role==='staff');$('#arrival-title').textContent='Pass non validé';$('#arrival-name').textContent='';$('#arrival-table').textContent='—';$('#arrival-seat').textContent='—';$('#arrival-status').textContent=message;$('#arrival-rsvp').textContent='';$('#arrival-confirm').hidden=true;$('#arrival-seated').hidden=true;$('#arrival-undo').hidden=true}
async function checkin(g,ask=true){
 if(ask&&!confirm('Confirmer l’arrivée de '+g.name+' ?'))return;
 try{const arrived=await api('/api/staff/checkin',{method:'POST',body:JSON.stringify({id:g.id})});showArrivalResult(arrived,false,false,!ask);showMessage('Arrivée enregistrée pour '+arrived.name+'.');try{await refresh()}catch{showMessage('Arrivée enregistrée. Actualisez la liste pour la mettre à jour.')}}
 catch(error){if(error.data?.guest?.arrivedAt){showArrivalResult(error.data.guest,true,false,!ask);showMessage('Cette arrivée avait déjà été enregistrée.')}else{showArrivalError(error.message||'Impossible d’enregistrer l’arrivée.');showMessage(error.message||'Impossible d’enregistrer l’arrivée.')}}
}
$('#arrival-confirm').addEventListener('click',async()=>{if(arrivalGuest&&!arrivalGuest.revoked&&!arrivalGuest.arrivedAt)await checkin(arrivalGuest)});
$('#arrival-close').addEventListener('click',()=>{$('#arrival-result').hidden=true;arrivalGuest=null;window.updateProtocolPlan?.(null)});
$('#arrival-seated').addEventListener('click',async()=>{
 if(!arrivalGuest)return;const button=$('#arrival-seated');button.disabled=true;$('#arrival-undo').disabled=true;
 try{const placed=await api('/api/staff/seated',{method:'POST',body:JSON.stringify({id:arrivalGuest.id})});showArrivalResult(placed,true);$('#arrival-title').textContent='Invité installé';showMessage('Installation enregistrée pour '+placed.name+'.');try{await refresh()}catch{showMessage('Installation enregistrée. Actualisez la liste pour la mettre à jour.')}}
 catch(error){if(error.data?.guest?.seatedAt){showArrivalResult(error.data.guest,true);$('#arrival-title').textContent='Invité déjà installé'}else{button.disabled=false;$('#arrival-undo').disabled=false;$('#arrival-status').textContent=error.message||'Impossible d’enregistrer l’installation.'}}
});
$('#arrival-undo').addEventListener('click',async()=>{
 if(!arrivalGuest)return;const g=arrivalGuest;
 if(!confirm('Annuler l’arrivée de '+guestName(g)+' ?'+(g.partnerName?' Cette invitation concerne les deux personnes.':'')+(g.seatedAt?' L’installation enregistrée sera également annulée.':'')))return;
 const button=$('#arrival-undo');button.disabled=true;$('#arrival-seated').disabled=true;
 try{
  await api('/api/staff/undo-checkin',{method:'POST',body:JSON.stringify({id:g.id})});
  showArrivalResult({...g,arrivedAt:null,seatedAt:null},false,true);
  $('#arrival-title').textContent='Arrivée annulée';$('#arrival-status').textContent='Cette invitation pourra être scannée à nouveau.';showMessage('Arrivée annulée pour '+guestName(g)+'.');
  try{await refresh()}catch{showMessage('Arrivée annulée. Actualisez la liste pour la mettre à jour.')}
 }catch(error){button.disabled=false;$('#arrival-seated').disabled=false;$('#arrival-status').textContent=error.message||'Impossible d’annuler l’arrivée.'}
});
$('#arrival-next').addEventListener('click',()=>{$('#arrival-result').hidden=true;arrivalGuest=null;window.updateProtocolPlan?.(null);$('#scan-open').click()});
let createTables=[],createTablesReady=false;
function togglePartnerFields(){const couple=$('#invitation-type').value==='couple';$('#partner-fields').hidden=!couple;$('#partner-seat-field').hidden=!couple;$('#couple-seat-help').hidden=!couple;$('#partner-name').required=couple;$('#partner-title').required=couple;if(!couple)$('#create-partner-seat').value='';if(createTablesReady)populateCreateTables()}
$('#invitation-type').addEventListener('change',togglePartnerFields);togglePartnerFields();
function invalidCreate(message,selector){$('#create-message').textContent=message;$(selector)?.focus?.();return false}
function validateCreate(data){
 if(!['mr','mme'].includes(data.title))return invalidCreate('Choisissez la civilité de la première personne.','#create-form [name=title]');
 if(!String(data.name||'').trim())return invalidCreate('Indiquez le nom de la première personne.','#create-form [name=name]');
 if(data.invitationType==='couple'){
  if(!['mr','mme'].includes(data.partnerTitle))return invalidCreate('Choisissez la civilité de la deuxième personne.','#partner-title');
  if(!String(data.partnerName||'').trim())return invalidCreate('Indiquez le nom de la deuxième personne.','#partner-name');
 }
 if(!data.table)return invalidCreate('Choisissez une table ou « Sans table ».','#create-table');
 if(data.table!=='__none__'){
  const table=createTables.find(t=>'table:'+t.name===data.table);
  if(!table)return invalidCreate('Cette table n’est plus disponible. Choisissez une autre table.','#create-table');
  if(!table.availableSeats.includes(Number(data.seat)))return invalidCreate('Choisissez un siège disponible dans la liste.','#create-seat');
   if(data.invitationType==='couple'&&(!table.availableSeats.includes(Number(data.partnerSeat))||Number(data.partnerSeat)===Number(data.seat)))return invalidCreate('Choisissez un siège différent et disponible pour la deuxième personne.','#create-partner-seat');
 }
 return true;
}
$('#create-form').addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,data=formData(form);if(!validateCreate(data))return;
 if(data.invitationType!=='couple'){data.partnerName='';data.partnerTitle='';data.partnerSeat=''}
 if(data.table==='__none__'){data.table='';data.seat='';data.partnerSeat=''}else data.table=data.table.slice(6);
 $('#create-submit').disabled=true;$('#create-message').textContent='';
 try{
  const result=await api('/api/admin/guests',{method:'POST',body:JSON.stringify(data)});
  const g=result.guest||{name:'Invité'},link=invitationLink(g,result.token),label=guestName(g);
  $('#created-link').value=link;$('#created-name-link').href=link;$('#created-name-link').textContent='Invitation de '+label+' ↗';$('#created-code').value=result.code;$('#share-title').textContent='Invitation pour '+label;$('#whatsapp').href=whatsappLink(g,link);$('#created').hidden=false;
  form.reset();togglePartnerFields();await loadTableOptions();
  try{await refresh()}catch{$('#create-message').textContent='Invitation créée. Actualisez la liste des invités pour la mettre à jour.'}
 }catch(error){
  if(error.status===409&&data.table){await loadTableOptions();$('#create-message').textContent='L’un de ces sièges vient d’être attribué. Choisissez des places disponibles.'}
  else $('#create-message').textContent=error.message;
 }finally{if(createTablesReady)$('#create-submit').disabled=false}
});
$('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#created-link').value);$('#create-message').textContent='Lien copié.'}catch{$('#created-link').select();$('#create-message').textContent='Sélectionnez et copiez le lien ci-dessous.'}});
async function loadSettings(){const event=await api('/api/event'),f=$('#settings-form'),local=value=>value?new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Kinshasa',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)).replace(' ','T'):'';f.elements.date.value=local(event.date);for(const key of ['venue','address','city','reference','mapUrl','addressNote','eveningEnd','churchVenue','churchAddress','churchCity','churchReference','churchMapUrl','dress','gift','message'])f.elements[key].value=event[key]||'';f.elements.churchStart.value=local(event.churchStart);f.elements.churchEnd.value=local(event.churchEnd)}
$('#settings-form').addEventListener('submit',async e=>{e.preventDefault();const data=formData(e.currentTarget),iso=value=>value?new Date(value+':00+01:00').toISOString():'';data.date=iso(data.date);data.churchStart=iso(data.churchStart);data.churchEnd=iso(data.churchEnd);try{await api('/api/admin/event',{method:'PUT',body:JSON.stringify(data)});$('#settings-message').textContent='Les informations ont été enregistrées.'}catch(error){$('#settings-message').textContent=error.message}});
let tables=[],selectedTable=null;
const neededSeats=()=>$('#invitation-type').value==='couple'?2:1;
function syncPartnerSeat(preferNext=false){
 const partner=$('#create-partner-seat'),table=createTables.find(item=>'table:'+item.name===$('#create-table').value),first=Number($('#create-seat').value),previous=partner.value,placeholder=node('option',first?'Choisir le deuxième siège':'Choisissez le premier siège');placeholder.value='';partner.replaceChildren(placeholder);
 if(!table||neededSeats()===1||!first){partner.value='';partner.disabled=true;partner.required=false;return}
 const available=table.availableSeats.filter(number=>number!==first);available.forEach(number=>{const option=node('option','Siège '+number);option.value=String(number);partner.append(option)});
 const preferred=available.includes(first+1)?first+1:available[0],selected=!preferNext&&available.includes(Number(previous))?Number(previous):preferred;partner.value=selected?String(selected):'';partner.disabled=false;partner.required=true;
}
function syncCreateSeat(){
 const selected=$('#create-table').value,seat=$('#create-seat'),previous=seat.value,table=createTables.find(t=>'table:'+t.name===selected);
 const placeholder=node('option',table?'Choisir un siège':'Choisissez d’abord une table');placeholder.value='';seat.replaceChildren(placeholder);
 if(table){
  table.availableSeats.forEach(number=>{const option=node('option','Siège '+number);option.value=String(number);seat.append(option)});
  seat.value=table.availableSeats.includes(Number(previous))?previous:'';seat.disabled=false;seat.required=true;syncPartnerSeat(false);
  $('#create-table-hint').textContent=table.availableSeats.length+' place'+(table.availableSeats.length>1?'s':'')+' disponible'+(table.availableSeats.length>1?'s':'')+' à cette table.';
 }else{
  seat.value='';seat.disabled=true;seat.required=false;syncPartnerSeat(false);
  $('#create-table-hint').textContent=createTables.some(t=>t.availableSeats.length)?'Choisissez une table avec des places libres ou « Sans table ».':'Aucune table disponible. Vous pouvez choisir « Sans table » et placer l’invité plus tard.';
 }
}
function populateCreateTables(){
 const select=$('#create-table'),current=select.value,placeholder=node('option','Choisir une table'),none=node('option','Sans table pour le moment');placeholder.value='';none.value='__none__';
 const minimum=neededSeats();select.replaceChildren(placeholder,none);createTables.filter(t=>t.availableSeats.length>=minimum).forEach(t=>{const option=node('option',t.name+' · '+t.availableSeats.length+' libre'+(t.availableSeats.length>1?'s':''));option.value='table:'+t.name;select.append(option)});
 select.value=current==='__none__'||createTables.some(t=>'table:'+t.name===current&&t.availableSeats.length>=minimum)?current:'';
 select.disabled=false;createTablesReady=true;$('#create-submit').disabled=false;syncCreateSeat();
}
async function loadTableOptions(){
 createTablesReady=false;$('#create-table').disabled=true;$('#create-seat').disabled=true;$('#create-partner-seat').disabled=true;$('#create-submit').disabled=true;$('#create-table-hint').textContent='Chargement des places disponibles…';
 try{createTables=await api('/api/admin/tables/availability');populateCreateTables();$('#create-message').textContent='';return true}
 catch(error){$('#create-table-hint').textContent='Impossible de charger les tables. Réessayez en rouvrant cet onglet.';$('#create-message').textContent=error.message;return false}
}
$('#create-table').addEventListener('change',()=>{$('#create-seat').value='';syncCreateSeat()});
$('#create-seat').addEventListener('change',()=>syncPartnerSeat(true));
$('#create-refresh-places').addEventListener('click',()=>loadTableOptions());
async function loadPlan(){
 tables=await api('/api/admin/tables');const plan=$('#plan-editor'),list=$('#table-list');list.replaceChildren();
 const response=await fetch('/plan-salle.svg?v=room-plan-1');if(!response.ok)throw Error('Le plan est indisponible.');const parsed=new DOMParser().parseFromString(await response.text(),'image/svg+xml'),svg=parsed.documentElement;
 svg.querySelectorAll('text').forEach(text=>{const y=Number(text.getAttribute('y'));if(y<145||y>=1700)text.remove()});svg.querySelectorAll('line').forEach(line=>{if(Number(line.getAttribute('y1'))>=1700)line.remove()});
 const groups=[...svg.querySelectorAll('g[data-table-id]')],honourName=String.fromCodePoint(71,97,114,231,111,110,115,32,101,116,32,102,105,108,108,101,115,32,100,8217,104,111,110,110,101,117,114),fixedNames=new Set(groups.map(group=>group.dataset.name).filter(name=>tables.some(table=>table.name===name)));fixedNames.add(honourName);const unnamed=tables.filter(table=>!fixedNames.has(table.name));let unnamedIndex=0;
 groups.forEach((group,index)=>{let name=group.dataset.name,texts=[...group.querySelectorAll('text')];if(group.id==='T01'){name=honourName;group.dataset.name=name;texts[0].textContent='T01';texts.at(-1).textContent=name;texts.at(-1).setAttribute('font-size','8')}else if(!name||!tables.some(table=>table.name===name)){name=unnamed[unnamedIndex++]?.name||'Sans nom';group.dataset.name=name;if(name!=='Sans nom')texts.at(-1).textContent=name;const title=group.querySelector('title');if(title)title.textContent=group.dataset.tableId+' — '+name}
  const ellipses=[...group.querySelectorAll('ellipse')];ellipses.forEach((ellipse,i)=>{const radius=[60,58,52][i]||58;ellipse.setAttribute('rx',radius);ellipse.setAttribute('ry',radius)});
  const record=tables.find(table=>table.name===name);if(!record)return;group.style.cursor='grab';if(selectedTable===record.name)group.style.filter='drop-shadow(0 0 7px #fff4a8)';
  const center=ellipses[1]||ellipses[0],baseX=Number(center.getAttribute('cx')),baseY=Number(center.getAttribute('cy')),seedCoordinate=(value,start,step)=>[0,1,2,3,4,5].some(i=>value===start+i*step),defaultLayout=(record.x===50&&record.y===50)||(seedCoordinate(record.x,10,16)&&seedCoordinate(record.y,15,14));
  const setPosition=(x,y)=>group.setAttribute('transform','translate('+(x-baseX)+' '+(y-baseY)+')');if(!defaultLayout)setPosition(record.x*14,record.y*18.7);
  group.addEventListener('pointerdown',event=>{event.preventDefault();group.setPointerCapture(event.pointerId);group.dataset.dragging='true';group.style.cursor='grabbing';const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;const start=point.matrixTransform(svg.getScreenCTM().inverse());const transform=group.transform.baseVal.consolidate()?.matrix;const offsetX=transform?.e||0,offsetY=transform?.f||0;group.dataset.dragOffsetX=String(start.x-baseX-offsetX);group.dataset.dragOffsetY=String(start.y-baseY-offsetY)});
  group.addEventListener('pointermove',event=>{if(!group.dataset.dragging)return;const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;const p=point.matrixTransform(svg.getScreenCTM().inverse()),x=Math.max(110,Math.min(1290,p.x-Number(group.dataset.dragOffsetX))),y=Math.max(225,Math.min(1640,p.y-Number(group.dataset.dragOffsetY)));setPosition(x,y)});
  group.addEventListener('pointerup',async event=>{if(!group.dataset.dragging)return;delete group.dataset.dragging;group.style.cursor='grab';const transform=group.transform.baseVal.consolidate()?.matrix;if(!transform)return;const x=Math.max(8,Math.min(92,Math.round((baseX+transform.e)/14))),y=Math.max(12,Math.min(88,Math.round((baseY+transform.f)/18.7)));try{await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...record,x,y})});$('#plan-message').textContent='Position de '+record.name+' enregistrée.';tables=await api('/api/admin/tables')}catch(error){$('#plan-message').textContent=error.message;loadPlan()}});
  group.addEventListener('click',event=>{event.stopPropagation();selectedTable=record.name;$('#plan-message').textContent='Table '+record.name+' sélectionnée dans le plan.'})
 });plan.replaceChildren(document.adoptNode(svg));
 tables.forEach(t=>{
  const card=node('article','','table-manager-card'),copy=node('div','','table-manager-copy'),buttons=node('div','','table-manager-actions'),edit=action('Modifier',async()=>{const newName=prompt('Nom de la table',t.name);if(newName===null)return;const capacity=prompt('Nombre de places pour '+newName,t.capacity);if(capacity===null)return;const shape=prompt('Forme : round pour ronde, rectangle pour rectangulaire',t.shape);if(shape===null)return;try{const result=await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...t,newName,capacity:Number(capacity),shape:shape.trim().toLowerCase()})});if(selectedTable===t.name)selectedTable=result.name;$('#plan-message').textContent='Table '+result.name+' modifiée.';await loadPlan();await loadTableOptions()}catch(error){$('#plan-message').textContent=error.message}}),remove=action('Supprimer',async()=>{if(!confirm('Supprimer la table « '+t.name+' » ?'))return;try{await deleteTable(t)}catch(error){if(error.data?.needsConfirmation&&confirm(error.message+' Les placements concernés seront retirés. Continuer ?')){try{await deleteTable(t,true)}catch(forceError){$('#plan-message').textContent=forceError.message}}else $('#plan-message').textContent=error.message}});
  copy.append(node('strong',t.name),node('span',t.capacity+' places · '+(t.shape==='rectangle'?'Rectangulaire':'Ronde')));edit.className='table-edit';remove.className='table-delete';buttons.append(edit,remove);card.append(copy,buttons);list.append(card)
 });
}
async function deleteTable(table,force=false){const result=await api('/api/admin/tables',{method:'DELETE',body:JSON.stringify({name:table.name,force})});if(selectedTable===table.name)selectedTable=null;$('#plan-message').textContent='Table '+table.name+' supprimée.'+(result.unassigned?' '+result.unassigned+' placement'+(result.unassigned>1?'s ont':' a')+' été retiré'+(result.unassigned>1?'s.':'.'):'');await loadPlan();await loadTableOptions()}
$('#table-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{await api('/api/admin/tables',{method:'POST',body:JSON.stringify(formData(form))});form.reset();$('#plan-message').textContent='Table ajoutée.';try{await loadPlan()}catch{$('#plan-message').textContent='Table ajoutée. Actualisez le plan pour la voir.'}}catch(error){$('#plan-message').textContent=error.message}});
async function loadAudit(){const list=$('#audit-list');list.replaceChildren();const items=await api('/api/admin/audit');if(!items.length)list.append(node('div','Aucune opération enregistrée.'));items.forEach(x=>list.append(node('div',new Date(x.at).toLocaleString('fr-FR')+' · '+x.actor+' · '+x.action+' · '+x.detail)))}
$('#export').addEventListener('click',()=>{const csvCell=x=>'"'+String(x??'').replace(/^[=+@\-]/,"'$&").replace(/"/g,'""')+'"';const rows=[['Nom','Deuxième personne','RSVP','Table','Siège 1','Siège 2','Arrivée','Installé','Révoqué'],...guests.map(g=>[g.name,g.partnerName,g.rsvp,g.table,g.seat,g.partnerSeat,g.arrivedAt,g.seatedAt,g.revoked?'oui':'non'])];const blob=new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='invites.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
function stopScan(){scanGeneration++;scanning=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#video').srcObject=null;$('#scanner').hidden=true}
$('#scan-stop').addEventListener('click',stopScan);
async function resolvePass(token){
 try{const g=await api('/api/staff/resolve',{method:'POST',body:JSON.stringify({token})});if(g.arrivedAt){showArrivalResult(g,true,false,true);showMessage('Cette arrivée avait déjà été enregistrée.');return}await checkin(g,false)}
 catch(error){showArrivalError(error.message||'Pass impossible à vérifier.');showMessage(error.message||'Pass impossible à vérifier.')}
}
$('#scan-open').addEventListener('click',async()=>{
 if(!navigator.mediaDevices?.getUserMedia||typeof jsQR!=='function'){showMessage('Caméra indisponible. Utilisez la recherche par nom.');return}
 $('#arrival-result').hidden=true;arrivalGuest=null;showMessage('');
 stopScan();const generation=scanGeneration;$('#scanner').hidden=false;$('#scan-message').textContent='Autorisez la caméra puis placez le QR dans le cadre.';
 try{
  const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  if(generation!==scanGeneration){camera.getTracks().forEach(t=>t.stop());return}
  stream=camera;const video=$('#video');video.srcObject=stream;await video.play();
  if(generation!==scanGeneration)return;scanning=true;$('#scan-message').textContent='Placez le QR code de l’invité devant la caméra.';
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:true});let last=0;
  function scan(time){
   if(!scanning||generation!==scanGeneration)return;
   try{if(time-last>=150&&video.readyState>=2&&video.videoWidth){last=time;const scale=Math.min(1,720/video.videoWidth);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);context.drawImage(video,0,0,canvas.width,canvas.height);const pixels=context.getImageData(0,0,canvas.width,canvas.height),code=jsQR(pixels.data,pixels.width,pixels.height,{inversionAttempts:'attemptBoth'});if(code?.data){stopScan();resolvePass(code.data);return}}}
   catch{stopScan();showMessage('Lecture du QR impossible. Réessayez ou recherchez l’invité par son nom.');return}
   requestAnimationFrame(scan);
  }
  requestAnimationFrame(scan);
 }catch{if(generation===scanGeneration){stopScan();showMessage('Caméra inaccessible. Autorisez son utilisation ou recherchez l’invité par son nom.')}}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopScan()});
window.addEventListener('pagehide',stopScan);
