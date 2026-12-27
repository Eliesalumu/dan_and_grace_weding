const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function element(){return {children:[],attrs:{},hidden:false,value:'',textContent:'',innerHTML:'',append(...nodes){this.children.push(...nodes)},prepend(...nodes){this.children.unshift(...nodes)},replaceChildren(...nodes){this.children=[...nodes]},setAttribute(key,value){this.attrs[key]=value},addEventListener(type,fn){this[type]=fn},focus(){},contains(){return false}}}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const allText=node=>[node.textContent,...node.children.flatMap(child=>allText(child))].join(' ');

test('le message de soif apparaît seulement dans la confirmation',()=>{
 const html=fs.readFileSync('public/invitation.html','utf8');
 assert.doesNotMatch(html,/À VOTRE SOIF/);assert.match(html,/VOTRE BOISSON/);assert.match(html,/id="drink-confirmation"/);assert.match(html,/À votre soif !/);
});

test('l’aperçu des boissons forme un rail tactile et les catégories restent évidentes',()=>{
 const css=fs.readFileSync('public/drinks.css','utf8'),script=fs.readFileSync('public/drinks-guest.js','utf8');
 const html=fs.readFileSync('public/invitation.html','utf8');assert.ok(html.indexOf('id="drink-options"')<html.indexOf('id="drink-selection-summary"'));assert.match(html,/<button type="button" id="drink-selection-summary"/);assert.doesNotMatch(css,/data-expanded=false\]>.drink-people/);
 assert.match(css,/scroll-snap-type:x proximity/);assert.match(css,/touch-action:auto/);assert.match(css,/-webkit-overflow-scrolling:touch/);assert.match(css,/GLISSEZ LES BOUTEILLES/);assert.match(css,/OUVRIR LA CARTE/);assert.match(css,/CHOISISSEZ UNE CATÉGORIE/);assert.match(script,/IntersectionObserver/);assert.match(script,/scrollWidth-options\.clientWidth/);assert.match(script,/requestAnimationFrame/);assert.match(script,/Voir toutes les boissons/);
});

test('le choix apparaît après le scan et reste distinct pour les deux invités',async()=>{
 const ids=['arrival-welcome','drink-people','drink-options','drink-loading','drink-status','drink-other-form','drink-other','drink-search','drink-categories','drink-selection','drink-selection-summary','drink-confirmation','drink-confirmation-art','drink-confirmation-copy'];
 const elements=Object.fromEntries(ids.map(id=>['#'+id,element()])),listeners={},calls=[];
 elements['.drink-picker']=element();
 elements['#drink-other-form'].hidden=true;
 const menu=[{label:'Castel',category:'Bières',art:'lager',image:'/drink-brands/castel-card.webp',isWater:false},{label:'Coca-Cola',category:'Sucrés',art:'cola',image:'/drink-brands/coca-cola-card.webp',isWater:false},{label:'Maltina',category:'Malts',art:'malt',image:'/drink-brands/maltina-card.webp',isWater:false},{label:'Eau',category:'Eau et jus',art:'water',isWater:true},{label:'Primus',category:'Bières',art:'lager',isWater:false,available:false}];
 const people=[{person:'primary',name:'Monsieur Jean',drink:null,orders:[],nextOrderAt:null},{person:'partner',name:'Madame Marie',drink:null,orders:[],nextOrderAt:null}];
 const document={querySelector:s=>elements[s],createElement:element,addEventListener(type,fn){listeners[type]=fn}};
 const fetch=async(url,options)=>{calls.push({url,options});if(options.method==='PUT'){const choice=JSON.parse(options.body),targets=choice.person==='both'?people:people.filter(p=>p.person===choice.person);targets.forEach(person=>{const order={id:calls.length+person.person.length,drink:choice.drink,servedAt:null,orderedAt:new Date().toISOString()};person.orders.push(order);person.drink=choice.drink;if(choice.drink!=='Eau')person.nextOrderAt=new Date(Date.now()+25*60*1000).toISOString()})}return {ok:true,json:async()=>({menu,people:people.map(p=>({...p,orders:p.orders.map(order=>({...order}))}))})}};
 vm.runInNewContext(fs.readFileSync('public/drinks-guest.js','utf8'),{document,fetch,sessionStorage:{getItem:()=> 'token'},Date});
 listeners['wedding:guest']({detail:{arrivedAt:null}});assert.equal(elements['#arrival-welcome'].hidden,true);assert.equal(calls.length,0);
 listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();
 assert.equal(elements['#arrival-welcome'].hidden,false);assert.equal(elements['#drink-people'].children.length,3);assert.match(allText(elements['#drink-people'].children[0]),/Pour nous deux/);assert.equal(elements['#drink-people'].children[0].attrs['aria-pressed'],'true');
 assert.equal(elements['#drink-selection'].attrs['data-expanded'],'false');assert.equal(elements['#drink-selection-summary'].attrs['aria-expanded'],'false');assert.match(elements['#drink-selection-summary'].textContent,/Voir toutes les boissons/);assert.match(elements['#drink-options'].attrs['aria-label'],/populaires/);
 let prevented=false;elements['#drink-selection-summary'].click({preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(elements['#drink-selection'].attrs['data-expanded'],'true');assert.equal(elements['#drink-selection-summary'].attrs['aria-expanded'],'true');assert.match(elements['#drink-selection-summary'].textContent,/R\u00e9duire/);
 elements['#drink-selection-summary'].click({preventDefault(){}});assert.equal(elements['#drink-selection'].attrs['data-expanded'],'false');
 elements['#drink-selection-summary'].click({preventDefault(){}});assert.equal(elements['#drink-selection'].attrs['data-expanded'],'true');
 const castel=elements['#drink-options'].children.find(option=>option.children[1]?.children[0]?.textContent==='Castel');assert.equal(castel.children[0].attrs['data-art'],'lager');
 assert.equal(castel.children[0].children[0].src,'/drink-brands/castel-card.webp');
 assert.deepEqual(elements['#drink-options'].children.slice(0,4).map(option=>option.children[1].children[0].textContent),['Eau','Castel','Maltina','Coca-Cola']);
 assert.equal(elements['#drink-options'].children.some(option=>option.children[1]?.children[0]?.textContent==='Primus'),false);
 elements['#drink-categories'].children.find(button=>button.textContent==='Bières').click();const unavailable=elements['#drink-options'].children.find(option=>option.children[1]?.children[0]?.textContent==='Primus');assert.equal(unavailable.disabled,true);assert.match(allText(unavailable),/Épuisée/);elements['#drink-categories'].children.find(button=>button.textContent==='Populaires').click();
 elements['#drink-people'].children[1].click();castel.click();await flush();
 assert.equal(people[0].drink,'Castel');assert.equal(people[1].drink,null);assert.match(elements['#drink-status'].textContent,/Marie/);
 elements['#drink-options'].children.find(option=>option.children[1].children[0].textContent==='Maltina').click();await flush();
 assert.equal(people[1].drink,'Maltina');assert.equal(elements['#drink-confirmation'].hidden,false);assert.match(elements['#drink-confirmation-copy'].textContent,/À votre soif/);assert.match(elements['#drink-confirmation-copy'].textContent,/Maltina/);
 assert.equal(elements['#drink-selection'].attrs['data-expanded'],'true');assert.match(elements['#drink-selection-summary'].textContent,/R\u00e9duire/);assert.doesNotMatch(elements['#drink-selection-summary'].textContent,/commande/i);
 elements['#drink-people'].children[0].click();elements['#drink-options'].children.find(option=>option.children[1].children[0].textContent==='Eau').click();await flush();
 assert.deepEqual(people.map(person=>person.drink),['Eau','Eau']);assert.match(elements['#drink-confirmation-copy'].textContent,/2 × Eau/);
 listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();assert.equal(calls.length,5);
 listeners['wedding:guest']({detail:{arrivedAt:null}});assert.equal(elements['#arrival-welcome'].hidden,true);
});

test('le carrousel suit le stock et propose aussi les boissons disponibles hors sélection populaire',async()=>{
 const ids=['arrival-welcome','drink-people','drink-options','drink-loading','drink-status','drink-other-form','drink-other','drink-search','drink-categories','drink-selection','drink-selection-summary','drink-confirmation','drink-confirmation-art','drink-confirmation-copy'];
 const elements=Object.fromEntries(ids.map(id=>['#'+id,element()])),listeners={};elements['.drink-picker']=element();elements['#drink-other-form'].hidden=true;
 let menu=[{label:'Castel',category:'Bières',available:true},{label:'Primus',category:'Bières',available:false},{label:'Tiger',category:'Bières',available:true}],person={person:'primary',name:'Jean',orders:[]};
 const document={querySelector:s=>elements[s],createElement:element,addEventListener(type,fn){listeners[type]=fn}};
 const fetch=async()=>({ok:true,json:async()=>({menu:menu.map(item=>({...item})),people:[{...person}]})});
 vm.runInNewContext(fs.readFileSync('public/drinks-guest.js','utf8'),{document,fetch,sessionStorage:{getItem:()=> 'token'},Date});
 const labels=()=>elements['#drink-options'].children.filter(option=>option.className==='drink-option').map(option=>option.children[1].children[0].textContent);
 listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();assert.deepEqual(labels(),['Castel','Tiger']);
 menu=[{label:'Castel',category:'Bières',available:false},{label:'Primus',category:'Bières',available:true},{label:'Tiger',category:'Bières',available:false}];
 listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();assert.deepEqual(labels(),['Primus']);
 menu=menu.map(item=>({...item,available:false}));listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();assert.deepEqual(labels(),[]);
});


test('une commande depuis le carrousel garde la liste fermee et montre la confirmation a cote',async()=>{
 const ids=['arrival-welcome','drink-people','drink-options','drink-loading','drink-status','drink-other-form','drink-other','drink-search','drink-categories','drink-selection','drink-selection-summary','drink-confirmation','drink-confirmation-art','drink-confirmation-copy'];
 const elements=Object.fromEntries(ids.map(id=>['#'+id,element()])),listeners={};elements['.drink-picker']=element();elements['#drink-other-form'].hidden=true;
 const person={person:'primary',name:'Jean',orders:[]},menu=[{label:'Castel',category:'Bi\u00e8res',art:'lager',isWater:false}];let scroll;
 elements['#drink-confirmation'].scrollIntoView=options=>{scroll=options};
 const document={querySelector:s=>elements[s],createElement:element,addEventListener(type,fn){listeners[type]=fn}};
 const fetch=async(url,options)=>{if(options.method==='PUT')person.orders.push({id:1,drink:'Castel'});return {ok:true,json:async()=>({menu,people:[person]})}};
 vm.runInNewContext(fs.readFileSync('public/drinks-guest.js','utf8'),{document,fetch,sessionStorage:{getItem:()=> 'token'},Date});
 listeners['wedding:guest']({detail:{arrivedAt:'2026-12-27'}});await flush();elements['#drink-options'].children[0].click();await flush();
 assert.equal(elements['#drink-selection'].attrs['data-expanded'],'false');assert.equal(elements['#drink-confirmation'].hidden,false);assert.match(elements['#drink-confirmation-copy'].textContent,/Castel/);assert.equal(scroll.block,'nearest');
 const html=fs.readFileSync('public/invitation.html','utf8');assert.ok(html.indexOf('id="drink-confirmation"')<html.indexOf('id="drink-options"'));
});

test('le protocole voit les totaux, les sièges et peut gérer le stock',async()=>{
 const ids=['[data-panel="drinks"]','#drinks-staff-status','#drinks-inventory-form','#drinks-inventory-grid','#drinks-inventory-status','#drinks-stats','#drinks-summary','#drinks-list','#drinks-filter','#drinks-search','#drinks-refresh','[data-tab="drinks"]'];
 const elements=Object.fromEntries(ids.map(id=>[id,element()]));elements['#drinks-filter'].value='all';
 const data={orderingOpen:true,menu:[{label:'Castel',category:'Bières',art:'lager'},{label:'Maltina',category:'Malt et énergie',art:'malt'}],people:[{id:'1',person:'primary',name:'Jean',table:'Jasmin',seat:1,drink:'Maltina',orders:[{id:1,drink:'Castel',servedAt:null},{id:2,drink:'Maltina',servedAt:null}]},{id:'2',person:'primary',name:'Marie',table:'Jasmin',seat:2,drink:'Castel',orders:[{id:3,drink:'Castel',servedAt:'date'}]},{id:'3',person:'primary',name:'Paul',table:'Jasmin',seat:3,drink:null,orders:[]}]};
 const document={querySelector:s=>elements[s],createElement:element,addEventListener(){},visibilityState:'visible'};
 vm.runInNewContext(fs.readFileSync('public/workspace-drinks.js','utf8'),{document,fetch:async()=>({ok:true,json:async()=>data}),setInterval(){},Date});
 elements['[data-tab="drinks"]'].click();await flush();
 assert.match(allText(elements['[data-panel="drinks"]'].children[0]),/Commandes ouvertes/);assert.match(allText(elements['[data-panel="drinks"]'].children[0]),/Fermer les commandes/);
 const card=elements['#drinks-summary'].children[0],cardText=allText(card);assert.match(cardText,/1 × Castel/);assert.match(cardText,/1 × Maltina/);assert.match(cardText,/Siège 1 Jean Castel · Maltina/);assert.match(cardText,/Siège 2 Marie Castel/);assert.match(cardText,/Siège 3 Paul Choix à demander/);assert.match(cardText,/1 choix à demander/);
 assert.equal(elements['#drinks-inventory-grid'].children.length,2);assert.match(elements['#drinks-inventory-status'].textContent,/2 disponibles/);
 assert.equal(elements['#drinks-list'].children.length,3);elements['#drinks-filter'].value='missing';elements['#drinks-filter'].change();assert.equal(elements['#drinks-list'].children.length,1);assert.equal(elements['#drinks-list'].children[0].children[0].children[0].textContent,'Paul');assert.match(allText(elements['#drinks-list'].children[0]),/Table Jasmin Siège 3/);
});

test('le service retire les commandes supprimées même si une autre fiche est ouverte',async()=>{
 const ids=['[data-panel="drinks"]','#drinks-staff-status','#drinks-inventory-form','#drinks-inventory-grid','#drinks-inventory-status','#drinks-stats','#drinks-summary','#drinks-list','#drinks-filter','#drinks-search','#drinks-refresh','[data-tab="drinks"]'];
 const elements=Object.fromEntries(ids.map(id=>[id,element()])),listeners={};elements['#drinks-filter'].value='all';elements['#drinks-inventory-form'].closest=()=>({open:true});
 const list=elements['#drinks-list'];list.querySelectorAll=()=>list.children.filter(card=>card.className==='drinks-person-card');
 let data={orderingOpen:true,menu:[{label:'Castel',category:'Bières'}],people:[{id:'1',person:'primary',name:'Jean',table:'RDC',seat:1,orders:[{id:1,drink:'Castel'}]},{id:'2',person:'primary',name:'Marie',table:'RDC',seat:2,orders:[{id:2,drink:'Castel'}]}]},tick;
 const document={querySelector:s=>elements[s],createElement:element,addEventListener(type,fn){listeners[type]=fn},visibilityState:'visible'};
 vm.runInNewContext(fs.readFileSync('public/workspace-drinks.js','utf8'),{document,fetch:async()=>({ok:true,json:async()=>data}),setInterval(fn){tick=fn},Date});
 elements['[data-tab="drinks"]'].click();await flush();for(const card of list.children){card.querySelector=()=>null;card.getAttribute=key=>card.attrs[key]}const oldCard=list.children.find(card=>card.attrs['data-person-key']==='2:primary');oldCard.querySelector=()=>({open:true});const oldInventory=elements['#drinks-inventory-grid'].children[0];
 data={...data,people:data.people.filter(person=>person.id==='2')};tick();await flush();assert.equal(list.children.length,1);assert.equal(list.children[0],oldCard);assert.equal(elements['#drinks-inventory-grid'].children[0],oldInventory);assert.doesNotMatch(allText(elements['#drinks-summary']),/Jean/);assert.match(allText(elements['#drinks-summary']),/Marie/);
 listeners['wedding:guest-deleted']({detail:{id:'2'}});assert.doesNotMatch(allText(elements['#drinks-summary']),/Marie/);assert.match(allText(list),/Aucune personne/);
});
