(() => {
 const $=selector=>document.querySelector(selector);
 const details=$('#personal-details-wrapper'),heroMessage=$('#guest-message'),discover=$('.discover'),seatHeading=$('#place-panel h2 i'),seatMessage=$('#seat-message'),passMessage=$('.pass-panel > p:not(.eyebrow)'),ending=$('.inv-ending > p'),arrivalPlace=$('#arrival-place');
 const guestbook=$('#livre-dor'),arrivalWelcome=$('#arrival-welcome'),downloadPass=$('#download-pass');
 let previous=null,original;
 document.addEventListener('wedding:guest',event=>{
  const guest=event.detail;if(!guest)return;
  const arrived=!!(guest.arrivedAt||guest.experienceOpen);
  if(previous===null)original={hero:heroMessage.textContent,discover:discover.firstChild.nodeValue,seatHeading:seatHeading.textContent,seatMessage:seatMessage.textContent,passMessage:passMessage.textContent,ending:ending.innerHTML};
  // Do not close the details again if the guest opened them between refreshes.
  if(previous!==arrived){
   document.body.classList.toggle('guest-arrived',arrived);
   if(guestbook&&arrivalWelcome&&downloadPass){if(arrived)arrivalWelcome.after(guestbook);else downloadPass.after(guestbook)}
   details.open=!arrived;
   heroMessage.textContent=arrived?'Quel bonheur de vous retrouver parmi nous. Profitez pleinement de cette belle soirée.':original.hero;
   discover.firstChild.nodeValue=arrived?'VIVRE LA SOIRÉE ':original.discover;
   discover.setAttribute('href',arrived?'#arrival-welcome':'#carte');
   seatHeading.textContent=arrived?'en détail.':original.seatHeading;
   seatMessage.textContent=arrived?(guest.partnerName?'Notre équipe vous accompagne à votre table et vous aide à vous installer.':'Notre équipe vous accompagne jusqu’à votre place.'):original.seatMessage;
   passMessage.textContent=arrived?'Votre pass reste disponible ici si notre équipe en a besoin.':original.passMessage;
   ending.innerHTML=arrived?'Merci de partager<br>ce moment avec nous.':original.ending;
   previous=arrived;
  }
  const hasPlace=!!(guest.table&&guest.seat);
  if(arrived&&guest.seatedAt)seatMessage.textContent='Nous sommes heureux de vous retrouver à notre table.';
  else if(arrived)seatMessage.textContent=guest.partnerName?'Notre équipe vous accompagne à votre table et vous aide à vous installer.':'Notre équipe vous accompagne jusqu’à votre place.';
  arrivalPlace.hidden=!arrived||!hasPlace;
  if(arrived&&hasPlace)arrivalPlace.textContent='Table '+guest.table+' · Siège '+String(guest.seat).padStart(2,'0')+(guest.partnerName?' pour la première personne':'')+(guest.seatedAt?'. Profitez de la soirée.':'. Notre équipe vous accompagne.');
 });
})();
