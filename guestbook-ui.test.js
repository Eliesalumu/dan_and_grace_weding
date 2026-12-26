const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('le livre suit la section boissons et précède le programme',()=>{
 const html=fs.readFileSync('public/invitation.html','utf8');
 const drinks=html.indexOf('id="arrival-welcome"'),book=html.indexOf('id="livre-dor"'),program=html.indexOf('id="carte"');
 assert.ok(drinks>=0&&drinks<book&&book<program);
 assert.match(html,/<\/section><\/section>\s*<div class="guestbook-invitation" id="livre-dor">/);
});

test('le son joue à l’ouverture, pas à la fermeture ni quand le livre est indisponible',async()=>{
 const button={disabled:false},field={value:'',disabled:false,focus(){}},status={textContent:''};
 const form={querySelector:()=>button,addEventListener(){}};
 const details={hidden:true,open:false},cover={addEventListener(type,handler){this[type]=handler}},sound={plays:0,play(){this.plays++;return Promise.resolve()}};
 const elements={'#guestbook-form':form,'#guestbook-message':field,'#guestbook-status':status,'#guestbook-details':details,'#guestbook-open':cover,'#guestbook-opening-sound':sound,'#guestbook-availability':{},'#guestbook-check':{addEventListener(){}}};
 const document={querySelector:s=>elements[s],addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('public/guestbook.js','utf8'),{document,setInterval(){},Intl,Date,sessionStorage:{getItem:()=> 'token'},fetch:async()=>({ok:true,json:async()=>({open:true})})});
 await new Promise(resolve=>setImmediate(resolve));
 cover.click();assert.equal(sound.plays,1);assert.equal(sound.volume,.4);
 details.open=true;cover.click();assert.equal(sound.plays,1);
 details.open=false;details.hidden=true;cover.click();assert.equal(sound.plays,1);
});

test('un invité retrouve et modifie son mot depuis le formulaire',async()=>{
 const button={disabled:false},field={value:'',disabled:false,focus(){}},status={textContent:''},form={querySelector:()=>button,addEventListener(type,handler){this[type]=handler}};
 const elements={'#guestbook-form':form,'#guestbook-message':field,'#guestbook-status':status,'#guestbook-details':{hidden:true},'#guestbook-availability':{hidden:false,textContent:''},'#guestbook-check':{hidden:true,addEventListener(type,fn){this[type]=fn}}},calls=[];
 const context={document:{querySelector:s=>elements[s],addEventListener(){}},setInterval(){},Intl,Date,sessionStorage:{getItem:()=> 'token'},fetch:async(url,options={})=>{
  calls.push({url,options});return {ok:true,json:async()=>options.method==='PUT'?{message:JSON.parse(options.body).message}:{message:'Un premier mot'} };
 }};
 vm.runInNewContext(fs.readFileSync('public/guestbook.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(field.value,'Un premier mot');assert.equal(field.disabled,false);
 field.value='Tous nos vœux !';await form.submit({preventDefault(){}});
 assert.equal(JSON.parse(calls[1].options.body).message,'Tous nos vœux !');
 assert.equal(calls[1].options.headers.Authorization,'Bearer token');
 assert.equal(field.value,'');assert.equal(field.disabled,false);
 assert.match(status.textContent,/bien été enregistré/);
});


test('un échec conserve le message pour réessayer',async()=>{
 const button={disabled:false},field={value:'',disabled:false,focus(){}},status={textContent:''},form={querySelector:()=>button,addEventListener(type,handler){this[type]=handler}};
 const elements={'#guestbook-form':form,'#guestbook-message':field,'#guestbook-status':status,'#guestbook-details':{hidden:true},'#guestbook-availability':{hidden:false,textContent:''},'#guestbook-check':{hidden:true,addEventListener(type,fn){this[type]=fn}}};
 const context={document:{querySelector:s=>elements[s],addEventListener(){}},setInterval(){},Intl,Date,sessionStorage:{getItem:()=> 'token'},fetch:async(url,options={})=>options.method==='PUT'?{ok:false,json:async()=>({error:'Envoi impossible.'})}:{ok:true,json:async()=>({message:''})}};
 vm.runInNewContext(fs.readFileSync('public/guestbook.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 field.value='Un message précieux';await form.submit({preventDefault(){}});
 assert.equal(field.value,'Un message précieux');assert.equal(field.disabled,false);assert.equal(button.disabled,false);
 assert.equal(status.textContent,'Envoi impossible.');
});

test('le livre verrouill\u00e9 s\u2019ouvre automatiquement apr\u00e8s mise \u00e0 jour de l\u2019acc\u00e8s',async()=>{
 const button={disabled:false},field={value:'',disabled:false,focus(){}},status={textContent:''},form={querySelector:()=>button,addEventListener(type,handler){this[type]=handler}};
 const details={hidden:true},availability={hidden:false,textContent:''},check={hidden:true,addEventListener(type,fn){this[type]=fn}},cover={addEventListener(type,fn){this[type]=fn},setAttribute(key,value){this[key]=value}},label={};
 const elements={'#guestbook-form':form,'#guestbook-message':field,'#guestbook-status':status,'#guestbook-details':details,'#guestbook-availability':availability,'#guestbook-check':check,'#guestbook-open':cover,'.guestbook-action-label':label};
 let open=false,poll;const listeners={};
 const context={document:{querySelector:s=>elements[s],addEventListener(type,fn){listeners[type]=fn}},setInterval:fn=>{poll=fn},Intl,Date,sessionStorage:{getItem:()=> 'token'},fetch:async()=>({ok:true,json:async()=>({open,opensAt:'2026-12-26T23:00:00.000Z',message:''})})};
 vm.runInNewContext(fs.readFileSync('public/guestbook.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(details.hidden,false);assert.equal(cover['aria-disabled'],'true');assert.match(label.textContent,/DISPONIBLE/);assert.equal(check.hidden,false);assert.match(availability.textContent,/27 d\u00e9cembre 2026.*minuit/);
 let prevented=false;cover.click({preventDefault(){prevented=true}});assert.equal(prevented,true);
 open=true;assert.equal(typeof poll,'function');listeners['wedding:arrival']();await new Promise(resolve=>setImmediate(resolve));assert.equal(details.hidden,false);assert.equal(cover['aria-disabled'],'false');assert.equal(field.disabled,false);assert.equal(availability.hidden,true);
});
