const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork,spawnSync}=require('node:child_process');
const path=require('node:path');

test('Render exige des mots de passe et accepte les requêtes de son origine HTTPS',async()=>{
 const entry=path.join(__dirname,'server.js');
 const env={...process.env,RENDER:'true',RENDER_EXTERNAL_URL:'https://exemple.onrender.com',WEDDING_DB:':memory:',DEMO_ADMIN_PASSWORD:'',DEMO_STAFF_PASSWORD:''};
 const missing=spawnSync(process.execPath,[entry],{env,encoding:'utf8',timeout:10000});
 assert.notEqual(missing.status,0);assert.match(missing.stderr,/mots de passe/);
 const noDatabase=spawnSync(process.execPath,[entry],{env:{...env,WEDDING_DB:'',DATABASE_URL:'',DEMO_ADMIN_PASSWORD:'secret-admin',DEMO_STAFF_PASSWORD:'secret-staff'},encoding:'utf8',timeout:10000});
 assert.notEqual(noDatabase.status,0);assert.match(noDatabase.stderr,/DATABASE_URL/);
 const child=fork(path.join(__dirname,'test-support','instance.js'),[':memory:'],{env:{...env,DEMO_ADMIN_PASSWORD:'secret-admin',DEMO_STAFF_PASSWORD:'secret-staff'},stdio:['ignore','ignore','pipe','ipc']});
 try{
  const port=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('message',x=>resolve(x.port))});
  const login=(origin,password)=>fetch('http://127.0.0.1:'+port+'/api/login',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({role:'admin',password})});
  assert.equal((await login('https://exemple.onrender.com','admin-demo')).status,401);
  assert.equal((await login('https://exemple.onrender.com','secret-admin')).status,200);
  assert.equal((await login('https://autre.example','secret-admin')).status,403);
 }finally{await new Promise(resolve=>{child.once('exit',resolve);child.send('stop')})}
});
