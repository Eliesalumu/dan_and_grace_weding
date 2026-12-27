const {test}=require('node:test');const assert=require('node:assert/strict');const {createDatabase}=require('./database');
test('la suppression efface atomiquement les commandes même dans une ancienne base sans cascade',async()=>{
 const db=createDatabase({filename:':memory:'});
 try{
  await db.exec("CREATE TABLE guests(id TEXT PRIMARY KEY); CREATE TABLE drink_orders(guest_id TEXT, drink TEXT); CREATE TABLE drink_choices(guest_id TEXT, drink TEXT); CREATE TABLE guestbook(guest_id TEXT, message TEXT); CREATE TABLE invitation_visits(guest_id TEXT, views INTEGER); INSERT INTO guests VALUES('a'),('b'); INSERT INTO drink_orders VALUES('a','Castel'),('a','Eau'),('b','Primus'); INSERT INTO drink_choices VALUES('a','Castel'),('b','Primus'); INSERT INTO guestbook VALUES('a','Bonjour'),('b','Salut'); INSERT INTO invitation_visits VALUES('a',1),('b',1);");
  await db.exec("CREATE TRIGGER block_delete BEFORE DELETE ON guests BEGIN SELECT RAISE(ABORT,'refus'); END");await assert.rejects(db.deleteGuest('a'));assert.equal((await db.prepare('SELECT count(*) AS n FROM drink_orders WHERE guest_id=?').get('a')).n,2);
  await db.exec('DROP TRIGGER block_delete');assert.equal((await db.deleteGuest('a')).changes,1);
  for(const table of ['drink_orders','drink_choices','guestbook','invitation_visits']){assert.equal((await db.prepare('SELECT count(*) AS n FROM '+table+' WHERE guest_id=?').get('a')).n,0);assert.equal((await db.prepare('SELECT count(*) AS n FROM '+table+' WHERE guest_id=?').get('b')).n,1)}
  assert.equal((await db.prepare('SELECT count(*) AS n FROM guests WHERE id=?').get('b')).n,1);
 }finally{await db.close()}
});
