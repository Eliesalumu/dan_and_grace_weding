const $=s=>document.querySelector(s);
if(location.hash.startsWith('#invitation=')||(/^\/i\//.test(location.pathname)&&/^#[A-Za-z0-9_-]{32}$/.test(location.hash))){
 try{sessionStorage.setItem('wedding-invitation',location.hash.startsWith('#invitation=')?decodeURIComponent(location.hash.slice(12)):location.hash.slice(1))}catch{}
 history.replaceState(null,'',location.pathname);
}
const api=async(url,options={})=>{const token=sessionStorage.getItem('wedding-invitation');const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||''),...(options.headers||{})}});const data=await response.json();if(!response.ok)throw Error(data.error||'Une erreur est survenue.');return data};
let eventData;
let openingStarted=false;
function playDoorSound(){
 try{const sound=$('#door-sound');sound.currentTime=0;sound.volume=.55;const playback=sound.play();if(playback&&typeof playback.catch==='function')playback.catch(()=>{})}catch{}
}
function openInvitation(immediate=false){
 if(openingStarted)return;openingStarted=true;
 const opening=$('#opening');opening.classList.add('opened');$('#open-envelope').disabled=true;$('#skip').disabled=true;
 const finish=()=>{try{const sound=$('#door-sound');sound.pause();sound.currentTime=0}catch{}opening.hidden=true;$('#invitation').inert=false;document.body.classList.remove('opening-active');document.body.classList.add('invitation-revealed')};
 if(immediate)finish();else setTimeout(finish,2400);
}
document.body.classList.add('opening-active');$('#invitation').inert=true;
const opener=$('#open-envelope');
let swipeStart=null,swipeProgress=0,ignoreSwipeClick=false;
function activateOpening(){if(openingStarted||opener.disabled)return;playDoorSound();openInvitation()}
function resetSwipe(){swipeStart=null;swipeProgress=0;opener.classList.remove('dragging');opener.style.removeProperty('--swipe-distance')}
opener.addEventListener('pointerdown',event=>{if(openingStarted||opener.disabled)return;swipeStart=event.clientX;swipeProgress=0;ignoreSwipeClick=false;opener.classList.add('dragging');opener.setPointerCapture?.(event.pointerId)});
opener.addEventListener('pointermove',event=>{if(swipeStart===null)return;const travel=Math.max(1,opener.getBoundingClientRect().width-68),distance=Math.max(0,Math.min(travel,event.clientX-swipeStart));swipeProgress=distance/travel;ignoreSwipeClick=distance>8;opener.style.setProperty('--swipe-distance',distance+'px');if(event.cancelable)event.preventDefault()});
opener.addEventListener('pointerup',event=>{if(swipeStart===null)return;opener.releasePointerCapture?.(event.pointerId);const completed=swipeProgress>=.68;resetSwipe();if(completed)activateOpening()});
opener.addEventListener('pointercancel',resetSwipe);
opener.addEventListener('click',()=>{if(ignoreSwipeClick){ignoreSwipeClick=false;return}activateOpening()});
$('#skip').addEventListener('click',()=>{if(!$('#open-envelope').disabled)openInvitation(true)});
const statusText=status=>({pending:'Votre réponse est en attente.',confirmed:'Votre présence est confirmée. Nous avons hâte de vous retrouver !',declined:'Votre réponse a bien été enregistrée.'}[status]);
async function initialize(){
 try{
  const data=await api('/api/me'),g=data.guest;eventData=data.event;
  const firstname=g.name.trim().split(' ')[0],recipient=g.displayName||g.name,personalName=(g.title||g.partnerName)?recipient:firstname;$('#opening-greeting').textContent=g.partnerName?recipient+', vous êtes invités à partager notre bonheur.':g.title?recipient+', '+(g.title==='mme'?'vous êtes invitée':'vous êtes invité')+' à partager notre bonheur.':firstname+', cette invitation est pour vous.';$('#guest-first').textContent=personalName+'.';if(g.title||g.partnerName)$('#guest-first').classList.add('full-recipient');$('#guest-message').textContent=eventData.message;$('#pass-name').textContent=recipient;
  $('#event-date').textContent=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Kinshasa'}).format(new Date(eventData.date))+' · heure de Kinshasa';
  $('#event-place').textContent=eventData.venue;$('#event-address').textContent=eventData.address||'';$('#event-city').textContent=eventData.city||'';$('#event-reference').textContent=eventData.reference||'';const dress=(eventData.dress||'').trim();$('#event-dress').textContent=dress&&!/^(à confirmer|à préciser|à venir)$/i.test(dress)?'Tenue : '+dress:'';
  if(eventData.addressNote){$('#event-note').textContent=eventData.addressNote;$('#event-note-details').hidden=false}
  try{const map=new URL(eventData.mapUrl);if(map.protocol==='https:'){$('#event-map').href=map.href;$('#event-map').hidden=false}}catch{}
  $('#rsvp-prompt').hidden=!!g.arrivedAt;$('#rsvp-status').textContent=statusText(g.rsvp);
  const placed=g.table&&g.seat;$('#place-values').hidden=!placed;$('#table-name').textContent=placed?g.table:'';$('#seat-number').textContent=placed?String(g.seat).padStart(2,'0'):'';$('#seat-label').textContent=g.partnerName?'SIÈGE DE LA PREMIÈRE PERSONNE':'SIÈGE';$('#seat-message').textContent=placed?(g.partnerName?'Ce siège est celui de la première personne. Notre équipe vous guidera pour la seconde.':'Nous serons heureux de vous accueillir à cette place.'):'Retrouvez ici le plan de la salle.';$('#plan-label').textContent=placed?g.table+' · SIÈGE '+String(g.seat).padStart(2,'0'):'';
  document.dispatchEvent(new CustomEvent('wedding:guest',{detail:g}));
  $('#invitation').hidden=false;$('#open-envelope').disabled=false;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)openInvitation(true);
  try{const pass=await api('/api/pass');$('#qr').src=pass.image;$('#download-pass').href=pass.image}catch{$('#download-pass').textContent='Pass indisponible pour le moment.';$('#download-pass').removeAttribute('href')}
  try{const plan=await api('/api/floorplan'),map=$('#guest-plan');plan.tables.forEach(t=>{const el=document.createElement('span');el.className='floor-table '+(t.shape==='rectangle'?'rectangle ':'')+(t.name===plan.myTable?'mine':'');el.style.left=t.x+'%';el.style.top=t.y+'%';el.textContent=t.name;map.append(el)})}catch{$('#plan-label').textContent='Le plan est indisponible pour le moment.'}
 }catch{sessionStorage.removeItem('wedding-invitation');$('#opening-content').hidden=true;$('#opening-error').hidden=false}
}
initialize();
async function refreshArrival(){if(!sessionStorage.getItem('wedding-invitation'))return;try{const data=await api('/api/me'),prompt=$('#rsvp-prompt'),arrived=!!data.guest.arrivedAt,justArrived=arrived&&!prompt.hidden;prompt.hidden=arrived;document.dispatchEvent(new CustomEvent('wedding:guest',{detail:data.guest}));if(justArrived)document.dispatchEvent(new Event('wedding:arrival'))}catch{}}
setInterval(()=>{if(document.visibilityState!=='hidden')refreshArrival()},10000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshArrival()});
document.querySelectorAll('[data-rsvp]').forEach(button=>button.addEventListener('click',async()=>{const buttons=[...document.querySelectorAll('[data-rsvp]')];buttons.forEach(b=>b.disabled=true);$('#rsvp-status').textContent='Enregistrement…';try{const result=await api('/api/rsvp',{method:'PUT',body:JSON.stringify({status:button.dataset.rsvp})});$('#rsvp-status').textContent=statusText(result.status);if(result.status==='confirmed')document.dispatchEvent(new CustomEvent('wedding:confirmed'))}catch(error){$('#rsvp-status').textContent=error.message}finally{buttons.forEach(b=>b.disabled=false)}}));
$('#calendar').addEventListener('click',()=>{if(!eventData)return;const date=new Date(eventData.date),fmt=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),safe=s=>String(s).replace(/[\\;,\n]/g,' ');const location=[eventData.venue,eventData.address,eventData.city].filter(Boolean).join(' — ');const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daniel and Grace//Wedding//FR','BEGIN:VEVENT','UID:daniel-grace-wedding@example.invalid','DTSTAMP:'+fmt(new Date()),'DTSTART:'+fmt(date),'SUMMARY:Mariage de Daniel et Grace','LOCATION:'+safe(location),'DESCRIPTION:'+safe(eventData.reference||''),'END:VEVENT','END:VCALENDAR'].join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download='mariage-daniel-grace.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
