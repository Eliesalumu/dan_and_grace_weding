const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup({reduced=false,invalid=false,audioRejected=false}={}){
 const elements=new Map(),timers=[],bodyClasses=new Set(),vibrations=[];
 function el(){return {hidden:false,disabled:false,inert:false,textContent:'',value:'0',style:{},dataset:{},children:[],classList:{add(){},remove(){}},addEventListener(type,fn){this[type]=fn},append(child){this.children.push(child)},removeAttribute(){}}}
 const ids=['rsvp-prompt','opening','opening-greeting','opening-content','opening-error','open-envelope','skip','invitation','guest-first','guest-message','pass-name','event-date','event-place','event-address','event-city','event-reference','event-note','event-note-details','event-map','event-dress','rsvp-status','place-values','table-name','seat-label','seat-number','seat-message','plan-label','qr','download-pass','guest-plan','calendar'];ids.forEach(id=>elements.set('#'+id,el()));
 elements.get('#open-envelope').disabled=true;elements.get('#invitation').hidden=true;elements.get('#opening-error').hidden=true;
 const sound={plays:0,pauses:0,currentTime:0,volume:1,muted:false,loop:false,paused:true,play(){this.plays++;if(audioRejected)return Promise.reject(Error('audio bloqué'));this.paused=false;return Promise.resolve()},pause(){this.pauses++;this.paused=true}};elements.set('#door-sound',sound);
 const document={body:{classList:{add:x=>bodyClasses.add(x),remove:x=>bodyClasses.delete(x)}},querySelector:s=>elements.get(s),querySelectorAll:()=>[],createElement:el,dispatchEvent(){},addEventListener(){}};
 const data=new Map();
 const context={document,navigator:{vibrate:pattern=>vibrations.push(pattern)},Event:class{},CustomEvent:class{},location:{hash:'#invitation=secret',pathname:'/invitation.html'},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)},matchMedia:()=>({matches:reduced}),setInterval(){},setTimeout:(fn,ms)=>timers.push({fn,ms}),Intl,Date,URL,Blob,encodeURIComponent,decodeURIComponent,fetch:async url=>invalid&&url==='/api/me'?{ok:false,json:async()=>({error:'Invitation invalide'})}:{ok:true,json:async()=>url==='/api/me'?{guest:{name:'Camille',rsvp:'pending'},event:{date:'2026-12-27T19:00:00+01:00',venue:'Astrout',message:'Bienvenue'}}:url==='/api/pass'?{image:'data:image/png;base64,test'}:{tables:[]}}};
 vm.runInNewContext(fs.readFileSync('public/invitation.js','utf8'),context);return {elements,timers,bodyClasses,sound,vibrations};
}
test('les portes s\u2019ouvrent puis rendent l\u2019invitation interactive',async()=>{
 const html=fs.readFileSync('public/invitation.html','utf8');assert.match(html,/wedding-door\.css/);assert.match(html,/door-leaf door-left/);assert.match(html,/door-leaf door-right/);assert.match(html,/<audio id="door-sound" src="\/door-reveal\.mp3"/);assert.match(html,/type="range"/);assert.match(html,/GLISSEZ POUR OUVRIR/);
 const ui=setup();await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.elements.get('#invitation').inert,true);assert.equal(ui.elements.get('#open-envelope').disabled,false);assert.equal(ui.sound.plays,0);
 ui.elements.get('#open-envelope').pointerdown();ui.elements.get('#open-envelope').value='100';ui.elements.get('#open-envelope').input();ui.elements.get('#open-envelope').pointerup();assert.equal(ui.sound.plays,1);assert.equal(ui.sound.muted,false);assert.equal(ui.sound.volume,.55);assert.equal(ui.elements.get('#opening').hidden,false);assert.equal(ui.elements.get('#invitation').inert,true);assert.equal(ui.bodyClasses.has('opening-active'),true);
 const animation=ui.timers.find(t=>t.ms===2400);assert.ok(animation);animation.fn();assert.equal(ui.elements.get('#opening').hidden,true);assert.equal(ui.elements.get('#invitation').inert,false);assert.equal(ui.bodyClasses.has('opening-active'),false);assert.equal(ui.bodyClasses.has('invitation-revealed'),true);assert.equal(ui.sound.pauses,1);
});
test('le glissement vibre puis joue le son seulement au bout',async()=>{
 const ui=setup();await new Promise(resolve=>setImmediate(resolve));const opener=ui.elements.get('#open-envelope');
 opener.pointerdown();assert.equal(ui.sound.plays,1);assert.equal(ui.sound.muted,true);assert.deepEqual(ui.vibrations,[12]);
 opener.value='35';opener.input();assert.equal(ui.sound.muted,true);assert.deepEqual(ui.vibrations,[12,8]);
 opener.value='100';opener.input();assert.equal(ui.sound.muted,true);assert.equal(ui.timers.length,0);opener.pointerup();assert.equal(ui.sound.muted,false);assert.equal(ui.sound.volume,.55);assert.deepEqual(Array.from(ui.vibrations.at(-1)),[20,25,50]);assert.ok(ui.timers.some(t=>t.ms===2400));
});
test('passer l\u2019animation ouvre imm\u00e9diatement et le mouvement r\u00e9duit est respect\u00e9',async()=>{
 const normal=setup();await new Promise(resolve=>setImmediate(resolve));normal.elements.get('#skip').click();assert.equal(normal.elements.get('#opening').hidden,true);assert.equal(normal.elements.get('#invitation').inert,false);assert.equal(normal.timers.length,0);assert.equal(normal.sound.plays,0);
 const reduced=setup({reduced:true});await new Promise(resolve=>setImmediate(resolve));assert.equal(reduced.elements.get('#opening').hidden,true);assert.equal(reduced.elements.get('#invitation').inert,false);assert.equal(reduced.timers.length,0);assert.equal(reduced.sound.plays,0);
});
test('une invitation invalide garde l\u2019acc\u00e8s \u00e0 la r\u00e9cup\u00e9ration',async()=>{
 const ui=setup({invalid:true});await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.elements.get('#opening-content').hidden,true);assert.equal(ui.elements.get('#opening-error').hidden,false);assert.equal(ui.elements.get('#open-envelope').disabled,true);
});


test('le refus de lecture audio ne bloque pas l’invitation',async()=>{
 const ui=setup({audioRejected:true});await new Promise(resolve=>setImmediate(resolve));ui.elements.get('#open-envelope').pointerdown();await new Promise(resolve=>setImmediate(resolve));ui.elements.get('#open-envelope').value='100';ui.elements.get('#open-envelope').input();ui.elements.get('#open-envelope').pointerup();
 await new Promise(resolve=>setImmediate(resolve));assert.equal(ui.sound.plays,2);assert.ok(ui.timers.some(t=>t.ms===2400));
 ui.timers.find(t=>t.ms===2400).fn();assert.equal(ui.elements.get('#invitation').inert,false);assert.equal(ui.elements.get('#opening').hidden,true);
});
