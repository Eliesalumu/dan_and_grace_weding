const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function setup(hash='',guestOverride={},options={}){
 const elements=new Map(),calls=[],stored=new Map(),frames=[];let stopped=0,availabilityLoads=0;
 const el=()=>({hidden:false,value:'',textContent:'',children:[],dataset:{},style:{},elements:{role:{value:'admin'}},classList:{toggle(){},add(){},remove(){}},addEventListener(k,fn){this[k]=fn},setAttribute(k,v){this[k]=v},querySelector(){return el()},querySelectorAll(){return []},append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},get firstChild(){return this.children[0]},focus(){this.focused=true},reset(){this.resetCalled=true},play:async()=>{},videoWidth:400,videoHeight:400,readyState:2,getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(4),width:1,height:1})})});
 const $=s=>{if(!elements.has(s))elements.set(s,el());return elements.get(s)};
 const guest={id:'guest-1',name:'Camille',table:'Jasmin',seat:3,arrivedAt:null,...guestOverride};
 const optionsConfig=options;
 const context={document:{hidden:false,querySelector:$,querySelectorAll:()=>[],createElement:el,addEventListener(){}},window:{addEventListener(){}},location:{hash,pathname:'/workspace.html',search:'',origin:'https://mariage.example'},history:{replaceState(){}},sessionStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},URLSearchParams,Date,Intl,Blob,URL,FormData:class{constructor(form){return new Map(form.testData||[['role','staff'],['password','secret']])}},confirm:()=>true,prompt:()=>null,navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++}}]})}},jsQR:()=>({data:'code-valid'}),requestAnimationFrame:fn=>frames.push(fn),setTimeout,fetch:async(url,options={})=>{calls.push({url,options});let data={};if(url==='/api/login')data={role:optionsConfig.role||'staff'};if(url==='/api/staff/guests')data=optionsConfig.guests||[];if(url==='/api/admin/visits')data={visits:optionsConfig.visits||[],siteViews:0};if(url==='/api/admin/tables'&&!options.method)data=[];if(url==='/api/admin/tables/availability'){data=optionsConfig.availability?.[Math.min(availabilityLoads,optionsConfig.availability.length-1)]||[];availabilityLoads++}if(url==='/api/admin/guests'&&optionsConfig.conflict)return {ok:false,status:409,json:async()=>({error:'Place occupée'})};if(url==='/api/admin/guests')data={token:'invitation-token',code:'CODE',guest:{id:'12345678-abcd-4abc-8abc-123456789012',name:'Jean Dupont',partnerName:'Marie Dupont',displayName:'Monsieur Jean Dupont et Madame Marie Dupont'}};if(url==='/api/staff/resolve')data=guest;if(url==='/api/staff/checkin')data={...guest,arrivedAt:'2026-12-27T18:00:00Z'};if(url==='/api/staff/seated')data={...guest,arrivedAt:'2026-12-27T18:00:00Z',seatedAt:'2026-12-27T18:05:00Z'};return {ok:true,json:async()=>data}}};
 context.DOMParser=class{parseFromString(){return {documentElement:el()}}};context.document.adoptNode=node=>node;
 const originalFetch=context.fetch;context.fetch=async(...args)=>args[0].startsWith('/plan-salle.svg')?{ok:true,text:async()=>'<svg></svg>'}:originalFetch(...args);
 vm.runInNewContext(fs.readFileSync('public/workspace.js','utf8')+'\nthis.testLoadTables=loadTableOptions;',context);
 return {elements,calls,frames,window:context.window,loadTables:context.testLoadTables,stopped:()=>stopped};
}
test('le scanner lit et confirme un pass sans BarcodeDetector',async()=>{
 const ui=setup(),plans=[];ui.window.updateProtocolPlan=(guest,open)=>plans.push({guest,open});await ui.elements.get('#scan-open').click();assert.equal(ui.elements.get('#scanner').hidden,false);
 ui.frames[0](200);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ui.stopped(),1);assert.equal(ui.elements.get('#scanner').hidden,true);
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/resolve').options.body).token,'code-valid');
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/checkin').options.body).id,'guest-1');
 assert.equal(plans[0].open,true);assert.equal(plans[0].guest.table,'Jasmin');
 assert.equal(ui.elements.get('#arrival-name').textContent,'Camille');assert.equal(ui.elements.get('#arrival-table').textContent,'Jasmin');assert.equal(ui.elements.get('#arrival-seat').textContent,'3');
 await ui.elements.get('#arrival-seated').click();assert.equal(ui.elements.get('#arrival-title').textContent,'Invité installé');
});
test('un QR ouvert par l’appareil photo attend la connexion du contrôleur',async()=>{
 const ui=setup('#pass=pass123');assert.equal(ui.elements.get('#login-pass-hint').hidden,false);assert.equal(ui.elements.get('#login').elements.role.value,'staff');
 assert.equal(ui.calls.length,0);const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/resolve').options.body).token,'pass123');
 assert.ok(ui.calls.some(x=>x.url==='/api/staff/checkin'));
});
test('un nouveau scan montre l’arrivée déjà enregistrée sans la compter une deuxième fois',async()=>{
 const ui=setup('#pass=pass123',{arrivedAt:'2026-12-27T18:00:00Z',seatedAt:null});const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(ui.elements.get('#arrival-title').textContent,'Arrivée déjà enregistrée');assert.equal(ui.elements.get('#arrival-seat').textContent,'3');
 assert.equal(ui.calls.filter(x=>x.url==='/api/staff/checkin').length,0);
});
test('le protocole peut annuler une arrivée depuis le résultat du scan',async()=>{
 const ui=setup('#pass=pass123',{arrivedAt:'2026-12-27T18:00:00Z',seatedAt:'2026-12-27T18:05:00Z'});const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(ui.elements.get('#arrival-undo').hidden,false);await ui.elements.get('#arrival-undo').click();
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/undo-checkin').options.body).id,'guest-1');
 assert.equal(ui.elements.get('#arrival-title').textContent,'Arrivée annulée');assert.equal(ui.elements.get('#arrival-undo').hidden,true);assert.equal(ui.elements.get('#arrival-seated').hidden,true);
});
test('la création de table fonctionne après la fin de l’événement de soumission',async()=>{
 const ui=setup(),form=ui.elements.get('#table-form');const event={preventDefault(){},currentTarget:form};
 const done=form.submit(event);event.currentTarget=null;await done;
 assert.equal(form.resetCalled,true);assert.equal(ui.elements.get('#plan-message').textContent,'Table ajoutée.');
 assert.ok(ui.calls.some(x=>x.url==='/api/admin/tables'&&x.options.method==='POST'));
});
test('la création d’un invité conserve son formulaire après la réponse du serveur',async()=>{
 const ui=setup(),form=ui.elements.get('#create-form');form.testData=[['invitationType','individual'],['title','mr'],['name','Jean Dupont'],['table','__none__']];const event={preventDefault(){},currentTarget:form};
 const done=form.submit(event);event.currentTarget=null;await done;
 assert.equal(form.resetCalled,true);assert.equal(ui.elements.get('#created').hidden,false);
 assert.match(ui.elements.get('#created-link').value,/invitation-token/);
 assert.equal(ui.elements.get('#create-message').textContent,'');
});
test('l’administration crée un couple et présente son lien sous les deux noms',async()=>{
 const ui=setup(),type=ui.elements.get('#invitation-type');type.value='couple';type.change();
 assert.equal(ui.elements.get('#partner-fields').hidden,false);assert.equal(ui.elements.get('#partner-name').required,true);
 const form=ui.elements.get('#create-form');form.testData=[['invitationType','couple'],['title','mr'],['name','Jean Dupont'],['partnerTitle','mme'],['partnerName','Marie Dupont'],['table','__none__']];
 await form.submit({preventDefault(){},currentTarget:form});
 const request=JSON.parse(ui.calls.find(x=>x.url==='/api/admin/guests').options.body);assert.equal(request.partnerName,'Marie Dupont');
 assert.match(ui.elements.get('#created-name-link').textContent,/Monsieur Jean Dupont et Madame Marie Dupont/);
 assert.match(ui.elements.get('#created-link').value,/\/i\/jean-dupont-et-marie-dupont-12345678abcd#invitation-token/);
});


test('une place prise entre-temps recharge les options sans perdre le formulaire',async()=>{
 const first=[{name:'Jasmin',capacity:2,availableSeats:[1,2]}],second=[{name:'Jasmin',capacity:2,availableSeats:[2]}];
 const ui=setup('',{},{conflict:true,availability:[first,second]});await ui.loadTables();
 const form=ui.elements.get('#create-form');form.testData=[['invitationType','individual'],['title','mme'],['name','Anne'],['table','table:Jasmin'],['seat','1']];
 ui.elements.get('#create-table').value='table:Jasmin';ui.elements.get('#create-seat').value='1';
 await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(form.resetCalled,undefined);assert.match(ui.elements.get('#create-message').textContent,/vient d’être attribué/);
 assert.equal(ui.elements.get('#create-seat').value,'');assert.equal(ui.calls.filter(call=>call.url==='/api/admin/tables/availability').length,2);
 const sent=JSON.parse(ui.calls.find(call=>call.url==='/api/admin/guests').options.body);assert.equal(sent.table,'Jasmin');assert.equal(sent.seat,'1');
});

test('un champ manquant affiche une indication claire avant envoi',async()=>{
 const ui=setup(),form=ui.elements.get('#create-form');form.testData=[['invitationType','individual'],['title',''],['name','Anne'],['table','__none__']];
 await form.submit({preventDefault(){},currentTarget:form});
 assert.match(ui.elements.get('#create-message').textContent,/civilité/);assert.equal(ui.calls.some(call=>call.url==='/api/admin/guests'),false);
});

test('une session mémorisée est restaurée automatiquement au chargement',()=>{const source=fs.readFileSync('public/workspace.js','utf8');assert.match(source,/api\('\/api\/session'\)/);assert.match(source,/window\.addEventListener\('load'/);assert.match(source,/await openWorkspace/)})
test('la déconnexion reste visible pour le protocole et ferme sa session',async()=>{const ui=setup(),form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});assert.equal(ui.elements.get('#session-control').hidden,false);assert.equal(ui.elements.get('#session-role').textContent,'Protocole');await ui.elements.get('#logout').click();assert.ok(ui.calls.some(call=>call.url==='/api/logout'&&call.options.method==='POST'));assert.equal(ui.elements.get('#session-control').hidden,true);assert.equal(ui.elements.get('#app-view').hidden,true);assert.equal(ui.elements.get('#login-view').hidden,false)})
test('le raccourci affiche seulement les invitations WhatsApp repérées',async()=>{
 const ui=setup('',{},{role:'admin',guests:[{id:'1',name:'Daniel KAWAYA',rsvp:'pending',highlightWhatsapp:true},{id:'2',name:'Autre invité',rsvp:'pending',highlightWhatsapp:false}]});
 ui.elements.get('#guest-filter').value='all';const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(ui.elements.get('#guest-rows').children.length,2);assert.equal(ui.elements.get('#whatsapp-guest-count').textContent,'(1)');
 ui.elements.get('#search').value='recherche précédente';ui.elements.get('#show-whatsapp-guests').click();
 assert.equal(ui.elements.get('#search').value,'');assert.equal(ui.elements.get('#guest-filter').value,'highlighted');assert.equal(ui.elements.get('#guest-rows').children.length,1);assert.equal(ui.elements.get('#guest-rows').children[0].firstChild.textContent,'Daniel KAWAYA');
 ui.elements.get('#show-whatsapp-guests').click();assert.equal(ui.elements.get('#guest-rows').children.length,2);
});
test('les chiffres des réponses et consultations filtrent les invitations correspondantes',async()=>{
 const ui=setup('',{},{role:'admin',guests:[{id:'1',name:'Aline',rsvp:'confirmed',partnerName:'Jean'},{id:'2',name:'Benoît',rsvp:'pending'},{id:'3',name:'Claire',rsvp:'declined'},{id:'4',name:'Révoqué',rsvp:'confirmed',revoked:true}],visits:[{guest_id:'1',views:2,opens:1,last_view:'2026-12-27T18:00:00Z'},{guest_id:'2',views:1,opens:0,last_view:'2026-12-27T18:00:00Z'}]});
 const form=ui.elements.get('#login');ui.elements.get('#guest-filter').value='all';await form.submit({preventDefault(){},currentTarget:form});
 const invitations=ui.elements.get('#invitation-overview').children,responses=ui.elements.get('#response-overview').children,visits=ui.elements.get('#visit-overview').children;
 assert.equal(ui.elements.get('#stats').hidden,true);assert.deepEqual(invitations.map(card=>card.children[0].textContent),['3','2','1','3']);assert.deepEqual(invitations.map(card=>card.children[2].textContent),['4 personnes au total','2 personnes','2 personnes','4 personnes à placer']);
 assert.deepEqual(responses.map(card=>card.children[0].textContent),['1','1','1']);assert.deepEqual(visits.map(card=>card.children[0].textContent),['2','1','1']);
 assert.deepEqual(responses.map(card=>card.children[2].textContent),['2 personnes au total','1 personne au total','1 personne au total']);
 invitations[2].click();assert.equal(ui.elements.get('#guest-filter').value,'couple');assert.equal(ui.elements.get('#guest-rows').children.length,1);
 visits[1].click();assert.equal(ui.elements.get('#guest-filter').value,'opened');assert.equal(ui.elements.get('#guest-rows').children.length,1);assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Aline · 2 personnes');
 ui.elements.get('#visit-overview').children[1].click();assert.equal(ui.elements.get('#guest-filter').value,'all');
});
test('l’administration identifie et filtre les invitations actives sans table',async()=>{
 const ui=setup('',{},{role:'admin',guests:[{id:'1',name:'Aline',partnerName:'Jean',guestCount:2,rsvp:'confirmed',table:null},{id:'2',name:'Benoît',rsvp:'pending',table:'RDC',seat:1},{id:'3',name:'Claire',rsvp:'pending',table:null},{id:'4',name:'Révoqué',revoked:true,rsvp:'pending',table:null}]});
 const form=ui.elements.get('#login');ui.elements.get('#guest-filter').value='all';await form.submit({preventDefault(){},currentTarget:form});
 let card=ui.elements.get('#invitation-overview').children[3];assert.equal(card.children[0].textContent,'2');assert.equal(card.children[2].textContent,'3 personnes à placer');
 assert.equal(ui.elements.get('#guest-rows').children[0].children[2].children[0].textContent,'Sans table');assert.equal(ui.elements.get('#guest-rows').children[0].children[2].children[0].className,'guest-unassigned');
 card.click();assert.equal(ui.elements.get('#guest-filter').value,'unassigned');assert.equal(ui.elements.get('#guest-rows').children.length,2);assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Aline · 2 personnes');
 ui.elements.get('#search').value='claire';ui.elements.get('#search').input();assert.equal(ui.elements.get('#guest-rows').children.length,1);assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Claire');
 card=ui.elements.get('#invitation-overview').children[3];card.click();assert.equal(ui.elements.get('#guest-filter').value,'all');assert.equal(ui.elements.get('#guest-rows').children.length,4);
});
test('le filtre par table se combine avec la recherche et les réponses',async()=>{
 const ui=setup('',{},{role:'admin',guests:[{id:'1',name:'Alice',rsvp:'confirmed',table:'RDC',seat:4},{id:'2',name:'Bruno',rsvp:'pending',table:'France',seat:2},{id:'3',name:'Carine',rsvp:'confirmed',table:'rdc',seat:1},{id:'4',name:'Diane',rsvp:'pending',table:null}]});
 const form=ui.elements.get('#login');ui.elements.get('#guest-filter').value='all';await form.submit({preventDefault(){},currentTarget:form});
 const table=ui.elements.get('#guest-table-filter');assert.deepEqual(table.children.map(option=>option.textContent),['Toutes les tables','France','RDC']);
 table.value='rdc';table.change();assert.deepEqual(ui.elements.get('#guest-rows').children.map(row=>row.children[0].textContent),['Carine','Alice']);
 ui.elements.get('#search').value='alice';ui.elements.get('#search').input();assert.equal(ui.elements.get('#guest-rows').children.length,1);assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Alice');
 ui.elements.get('#search').value='';ui.elements.get('#guest-filter').value='pending';ui.elements.get('#guest-filter').change();assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Aucun invité trouvé.');
 ui.elements.get('#invitation-overview').children[3].click();assert.equal(table.value,'');assert.equal(ui.elements.get('#guest-filter').value,'unassigned');assert.equal(ui.elements.get('#guest-rows').children[0].children[0].textContent,'Diane');
});
test('le protocole consulte la fiche avant de confirmer une arrivée',async()=>{
 const ui=setup('',{},{guests:[{id:'guest-1',name:'Camille',partnerName:'Alex',partnerSeat:4,table:'Jasmin',seat:3,rsvp:'confirmed'}]}),plans=[];ui.window.updateProtocolPlan=(guest,open)=>plans.push({guest,open});
 ui.elements.get('#guest-filter').value='all';const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 const actions=ui.elements.get('#guest-rows').children[0].children[4];assert.equal(actions.children.length,1);assert.equal(actions.children[0].textContent,'Voir la fiche');actions.children[0].click();
 assert.equal(ui.elements.get('#arrival-title').textContent,'Fiche de l’invité');assert.equal(plans[0].open,true);assert.equal(ui.elements.get('#arrival-table').textContent,'Jasmin');assert.equal(ui.elements.get('#arrival-seat').textContent,'3 & 4');assert.equal(ui.elements.get('#arrival-confirm').hidden,false);assert.equal(ui.elements.get('#arrival-seated').hidden,true);assert.equal(ui.elements.get('#arrival-undo').hidden,true);assert.equal(ui.calls.some(call=>call.url==='/api/staff/checkin'),false);
 await ui.elements.get('#arrival-confirm').click();assert.equal(ui.calls.filter(call=>call.url==='/api/staff/checkin').length,1);assert.equal(ui.elements.get('#arrival-confirm').hidden,true);assert.equal(ui.elements.get('#arrival-seated').hidden,false);
});
test('une invitation révoquée reste consultable sans action d’arrivée',async()=>{
 const ui=setup('',{},{guests:[{id:'1',name:'Léa',revoked:true,rsvp:'pending'}]});ui.elements.get('#guest-filter').value='all';const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 ui.elements.get('#guest-rows').children[0].children[4].children[0].click();assert.match(ui.elements.get('#arrival-status').textContent,/révoquée/);assert.equal(ui.elements.get('#arrival-confirm').hidden,true);assert.equal(ui.elements.get('#arrival-seated').hidden,true);assert.equal(ui.elements.get('#arrival-undo').hidden,true);
});
