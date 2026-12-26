const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('le contact commercial précise le service et reste accessible sur mobile',()=>{const html=fs.readFileSync('public/invitation.html','utf8');const css=fs.readFileSync('public/invitation-compact.css','utf8');assert.match(html,/wa\.me\/243836269663/);assert.match(html,/class="whatsapp-contact"/);assert.match(html,/VOTRE ÉVÉNEMENT MÉRITE L’EXCEPTION/);assert.match(html,/Confiez-nous vos invitations/);assert.doesNotMatch(html,/Créez votre invitation/);const link=html.match(/href="(https:\/\/wa\.me\/243836269663\?[^"]+)"/)[1],message=new URL(link).searchParams.get('text');assert.match(message,/vous confier la création/);assert.match(message,/mon propre événement/);assert.match(css,/\.whatsapp-contact\{width:min\(214px,calc\(100vw - 24px\)\)/);assert.match(css,/\.whatsapp-contact-copy\{display:grid;min-width:0;max-width:none;gap:3px;text-align:center/);assert.match(html,/Tous droits réservés/)});
test('le lien personnel ouvre directement la carte et enregistre la réponse',async()=>{
 const elements=new Map();
 function element(){return {hidden:false,disabled:false,textContent:'',style:{},dataset:{},children:[],classList:{add(){},remove(){}},addEventListener(type,fn){this[type]=fn},append(child){this.children.push(child)},replaceChildren(...children){this.children=children},removeAttribute(){}}}
 const ids=['rsvp-prompt','opening','opening-greeting','opening-content','opening-error','open-envelope','skip','invitation','guest-first','guest-message','pass-name','program-date','church-time','church-place','church-address','church-city','church-reference','church-map','evening-time','evening-program-place','event-date','event-place','event-address','event-city','event-reference','event-note','event-note-details','event-map','event-dress','event-gift','rsvp-status','place-values','table-name','seat-label','seat-number','seat-message','plan-label','qr','download-pass','guest-plan','calendar'];
 ids.forEach(id=>elements.set('#'+id,element()));
 elements.get('#open-envelope').disabled=true;elements.get('#invitation').hidden=true;elements.get('#event-note-details').hidden=true;
 const yes=element(),no=element();yes.dataset.rsvp='confirmed';no.dataset.rsvp='declined';
 const store=new Map();
 const guest={name:'Camille Exemple',rsvp:'pending',table:'Jasmin',seat:3};
 const calls=[];let pollArrival;
 const context={document:{body:element(),addEventListener(){},querySelector:s=>elements.get(s),querySelectorAll:s=>s==='[data-rsvp]'?[yes,no]:[],createElement:()=>element(),importNode:node=>node,dispatchEvent(){}},DOMParser:class{parseFromString(){return {documentElement:{querySelectorAll:()=>[]}}}},CustomEvent:class{},Event:class{},location:{hash:'#invitation=secret-test',pathname:'/invitation.html'},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},matchMedia:()=>({matches:false}),setInterval:fn=>{pollArrival=fn},setTimeout:fn=>fn(),Intl,Date,URL,Blob,encodeURIComponent,decodeURIComponent,
 fetch:async(url,opts)=>{calls.push([url,opts]);let data;if(url.startsWith('/plan-salle.svg'))return {ok:true,text:async()=>'<svg />'};if(url==='/api/me')data={guest,event:{date:'2026-12-27T20:00:00+01:00',eveningEnd:'Jusqu’à l’aube',venue:'ASTROUT PLACE',address:'N° 172, avenue de l’École, quartier Kinsuka Pêcheur',city:'Commune de Ngaliema, Kinshasa',reference:'Station Brikin, en face de l’église Logos Rhema',addressNote:'',mapUrl:'https://www.google.com/maps/search/?api=1&query=Astrout%20Place',churchStart:'2026-12-27T08:30:00+01:00',churchEnd:'2026-12-27T11:30:00+01:00',churchVenue:'Église Cité-Béthel/Mazal',churchAddress:'27, avenue Eyale, quartier C.P.A. Mushie',churchCity:'Commune de Mont-Ngafula, Kinshasa',churchReference:'Route de Pompage-Mbudi, arrêt Cité-Béthel',churchMapUrl:'https://www.google.com/maps/search/?api=1&query=Cite-Bethel',dress:'Chic noir',gift:'En espèces',message:'Bienvenue !'}};else if(url==='/api/pass')data={image:'data:image/png;base64,test'};else if(url==='/api/floorplan')data={tables:[{name:'Jasmin',x:50,y:40,shape:'round'}],myTable:'Jasmin'};else if(url==='/api/rsvp'){if(JSON.parse(opts.body).status==='declined')return {ok:false,json:async()=>({error:'Enregistrement indisponible.'})};data={status:'confirmed'}}return {ok:true,json:async()=>data}}};
 vm.runInNewContext(fs.readFileSync('public/invitation.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(store.get('wedding-invitation'),'secret-test');
 assert.equal(elements.get('#guest-first').textContent,'Camille.');
 assert.equal(elements.get('#table-name').textContent,'Jasmin');
 assert.equal(elements.get('#event-date').textContent,'20h00 · Jusqu’à l’aube');assert.match(elements.get('#program-date').textContent,/27 décembre 2026/);assert.equal(elements.get('#church-time').textContent,'08h30 — 11h30');assert.match(elements.get('#church-place').textContent,/Cité-Béthel/);
 assert.equal(elements.get('#event-address').textContent,'N° 172, avenue de l’École, quartier Kinsuka Pêcheur');
 assert.match(elements.get('#event-map').href,/google\.com/);
 assert.equal(elements.get('#event-note-details').hidden,true);
 assert.equal(elements.get('#event-dress').textContent,'Chic noir');assert.equal(elements.get('#event-gift').textContent,'En espèces');assert.match(elements.get('#church-map').href,/google\.com/);
 assert.equal(elements.get('#place-values').hidden,false);
 assert.equal(elements.get('#open-envelope').disabled,false);
 assert.equal(elements.get('#invitation').hidden,false);
 assert.equal(elements.get('#guest-plan').children.length,1);
 elements.get('#open-envelope').pointerdown();elements.get('#open-envelope').checked=true;elements.get('#open-envelope').change();
 assert.equal(elements.get('#opening').hidden,true);
 await yes.click();
 assert.match(elements.get('#rsvp-status').textContent,/confirmée/);
 assert.equal(JSON.parse(calls.find(x=>x[0]==='/api/rsvp')[1].body).status,'confirmed');
 await no.click();
 assert.equal(elements.get('#rsvp-status').textContent,'Enregistrement indisponible.');
 assert.equal(yes.disabled,false);assert.equal(no.disabled,false);
 assert.equal(elements.get('#rsvp-prompt').hidden,false);guest.arrivedAt='2026-12-27T18:00:00Z';pollArrival();await new Promise(resolve=>setImmediate(resolve));assert.equal(elements.get('#rsvp-prompt').hidden,true);
});

test('une invitation commune accueille les deux personnes et décrit le siège attribué',async()=>{
 const elements=new Map();function el(){return {hidden:false,disabled:false,textContent:'',style:{},dataset:{},children:[],classList:{add(){},remove(){}},addEventListener(type,fn){this[type]=fn},append(child){this.children.push(child)},removeAttribute(){}}}
 const ids=['rsvp-prompt','opening','opening-greeting','opening-content','opening-error','open-envelope','skip','invitation','guest-first','guest-message','pass-name','program-date','church-time','church-place','church-address','church-city','church-reference','church-map','evening-time','evening-program-place','event-date','event-place','event-address','event-city','event-reference','event-note','event-note-details','event-map','event-dress','event-gift','rsvp-status','place-values','table-name','seat-label','seat-number','seat-message','plan-label','qr','download-pass','guest-plan','calendar'];ids.forEach(id=>elements.set('#'+id,el()));
 elements.set('[data-rsvp=confirmed]',el());elements.set('[data-rsvp=declined]',el());
 const store=new Map(),guest={name:'Jean Dupont',title:'mr',partnerName:'Marie Dupont',partnerTitle:'mme',partnerSeat:6,displayName:'Monsieur Jean Dupont et Madame Marie Dupont',rsvp:'pending',table:'Jasmin',seat:5};
 const context={document:{body:el(),addEventListener(){},querySelector:s=>elements.get(s),querySelectorAll:()=>[],createElement:el,dispatchEvent(){}},Event:class{},CustomEvent:class{},location:{hash:'#abcdefghijklmnopqrstuvwxyzABCDEF',pathname:'/i/short-id'},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},matchMedia:()=>({matches:false}),setInterval(){},setTimeout:fn=>fn(),Intl,Date,URL,Blob,encodeURIComponent,decodeURIComponent,fetch:async url=>({ok:true,json:async()=>url==='/api/me'?{guest,event:{date:'2026-12-27T19:00:00+01:00',venue:'Astrout Place',message:'Bienvenue'}}:url==='/api/pass'?{image:'data:image/png;base64,test'}:{tables:[]}})};
 vm.runInNewContext(fs.readFileSync('public/invitation.js','utf8'),context);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(store.get('wedding-invitation'),'abcdefghijklmnopqrstuvwxyzABCDEF');
 assert.match(elements.get('#opening-greeting').textContent,/Monsieur Jean Dupont et Madame Marie Dupont, vous êtes invités/);
 assert.equal(elements.get('#pass-name').textContent,guest.displayName);assert.match(elements.get('#seat-label').textContent,/SIÈGES DU COUPLE/);
 assert.equal(elements.get('[data-rsvp=declined]').textContent,'Nous ne pourrons pas venir');
 assert.equal(elements.get('#seat-number').textContent,'05 & 06');assert.match(elements.get('#seat-message').textContent,/Jean Dupont : siège 5.*Marie Dupont : siège 6/);
});
