const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup({reduced=false,invalid=false,audioRejected=false}={}){
 const elements=new Map(),timers=[],bodyClasses=new Set();
 function el(){const classes=new Set(),style={setProperty(key,value){this[key]=value},removeProperty(key){delete this[key]}};return {hidden:false,disabled:false,inert:false,textContent:'',style,dataset:{},children:[],classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)},addEventListener(type,fn){this[type]=fn},append(child){this.children.push(child)},removeAttribute(){},getBoundingClientRect(){return {width:370}},setPointerCapture(){},releasePointerCapture(){}}}
 const ids=['rsvp-prompt','opening','opening-greeting','opening-content','opening-error','open-envelope','skip','invitation','guest-first','guest-message','pass-name','event-date','event-place','event-address','event-city','event-reference','event-note','event-note-details','event-map','event-dress','rsvp-status','place-values','table-name','seat-label','seat-number','seat-message','plan-label','qr','download-pass','guest-plan','calendar'];ids.forEach(id=>elements.set('#'+id,el()));
 elements.get('#open-envelope').disabled=true;elements.get('#invitation').hidden=true;elements.get('#opening-error').hidden=true;
 const sound={plays:0,pauses:0,currentTime:0,volume:1,play(){this.plays++;return audioRejected?Promise.reject(Error('audio bloqué')):Promise.resolve()},pause(){this.pauses++}};elements.set('#door-sound',sound);
 const document={body:{classList:{add:x=>bodyClasses.add(x),remove:x=>bodyClasses.delete(x)}},querySelector:s=>elements.get(s),querySelectorAll:()=>[],createElement:el,dispatchEvent(){},addEventListener(){}};
 const data=new Map();
 const context={document,Event:class{},CustomEvent:class{},location:{hash:'#invitation=secret',pathname:'/invitation.html'},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)},matchMedia:()=>({matches:reduced}),setInterval(){},setTimeout:(fn,ms)=>timers.push({fn,ms}),Intl,Date,URL,Blob,encodeURIComponent,decodeURIComponent,fetch:async url=>invalid&&url==='/api/me'?{ok:false,json:async()=>({error:'Invitation invalide'})}:{ok:true,json:async()=>url==='/api/me'?{guest:{name:'Camille',rsvp:'pending'},event:{date:'2026-12-27T19:00:00+01:00',venue:'Astrout',message:'Bienvenue'}}:url==='/api/pass'?{image:'data:image/png;base64,test'}:{tables:[]}}};
 vm.runInNewContext(fs.readFileSync('public/invitation.js','utf8'),context);return {elements,timers,bodyClasses,sound};
}
test('les portes s\u2019ouvrent puis rendent l\u2019invitation interactive',async()=>{
 const html=fs.readFileSync('public/invitation.html','utf8');assert.match(html,/wedding-door\.css/);assert.match(html,/door-leaf door-left/);assert.match(html,/door-leaf door-right/);assert.match(html,/<audio id="door-sound" src="\/door-reveal\.mp3"/);assert.match(html,/GLISSEZ POUR OUVRIR/);assert.match(html,/ou touchez ici/);
 const ui=setup();await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.elements.get('#invitation').inert,true);assert.equal(ui.elements.get('#open-envelope').disabled,false);assert.equal(ui.sound.plays,0);
 ui.elements.get('#open-envelope').click();assert.equal(ui.sound.plays,1);assert.equal(ui.sound.volume,.55);assert.equal(ui.elements.get('#opening').hidden,false);assert.equal(ui.elements.get('#invitation').inert,true);assert.equal(ui.bodyClasses.has('opening-active'),true);
 const animation=ui.timers.find(t=>t.ms===2400);assert.ok(animation);animation.fn();assert.equal(ui.elements.get('#opening').hidden,true);assert.equal(ui.elements.get('#invitation').inert,false);assert.equal(ui.bodyClasses.has('opening-active'),false);assert.equal(ui.bodyClasses.has('invitation-revealed'),true);assert.equal(ui.sound.pauses,1);
});
test('un glissement vers la droite ouvre les portes',async()=>{
 const ui=setup();await new Promise(resolve=>setImmediate(resolve));const opener=ui.elements.get('#open-envelope');
 opener.pointerdown({clientX:10,pointerId:1});opener.pointermove({clientX:300,cancelable:true,preventDefault(){}});opener.pointerup({pointerId:1});
 assert.equal(ui.sound.plays,1);assert.ok(ui.timers.some(t=>t.ms===2400));
});
test('passer l\u2019animation ouvre imm\u00e9diatement et le mouvement r\u00e9duit est respect\u00e9',async()=>{
 const normal=setup();await new Promise(resolve=>setImmediate(resolve));normal.elements.get('#skip').click();assert.equal(normal.elements.get('#opening').hidden,true);assert.equal(normal.elements.get('#invitation').inert,false);assert.equal(normal.timers.length,0);assert.equal(normal.sound.plays,0);
 const reduced=setup({reduced:true});await new Promise(resolve=>setImmediate(resolve));assert.equal(reduced.elements.get('#opening').hidden,true);assert.equal(reduced.elements.get('#invitation').inert,false);assert.equal(reduced.timers.length,0);assert.equal(reduced.sound.plays,0);
});
test('une invitation invalide garde l\u2019acc\u00e8s \u00e0 la r\u00e9cup\u00e9ration',async()=>{
 const ui=setup({invalid:true});await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.elements.get('#opening-content').hidden,true);assert.equal(ui.elements.get('#opening-error').hidden,false);assert.equal(ui.elements.get('#open-envelope').disabled,true);
});


test('le refus de lecture audio ne bloque pas l’invitation',async()=>{
 const ui=setup({audioRejected:true});await new Promise(resolve=>setImmediate(resolve));ui.elements.get('#open-envelope').click();
 await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.sound.plays,1);assert.ok(ui.timers.some(t=>t.ms===2400));
 ui.timers.find(t=>t.ms===2400).fn();assert.equal(ui.elements.get('#invitation').inert,false);assert.equal(ui.elements.get('#opening').hidden,true);
});
