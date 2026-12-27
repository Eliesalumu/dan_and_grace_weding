const {test}=require('node:test');
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const {PNG}=require('pngjs');
const jsQR=require('jsqr');

test('PostgreSQL conserve les invitations, messages et états entre deux démarrages',async()=>{
 const memory=await PGlite.create(),database=require('./database'),original=database.createDatabase;
 const pool={async query(sql,args){const result=sql.includes(';')?(await memory.exec(sql)).at(-1):await memory.query(sql,args);return {rows:result.rows,rowCount:result.affectedRows??result.rows.length}},async end(){}};
 process.env.DATABASE_URL='postgres://test:test@localhost/test';
 database.createDatabase=options=>original({...options,pool});
 let server;
 async function start(){delete require.cache[require.resolve('./server')];server=require('./server');await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+server.address().port}
 async function stop(){await new Promise(resolve=>server.close(resolve));server=null}
 const call=(base,url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const json=(method,data,headers={})=>({method,headers,body:JSON.stringify(data)});
 async function login(base){const response=await call(base,'/api/login',json('POST',{role:'admin',password:'admin-demo',remember:true}));assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/Max-Age=604800/);return {Cookie:response.headers.get('set-cookie').split(';')[0]}}
 try{
  let base=await start(),admin=await login(base);
  let response=await call(base,'/api/admin/guests',json('POST',{name:'Invité durable',title:'mr',partnerName:'Conjointe durable',partnerTitle:'mme',invitationType:'couple',table:'fRANCE',seat:4},admin));assert.equal(response.status,201);const invite=await response.json(),guest={Authorization:'Bearer '+invite.token};assert.equal(invite.guest.table,'France');
  const seating=await (await call(base,'/api/admin/tables/availability',{headers:admin})).json();assert.equal(seating.find(t=>t.name==='France').availableSeats.includes(4),false);assert.equal(seating.find(t=>t.name==='France').availableSeats.includes(3),true);
  assert.equal((await call(base,'/api/admin/tables',json('POST',{name:'rdc',capacity:10},admin))).status,409);
  assert.equal((await call(base,'/api/admin/guestbook-access',json('PUT',{manual:true},admin))).status,200);
  assert.equal((await call(base,'/api/guestbook',json('PUT',{message:'Tous nos vœux'},guest))).status,200);
  assert.equal((await call(base,'/api/staff/seated',json('POST',{id:invite.guest.id},admin))).status,409);
  assert.equal((await call(base,'/api/staff/checkin',json('POST',{id:invite.guest.id},admin))).status,200);
  assert.equal((await call(base,'/api/drinks',json('PUT',{person:'primary',drink:'Castel'},guest))).status,200);
  assert.equal((await call(base,'/api/drinks',json('PUT',{person:'partner',drink:'Maltina'},guest))).status,200);
  assert.equal((await call(base,'/api/staff/seated',json('POST',{id:invite.guest.id},admin))).status,200);
  response=await call(base,'/api/pass',{headers:guest});const image=(await response.json()).image,png=PNG.sync.read(Buffer.from(image.split(',')[1],'base64'));
  const qr=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);assert.ok(qr);
  await stop();base=await start();assert.equal((await call(base,'/api/admin/guestbook-access',{headers:admin})).status,200);
  assert.equal((await (await call(base,'/api/admin/guestbook-access',{headers:admin})).json()).manual,true);
  const me=await (await call(base,'/api/me',{headers:guest})).json();assert.equal(me.guest.name,'Invité durable');assert.ok(me.guest.arrivedAt);assert.ok(me.guest.seatedAt);
  assert.deepEqual((await (await call(base,'/api/drinks',{headers:guest})).json()).people.map(person=>person.drink),['Castel','Maltina']);
  assert.equal(me.guest.displayName,'Monsieur Invité durable et Madame Conjointe durable');
  assert.equal((await (await call(base,'/api/admin/invitation-link',json('POST',{id:invite.guest.id},admin))).json()).token,invite.token);
  assert.equal((await (await call(base,'/api/guestbook',{headers:guest})).json()).message,'Tous nos vœux');
  const passToken=new URLSearchParams(new URL(qr.data).hash.slice(1)).get('pass');assert.equal((await call(base,'/api/staff/resolve',json('POST',{token:passToken},admin))).status,200);
  assert.equal((await call(base,'/api/admin/guest',json('PUT',{id:invite.guest.id,name:'Nom corrigé',table:'France',seat:6},admin))).status,200);
  const changed=await (await call(base,'/api/me',{headers:guest})).json();assert.equal(changed.guest.name,'Nom corrigé');assert.equal(changed.guest.seatedAt,null);
  assert.equal((await call(base,'/api/admin/guest',json('DELETE',{id:invite.guest.id},admin))).status,200);
  assert.equal(Number((await memory.query('SELECT count(*) AS n FROM drink_orders WHERE guest_id=$1',[invite.guest.id])).rows[0].n),0);
  assert.equal(Number((await memory.query('SELECT count(*) AS n FROM guestbook WHERE guest_id=$1',[invite.guest.id])).rows[0].n),0);
  assert.equal((await call(base,'/api/me',{headers:guest})).status,401);
 }finally{if(server)await stop();await memory.close();database.createDatabase=original;delete process.env.DATABASE_URL}
});
