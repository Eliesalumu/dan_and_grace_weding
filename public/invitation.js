const $=s=>document.querySelector(s);
if(location.hash.startsWith('#invitation=')||(/^\/i\//.test(location.pathname)&&/^#[A-Za-z0-9_-]{32}$/.test(location.hash))){
 try{sessionStorage.setItem('wedding-invitation',location.hash.startsWith('#invitation=')?decodeURIComponent(location.hash.slice(12)):location.hash.slice(1))}catch{}
 history.replaceState(null,'',location.pathname);
}
const api=async(url,options={})=>{const token=sessionStorage.getItem('wedding-invitation');const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||''),...(options.headers||{})}});const data=await response.json();if(!response.ok)throw Error(data.error||'Une erreur est survenue.');return data};
let eventData,experienceWasOpen=false;
const trackVisit=kind=>api('/api/visit',{method:'POST',body:JSON.stringify({kind})}).catch(()=>{});
let openingStarted=false;
let doorSoundPrimed=false;
function playDoorSound(){
 try{const sound=$('#door-sound');sound.loop=false;sound.currentTime=0;sound.muted=false;sound.volume=.55;if(sound.paused){const playback=sound.play();if(playback&&typeof playback.catch==='function')playback.catch(()=>{})}}catch{}
}
function openInvitation(immediate=false){
 if(openingStarted)return;openingStarted=true;trackVisit('open');
 const opening=$('#opening');opening.classList.add('opened');$('#open-envelope').disabled=true;
 const finish=()=>{try{const sound=$('#door-sound');sound.loop=false;sound.muted=false;sound.pause();sound.currentTime=0;doorSoundPrimed=false}catch{}opening.hidden=true;$('#invitation').inert=false;document.body.classList.remove('opening-active');document.body.classList.add('invitation-revealed')};
 if(immediate)finish();else setTimeout(finish,2400);
}
document.body.classList.add('opening-active');$('#invitation').inert=true;
const opener=$('#open-envelope');
let slideAudioContext=null,switchDragging=false,lastSlideTone=-1;
function vibrate(pattern){try{if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(pattern)}catch{}}
function activateOpening(){if(openingStarted||opener.disabled)return;playDoorSound();openInvitation()}
function primeDoorSound(){if(openingStarted||opener.disabled||doorSoundPrimed)return;vibrate(12);try{const sound=$('#door-sound');sound.loop=true;sound.muted=true;sound.volume=0;sound.currentTime=0;const playback=sound.play();doorSoundPrimed=true;if(playback&&typeof playback.catch==='function')playback.catch(()=>{doorSoundPrimed=false})}catch{}}
function primeSlideAudio(){try{if(typeof window==='undefined')return;const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;if(!slideAudioContext)slideAudioContext=new AudioContext();if(slideAudioContext.state==='suspended')slideAudioContext.resume()}catch{}}
function playSlideTone(event){if(!switchDragging||!slideAudioContext||openingStarted||opener.disabled)return;const point=event.touches&&event.touches[0]?event.touches[0]:event;if(typeof point.clientX!=='number')return;const rect=opener.getBoundingClientRect(),progress=Math.max(0,Math.min(1,(point.clientX-rect.left)/rect.width)),step=Math.min(7,Math.floor(progress*8));if(step===lastSlideTone)return;lastSlideTone=step;try{const now=slideAudioContext.currentTime,oscillator=slideAudioContext.createOscillator(),gain=slideAudioContext.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(480+step*65,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.028,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+.1);oscillator.connect(gain);gain.connect(slideAudioContext.destination);oscillator.start(now);oscillator.stop(now+.11)}catch{}}
function startSwitchInteraction(){if(openingStarted||opener.disabled)return;switchDragging=true;lastSlideTone=-1;primeSlideAudio();primeDoorSound()}
function stopSwitchInteraction(){switchDragging=false;lastSlideTone=-1}
function cancelPrimedSound(){if(openingStarted)return;stopSwitchInteraction();vibrate(0);try{const sound=$('#door-sound');sound.loop=false;sound.muted=false;sound.pause();sound.currentTime=0;doorSoundPrimed=false}catch{}}
function completeSwitch(){if(openingStarted||opener.disabled||!opener.checked)return;stopSwitchInteraction();vibrate([20,25,50]);activateOpening()}
opener.addEventListener('pointerdown',startSwitchInteraction);
opener.addEventListener('touchstart',startSwitchInteraction,{passive:true});
opener.addEventListener('mousedown',startSwitchInteraction);
opener.addEventListener('pointermove',playSlideTone);
opener.addEventListener('touchmove',playSlideTone,{passive:true});
opener.addEventListener('mousemove',playSlideTone);
opener.addEventListener('pointerup',stopSwitchInteraction);
opener.addEventListener('touchend',stopSwitchInteraction);
opener.addEventListener('mouseup',stopSwitchInteraction);
opener.addEventListener('change',()=>{if(opener.checked)completeSwitch();else cancelPrimedSound()});
opener.addEventListener('click',()=>{if(opener.checked)completeSwitch();else cancelPrimedSound()});
opener.addEventListener('pointercancel',cancelPrimedSound);
opener.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();opener.checked=true;completeSwitch()}});
const statusText=status=>({pending:'Votre réponse est en attente.',confirmed:'Votre présence est confirmée. Nous avons hâte de vous retrouver !',declined:'Votre réponse a bien été enregistrée.'}[status]);
async function initialize(){
 try{
  const data=await api('/api/me'),g=data.guest;eventData=data.event;experienceWasOpen=!!g.experienceOpen;trackVisit('view');
  const firstname=g.name.trim().split(' ')[0],recipient=g.displayName||g.name,personalName=(g.title||g.partnerName)?recipient:firstname;$('#opening-greeting').textContent=g.partnerName?recipient+', vous êtes invités à partager notre bonheur.':g.title?recipient+', '+(g.title==='mme'?'vous êtes invitée':'vous êtes invité')+' à partager notre bonheur.':firstname+', cette invitation est pour vous.';$('#guest-first').textContent=personalName+'.';if(g.title||g.partnerName)$('#guest-first').classList.add('full-recipient');$('#guest-message').textContent=eventData.message;$('#pass-name').textContent=recipient;
  const day=value=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Kinshasa'}).format(new Date(value)):'',time=value=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Africa/Kinshasa'}).format(new Date(value)).replace(':','h'):'';
  $('#program-date').textContent=day(eventData.date);$('#church-time').textContent=[time(eventData.churchStart),time(eventData.churchEnd)].filter(Boolean).join(' — ');$('#church-place').textContent=eventData.churchVenue||'';$('#church-address').textContent=eventData.churchAddress||'';$('#church-city').textContent=eventData.churchCity||'';$('#church-reference').textContent=eventData.churchReference||'';$('#evening-time').textContent=[time(eventData.date),eventData.eveningEnd].filter(Boolean).join(' — ');$('#evening-program-place').textContent=eventData.venue||'';
  $('#event-date').textContent=[time(eventData.date),eventData.eveningEnd].filter(Boolean).join(' · ');
  $('#event-place').textContent=eventData.venue;$('#event-address').textContent=eventData.address||'';$('#event-city').textContent=eventData.city||'';$('#event-reference').textContent=eventData.reference||'';const dress=(eventData.dress||'').trim();$('#event-dress').textContent=dress&&!/^(à confirmer|à préciser|à venir)$/i.test(dress)?dress:'';$('#event-gift').textContent=eventData.gift||'';
  if(eventData.addressNote){$('#event-note').textContent=eventData.addressNote;$('#event-note-details').hidden=false}
  try{const map=new URL(eventData.mapUrl);if(map.protocol==='https:'){$('#event-map').href=map.href;$('#event-map').hidden=false}}catch{}
  try{const map=new URL(eventData.churchMapUrl);if(map.protocol==='https:'){$('#church-map').href=map.href;$('#church-map').hidden=false}}catch{}
  $('#rsvp-prompt').hidden=!!(g.arrivedAt||g.experienceOpen);$('#rsvp-status').textContent=statusText(g.rsvp);if(g.partnerName)document.querySelector('[data-rsvp=declined]').textContent='Nous ne pourrons pas venir'
  const placed=g.table&&g.seat,seatText=g.partnerName&&g.partnerSeat?String(g.seat).padStart(2,'0')+' & '+String(g.partnerSeat).padStart(2,'0'):String(g.seat||'').padStart(2,'0');$('#place-values').hidden=!placed;$('#table-name').textContent=placed?g.table:'';$('#seat-number').textContent=placed?seatText:'';$('#seat-label').textContent=g.partnerName?'SIÈGES DU COUPLE':'SIÈGE';$('#seat-message').textContent=placed?(g.partnerName&&g.partnerSeat?g.name+' : siège '+g.seat+' · '+g.partnerName+' : siège '+g.partnerSeat+'.':g.partnerName?'Le deuxième siège reste à confirmer auprès de notre équipe.':'Nous serons heureux de vous accueillir à cette place.'):'Retrouvez ici le plan de la salle.';$('#plan-label').textContent=placed?g.table+' · '+(g.partnerName&&g.partnerSeat?'SIÈGES '+String(g.seat).padStart(2,'0')+' & '+String(g.partnerSeat).padStart(2,'0'):'SIÈGE '+String(g.seat).padStart(2,'0')):'';
  document.dispatchEvent(new CustomEvent('wedding:guest',{detail:g}));
  $('#invitation').hidden=false;$('#open-envelope').disabled=false;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)openInvitation(true);
  try{const pass=await api('/api/pass');$('#qr').src=pass.image;$('#download-pass').addEventListener('click',async event=>{event.preventDefault();const link=event.currentTarget;link.textContent='Préparation du pass…';try{const response=await fetch('/api/pass.pdf',{headers:{Authorization:'Bearer '+(sessionStorage.getItem('wedding-invitation')||'')}});if(!response.ok)throw Error();const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='pass-daniel-grace.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{link.textContent='Téléchargement impossible, réessayer';return}link.textContent='TÉLÉCHARGER MON PASS PDF ↓'})}catch{$('#download-pass').textContent='Pass indisponible pour le moment.';$('#download-pass').removeAttribute('href')}
  try{const plan=await api('/api/floorplan'),map=$('#guest-plan');plan.tables.forEach(t=>{const el=document.createElement('span');el.className='floor-table '+(t.shape==='rectangle'?'rectangle ':'')+(t.name===plan.myTable?'mine':'');el.style.left=t.x+'%';el.style.top=t.y+'%';el.textContent=t.name;map.append(el)})}catch{$('#plan-label').textContent='Le plan est indisponible pour le moment.'}
 }catch{sessionStorage.removeItem('wedding-invitation');$('#opening-content').hidden=true;$('#opening-error').hidden=false}
}
initialize();
async function refreshArrival(){if(!sessionStorage.getItem('wedding-invitation'))return;try{const data=await api('/api/me'),prompt=$('#rsvp-prompt'),arrived=!!(data.guest.arrivedAt||data.guest.experienceOpen),justArrived=arrived&&!prompt.hidden,experienceClosed=experienceWasOpen&&!data.guest.experienceOpen;experienceWasOpen=!!data.guest.experienceOpen;prompt.hidden=arrived;document.dispatchEvent(new CustomEvent('wedding:guest',{detail:data.guest}));if(justArrived)document.dispatchEvent(new Event('wedding:arrival'));if(experienceClosed)document.dispatchEvent(new Event('wedding:experience-closed'))}catch{}}
setInterval(()=>{if(document.visibilityState!=='hidden')refreshArrival()},10000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshArrival()});
document.querySelectorAll('[data-rsvp]').forEach(button=>button.addEventListener('click',async()=>{const buttons=[...document.querySelectorAll('[data-rsvp]')];buttons.forEach(b=>b.disabled=true);$('#rsvp-status').textContent='Enregistrement…';try{const result=await api('/api/rsvp',{method:'PUT',body:JSON.stringify({status:button.dataset.rsvp})});$('#rsvp-status').textContent=statusText(result.status);if(result.status==='confirmed')document.dispatchEvent(new CustomEvent('wedding:confirmed'))}catch(error){$('#rsvp-status').textContent=error.message}finally{buttons.forEach(b=>b.disabled=false)}}));
$('#calendar').addEventListener('click',()=>{if(!eventData)return;const fmt=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),safe=s=>String(s||'').replace(/[\\;,\n]/g,' '),stamp=fmt(new Date()),entry=({uid,start,end,summary,location,description})=>['BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+stamp,'DTSTART:'+fmt(new Date(start)),...(end?['DTEND:'+fmt(new Date(end))]:[]),'SUMMARY:'+safe(summary),'LOCATION:'+safe(location),'DESCRIPTION:'+safe(description),'END:VEVENT'];const events=[];if(eventData.churchStart)events.push(...entry({uid:'benediction-daniel-grace@example.invalid',start:eventData.churchStart,end:eventData.churchEnd,summary:'Bénédiction nuptiale — Daniel et Grâce',location:[eventData.churchVenue,eventData.churchAddress,eventData.churchCity].filter(Boolean).join(' — '),description:eventData.churchReference}));events.push(...entry({uid:'soiree-daniel-grace@example.invalid',start:eventData.date,summary:'Soirée dansante — Daniel et Grâce',location:[eventData.venue,eventData.address,eventData.city].filter(Boolean).join(' — '),description:eventData.reference}));const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daniel and Grace//Wedding//FR',...events,'END:VCALENDAR'].join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download='programme-mariage-daniel-grace.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
