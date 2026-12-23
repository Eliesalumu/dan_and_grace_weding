const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('le workspace reste stable sur mobile sans zoom automatique ni tableau débordant',()=>{const html=fs.readFileSync('public/workspace.html','utf8'),css=fs.readFileSync('public/workspace-stability.css','utf8');assert.match(html,/drinks\.css"><link rel="stylesheet" href="workspace-stability\.css(?:\?[^\"]+)?"/);assert.match(css,/font-size:16px!important/);assert.match(css,/\.table-wrap table\{display:block;width:100%;min-width:0\}/);assert.match(css,/overflow-x:clip/)});
test('le bouton WhatsApp repéré reste vert dans les cartes mobiles',()=>{const css=fs.readFileSync('public/workspace-stability.css','utf8');const general=css.indexOf('.workspace .table-wrap td button{'),highlight=css.indexOf('.workspace .table-wrap td button.whatsapp-highlight{');assert.ok(highlight>general);assert.match(css.slice(highlight),/^\.workspace \.table-wrap td button\.whatsapp-highlight\{[^}]*background:#188b4b;color:#fff/)});
test('le formulaire propose uniquement les places libres et les tables non pleines',async()=>{
 const html=fs.readFileSync('public/workspace.html','utf8');assert.match(html,/<form id="create-form" class="form-grid" novalidate>/);assert.match(html,/<select name="table" id="create-table"/);assert.match(html,/<select name="seat" id="create-seat"/);assert.match(html,/<select name="partnerSeat" id="create-partner-seat"/);assert.ok(html.indexOf('id="whatsapp"')<html.indexOf('id="copy-link"'));
 const elements=new Map();
 function el(){return {value:'',disabled:false,required:false,textContent:'',children:[],addEventListener(type,fn){this[type]=fn},replaceChildren(...items){this.children=items},append(item){this.children.push(item)}}}
 const $=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id)};
 let available=[{name:'Jasmin',capacity:4,availableSeats:[1,3,4]},{name:'Pleine',capacity:2,availableSeats:[]}],fail=false;
 const context={$,createTables:[],createTablesReady:false,node:(tag,text)=>Object.assign(el(),{textContent:text}),api:async()=>{if(fail)throw Error('Indisponible');return available}};$('#invitation-type').value='individual';
 const source=fs.readFileSync('public/workspace.js','utf8');const begin=source.indexOf('const neededSeats='),end=source.indexOf('async function loadPlan()',begin);
 vm.runInNewContext(source.slice(begin,end)+'\nthis.load=loadTableOptions;this.populate=populateCreateTables;',context);
 await context.load();assert.equal($('#create-table').disabled,false);assert.equal($('#create-submit').disabled,false);assert.deepEqual($('#create-table').children.map(x=>x.value),['','__none__','table:Jasmin']);
 $('#create-table').value='table:Jasmin';$('#create-table').change();assert.equal($('#create-seat').required,true);assert.deepEqual($('#create-seat').children.map(x=>x.value),['','1','3','4']);
 $('#invitation-type').value='couple';context.populate();$('#create-table').value='table:Jasmin';$('#create-table').change();$('#create-seat').value='1';$('#create-seat').change();assert.equal($('#create-partner-seat').value,'3');assert.deepEqual($('#create-partner-seat').children.map(x=>x.value),['','3','4']);
 $('#invitation-type').value='individual';context.populate();$('#create-table').value='table:Jasmin';$('#create-table').change();
 $('#create-seat').value='3';available=[{name:'Jasmin',capacity:4,availableSeats:[1,4]},{name:'Fleur Bleue',capacity:2,availableSeats:[1,2]}];await context.load();
 assert.equal($('#create-table').value,'table:Jasmin');assert.equal($('#create-seat').value,'');assert.deepEqual($('#create-seat').children.map(x=>x.value),['','1','4']);
 available=[{name:'Jasmin',capacity:4,availableSeats:[]},{name:'Fleur Bleue',capacity:2,availableSeats:[1,2]}];await context.load();assert.equal($('#create-table').value,'');assert.deepEqual($('#create-table').children.map(x=>x.value),['','__none__','table:Fleur Bleue']);
 $('#create-table').value='__none__';$('#create-table').change();assert.equal($('#create-seat').disabled,true);
 fail=true;await context.load();assert.equal($('#create-submit').disabled,true);assert.match($('#create-table-hint').textContent,/Impossible/);
});
test('le plan propose des actions visibles pour modifier et supprimer chaque table',()=>{const source=fs.readFileSync('public/workspace.js','utf8'),css=fs.readFileSync('public/plan.css','utf8');assert.match(source,/action\('Modifier'/);assert.match(source,/action\('Supprimer'/);assert.match(source,/method:'DELETE'/);assert.match(source,/newName/);assert.match(css,/\.table-manager-card/);assert.match(css,/\.table-delete/)})
