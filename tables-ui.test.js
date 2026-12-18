const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('le formulaire recharge les tables et adapte le si\u00e8ge \u00e0 la capacit\u00e9',async()=>{
 const html=fs.readFileSync('public/workspace.html','utf8');assert.match(html,/<select name="table" id="create-table"/);
 const elements=new Map();
 function el(){return {value:'',disabled:false,required:false,textContent:'',children:[],addEventListener(type,fn){this[type]=fn},replaceChildren(...items){this.children=items},append(item){this.children.push(item)}}}
 const $=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id)};
 let available=[{name:'Jasmin',capacity:8}],fail=false;
 const context={$,node:(tag,text)=>Object.assign(el(),{textContent:text}),api:async()=>{if(fail)throw Error('Indisponible');return available}};
 const source=fs.readFileSync('public/workspace.js','utf8');const begin=source.indexOf('let tables=[],selectedTable=null;'),end=source.indexOf('async function loadPlan()',begin);
 vm.runInNewContext(source.slice(begin,end)+'\nthis.load=loadTableOptions;',context);
 await context.load();assert.equal($('#create-table').disabled,false);assert.equal($('#create-submit').disabled,false);assert.deepEqual($('#create-table').children.map(x=>x.value),['','Jasmin']);
 $('#create-table').value='Jasmin';$('#create-table').change();assert.equal($('#create-seat').required,true);assert.equal($('#create-seat').max,'8');
 available=[...available,{name:'Fleur Bleue',capacity:6}];await context.load();assert.equal($('#create-table').value,'Jasmin');assert.deepEqual($('#create-table').children.map(x=>x.value),['','Jasmin','Fleur Bleue']);
 $('#create-table').value='';$('#create-table').change();assert.equal($('#create-seat').disabled,true);
 fail=true;await context.load();assert.equal($('#create-submit').disabled,true);assert.match($('#create-table-hint').textContent,/Impossible/);
});
