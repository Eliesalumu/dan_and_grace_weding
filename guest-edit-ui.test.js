const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('le formulaire modifie le type et le placement avec les places disponibles',async()=>{
 const ids=['type','table','seat','partner-seat','partner-fields','partner-seat-field','name','title-primary','partner-name','partner-title','message','save','table-hint','notice','close','cancel'];
 function element(){return {value:'',children:[],hidden:false,disabled:false,addEventListener(type,fn){this[type]=fn},replaceChildren(...items){this.children=items},append(item){this.children.push(item)}}}
 const elements=Object.fromEntries(ids.map(id=>['#guest-edit-'+id,element()])),dialog=element(),form=element();
 dialog.showModal=()=>{dialog.open=true};dialog.close=()=>{dialog.open=false;dialog.closeHandler?.()};dialog.addEventListener=(type,fn)=>{if(type==='close')dialog.closeHandler=fn};form.reportValidity=()=>true;
 elements['#guest-edit-dialog']=dialog;elements['#guest-edit-form']=form;
 const calls=[],document={querySelector:s=>elements[s],createElement:()=>element()},window={};
 const api=async(url,options)=>{calls.push({url,options});return url.startsWith('/api/admin/tables')?[{name:'Ancienne',availableSeats:[1,2]},{name:'Nouvelle',availableSeats:[2,3]},{name:'Une place',availableSeats:[1]},{name:'Complete',availableSeats:[]}]:{ok:true}};
 vm.runInNewContext(fs.readFileSync('public/workspace-guest-editor.js','utf8'),{document,window,api,showMessage(){},refresh:async()=>{},confirm:()=>true});
 window.openGuestEditor({id:'guest-1',name:'Jean',title:'mr',table:'ancienne',seat:1});await flush();
 assert.equal(dialog.open,true);assert.match(calls[0].url,/excludeGuestId=guest-1/);assert.equal(elements['#guest-edit-seat'].value,'1');assert.equal(elements['#guest-edit-table'].value,'table:Ancienne');assert.ok(elements['#guest-edit-table'].children.some(item=>item.value==='table:Une place'));assert.ok(!elements['#guest-edit-table'].children.some(item=>item.value==='table:Complete'));
 elements['#guest-edit-type'].value='couple';elements['#guest-edit-type'].change();assert.equal(elements['#guest-edit-partner-fields'].hidden,false);assert.ok(!elements['#guest-edit-table'].children.some(item=>item.value==='table:Une place'));assert.equal(elements['#guest-edit-partner-seat'].value,'2');
 elements['#guest-edit-partner-name'].value='Marie';elements['#guest-edit-partner-title'].value='mme';elements['#guest-edit-table'].value='table:Nouvelle';elements['#guest-edit-table'].change();
 assert.equal(elements['#guest-edit-seat'].value,'');elements['#guest-edit-seat'].value='2';elements['#guest-edit-seat'].change();assert.equal(elements['#guest-edit-partner-seat'].value,'3');
 await form.submit({preventDefault(){}});const body=JSON.parse(calls[1].options.body);
 assert.equal(body.table,'Nouvelle');assert.equal(body.seat,'2');assert.equal(body.partnerSeat,'3');assert.equal(body.partnerName,'Marie');assert.equal(dialog.open,false);
});
