(() => {
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 if(media.matches)return;
 if('IntersectionObserver' in window){
  // Keep the first information sections visible immediately after the invitation opens.
  const targets=document.querySelectorAll('.landing-message, .venue-section, .recovery-copy, .recovery-card, .place-panel, .pass-panel, .inv-ending');
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('motion-visible');observer.unobserve(entry.target)}}),{threshold:.08});
  targets.forEach((target,i)=>{target.classList.add('motion-reveal');target.style.setProperty('--motion-delay',(i%2)*120+'ms');observer.observe(target)});
  const book=document.querySelectorAll('.book-invitation')[0];
  if(book){
   let bookTimer=0;
   const bookObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    const measuredHeight=book.getBoundingClientRect?book.getBoundingClientRect().height:0;
    const viewportHeight=window.innerHeight||0;
    const bookThreshold=measuredHeight&&viewportHeight?Math.min(.65,Math.max(.48,viewportHeight/measuredHeight*.62)):.65;
    const ready=entry.isIntersecting&&entry.intersectionRatio>=bookThreshold;
    if(!entry.isIntersecting){if(bookTimer){clearTimeout(bookTimer);bookTimer=0}book.classList.remove('book-open');return}
    if(!ready){if(bookTimer){clearTimeout(bookTimer);bookTimer=0}return}
    if(bookTimer||book.classList.contains('book-open'))return;
    bookTimer=setTimeout(()=>{bookTimer=0;book.classList.add('book-open')},1400);
   }),{threshold:[0,.48,.55,.65,.85],rootMargin:'0px 0px -8%'});
   bookObserver.observe(book);
  }
 }else document.querySelectorAll('.book-invitation')[0]?.classList.add('book-open');
 // Decorative light is separate from content and never intercepts input.
 document.querySelectorAll('.landing-hero, .inv-hero, .opening').forEach(container=>{
  const layer=document.createElement('div');layer.className='ambient-lights';layer.setAttribute('aria-hidden','true');
  for(let i=0;i<8;i++){const mote=document.createElement('span');mote.className='light-mote';layer.append(mote)}
  for(let i=0;i<2;i++){const star=document.createElement('span');star.className='shooting-light';layer.append(star)}
  container.append(layer);
 });
 document.addEventListener('wedding:confirmed',()=>{
  if(media.matches)return;
  const target=document.querySelector('.response-section');if(!target)return;
  target.querySelectorAll('.celebration').forEach(old=>old.remove());
  const burst=document.createElement('div');burst.className='celebration';burst.setAttribute('aria-hidden','true');
  for(let i=0;i<16;i++){const fleck=document.createElement('span');fleck.style.setProperty('--x',((i*47)%260-130)+'px');fleck.style.setProperty('--y',(-45-(i*31)%150)+'px');fleck.style.setProperty('--delay',(i%5)*40+'ms');burst.append(fleck)}
  target.append(burst);setTimeout(()=>burst.remove(),2000);
 });
})();
