const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');

test('ajoute une place une seule fois aux tables existantes sans déplacer les invités',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wedding-seat-')),file=path.join(dir,'wedding.sqlite');
 const db=new DatabaseSync(file);
 db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); INSERT INTO settings VALUES ('country_tables_2026_v1','1'),('initial_guests_created','1'); CREATE TABLE guests (id TEXT PRIMARY KEY,name TEXT NOT NULL,invitation_hash TEXT NOT NULL UNIQUE,recovery_hash TEXT NOT NULL,rsvp TEXT NOT NULL DEFAULT 'pending',table_name TEXT,seat INTEGER,pass_version INTEGER NOT NULL DEFAULT 1,revoked INTEGER NOT NULL DEFAULT 0,arrived_at TEXT,UNIQUE(table_name,seat)); CREATE TABLE floor_tables (name TEXT PRIMARY KEY,capacity INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,shape TEXT NOT NULL); INSERT INTO floor_tables VALUES ('Jasmin',10,30,48,'round'),('Grande',30,50,50,'round'); INSERT INTO guests(id,name,invitation_hash,recovery_hash,table_name,seat) VALUES ('ancien','Invité','hash','code','Jasmin',10);");db.close();
 let child;
 async function start(){child=fork(path.join(__dirname,'test-support','instance.js'),[file],{stdio:['ignore','ignore','pipe','ipc']});const port=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('message',x=>resolve(x.port))});return 'http://127.0.0.1:'+port}
 async function stop(){if(child&&child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.send('stop')})}
 async function inspect(base){const login=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'admin',password:'admin-demo'})});const headers={Cookie:login.headers.get('set-cookie').split(';')[0]};return {tables:await (await fetch(base+'/api/admin/tables',{headers})).json(),availability:await (await fetch(base+'/api/admin/tables/availability',{headers})).json(),guests:await (await fetch(base+'/api/staff/guests',{headers})).json()}}
 try{
  for(let run=0;run<2;run++){
   const {tables,availability,guests}=await inspect(await start());
   assert.equal(tables.find(t=>t.name==='Jasmin').capacity,11);assert.equal(tables.find(t=>t.name==='Grande').capacity,31);
   assert.ok(availability.find(t=>t.name==='Jasmin').availableSeats.includes(11));assert.ok(!availability.find(t=>t.name==='Jasmin').availableSeats.includes(10));
   assert.equal(guests[0].table,'Jasmin');assert.equal(guests[0].seat,10);await stop();
  }
 }finally{await stop();for(const suffix of ['','-journal','-wal','-shm']){const target=file+suffix;if(fs.existsSync(target))fs.unlinkSync(target)}fs.rmdirSync(dir)}
});
