const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function setup(hash=''){
 const elements=new Map(),calls=[],stored=new Map(),frames=[];let stopped=0;
 const el=()=>({hidden:false,value:'',textContent:'',dataset:{},style:{},elements:{role:{value:'admin'}},classList:{toggle(){}},addEventListener(k,fn){this[k]=fn},querySelector(){return el()},querySelectorAll(){return []},append(){},replaceChildren(){},reset(){this.resetCalled=true},play:async()=>{},videoWidth:400,videoHeight:400,readyState:2,getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(4),width:1,height:1})})});
 const $=s=>{if(!elements.has(s))elements.set(s,el());return elements.get(s)};
 const guest={id:'guest-1',name:'Camille',table:'Jasmin',seat:3,arrivedAt:null};
 const context={document:{hidden:false,querySelector:$,querySelectorAll:()=>[],createElement:el,addEventListener(){}},window:{addEventListener(){}},location:{hash,pathname:'/workspace.html',search:'',origin:'https://mariage.example'},history:{replaceState(){}},sessionStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},URLSearchParams,Date,Intl,Blob,URL,FormData:class{constructor(){return new Map([['role','staff'],['password','secret']])}},confirm:()=>true,prompt:()=>null,navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++}}]})}},jsQR:()=>({data:'code-valid'}),requestAnimationFrame:fn=>frames.push(fn),setTimeout,fetch:async(url,options={})=>{calls.push({url,options});let data={};if(url==='/api/login')data={role:'staff'};if(url==='/api/staff/guests'||(url==='/api/admin/tables'&&!options.method))data=[];if(url==='/api/admin/guests')data={token:'invitation-token',code:'CODE'};if(url==='/api/staff/resolve')data=guest;return {ok:true,json:async()=>data}}};
 vm.runInNewContext(fs.readFileSync('public/workspace.js','utf8'),context);
 return {elements,calls,frames,stopped:()=>stopped};
}
test('le scanner lit et confirme un pass sans BarcodeDetector',async()=>{
 const ui=setup();await ui.elements.get('#scan-open').click();assert.equal(ui.elements.get('#scanner').hidden,false);
 ui.frames[0](200);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ui.stopped(),1);assert.equal(ui.elements.get('#scanner').hidden,true);
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/resolve').options.body).token,'code-valid');
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/checkin').options.body).id,'guest-1');
});
test('un QR ouvert par l’appareil photo attend la connexion du contrôleur',async()=>{
 const ui=setup('#pass=pass123');assert.equal(ui.elements.get('#login-pass-hint').hidden,false);assert.equal(ui.elements.get('#login').elements.role.value,'staff');
 assert.equal(ui.calls.length,0);const form=ui.elements.get('#login');await form.submit({preventDefault(){},currentTarget:form});
 assert.equal(JSON.parse(ui.calls.find(x=>x.url==='/api/staff/resolve').options.body).token,'pass123');
 assert.ok(ui.calls.some(x=>x.url==='/api/staff/checkin'));
});
test('la création de table fonctionne après la fin de l’événement de soumission',async()=>{
 const ui=setup(),form=ui.elements.get('#table-form');const event={preventDefault(){},currentTarget:form};
 const done=form.submit(event);event.currentTarget=null;await done;
 assert.equal(form.resetCalled,true);assert.equal(ui.elements.get('#plan-message').textContent,'Table ajoutée.');
 assert.ok(ui.calls.some(x=>x.url==='/api/admin/tables'&&x.options.method==='POST'));
});
test('la création d’un invité conserve son formulaire après la réponse du serveur',async()=>{
 const ui=setup(),form=ui.elements.get('#create-form');const event={preventDefault(){},currentTarget:form};
 const done=form.submit(event);event.currentTarget=null;await done;
 assert.equal(form.resetCalled,true);assert.equal(ui.elements.get('#created').hidden,false);
 assert.match(ui.elements.get('#created-link').value,/invitation-token/);
 assert.equal(ui.elements.get('#create-message').textContent,'');
});
