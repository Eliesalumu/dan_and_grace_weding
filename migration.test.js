const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');

test('une ancienne base SQLite garde ses invités et gagne le suivi d’installation',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wedding-migration-')),file=path.join(dir,'wedding.sqlite');
 const db=new DatabaseSync(file);
 db.exec("CREATE TABLE guests (id TEXT PRIMARY KEY,name TEXT NOT NULL,invitation_hash TEXT NOT NULL UNIQUE,recovery_hash TEXT NOT NULL,rsvp TEXT NOT NULL DEFAULT 'pending',table_name TEXT,seat INTEGER,pass_version INTEGER NOT NULL DEFAULT 1,revoked INTEGER NOT NULL DEFAULT 0,arrived_at TEXT,UNIQUE(table_name,seat)); CREATE TABLE floor_tables (name TEXT PRIMARY KEY,capacity INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,shape TEXT NOT NULL); INSERT INTO floor_tables VALUES ('Émeraude',8,30,48,'round'); INSERT INTO guests(id,name,invitation_hash,recovery_hash,table_name,seat) VALUES ('ancien','Invité conservé','ancienne-invitation','ancien-code','Émeraude',1);");db.close();
 const child=fork(path.join(__dirname,'test-support','instance.js'),[file],{stdio:['ignore','ignore','pipe','ipc']});
 try{
  const port=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('message',x=>resolve(x.port))});
  const base='http://127.0.0.1:'+port;
  const login=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'admin',password:'admin-demo'})});
  assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
  const guests=await (await fetch(base+'/api/staff/guests',{headers:{Cookie:cookie}})).json();
  assert.equal(guests.length,1);assert.equal(guests[0].name,'Invité conservé');assert.equal(guests[0].seatedAt,null);assert.equal(guests[0].table,null);
  const tables=await (await fetch(base+'/api/admin/tables',{headers:{Cookie:cookie}})).json();assert.equal(tables.length,31);assert.ok(tables.every(table=>table.capacity===10));assert.equal(tables.some(table=>table.name==='Émeraude'),false);assert.ok(tables.some(table=>table.name==='RDC'));
 }finally{
  if(child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.send('stop')});
  for(const suffix of ['','-journal','-wal','-shm']){const target=file+suffix;if(fs.existsSync(target))fs.unlinkSync(target)}fs.rmdirSync(dir);
 }
});
