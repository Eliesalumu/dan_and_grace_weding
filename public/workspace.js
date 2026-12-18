const $=s=>document.querySelector(s);
const api=async(url,options={})=>{const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});const data=await response.json();if(!response.ok){const error=new Error(data.error||'Une erreur est survenue.');error.data=data;throw error}return data};
let role='',guests=[],stream,scanning=false;
let scanGeneration=0,pendingPass='';
if(location.hash.startsWith('#pass=')){
 try{pendingPass=new URLSearchParams(location.hash.slice(1)).get('pass')||'';if(pendingPass)sessionStorage.setItem('wedding-pass-to-check',pendingPass)}catch{}
 history.replaceState(null,'',location.pathname+location.search);
}
pendingPass=pendingPass||sessionStorage.getItem('wedding-pass-to-check')||'';
if(pendingPass){$('#login').elements.role.value='staff';$('#login-pass-hint').hidden=false}
const formData=form=>Object.fromEntries(new FormData(form));
$('#login').addEventListener('submit',async e=>{e.preventDefault();const msg=e.currentTarget.querySelector('.message');try{const result=await api('/api/login',{method:'POST',body:JSON.stringify(formData(e.currentTarget))});role=result.role;$('#login-view').hidden=true;$('#app-view').hidden=false;$('#workspace-title').textContent=role==='admin'?'Tableau de bord':'Accueil des invités';document.querySelectorAll('[data-admin]').forEach(x=>x.hidden=role!=='admin');await refresh();if(pendingPass){const token=pendingPass;pendingPass='';sessionStorage.removeItem('wedding-pass-to-check');await resolvePass(token)}}catch(error){msg.textContent=error.message}});
$('#logout').addEventListener('click',async()=>{await api('/api/logout',{method:'POST'});stopScan();role='';$('#app-view').hidden=true;$('#login-view').hidden=false;$('#login').reset()});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===button));document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==button.dataset.tab);if(button.dataset.tab==='settings')loadSettings();if(button.dataset.tab==='audit')loadAudit();if(button.dataset.tab==='plan')loadPlan()}));
function node(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
function action(label,fn){const b=node('button',label);b.type='button';b.addEventListener('click',fn);return b}
function showMessage(text){$('#guest-message').textContent=text}
async function refresh(){
 guests=await api('/api/staff/guests');renderStats();renderGuests();
}
function renderStats(){const values=[['INVITÉS',guests.length],['CONFIRMÉS',guests.filter(g=>g.rsvp==='confirmed').length],['ARRIVÉS',guests.filter(g=>g.arrivedAt).length],['SANS PLACE',guests.filter(g=>!g.table).length]];const container=$('#stats');container.replaceChildren();values.forEach(([label,value])=>{const card=node('div','','stat');card.append(node('span',label),node('strong',String(value)));container.append(card)})}
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function renderGuests(){
 const q=norm($('#search').value.trim());const tbody=$('#guest-rows');tbody.replaceChildren();
 const filtered=guests.filter(g=>norm(g.name).includes(q));
 filtered.forEach(g=>{
  const tr=document.createElement('tr');tr.append(node('td',g.name),node('td',g.revoked?'Révoqué':({pending:'En attente',confirmed:'Confirmé',declined:'Décliné'}[g.rsvp])),node('td',g.table?g.table+' · siège '+g.seat:'Non placé'),node('td',g.arrivedAt?new Date(g.arrivedAt).toLocaleString('fr-FR'):'Pas encore arrivé'));
  const td=document.createElement('td');
  if(!g.revoked&&!g.arrivedAt)td.append(action('Confirmer l’arrivée',()=>checkin(g)));
  if(role==='admin'){
   td.append(action('Placer',async()=>{const table=prompt('Nom de la table (vide pour retirer le placement)',g.table||'');if(table===null)return;const seat=table?prompt('Numéro du siège',g.seat||''):'';if(seat===null)return;try{await api('/api/admin/guest',{method:'PUT',body:JSON.stringify({id:g.id,table,seat})});showMessage('Placement enregistré.');await refresh()}catch(e){showMessage(e.message)}}));
   if(g.arrivedAt)td.append(action('Annuler arrivée',async()=>{const reason=prompt('Motif obligatoire pour annuler cette arrivée :');if(!reason)return;try{await api('/api/admin/undo-checkin',{method:'POST',body:JSON.stringify({id:g.id,reason})});showMessage('Arrivée annulée et enregistrée dans le journal.');await refresh()}catch(e){showMessage(e.message)}}));
   if(!g.revoked)td.append(action('Révoquer',async()=>{if(!confirm('Révoquer cette invitation et son pass ?'))return;await api('/api/admin/revoke',{method:'POST',body:JSON.stringify({id:g.id})});showMessage('Invitation révoquée.');await refresh()}));
  }tr.append(td);tbody.append(tr)
 });if(!filtered.length){const tr=document.createElement('tr'),td=node('td','Aucun invité trouvé.');td.colSpan=5;tr.append(td);tbody.append(tr)}
}
$('#search').addEventListener('input',renderGuests);
async function checkin(g){if(!confirm('Confirmer l’arrivée de '+g.name+' ?\n'+(g.table?g.table+' · siège '+g.seat:'Placement à vérifier auprès de l’organisation')))return;try{await api('/api/staff/checkin',{method:'POST',body:JSON.stringify({id:g.id})});showMessage('Arrivée enregistrée pour '+g.name+'.');await refresh()}catch(e){showMessage(e.message);await refresh()}}
$('#create-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{const result=await api('/api/admin/guests',{method:'POST',body:JSON.stringify(formData(form))});const link=location.origin+'/invitation.html#invitation='+encodeURIComponent(result.token);$('#created-link').value=link;$('#created-code').value=result.code;$('#whatsapp').href='https://wa.me/?text='+encodeURIComponent('Daniel & Grace vous invitent à célébrer leur union. Votre invitation : '+link);$('#created').hidden=false;$('#create-message').textContent='';form.reset();try{await refresh()}catch{$('#create-message').textContent='Invitation créée. Actualisez la liste des invités pour la mettre à jour.'}}catch(error){$('#create-message').textContent=error.message}});
$('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#created-link').value);$('#create-message').textContent='Lien copié.'}catch{$('#created-link').select();$('#create-message').textContent='Sélectionnez et copiez le lien ci-dessous.'}});
async function loadSettings(){const event=await api('/api/event'),f=$('#settings-form');const d=new Date(event.date);const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Kinshasa',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d).replace(' ','T');f.elements.date.value=parts;for(const key of ['venue','address','city','reference','mapUrl','addressNote','dress','message'])f.elements[key].value=event[key]||''}
$('#settings-form').addEventListener('submit',async e=>{e.preventDefault();const data=formData(e.currentTarget);data.date=new Date(data.date+':00+01:00').toISOString();try{await api('/api/admin/event',{method:'PUT',body:JSON.stringify(data)});$('#settings-message').textContent='Les informations ont été enregistrées.'}catch(error){$('#settings-message').textContent=error.message}});
let tables=[],selectedTable=null;
async function loadPlan(){
 tables=await api('/api/admin/tables');const plan=$('#plan-editor'),list=$('#table-list');plan.querySelectorAll('.floor-table').forEach(x=>x.remove());list.replaceChildren();
 tables.forEach(t=>{const b=node('button',t.name,'floor-table '+(t.shape==='rectangle'?'rectangle ':'')+(selectedTable===t.name?'selected':''));b.type='button';b.style.left=t.x+'%';b.style.top=t.y+'%';b.addEventListener('click',e=>{e.stopPropagation();selectedTable=t.name;$('#plan-message').textContent='Table '+t.name+' sélectionnée : cliquez sur le plan pour la déplacer.';loadPlan()});plan.append(b);list.append(action(t.name+' · '+t.capacity+' places',async()=>{const capacity=prompt('Nombre de places pour '+t.name,t.capacity);if(capacity===null)return;try{await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...t,capacity:Number(capacity)})});$('#plan-message').textContent='Capacité enregistrée.';loadPlan()}catch(e){$('#plan-message').textContent=e.message}}))});
}
$('#plan-editor').addEventListener('click',async e=>{if(!selectedTable){$('#plan-message').textContent='Sélectionnez d’abord une table.';return}const r=e.currentTarget.getBoundingClientRect(),t=tables.find(x=>x.name===selectedTable);const x=Math.max(8,Math.min(92,(e.clientX-r.left)/r.width*100)),y=Math.max(12,Math.min(88,(e.clientY-r.top)/r.height*100));try{await api('/api/admin/tables',{method:'PUT',body:JSON.stringify({...t,x,y})});$('#plan-message').textContent='Position enregistrée.';loadPlan()}catch(error){$('#plan-message').textContent=error.message}});
$('#table-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{await api('/api/admin/tables',{method:'POST',body:JSON.stringify(formData(form))});form.reset();$('#plan-message').textContent='Table ajoutée.';try{await loadPlan()}catch{$('#plan-message').textContent='Table ajoutée. Actualisez le plan pour la voir.'}}catch(error){$('#plan-message').textContent=error.message}});
async function loadAudit(){const list=$('#audit-list');list.replaceChildren();const items=await api('/api/admin/audit');if(!items.length)list.append(node('div','Aucune opération enregistrée.'));items.forEach(x=>list.append(node('div',new Date(x.at).toLocaleString('fr-FR')+' · '+x.actor+' · '+x.action+' · '+x.detail)))}
$('#export').addEventListener('click',()=>{const csvCell=x=>'"'+String(x??'').replace(/^[=+@\-]/,"'$&").replace(/"/g,'""')+'"';const rows=[['Nom','RSVP','Table','Siège','Arrivée','Révoqué'],...guests.map(g=>[g.name,g.rsvp,g.table,g.seat,g.arrivedAt,g.revoked?'oui':'non'])];const blob=new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='invites-demo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
function stopScan(){scanGeneration++;scanning=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#video').srcObject=null;$('#scanner').hidden=true}
$('#scan-stop').addEventListener('click',stopScan);
async function resolvePass(token){
 try{const g=await api('/api/staff/resolve',{method:'POST',body:JSON.stringify({token})});if(g.arrivedAt){showMessage(g.name+' est déjà arrivé(e) le '+new Date(g.arrivedAt).toLocaleString('fr-FR'));return}showMessage('Pass valide : '+g.name+(g.table?' · table '+g.table+' · siège '+g.seat:''));await checkin(g)}
 catch(error){showMessage(error.message||'Pass impossible à vérifier.')}
}
$('#scan-open').addEventListener('click',async()=>{
 if(!navigator.mediaDevices?.getUserMedia||typeof jsQR!=='function'){showMessage('Caméra indisponible. Utilisez la recherche par nom.');return}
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
