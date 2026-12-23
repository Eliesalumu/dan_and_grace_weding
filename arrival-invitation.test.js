const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {PNG}=require('pngjs'),jsQR=require('jsqr');
process.env.WEDDING_DB=':memory:';
const server=require('./server');after(()=>server.close());

test('un QR scann\u00e9 enregistre l\u2019arriv\u00e9e et actualise l\u2019invitation ouverte',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(url,options={})=>fetch(base+url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
 const post=(url,data,cookie)=>call(url,{method:'POST',headers:cookie?{Cookie:cookie}:{},body:JSON.stringify(data)});
 const login=await post('/api/login',{role:'admin',password:'admin-demo'}),cookie=login.headers.get('set-cookie').split(';')[0];
 const response=await post('/api/admin/guests',{name:'Test accueil',title:'mr'},cookie),invitation=await response.json();assert.equal(response.status,201);
 const elements=new Map();
 function el(){return {hidden:false,disabled:false,textContent:'',style:{},dataset:{},children:[],classList:{add(){},remove(){}},addEventListener(type,fn){this[type]=fn},append(child){this.children.push(child)},removeAttribute(){}}}
 const ids=['rsvp-prompt','opening','opening-greeting','opening-content','opening-error','open-envelope','skip','invitation','guest-first','guest-message','pass-name','program-date','church-time','church-place','church-address','church-city','church-reference','church-map','evening-time','evening-program-place','event-date','event-place','event-address','event-city','event-reference','event-note','event-note-details','event-map','event-dress','event-gift','rsvp-status','place-values','table-name','seat-label','seat-number','seat-message','plan-label','qr','download-pass','guest-plan','calendar'];ids.forEach(id=>elements.set('#'+id,el()));
 const store=new Map();let polling,delay,arrivals=0;
 class FakeEvent{constructor(type){this.type=type}}
 const context={document:{body:el(),visibilityState:'visible',querySelector:s=>elements.get(s),querySelectorAll:()=>[],createElement:el,addEventListener(){},dispatchEvent(e){if(e.type==='wedding:arrival')arrivals++}},Event:FakeEvent,CustomEvent:FakeEvent,location:{hash:'#invitation='+invitation.token,pathname:'/invitation.html'},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},matchMedia:()=>({matches:false}),setInterval(fn,ms){polling=fn;delay=ms},setTimeout:fn=>fn(),Intl,Date,URL,Blob,encodeURIComponent,decodeURIComponent,fetch:(url,options)=>fetch(base+url,options)};
 vm.runInNewContext(fs.readFileSync('public/invitation.js','utf8'),context);
 for(let i=0;i<30&&!elements.get('#qr').src;i++)await new Promise(resolve=>setTimeout(resolve,50));
 assert.equal(elements.get('#rsvp-prompt').hidden,false);assert.equal(delay,10000);
 const png=PNG.sync.read(Buffer.from(elements.get('#qr').src.split(',')[1],'base64'));
 const qr=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);assert.ok(qr);
 const pass=new URLSearchParams(new URL(qr.data).hash.slice(1)).get('pass');
 const resolve=await post('/api/staff/resolve',{token:pass},cookie),guest=await resolve.json();assert.equal(resolve.status,200);assert.equal(guest.id,invitation.guest.id);
 const unauthorized=await call('/api/admin/experience',{method:'PUT',body:JSON.stringify({open:true})});assert.equal(unauthorized.status,401);
 const enable=await call('/api/admin/experience',{method:'PUT',headers:{Cookie:cookie},body:JSON.stringify({open:true})});assert.equal(enable.status,200);
 const auth={Authorization:'Bearer '+invitation.token};let state=await (await call('/api/me',{headers:auth})).json();assert.equal(state.guest.arrivedAt,null);assert.equal(state.guest.experienceOpen,true);
 polling();for(let i=0;i<30&&!elements.get('#rsvp-prompt').hidden;i++)await new Promise(resolve=>setTimeout(resolve,50));assert.equal(elements.get('#rsvp-prompt').hidden,true);
 assert.equal((await call('/api/drinks',{headers:auth})).status,200);
 assert.equal((await call('/api/guestbook',{headers:auth})).status,200);
 assert.equal((await call('/api/drinks',{method:'PUT',headers:auth,body:JSON.stringify({person:'primary',drink:'Eau'})})).status,200);
 let service=await (await call('/api/staff/drinks',{headers:{Cookie:cookie}})).json();assert.ok(service.people.some(person=>person.id===guest.id&&person.orders.length));
 const checkin=await post('/api/staff/checkin',{id:guest.id},cookie);assert.equal(checkin.status,200);
 state=await (await call('/api/me',{headers:auth})).json();assert.ok(state.guest.arrivedAt);
 assert.equal((await call('/api/admin/experience',{method:'PUT',headers:{Cookie:cookie},body:JSON.stringify({open:false})})).status,200);
 polling();await new Promise(resolve=>setTimeout(resolve,50));assert.equal(elements.get('#rsvp-prompt').hidden,true);assert.equal(arrivals,1);
});
