const $=s=>document.querySelector(s);
const api=async(url,options={})=>{const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});const data=await response.json();if(!response.ok){const error=new Error(data.error||'Une erreur est survenue.');error.data=data;error.status=response.status;throw error}return data};
let role='',guests=[],stream,scanning=false;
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
$('#login').addEventListener('submit',async e=>{e.preventDefault();const msg=e.currentTarget.querySelector('.message');try{const result=await api('/api/login',{method:'POST',body:JSON.stringify(formData(e.currentTarget))});role=result.role;$('#login-view').hidden=true;$('#app-view').hidden=false;$('#workspace-title').textContent=role==='admin'?'Tableau de bord':'Accueil des invités';document.querySelectorAll('[data-admin]').forEach(x=>x.hidden=role!=='admin');await refresh();if(pendingPass){const token=pendingPass;pendingPass='';sessionStorage.removeItem('wedding-pass-to-check');await resolvePass(token)}}catch(error){msg.textContent=error.message}});
$('#logout').addEventListener('click',async()=>{await api('/api/logout',{method:'POST'});stopScan();role='';$('#app-view').hidden=true;$('#login-view').hidden=false;$('#login').reset()});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===button));document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==button.dataset.tab);if(button.dataset.tab==='settings')loadSettings();if(button.dataset.tab==='audit')loadAudit();if(button.dataset.tab==='plan')loadPlan();if(button.dataset.tab==='create')await loadTableOptions()}));
function node(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
function action(label,fn){const b=node('button',label);b.type='button';b.addEventListener('click',fn);return b}
function showMessage(text){$('#guest-message').textContent=text}
async function refresh(){
 guests=await api('/api/staff/guests');renderStats();renderGuests();
}
function renderStats(){const count=items=>items.reduce((n,g)=>n+(g.guestCount||1),0);const values=[['PERSONNES',count(guests)],['CONFIRMÉES',count(guests.filter(g=>g.rsvp==='confirmed'))],['ARRIVÉES',count(guests.filter(g=>g.arrivedAt))],['INSTALLÉES',count(guests.filter(g=>g.seatedAt))],['SANS TABLE',count(guests.filter(g=>!g.table))]];const container=$('#stats');container.replaceChildren();values.forEach(([label,value])=>{const card=node('div','','stat');card.append(node('span',label),node('strong',String(value)));container.append(card)})}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function renderGuests(){
 const q=norm($('#search').value.trim());const tbody=$('#guest-rows');tbody.replaceChildren();
 const filtered=guests.filter(g=>norm(guestName(g)).includes(q));
 filtered.forEach(g=>{
  const tr=document.createElement('tr');tr.append(node('td',guestName(g)+(g.partnerName?' · 2 personnes':'')),node('td',g.revoked?'Révoqué':({pending:'En attente',confirmed:'Confirmé',declined:'Décliné'}[g.rsvp])),node('td',g.table?g.table+' · siège '+g.seat+(g.partnerName?' (1re personne)':'')+(g.seatedAt?' · Installé(e)':''):'Sans place attribuée'),node('td',g.arrivedAt?new Date(g.arrivedAt).toLocaleString('fr-FR'):'Pas encore arrivé'));
  const td=document.createElement('td');
  if(!g.revoked&&!g.arrivedAt)td.append(action('Confirmer l’arrivée',()=>checkin(g)));
  if(!g.revoked&&g.arrivedAt)td.append(action('Voir l’accueil',()=>showArrivalResult(g,true)));
  if(role==='admin'){
   if(!g.revoked){td.append(action('Copier le lien',()=>copyInvitation(g)));td.append(action('WhatsApp',()=>shareInvitation(g)))}
   td.append(action('Modifier',async()=>{const name=prompt('Nom de la première personne',g.name);if(name===null)return;const title=prompt('Civilité : mr pour Monsieur, mme pour Madame (vide si non précisée)',g.title||'');if(title===null)return;const partnerName=prompt('Nom de la deuxième personne (vide pour une invitation individuelle)',g.partnerName||'');if(partnerName===null)return;const partnerTitle=partnerName.trim()?prompt('Civilité de la deuxième personne : mr ou mme',g.partnerTitle||''):'';if(partnerTitle===null)return;const table=prompt('Nom de la table (vide pour retirer l’attribution)',g.table||'');if(table===null)return;const seat=table?prompt('Siège de la première personne',g.seat||''):'';if(seat===null)return;try{await api('/api/admin/guest',{method:'PUT',body:JSON.stringify({id:g.id,name,title:title.trim().toLowerCase(),partnerName,partnerTitle:partnerTitle.trim().toLowerCase(),table,seat})});showMessage('Invitation modifiée.');await refresh()}catch(e){showMessage(e.message)}}));
   td.append(action('Supprimer',async()=>{if(!confirm('Supprimer '+g.name+' ? Son invitation, son pass et son mot dans le livre d’or seront supprimés.'))return;try{await api('/api/admin/guest',{method:'DELETE',body:JSON.stringify({id:g.id})});showMessage('Invité supprimé.');await refresh()}catch(e){showMessage(e.message)}}));
   if(g.arrivedAt)td.append(action('Annuler arrivée',async()=>{const reason=prompt('Motif obligatoire pour annuler cette arrivée :');if(!reason)return;try{await api('/api/admin/undo-checkin',{method:'POST',body:JSON.stringify({id:g.id,reason})});showMessage('Arrivée annulée et enregistrée dans le journal.');await refresh()}catch(e){showMessage(e.message)}}));
   if(!g.revoked)td.append(action('Révoquer',async()=>{if(!confirm('Révoquer cette invitation et son pass ?'))return;await api('/api/admin/revoke',{method:'POST',body:JSON.stringify({id:g.id})});showMessage('Invitation révoquée.');await refresh()}));
  }tr.append(td);tbody.append(tr)
 });if(!filtered.length){const tr=document.createElement('tr'),td=node('td','Aucun invité trouvé.');td.colSpan=5;tr.append(td);tbody.append(tr)}
}
$('#search').addEventListener('input',renderGuests);
let arrivalGuest=null;
function showArrivalResult(g,alreadyArrived=false){
 arrivalGuest=g;$('#arrival-result').hidden=false;$('#arrival-result').classList.remove('arrival-error');
 $('#arrival-title').textContent=alreadyArrived?'Arrivée déjà enregistrée':'Bienvenue, arrivée enregistrée';
 $('#arrival-name').textContent=guestName(g)+(g.partnerName?' · 2 personnes':'');
 $('#arrival-table').textContent=g.table||'À attribuer';$('#arrival-seat').textContent=g.table&&g.seat?String(g.seat):'—';
 $('#arrival-status').textContent=g.seatedAt?(g.partnerName?'Couple indiqué comme installé':'Invité installé à sa place'):g.table&&g.seat?(g.partnerName?'Siège de la première personne ; prévoir une place pour la deuxième.':'À accompagner à sa place'):'Aucune place attribuée : contactez l’organisation.';
 $('#arrival-rsvp').textContent=({confirmed:'Présence confirmée',pending:'Réponse en attente',declined:'Avait indiqué ne pas venir'}[g.rsvp]||'');
 const button=$('#arrival-seated');button.hidden=!!g.seatedAt||!g.table||!g.seat;button.disabled=false;
 $('#arrival-result').scrollIntoView?.({behavior:'smooth',block:'nearest'});
}
function showArrivalError(message){arrivalGuest=null;$('#arrival-result').hidden=false;$('#arrival-result').classList.add('arrival-error');$('#arrival-title').textContent='Pass non validé';$('#arrival-name').textContent='';$('#arrival-table').textContent='—';$('#arrival-seat').textContent='—';$('#arrival-status').textContent=message;$('#arrival-rsvp').textContent='';$('#arrival-seated').hidden=true}
async function checkin(g,ask=true){
 if(ask&&!confirm('Confirmer l’arrivée de '+g.name+' ?'))return;
 try{const arrived=await api('/api/staff/checkin',{method:'POST',body:JSON.stringify({id:g.id})});showArrivalResult(arrived);showMessage('Arrivée enregistrée pour '+arrived.name+'.');try{await refresh()}catch{showMessage('Arrivée enregistrée. Actualisez la liste pour la mettre à jour.')}}
 catch(error){if(error.data?.guest?.arrivedAt){showArrivalResult(error.data.guest,true);showMessage('Cette arrivée avait déjà été enregistrée.')}else{showArrivalError(error.message||'Impossible d’enregistrer l’arrivée.');showMessage(error.message||'Impossible d’enregistrer l’arrivée.')}}
}
$('#arrival-seated').addEventListener('click',async()=>{
 if(!arrivalGuest)return;const button=$('#arrival-seated');button.disabled=true;
 try{const placed=await api('/api/staff/seated',{method:'POST',body:JSON.stringify({id:arrivalGuest.id})});showArrivalResult(placed,true);$('#arrival-title').textContent='Invité installé';showMessage('Installation enregistrée pour '+placed.name+'.');try{await refresh()}catch{showMessage('Installation enregistrée. Actualisez la liste pour la mettre à jour.')}}
 catch(error){if(error.data?.guest?.seatedAt){showArrivalResult(error.data.guest,true);$('#arrival-title').textContent='Invité déjà installé'}else{button.disabled=false;$('#arrival-status').textContent=error.message||'Impossible d’enregistrer l’installation.'}}
});
$('#arrival-next').addEventListener('click',()=>{$('#arrival-result').hidden=true;arrivalGuest=null;$('#scan-open').click()});
function togglePartnerFields(){const couple=$('#invitation-type').value==='couple';$('#partner-fields').hidden=!couple;$('#couple-seat-help').hidden=!couple;$('#partner-name').required=couple;$('#partner-title').required=couple}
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
 }
 return true;
}
$('#create-form').addEventListener('submit',async e=>{
 e.preventDefault();const form=e.currentTarget,data=formData(form);if(!validateCreate(data))return;
 if(data.invitationType!=='couple'){data.partnerName='';data.partnerTitle=''}
 if(data.table==='__none__'){data.table='';data.seat=''}else data.table=data.table.slice(6);
 $('#create-submit').disabled=true;$('#create-message').textContent='';
 try{
  const result=await api('/api/admin/guests',{method:'POST',body:JSON.stringify(data)});
  const g=result.guest||{name:'Invité'},link=invitationLink(g,result.token),label=guestName(g);
  $('#created-link').value=link;$('#created-name-link').href=link;$('#created-name-link').textContent='Invitation de '+label+' ↗';$('#created-code').value=result.code;$('#share-title').textContent='Invitation pour '+label;$('#whatsapp').href=whatsappLink(g,link);$('#created').hidden=false;
  form.reset();togglePartnerFields();await loadTableOptions();
  try{await refresh()}catch{$('#create-message').textContent='Invitation créée. Actualisez la liste des invités pour la mettre à jour.'}
 }catch(error){
  if(error.status===409&&data.table){await loadTableOptions();$('#create-message').textContent='Ce siège vient d’être attribué. Choisissez une place disponible.'}
  else $('#create-message').textContent=error.message;
 }finally{if(createTablesReady)$('#create-submit').disabled=false}
});
$('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#created-link').value);$('#create-message').textContent='Lien copié.'}catch{$('#created-link').select();$('#create-message').textContent='Sélectionnez et copiez le lien ci-dessous.'}});
async function loadSettings(){const event=await api('/api/event'),f=$('#settings-form');const d=new Date(event.date);const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Kinshasa',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d).replace(' ','T');f.elements.date.value=parts;for(const key of ['venue','address','city','reference','mapUrl','addressNote','dress','message'])f.elements[key].value=event[key]||''}
$('#settings-form').addEventListener('submit',async e=>{e.preventDefault();const data=formData(e.currentTarget);data.date=new Date(data.date+':00+01:00').toISOString();try{await api('/api/admin/event',{method:'PUT',body:JSON.stringify(data)});$('#settings-message').textContent='Les informations ont été enregistrées.'}catch(error){$('#settings-message').textContent=error.message}});
let tables=[],selectedTable=null,createTables=[],createTablesReady=false;
function syncCreateSeat(){
 const selected=$('#create-table').value,seat=$('#create-seat'),previous=seat.value,table=createTables.find(t=>'table:'+t.name===selected);
 const placeholder=node('option',table?'Choisir un siège':'Choisissez d’abord une table');placeholder.value='';seat.replaceChildren(placeholder);
 if(table){
  table.availableSeats.forEach(number=>{const option=node('option','Siège '+number);option.value=String(number);seat.append(option)});
  seat.value=table.availableSeats.includes(Number(previous))?previous:'';seat.disabled=false;seat.required=true;
  $('#create-table-hint').textContent=table.availableSeats.length+' place'+(table.availableSeats.length>1?'s':'')+' disponible'+(table.availableSeats.length>1?'s':'')+' à cette table.';
 }else{
  seat.value='';seat.disabled=true;seat.required=false;
  $('#create-table-hint').textContent=createTables.some(t=>t.availableSeats.length)?'Choisissez une table avec des places libres ou « Sans table ».':'Aucune table disponible. Vous pouvez choisir « Sans table » et placer l’invité plus tard.';
 }
}
function populateCreateTables(){
 const select=$('#create-table'),current=select.value,placeholder=node('option','Choisir une table'),none=node('option','Sans table pour le moment');placeholder.value='';none.value='__none__';
 select.replaceChildren(placeholder,none);createTables.filter(t=>t.availableSeats.length).forEach(t=>{const option=node('option',t.name+' · '+t.availableSeats.length+' libre'+(t.availableSeats.length>1?'s':''));option.value='table:'+t.name;select.append(option)});
 select.value=current==='__none__'||createTables.some(t=>'table:'+t.name===current&&t.availableSeats.length)?current:'';
 select.disabled=false;createTablesReady=true;$('#create-submit').disabled=false;syncCreateSeat();
}
async function loadTableOptions(){
 createTablesReady=false;$('#create-table').disabled=true;$('#create-seat').disabled=true;$('#create-submit').disabled=true;$('#create-table-hint').textContent='Chargement des places disponibles…';
 try{createTables=await api('/api/admin/tables/availability');populateCreateTables();$('#create-message').textContent='';return true}
 catch(error){$('#create-table-hint').textContent='Impossible de charger les tables. Réessayez en rouvrant cet onglet.';$('#create-message').textContent=error.message;return false}
}
$('#create-table').addEventListener('change',()=>{$('#create-seat').value='';syncCreateSeat()});
$('#create-refresh-places').addEventListener('click',()=>loadTableOptions());
async function loadPlan(){
 tables=await api('/api/admin/tables');const plan=$('#plan-editor'),list=$('#table-list');plan.querySelectorAll('.floor-table').forEach(x=>x.remove());list.replaceChildren();
 tables.forEach(t=>{const b=node('button',t.name,'floor-table '+(t.shape==='rectangle'?'rectangle ':'')+(selectedTable===t.name?'selected':''));b.type='button';b.style.left=t.x+'%';b.style.top=t.y+'%';b.addEventListener('click',e=>{e.stopPropagation();selectedTable=t.name;$('#plan-message').textContent='Table '+t.name+' sélectionnée : cliquez sur le plan pour la déplacer.';loadPlan()});plan.append(b);list.append(action(t.name+' · '+t.capacity+' places',async()=>{const capacity=prompt('Nombre de places pour '+t.name,t.capacity);if(capacity===null)return;try{await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...t,capacity:Number(capacity)})});$('#plan-message').textContent='Capacité enregistrée.';loadPlan()}catch(e){$('#plan-message').textContent=e.message}}))});
}
$('#plan-editor').addEventListener('click',async e=>{if(!selectedTable){$('#plan-message').textContent='Sélectionnez d’abord une table.';return}const r=e.currentTarget.getBoundingClientRect(),t=tables.find(x=>x.name===selectedTable);const x=Math.max(8,Math.min(92,(e.clientX-r.left)/r.width*100)),y=Math.max(12,Math.min(88,(e.clientY-r.top)/r.height*100));try{await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...t,x,y})});$('#plan-message').textContent='Position enregistrée.';loadPlan()}catch(error){$('#plan-message').textContent=error.message}});
$('#table-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{await api('/api/admin/tables',{method:'POST',body:JSON.stringify(formData(form))});form.reset();$('#plan-message').textContent='Table ajoutée.';try{await loadPlan()}catch{$('#plan-message').textContent='Table ajoutée. Actualisez le plan pour la voir.'}}catch(error){$('#plan-message').textContent=error.message}});
async function loadAudit(){const list=$('#audit-list');list.replaceChildren();const items=await api('/api/admin/audit');if(!items.length)list.append(node('div','Aucune opération enregistrée.'));items.forEach(x=>list.append(node('div',new Date(x.at).toLocaleString('fr-FR')+' · '+x.actor+' · '+x.action+' · '+x.detail)))}
$('#export').addEventListener('click',()=>{const csvCell=x=>'"'+String(x??'').replace(/^[=+@\-]/,"'$&").replace(/"/g,'""')+'"';const rows=[['Nom','RSVP','Table','Siège','Arrivée','Installé','Révoqué'],...guests.map(g=>[g.name,g.rsvp,g.table,g.seat,g.arrivedAt,g.seatedAt,g.revoked?'oui':'non'])];const blob=new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='invites.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
function stopScan(){scanGeneration++;scanning=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#video').srcObject=null;$('#scanner').hidden=true}
$('#scan-stop').addEventListener('click',stopScan);
async function resolvePass(token){
 try{const g=await api('/api/staff/resolve',{method:'POST',body:JSON.stringify({token})});if(g.arrivedAt){showArrivalResult(g,true);showMessage('Cette arrivée avait déjà été enregistrée.');return}await checkin(g,false)}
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
