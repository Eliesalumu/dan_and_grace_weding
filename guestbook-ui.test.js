const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('un invité retrouve et modifie son mot depuis le formulaire',async()=>{
 const button={disabled:false},field={value:'',disabled:false,focus(){}},status={textContent:''},form={querySelector:()=>button,addEventListener(type,handler){this[type]=handler}};
 const elements={'#guestbook-form':form,'#guestbook-message':field,'#guestbook-status':status},calls=[];
 const context={document:{querySelector:s=>elements[s]},sessionStorage:{getItem:()=> 'token'},fetch:async(url,options={})=>{
  calls.push({url,options});return {ok:true,json:async()=>options.method==='PUT'?{message:JSON.parse(options.body).message}:{message:'Un premier mot'} };
 }};
 vm.runInNewContext(fs.readFileSync('public/guestbook.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(field.value,'Un premier mot');assert.equal(field.disabled,false);
 field.value='Tous nos vœux !';await form.submit({preventDefault(){}});
 assert.equal(JSON.parse(calls[1].options.body).message,'Tous nos vœux !');
 assert.equal(calls[1].options.headers.Authorization,'Bearer token');
 assert.match(status.textContent,/bien été enregistré/);
});
