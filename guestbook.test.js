const {test,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.WEDDING_DB=':memory:';
const server=require('./server');
after(()=>server.close());

test('le mot appartient à son invité et seuls les administrateurs lisent le livre entier',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const write=(token,message)=>call('/api/guestbook',{method:'PUT',headers:{Authorization:'Bearer '+token},body:JSON.stringify({message})});
 assert.equal((await call('/api/guestbook')).status,401);
 assert.equal((await call('/api/admin/guestbook')).status,401);
 assert.equal((await write('demo-elie','   ')).status,400);
 assert.equal((await write('demo-elie','x'.repeat(2001))).status,400);
 assert.equal((await write('demo-elie','Un beau voyage ensemble !\nAvec tout mon amour.')).status,200);
 assert.equal((await (await call('/api/guestbook',{headers:{Authorization:'Bearer demo-sarah'}})).json()).message,'');
 assert.equal((await write('demo-elie','Nos meilleurs vœux !')).status,200);
 const login=async(role,password)=>{const r=await call('/api/login',{method:'POST',body:JSON.stringify({role,password})});return {Cookie:r.headers.get('set-cookie').split(';')[0]}};
 const staff=await login('staff','protocole-demo');
 assert.equal((await call('/api/admin/guestbook',{headers:staff})).status,403);
 const admin=await login('admin','admin-demo');
 const notes=await (await call('/api/admin/guestbook',{headers:admin})).json();
 assert.equal(notes.length,1);assert.equal(notes[0].name,'Élie Exemple');assert.equal(notes[0].message,'Nos meilleurs vœux !');
 assert.ok(notes[0].updatedAt);
});
