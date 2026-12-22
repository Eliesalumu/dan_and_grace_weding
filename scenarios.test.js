const {test,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.WEDDING_DB=':memory:';
const server=require('./server');
after(()=>server.close());

test('recette des parcours et des états d’erreur',async t=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const json=(method,data,headers={})=>({method,headers,body:JSON.stringify(data)});
 let admin,staff,first,second;
 await t.test('pages, ressources et protection de l’accès',async()=>{
  for(const route of ['/','/invitation.html','/workspace.html','/invitation.js','/motion.css','/dan-grace-01.webp']){
   assert.equal((await call(route)).status,200,route);
  }
  assert.equal((await call('/api/staff/guests')).status,401);
  assert.equal((await call('/api/admin/tables')).status,401);
  assert.equal((await call('/api/me',{headers:{Authorization:'Bearer invalide'}})).status,401);
  assert.equal((await call('/api/event',{headers:{Origin:'https://autre.example'}})).status,403);
  const event=await (await call('/api/event')).json();
  assert.equal(event.date,'2026-12-27T20:00:00+01:00');
  assert.equal(event.timeZone,'Africa/Kinshasa');
  assert.equal(event.venue,'Salle de fête ASTROUT PLACE');
  assert.match(event.address,/172/);
  assert.match(event.reference,/Logos Rhema/);
  assert.equal(event.churchStart,'2026-12-27T08:30:00+01:00');assert.equal(event.churchEnd,'2026-12-27T11:30:00+01:00');assert.match(event.churchVenue,/Cité-Béthel/);assert.equal(event.dress,'Chic noir');assert.equal(event.gift,'En espèces');
 });
 await t.test('connexions et séparation des rôles',async()=>{
  assert.equal((await call('/api/login',json('POST',{role:'admin',password:'incorrect'}))).status,401);
  const a=await call('/api/login',json('POST',{role:'admin',password:'admin-demo'}));
  const s=await call('/api/login',json('POST',{role:'staff',password:'protocole-demo'}));
  admin={Cookie:a.headers.get('set-cookie').split(';')[0]};
  staff={Cookie:s.headers.get('set-cookie').split(';')[0]};
  assert.equal((await call('/api/admin/tables',{headers:staff})).status,403);
  assert.equal((await call('/api/staff/guests',{headers:staff})).status,200);
 });
 await t.test('création et modification d’une table',async()=>{
  assert.equal((await call('/api/admin/tables',json('POST',{name:'Rose',capacity:4,shape:'round'},admin))).status,201);
  assert.equal((await call('/api/admin/tables',json('POST',{name:'Rose',capacity:4},admin))).status,409);
  assert.equal((await call('/api/admin/tables',json('POST',{name:'Invalide',capacity:0},admin))).status,400);
  assert.equal((await call('/api/admin/tables',json('PUT',{name:'Rose',capacity:4,x:35,y:60,shape:'rectangle'},admin))).status,200);
  assert.equal((await call('/api/admin/tables',json('PUT',{name:'Rose',capacity:4,x:200,y:60},admin))).status,400);
  assert.equal((await call('/api/admin/tables',json('POST',{name:'Temporaire',capacity:2},admin))).status,201);
  let response=await call('/api/admin/tables',json('PUT',{name:'Temporaire',newName:'Corail',capacity:3,x:50,y:50,shape:'round'},admin));assert.equal(response.status,200);assert.equal((await response.json()).name,'Corail');
  assert.equal((await call('/api/admin/tables',json('DELETE',{name:'Corail'},admin))).status,200);
 });
 await t.test('invitations distinctes et unicité des places',async()=>{
  const response=await call('/api/admin/guests',json('POST',{name:'Alex Test',table:'Rose',seat:3},admin));
  assert.equal(response.status,201);first=await response.json();
  assert.equal((await call('/api/admin/guests',json('POST',{name:'Sam Test',table:'Rose',seat:3},admin))).status,409);
  const response2=await call('/api/admin/guests',json('POST',{name:'Sam Test',table:'Rose',seat:4},admin));
  assert.equal(response2.status,201);second=await response2.json();
  assert.notEqual(first.token,second.token);
  assert.equal((await call('/api/admin/guest',json('PUT',{id:second.guest.id,table:'Rose',seat:3},admin))).status,409);
  assert.equal((await call('/api/admin/tables',json('PUT',{name:'Rose',capacity:2,x:35,y:60,shape:'round'},admin))).status,409);
 });
 await t.test('informations mises à jour et protection entre invités',async()=>{
  const update={date:'2027-07-03T14:00:00Z',venue:'Domaine test',address:'Avenue test',city:'Kinshasa',reference:'Repère test',addressNote:'Précision test',mapUrl:'https://maps.example/test',dress:'Chic',message:'Bienvenue aux invités.'};
  assert.equal((await call('/api/admin/event',json('PUT',update,admin))).status,200);
  const auth={Authorization:'Bearer '+first.token};
  const me=await (await call('/api/me',{headers:auth})).json();
  assert.equal(me.guest.name,'Alex Test');assert.equal(me.event.venue,update.venue);
  assert.equal(me.event.address,update.address);assert.equal(me.event.reference,update.reference);assert.equal(me.event.mapUrl,update.mapUrl);
  assert.equal((await call('/api/admin/event',json('PUT',{...update,mapUrl:'javascript:alert(1)'},admin))).status,400);
  assert.equal((await call('/api/rsvp',json('PUT',{status:'incorrect'},auth))).status,400);
  assert.equal((await call('/api/rsvp',json('PUT',{status:'confirmed',id:second.guest.id},auth))).status,200);
  const other=await (await call('/api/me',{headers:{Authorization:'Bearer '+second.token}})).json();
  assert.equal(other.guest.rsvp,'pending');
  const plan=await (await call('/api/floorplan',{headers:auth})).json();
  assert.equal(plan.myTable,'Rose');assert.equal(plan.mySeat,3);
  assert.equal(plan.tables.find(x=>x.name==='Rose').x,35);
  assert.doesNotMatch(JSON.stringify(plan),/Alex Test|Sam Test/);
 });
 await t.test('recherche, contrôle et correction motivée',async()=>{
  const search=await (await call('/api/staff/guests?q=alex',{headers:staff})).json();
  assert.equal(search.length,1);assert.equal(search[0].id,first.guest.id);
  assert.equal((await call('/api/staff/resolve',json('POST',{token:'invalide'},staff))).status,404);
  assert.equal((await call('/api/staff/checkin',json('POST',{id:first.guest.id},staff))).status,200);
  assert.equal((await call('/api/staff/checkin',json('POST',{id:first.guest.id},staff))).status,409);
  assert.equal((await call('/api/admin/undo-checkin',json('POST',{id:first.guest.id,reason:'Erreur'},staff))).status,403);
  assert.equal((await call('/api/admin/undo-checkin',json('POST',{id:first.guest.id,reason:''},admin))).status,400);
  assert.equal((await call('/api/admin/undo-checkin',json('POST',{id:first.guest.id,reason:'Correction'},admin))).status,200);
  assert.equal((await call('/api/staff/checkin',json('POST',{id:first.guest.id},staff))).status,200);
  const audit=await (await call('/api/admin/audit',{headers:admin})).json();
  assert.ok(audit.some(x=>x.action==='annulation arrivée'&&x.detail.includes('Correction')));
 });
 await t.test('récupération et révocation',async()=>{
  assert.equal((await call('/api/recover',json('POST',{name:'Alex Test',code:'FAUX'}))).status,400);
  const recovered=await call('/api/recover',json('POST',{name:'Test Alex',code:first.code.toLowerCase()}));
  assert.equal(recovered.status,200);const token=(await recovered.json()).token;
  assert.equal((await call('/api/me',{headers:{Authorization:'Bearer '+first.token}})).status,401);
  assert.equal((await call('/api/me',{headers:{Authorization:'Bearer '+token}})).status,200);
  assert.equal((await call('/api/admin/revoke',json('POST',{id:first.guest.id},admin))).status,200);
  assert.equal((await call('/api/me',{headers:{Authorization:'Bearer '+token}})).status,401);
  assert.equal((await call('/api/staff/checkin',json('POST',{id:first.guest.id},staff))).status,404);
 });
 await t.test('requêtes invalides et déconnexion',async()=>{
  const bad=await call('/api/login',{method:'POST',body:'{malformé'});
  assert.equal(bad.status,400);
  assert.equal((await call('/api/login',{method:'POST',body:'null'})).status,400);
  assert.equal((await call('/api/admin/revoke',json('POST',{id:'inconnu'},admin))).status,404);
  assert.equal((await call('/api/admin/undo-checkin',json('POST',{id:'inconnu',reason:'Test'},admin))).status,404);
  assert.equal((await call('/api/logout',{method:'POST',headers:staff})).status,200);
  assert.equal((await call('/api/staff/guests',{headers:staff})).status,401);
 });
 await t.test('limitation des tentatives de récupération et de connexion',async()=>{
  let recoveryThrottled=false,loginThrottled=false;
  for(let i=0;i<13;i++){
   const response=await call('/api/recover',json('POST',{name:'Inconnu',code:'FAUX'}));
   if(response.status===429)recoveryThrottled=true;
   else assert.equal(response.status,400);
  }
  for(let i=0;i<13;i++){
   const response=await call('/api/login',json('POST',{role:'staff',password:'FAUX'}));
   if(response.status===429)loginThrottled=true;
   else assert.equal(response.status,401);
  }
  assert.equal(recoveryThrottled,true);
  assert.equal(loginThrottled,true);
 });
});
