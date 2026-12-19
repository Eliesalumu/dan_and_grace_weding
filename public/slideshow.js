(() => {
 const slides=[...document.querySelectorAll('.slide-image')],count=document.querySelector('.slide-count'),pause=document.querySelector('.slide-pause');
 if(slides.length<2)return;
 const photos=['/dan-grace-01.webp','/dan-grace-02.webp','/dan-grace-03.webp','/dan-grace-04.webp','/dan-grace-05.webp'];
 const loaded=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const personal=!!document.body?.classList.contains('invitation-page');
 let index=0,timer,cleanup,paused=false,request=0,started=false,transitioning=false,queued=null;
 function load(i){
  if(!loaded.has(i)){
   const promise=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(photos[i]);image.onerror=()=>reject(new Error('Image indisponible'));image.src=photos[i]});
   loaded.set(i,promise);promise.catch(()=>loaded.delete(i));
  }
  return loaded.get(i);
 }
 function schedule(){clearTimeout(timer);if(!paused&&!reduced.matches&&!document.hidden&&started)timer=setTimeout(()=>show(index+1),4000)}
 function show(i){
  clearTimeout(timer);
  const next=((i%slides.length)+slides.length)%slides.length;
  if(personal&&transitioning){queued=next;return}
  const sequence=++request;
  if(started&&next===index){schedule();return}
  load(next).then(src=>{
   if(sequence!==request)return;
   clearTimeout(cleanup);
   slides.forEach(s=>s.classList.remove('leaving'));
   const changing=started&&next!==index;
   if(changing)slides[index].classList.add('leaving');
   slides[next].style.backgroundImage='url("'+src+'")';
   index=next;slides.forEach((s,n)=>s.classList.toggle('active',n===index));
   started=true;count.innerHTML=String(index+1).padStart(2,'0')+' <i>/</i> '+String(slides.length).padStart(2,'0');
   transitioning=personal&&changing;
   cleanup=setTimeout(()=>{
    const leaving=slides.filter(s=>s.classList.contains('leaving'));
    if(personal)leaving.forEach(s=>s.classList.add('slide-reset'));
    leaving.forEach(s=>s.classList.remove('leaving'));
    // Reset the covered slide immediately so a quick return can fade it in again.
    if(personal&&leaving.length){void leaving[0].offsetWidth;leaving.forEach(s=>s.classList.remove('slide-reset'))}
    transitioning=false;
    if(queued!==null){const nextQueued=queued;queued=null;show(nextQueued)}
   },950);
   load((index+1)%slides.length).catch(()=>{});
   schedule();
  }).catch(()=>{if(sequence===request)schedule()});
 }
 document.querySelector('.slide-prev').addEventListener('click',()=>show((queued??index)-1));
 document.querySelector('.slide-next').addEventListener('click',()=>show((queued??index)+1));
 pause.hidden=reduced.matches;
 pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Reprendre le diaporama':'Mettre le diaporama en pause');pause.setAttribute('aria-pressed',String(paused));schedule()});
 document.addEventListener('visibilitychange',schedule);
 if(reduced.addEventListener)reduced.addEventListener('change',()=>{pause.hidden=reduced.matches;schedule()});
 show(0);
})();
