const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const QRCode = require('qrcode');

// Local use stays on loopback; Render requires a public listener and explicit credentials.
const onRender=process.env.RENDER==='true';
let configuredPublicOrigin=null;
const publicOrigin=process.env.PUBLIC_BASE_URL||(onRender?process.env.RENDER_EXTERNAL_URL:null);
if(publicOrigin){
 const base=new URL(publicOrigin);
 if(base.username||base.password||base.search||base.hash||base.pathname!=='/'||!['http:','https:'].includes(base.protocol))throw Error('PUBLIC_BASE_URL doit être une origine HTTP(S), sans chemin ni identifiants.');
 if(base.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw Error('PUBLIC_BASE_URL doit utiliser HTTPS hors environnement local.');
 configuredPublicOrigin=base.origin;
}
if(onRender&&(!configuredPublicOrigin||!process.env.DEMO_ADMIN_PASSWORD||!process.env.DEMO_STAFF_PASSWORD))throw Error('Sur Render, configurez une adresse publique et les deux mots de passe d’accès.');
const db = new DatabaseSync(process.env.WEDDING_DB || path.join(__dirname, 'wedding-demo.sqlite'));
db.exec(`PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS guests (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, invitation_hash TEXT NOT NULL UNIQUE,
 recovery_hash TEXT NOT NULL, rsvp TEXT NOT NULL DEFAULT 'pending',
 table_name TEXT, seat INTEGER, pass_version INTEGER NOT NULL DEFAULT 1,
 revoked INTEGER NOT NULL DEFAULT 0, arrived_at TEXT,
 UNIQUE(table_name, seat));
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS floor_tables (name TEXT PRIMARY KEY, capacity INTEGER NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL, shape TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS guestbook (guest_id TEXT PRIMARY KEY REFERENCES guests(id), message TEXT NOT NULL, updated_at TEXT NOT NULL);`);
const hash = value => crypto.createHash('sha256').update(String(value)).digest('hex');
const random = () => crypto.randomBytes(24).toString('base64url');
const now = () => new Date().toISOString();
const getSetting = key => db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value;
const setSetting = (key, value) => db.prepare('INSERT INTO settings VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value));
const audit = (actor, action, detail) => db.prepare('INSERT INTO audit(at,actor,action,detail) VALUES(?,?,?,?)').run(now(), actor, action, detail);
if (!getSetting('secret')) setSetting('secret', random());
if (!getSetting('event')) setSetting('event', JSON.stringify({date:'2026-12-27T19:00:00+01:00',timeZone:'Africa/Kinshasa',venue:'Salle de fête Astrout Place',address:'N° 172, avenue de l’École, quartier Kinsuka Pêcheur',city:'Ngaliema, Kinshasa',reference:'Repère : station Brikin, en face de l’église Logos Rhema',addressNote:'',mapUrl:'https://www.google.com/maps/search/?api=1&query=Astrout%20Place%2C%20172%20avenue%20de%20l%27%C3%89cole%2C%20Kinsuka%20P%C3%AAcheur%2C%20Ngaliema%2C%20Kinshasa',dress:'À confirmer',message:'Notre bonheur est encore plus grand parce que vous en faites partie.'}));
if (!db.prepare('SELECT count(*) AS n FROM floor_tables').get().n) {
 db.prepare('INSERT INTO floor_tables VALUES(?,?,?,?,?)').run('Émeraude',8,30,48,'round');
 db.prepare('INSERT INTO floor_tables VALUES(?,?,?,?,?)').run('Jasmin',8,70,48,'round');
}
if (!db.prepare('SELECT count(*) AS n FROM guests').get().n) {
  db.prepare('INSERT INTO guests(id,name,invitation_hash,recovery_hash,table_name,seat) VALUES(?,?,?,?,?,?)').run('demo-elie','Élie Exemple',hash('demo-elie'),hash('AMOUR2027'),'Émeraude',6);
  db.prepare('INSERT INTO guests(id,name,invitation_hash,recovery_hash,table_name,seat) VALUES(?,?,?,?,?,?)').run('demo-sarah','Sarah Exemple',hash('demo-sarah'),hash('JOIE2027'),'Jasmin',2);
}
const sessions = new Map();
const attempts = new Map();
const passFor = guest => crypto.createHmac('sha256', getSetting('secret')).update(guest.id + ':' + guest.pass_version).digest('base64url');
const publicGuest = g => ({id:g.id,name:g.name,rsvp:g.rsvp,table:g.table_name,seat:g.seat,arrivedAt:g.arrived_at,revoked:!!g.revoked});
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ics':'text/calendar; charset=utf-8'};
function send(res, status, value, type='application/json; charset=utf-8', headers={}) {
  res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers});
  res.end(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value));
}
function socialMetadata(file){
 const base=configuredPublicOrigin||'http://127.0.0.1:'+server.address().port;
 const canonical=base+(file==='index.html'?'/':'/invitation.html');
 const image=base+'/social-cover.jpg';
 const escape=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return [
  '<link rel="canonical" href="'+escape(canonical)+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:title" content="Daniel &amp; Grace se marient">',
  '<meta property="og:description" content="Une histoire, une célébration, et la joie de se retrouver.">',
  '<meta property="og:url" content="'+escape(canonical)+'">',
  '<meta property="og:image" content="'+escape(image)+'">',
  '<meta property="og:image:type" content="image/jpeg">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:alt" content="Daniel et Grace, une histoire à célébrer">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<meta name="twitter:title" content="Daniel &amp; Grace se marient">',
  '<meta name="twitter:description" content="Une histoire, une célébration, et la joie de se retrouver.">',
  '<meta name="twitter:image" content="'+escape(image)+'">'
 ].join('');
}
function body(req) { return new Promise((resolve,reject)=>{let raw=''; req.on('data',x=>{raw+=x;if(raw.length>16384)req.destroy()});req.on('end',()=>{try{const value=raw?JSON.parse(raw):{};if(!value||typeof value!=='object'||Array.isArray(value))throw Error();resolve(value)}catch{const error=Error('Données invalides.');error.status=400;reject(error)}});req.on('error',reject)}); }
function staff(req) {
  const id = /(?:^|; )staff=([^;]+)/.exec(req.headers.cookie||'')?.[1];
  const session = sessions.get(id);
  if (!session || session.until < Date.now()) { sessions.delete(id); return null; }
  return session.role;
}
function guest(req) {
  const token = (req.headers.authorization||'').replace(/^Bearer /,'');
  if (!token) return null;
  return db.prepare('SELECT * FROM guests WHERE invitation_hash=? AND revoked=0').get(hash(token));
}
function sameOrigin(req) {
  const origin=req.headers.origin;
  return !origin || origin === configuredPublicOrigin || (!onRender && origin === 'http://' + req.headers.host);
}
function limit(key) {
  const state=attempts.get(key) || {count:0,until:Date.now()+60000};
  if(state.until<Date.now()) {state.count=0;state.until=Date.now()+60000;}
  state.count++;attempts.set(key,state); return state.count<=12;
}
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().split(/\s+/).sort().join(' ')}
function clean(value,max=100){return String(value||'').trim().slice(0,max)}
function validSeat(table,seat){if(!table&&!seat)return true;const t=db.prepare('SELECT * FROM floor_tables WHERE name=?').get(table);return !!t&&Number.isInteger(seat)&&seat>0&&seat<=t.capacity}
const server = http.createServer(async (req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost'), route=url.pathname, method=req.method;
  if (route.startsWith('/api/') && !sameOrigin(req)) return send(res,403,{error:'Origine refusée.'});
  if(route==='/api/event' && method==='GET') return send(res,200,JSON.parse(getSetting('event')));
  if(route==='/api/recover' && method==='POST'){
   if(!limit('recovery:'+req.socket.remoteAddress)) return send(res,429,{error:'Trop de tentatives. Réessayez plus tard.'});
   const x=await body(req), name=normalize(x.name), code=hash(clean(x.code).toUpperCase());
   const matches=db.prepare('SELECT * FROM guests WHERE recovery_hash=? AND revoked=0').all(code).filter(g=>normalize(g.name)===name);
   // Recovery rotates the invitation secret, so no plaintext secret is retained.
   if(matches.length!==1) return send(res,400,{error:'Informations non reconnues. Vérifiez-les ou contactez l’organisation.'});
   const token=random();db.prepare('UPDATE guests SET invitation_hash=? WHERE id=?').run(hash(token),matches[0].id);audit('invité','récupération',matches[0].id);
   return send(res,200,{token});
  }
  if(route==='/api/me' && method==='GET'){
   const g=guest(req);if(!g)return send(res,401,{error:'Invitation invalide ou révoquée.'});
   return send(res,200,{guest:publicGuest(g),event:JSON.parse(getSetting('event'))});
  }
  if(route==='/api/guestbook' && (method==='GET'||method==='PUT')){
   const g=guest(req);if(!g)return send(res,401,{error:'Invitation invalide ou révoquée.'});
   if(method==='GET'){
    const note=db.prepare('SELECT message,updated_at AS updatedAt FROM guestbook WHERE guest_id=?').get(g.id);
    return send(res,200,note||{message:'',updatedAt:null});
   }
   const x=await body(req);
   if(typeof x.message!=='string'||!x.message.trim()||x.message.trim().length>2000)return send(res,400,{error:'Écrivez un message de 1 à 2 000 caractères.'});
   const message=x.message.trim(),updatedAt=now();
   db.prepare('INSERT INTO guestbook(guest_id,message,updated_at) VALUES(?,?,?) ON CONFLICT(guest_id) DO UPDATE SET message=excluded.message,updated_at=excluded.updated_at').run(g.id,message,updatedAt);
   audit('invité','livre d’or',g.id);return send(res,200,{message,updatedAt});
  }
  if(route==='/api/rsvp' && method==='PUT'){
   const g=guest(req);if(!g)return send(res,401,{error:'Invitation invalide ou révoquée.'});
   const x=await body(req);if(!['confirmed','declined','pending'].includes(x.status))return send(res,400,{error:'Réponse invalide.'});
   db.prepare('UPDATE guests SET rsvp=? WHERE id=?').run(x.status,g.id);audit('invité','rsvp',g.id+':'+x.status);
   return send(res,200,{status:x.status});
  }
  if(route==='/api/pass' && method==='GET'){
   const g=guest(req);if(!g)return send(res,401,{error:'Invitation invalide ou révoquée.'});
   const image=await QRCode.toDataURL(passFor(g),{margin:3,width:500,errorCorrectionLevel:'M'});
   return send(res,200,{image});
  }
  if(route==='/api/floorplan' && method==='GET'){
   const g=guest(req);if(!g)return send(res,401,{error:'Invitation invalide ou révoquée.'});
   return send(res,200,{tables:db.prepare('SELECT * FROM floor_tables ORDER BY name').all(),myTable:g.table_name,mySeat:g.seat});
  }
  if(route==='/api/login' && method==='POST'){
   if(!limit('login:'+req.socket.remoteAddress))return send(res,429,{error:'Trop de tentatives.'});
   const x=await body(req), role=x.role==='admin'?'admin':'staff';
   const expected=role==='admin'?(process.env.DEMO_ADMIN_PASSWORD||'admin-demo'):(process.env.DEMO_STAFF_PASSWORD||'protocole-demo');
   if(typeof x.password!=='string'||!crypto.timingSafeEqual(Buffer.from(hash(x.password)),Buffer.from(hash(expected))))return send(res,401,{error:'Identifiants incorrects.'});
   const id=random();sessions.set(id,{role,until:Date.now()+8*3600000});
   return send(res,200,{role},undefined,{'Set-Cookie':'staff='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800'+(onRender?'; Secure':'')});
  }
  if(route==='/api/logout' && method==='POST'){const id=/(?:^|; )staff=([^;]+)/.exec(req.headers.cookie||'')?.[1];sessions.delete(id);return send(res,200,{ok:true},undefined,{'Set-Cookie':'staff=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
  if(route.startsWith('/api/staff/')||route.startsWith('/api/admin/')){
   const role=staff(req);if(!role)return send(res,401,{error:'Connectez-vous.'});
   if(route.startsWith('/api/admin/')&&role!=='admin')return send(res,403,{error:'Accès réservé à l’administration.'});
   if(route==='/api/staff/guests' && method==='GET'){
    const q=normalize(url.searchParams.get('q'));const all=db.prepare('SELECT * FROM guests ORDER BY name').all();
    return send(res,200,all.filter(g=>!q||normalize(g.name).includes(q)).map(publicGuest));
   }
   if(route==='/api/staff/resolve' && method==='POST'){
    const x=await body(req), token=clean(x.token,200);
    const g=db.prepare('SELECT * FROM guests').all().find(item=>passFor(item)===token);
    if(!g||g.revoked)return send(res,404,{error:'Pass inconnu ou révoqué.'});
    return send(res,200,publicGuest(g));
   }
   if(route==='/api/staff/checkin' && method==='POST'){
    const x=await body(req);const result=db.prepare('UPDATE guests SET arrived_at=? WHERE id=? AND arrived_at IS NULL AND revoked=0').run(now(),clean(x.id));
    const g=db.prepare('SELECT * FROM guests WHERE id=?').get(clean(x.id));
    if(!g||g.revoked)return send(res,404,{error:'Invitation inconnue ou révoquée.'});
    if(!result.changes)return send(res,409,{error:'Cette personne est déjà arrivée.',guest:publicGuest(g)});
    audit(role,'arrivée',g.id);return send(res,200,publicGuest(g));
   }
   if(route==='/api/admin/guests' && method==='POST'){
    const x=await body(req),name=clean(x.name),table=clean(x.table)||null,seat=x.seat?Number(x.seat):null;
    if(!name || !validSeat(table,seat))return send(res,400,{error:'Indiquez un nom et une table existante avec un siège dans sa capacité.'});
    const id=crypto.randomUUID(),token=random(),code=crypto.randomBytes(4).toString('hex').toUpperCase();
    try{db.prepare('INSERT INTO guests(id,name,invitation_hash,recovery_hash,table_name,seat) VALUES(?,?,?,?,?,?)').run(id,name,hash(token),hash(code),table,seat)}
    catch(e){if(String(e).includes('UNIQUE'))return send(res,409,{error:'Ce siège est déjà attribué.'});throw e}
    audit(role,'création invité',id);return send(res,201,{guest:publicGuest(db.prepare('SELECT * FROM guests WHERE id=?').get(id)),token,code});
   }
   if(route==='/api/admin/guest' && method==='PUT'){
    const x=await body(req), id=clean(x.id), table=clean(x.table)||null,seat=x.seat?Number(x.seat):null;
    if(!validSeat(table,seat))return send(res,400,{error:'Choisissez une table existante et un siège dans sa capacité.'});
    try{const result=db.prepare('UPDATE guests SET table_name=?,seat=? WHERE id=?').run(table,seat,id);if(!result.changes)return send(res,404,{error:'Invité introuvable.'})}catch(e){if(String(e).includes('UNIQUE'))return send(res,409,{error:'Ce siège est déjà attribué.'});throw e}
    audit(role,'placement',id);return send(res,200,{ok:true});
   }
   if(route==='/api/admin/revoke' && method==='POST'){
    const x=await body(req),id=clean(x.id);const result=db.prepare('UPDATE guests SET revoked=1,pass_version=pass_version+1 WHERE id=?').run(id);
    if(!result.changes)return send(res,404,{error:'Invité introuvable.'});
    audit(role,'révocation',id);return send(res,200,{ok:true});
   }
   if(route==='/api/admin/undo-checkin' && method==='POST'){
    const x=await body(req),reason=clean(x.reason,200);if(!reason)return send(res,400,{error:'Un motif est obligatoire.'});
    const id=clean(x.id),g=db.prepare('SELECT arrived_at FROM guests WHERE id=?').get(id);
    if(!g)return send(res,404,{error:'Invité introuvable.'});
    if(!g.arrived_at)return send(res,409,{error:'Aucune arrivée à annuler.'});
    db.prepare('UPDATE guests SET arrived_at=NULL WHERE id=? AND arrived_at IS NOT NULL').run(id);audit(role,'annulation arrivée',id+': '+reason);return send(res,200,{ok:true});
   }
   if(route==='/api/admin/event' && method==='PUT'){
    const x=await body(req),date=clean(x.date,40);if(!Number.isFinite(Date.parse(date)))return send(res,400,{error:'Date invalide.'});
    const previous=JSON.parse(getSetting('event'));
    const field=(key,max=100)=>x[key]===undefined?(previous[key]||''):clean(x[key],max);
    const mapUrl=field('mapUrl',500);
    if(mapUrl){try{if(new URL(mapUrl).protocol!=='https:')throw Error()}catch{return send(res,400,{error:'Le lien de carte doit être une adresse HTTPS valide.'})}}
    const event={date,timeZone:'Africa/Kinshasa',venue:clean(x.venue),address:field('address',200),city:clean(x.city),reference:field('reference',200),addressNote:field('addressNote',400),mapUrl,dress:clean(x.dress),message:clean(x.message,500)};
    if(!event.venue||!event.city)return send(res,400,{error:'Lieu et ville obligatoires.'});
    setSetting('event',JSON.stringify(event));audit(role,'configuration','événement');return send(res,200,event);
   }
   if(route==='/api/admin/tables' && method==='GET')return send(res,200,db.prepare('SELECT * FROM floor_tables ORDER BY name').all());
   if(route==='/api/admin/tables' && method==='POST'){
    const x=await body(req),name=clean(x.name),capacity=Number(x.capacity),shape=x.shape==='rectangle'?'rectangle':'round';
    if(!name||!Number.isInteger(capacity)||capacity<1||capacity>30)return send(res,400,{error:'Indiquez un nom et une capacité de 1 à 30.'});
    try{db.prepare('INSERT INTO floor_tables VALUES(?,?,?,?,?)').run(name,capacity,50,50,shape)}catch(e){if(String(e).includes('UNIQUE'))return send(res,409,{error:'Une table porte déjà ce nom.'});throw e}
    audit(role,'création table',name);return send(res,201,{ok:true});
   }
   if(route==='/api/admin/tables' && method==='PUT'){
    const x=await body(req),name=clean(x.name),px=Number(x.x),py=Number(x.y),capacity=Number(x.capacity);
    if(!Number.isInteger(capacity)||capacity<1||capacity>30||!Number.isFinite(px)||!Number.isFinite(py)||px<8||px>92||py<12||py>88)return send(res,400,{error:'Coordonnées ou capacité invalides.'});
    if(db.prepare('SELECT count(*) AS n FROM guests WHERE table_name=? AND seat>?').get(name,capacity).n)return send(res,409,{error:'Des sièges occupés dépassent cette capacité.'});
    const r=db.prepare('UPDATE floor_tables SET x=?,y=?,capacity=?,shape=? WHERE name=?').run(Math.round(px),Math.round(py),capacity,x.shape==='rectangle'?'rectangle':'round',name);
    if(!r.changes)return send(res,404,{error:'Table introuvable.'});
    audit(role,'modification table',name);return send(res,200,{ok:true});
   }
   if(route==='/api/admin/audit' && method==='GET')return send(res,200,db.prepare('SELECT at,actor,action,detail FROM audit ORDER BY id DESC LIMIT 100').all());
   if(route==='/api/admin/guestbook' && method==='GET')return send(res,200,db.prepare('SELECT guests.name,guestbook.message,guestbook.updated_at AS updatedAt FROM guestbook JOIN guests ON guests.id=guestbook.guest_id ORDER BY guestbook.updated_at DESC,guestbook.guest_id').all());
  }
  if(route.startsWith('/api/'))return send(res,404,{error:'Route inconnue.'});
  if(method!=='GET'&&method!=='HEAD')return send(res,405,'Méthode non autorisée','text/plain; charset=utf-8');
  const file=route==='/'?'index.html':route.slice(1);
  if(!/^[\w.-]+$/.test(file))return send(res,404,'Introuvable','text/plain; charset=utf-8');
  fs.readFile(path.join(__dirname,'public',file),(err,data)=>{
   if(err)return send(res,404,'Introuvable','text/plain; charset=utf-8');
   const ext=path.extname(file);
   const headers=file==='social-cover.jpg'?{'Cache-Control':'public, max-age=3600'}:(['.webp','.jpg','.png'].includes(ext)?{'Cache-Control':'private, max-age=3600'}:{});
   if(file==='index.html'||file==='invitation.html')return send(res,200,data.toString('utf8').replace('<!--SOCIAL_METADATA-->',socialMetadata(file)),types[ext],headers);
   if(file==='workspace.html'&&onRender){
    const page=data.toString('utf8').replace('ESPACE LOCAL · NON PRÊT POUR LES ENVOIS RÉELS','APERÇU EN LIGNE · DONNÉES TEMPORAIRES').replace('Démo locale : admin-demo ou protocole-demo selon l’espace choisi.','Utilisez le mot de passe défini par l’organisation.').replace('<strong>Test local :</strong> ce lien fonctionne uniquement sur cet ordinateur. Envoyé sur un autre appareil, il ne peut pas atteindre ce serveur local.','<strong>Aperçu temporaire :</strong> les invitations et les réponses peuvent être effacées lors d’un redémarrage.');
    return send(res,200,page,types[ext],headers);
   }
   return send(res,200,data,types[ext]||'application/octet-stream',headers);
  });
 } catch(error){if(error.status===400){if(!res.headersSent)send(res,400,{error:error.message});return}console.error('Erreur serveur:',error.message);if(!res.headersSent)send(res,500,{error:'Une erreur est survenue.'});}
});
if(require.main===module)server.listen(process.env.PORT||3003,onRender?'0.0.0.0':'127.0.0.1',()=>console.log(onRender?'Serveur Render démarré.':'Démonstration locale : http://127.0.0.1:'+(process.env.PORT||3003)));
module.exports=server;
