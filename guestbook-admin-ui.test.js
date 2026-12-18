const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('l\u2019administrateur peut ouvrir le livre puis revenir au mode automatique',async()=>{
 const el=()=>({disabled:false,textContent:'',addEventListener(type,fn){this[type]=fn},replaceChildren(){},append(){}});
 const tab=el(),button=el(),status=el(),list=el(),messages=el(),refresh=el();
 const elements={'[data-tab="guestbook"]':tab,'#guestbook-list':list,'#guestbook-admin-status':messages,'#guestbook-access-status':status,'#guestbook-access-toggle':button,'#guestbook-refresh':refresh};
 let manual=false;const context={document:{querySelector:s=>elements[s],createElement:el},Intl,Date,api:async(url,options)=>{if(url==='/api/admin/guestbook')return [];if(options?.method==='PUT')manual=JSON.parse(options.body).manual;return {manual,open:manual}}};
 vm.runInNewContext(fs.readFileSync('public/workspace-guestbook.js','utf8'),context);tab.click();await new Promise(resolve=>setImmediate(resolve));
 assert.match(status.textContent,/automatique/);await button.click();assert.equal(manual,true);assert.match(status.textContent,/Ouvert manuellement/);
 await button.click();assert.equal(manual,false);assert.match(button.textContent,/Ouvrir/);
});
