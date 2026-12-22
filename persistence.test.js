const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

test('les invités et leur réponse persistent après redémarrage', {timeout:20000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wedding-test-'));
 const db=path.join(dir,'isolated.sqlite');
 let child;
 const start=()=>new Promise((resolve,reject)=>{
  child=fork(path.join(__dirname,'test-support','instance.js'),[db],{stdio:['ignore','ignore','pipe','ipc']});
  child.once('error',reject);
  child.once('message',message=>resolve('http://127.0.0.1:'+message.port));
 });
 const stop=()=>new Promise(resolve=>{child.once('exit',resolve);child.send('stop')});
 const call=(base,url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 try{
  let base=await start();
  const login=await call(base,'/api/login',{method:'POST',body:JSON.stringify({role:'admin',password:'admin-demo'})});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const created=await call(base,'/api/admin/guests',{method:'POST',headers:{Cookie:cookie},body:JSON.stringify({name:'Persistance Test',table:'France',seat:5})});
  assert.equal(created.status,201);
  const invite=await created.json(),headers={Authorization:'Bearer '+invite.token};
  assert.equal((await call(base,'/api/rsvp',{method:'PUT',headers,body:JSON.stringify({status:'confirmed'})})).status,200);
  assert.equal((await call(base,'/api/staff/checkin',{method:'POST',headers:{Cookie:cookie},body:JSON.stringify({id:invite.guest.id})})).status,200);
  assert.equal((await call(base,'/api/guestbook',{method:'PUT',headers,body:JSON.stringify({message:'Tous nos vœux de bonheur !'})})).status,200);
  assert.equal((await call(base,'/api/staff/seated',{method:'POST',headers:{Cookie:cookie},body:JSON.stringify({id:invite.guest.id})})).status,200);
  await stop();child=null;
  base=await start();
  const me=await call(base,'/api/me',{headers});
  assert.equal(me.status,200);
  const result=await me.json();
  assert.equal(result.guest.name,'Persistance Test');
  assert.equal(result.guest.rsvp,'confirmed');
  assert.equal(result.guest.table,'France');
  assert.equal(result.guest.seat,5);
  assert.ok(result.guest.arrivedAt);assert.ok(result.guest.seatedAt);
  assert.equal((await (await call(base,'/api/guestbook',{headers})).json()).message,'Tous nos vœux de bonheur !');
  assert.equal((await call(base,'/api/admin/tables',{headers:{Cookie:cookie}})).status,401);
 }finally{
  if(child&&child.exitCode===null)await stop();
  for(const name of ['isolated.sqlite','isolated.sqlite-journal','isolated.sqlite-wal','isolated.sqlite-shm']){
   const file=path.join(dir,name);if(fs.existsSync(file))fs.unlinkSync(file);
  }
  fs.rmdirSync(dir);
 }
});
