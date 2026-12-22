const {test,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.WEDDING_DB=':memory:';
const server=require('./server');
after(()=>server.close());
test('suivi des visites et PDF restent personnels et réservés aux bons rôles',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const post=(data,headers={})=>({method:'POST',headers,body:JSON.stringify(data)});
 const login=async(role,password)=>({Cookie:(await call('/api/login',post({role,password}))).headers.get('set-cookie').split(';')[0]});
 const admin=await login('admin','admin-demo'),staff=await login('staff','protocole-demo');
 let response=await call('/api/admin/guests',post({name:'Jean Dupont',title:'mr',invitationType:'couple',partnerName:'Marie Dupont',partnerTitle:'mme',table:'France',seat:5},admin));
 assert.equal(response.status,201);const invitation=await response.json(),guest={Authorization:'Bearer '+invitation.token};
 assert.equal((await call('/api/visit',post({kind:'site'}))).status,200);
 assert.equal((await call('/api/visit',post({kind:'view'}))).status,401);
 assert.equal((await call('/api/visit',post({kind:'view'},guest))).status,200);
 assert.equal((await call('/api/visit',post({kind:'open'},guest))).status,200);
 assert.equal((await call('/api/admin/visits',{headers:staff})).status,403);
 const visits=await (await call('/api/admin/visits',{headers:admin})).json();assert.equal(visits.siteViews,1);assert.equal(visits.visits[0].guest_id,invitation.guest.id);assert.equal(visits.visits[0].views,1);assert.equal(visits.visits[0].opens,1);
 assert.equal((await call('/api/pass.pdf')).status,401);assert.equal((await call('/api/admin/guests.pdf',{headers:staff})).status,403);
 for(const [url,headers] of [['/api/pass.pdf',guest],['/api/admin/guests.pdf',admin]]){response=await call(url,{headers});assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/pdf/);assert.match(response.headers.get('cache-control'),/no-store/);const data=Buffer.from(await response.arrayBuffer());assert.equal(data.subarray(0,5).toString(),'%PDF-');assert.ok(data.length>1000)}
 response=await call('/api/admin/guest',{method:'DELETE',headers:admin,body:JSON.stringify({id:invitation.guest.id})});assert.equal(response.status,200);assert.equal((await (await call('/api/admin/visits',{headers:admin})).json()).visits.length,0);
});
