const {test,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.WEDDING_DB=':memory:';
const server=require('./server');after(()=>server.close());

test('les places disponibles refl\u00e8tent les attributions, suppressions et conflits',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 const call=(url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const json=(method,data,headers={})=>({method,headers,body:JSON.stringify(data)});
 const login=async(role,password)=>{const r=await call('/api/login',json('POST',{role,password}));return {Cookie:r.headers.get('set-cookie').split(';')[0]}};
 const admin=await login('admin','admin-demo'),staff=await login('staff','protocole-demo');
 assert.equal((await call('/api/admin/tables/availability')).status,401);assert.equal((await call('/api/admin/tables/availability',{headers:staff})).status,403);
 assert.equal((await call('/api/admin/tables',json('POST',{name:'Perle',capacity:2},admin))).status,201);
 const list=async()=>await (await call('/api/admin/tables/availability',{headers:admin})).json();
 let tables=await list();assert.deepEqual(tables.find(t=>t.name==='Perle').availableSeats,[1,2]);
 const create=(name,seat)=>call('/api/admin/guests',json('POST',{name,table:'Perle',seat},admin));
 let response=await create('Anne',1);assert.equal(response.status,201);const anne=await response.json();
 tables=await list();assert.deepEqual(tables.find(t=>t.name==='Perle').availableSeats,[2]);
 assert.equal((await create('Bob',1)).status,409);response=await create('Bob',2);assert.equal(response.status,201);
 tables=await list();assert.deepEqual(tables.find(t=>t.name==='Perle').availableSeats,[]);
 const bob=await response.json();assert.equal((await call('/api/admin/revoke',json('POST',{id:bob.guest.id},admin))).status,200);
 tables=await list();assert.deepEqual(tables.find(t=>t.name==='Perle').availableSeats,[]);
 assert.equal((await call('/api/admin/guest',json('DELETE',{id:anne.guest.id},admin))).status,200);
 tables=await list();assert.deepEqual(tables.find(t=>t.name==='Perle').availableSeats,[1]);
 assert.equal((await call('/api/admin/tables',json('POST',{name:'Concurrent',capacity:1},admin))).status,201);
 const attempts=await Promise.all(['Chantal','Denis'].map(name=>call('/api/admin/guests',json('POST',{name,table:'Concurrent',seat:1},admin))));
 assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);tables=await list();assert.deepEqual(tables.find(t=>t.name==='Concurrent').availableSeats,[]);
});
