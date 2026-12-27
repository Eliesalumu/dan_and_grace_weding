const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('le plan du protocole indique la table et respecte les positions enregistrées',async()=>{
 const events={},details={open:false,hidden:true,addEventListener:(name,fn)=>events[name]=fn},container={children:[],replaceChildren(...items){this.children=items},hasChildNodes(){return this.children.length>0}},status={};
 const ellipse=()=>({attrs:{cx:'300',cy:'400',stroke:'#aaa'},getAttribute(key){return this.attrs[key]},setAttribute(key,value){this.attrs[key]=value}}),ellipses=[ellipse(),ellipse()];
 const group={id:'T02',dataset:{name:'RDC',tableId:'T02'},attrs:{},classList:{add(value){this.value=value}},querySelectorAll(selector){return selector==='ellipse'?ellipses:[]},setAttribute(name,value){this.attrs[name]=value},append(item){this.finger=item}};
 const svg={querySelectorAll(selector){return selector==='g[data-table-id]'?[group]:[]}};
 const document={querySelector(selector){return {'#arrival-plan-details':details,'#arrival-plan':container,'#arrival-plan-status':status}[selector]},createElementNS(){return {setAttribute(name,value){this[name]=value}}},importNode(node){return node}};
 const window={},api=async()=>({tables:[{name:'RDC',x:40,y:60}]}),fetch=async()=>({ok:true,text:async()=>'<svg/>'}),DOMParser=class{parseFromString(){return {documentElement:svg}}};
 vm.runInNewContext(fs.readFileSync('public/workspace-protocol-plan.js','utf8'),{document,window,api,fetch,DOMParser,Promise});
 window.updateProtocolPlan({id:'1',table:'rdc'});assert.equal(details.hidden,false);assert.equal(details.open,true);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(group.classList.value,'guest-table-highlight');assert.equal(group.attrs.transform,'translate(260 722)');assert.equal(group.attrs['aria-label'],'Table de l’invité : RDC');assert.equal(status.textContent,'Table rdc indiquée sur le plan.');assert.equal(container.children[0],svg);
 details.open=false;events.toggle();assert.equal(details.open,false);window.updateProtocolPlan({id:'1',table:'rdc'});assert.equal(details.open,false);window.updateProtocolPlan({id:'1',table:'rdc'},true);assert.equal(details.open,true);
 window.updateProtocolPlan({id:'2',table:null});assert.equal(details.open,true);await new Promise(resolve=>setImmediate(resolve));assert.equal(status.textContent,'Aucune table attribuée pour le moment.');
 window.updateProtocolPlan(null);assert.equal(details.hidden,true);
});
