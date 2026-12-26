const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');

test('une invitation déjà ouverte actualise le nom, les sièges et le plan',async()=>{
 const source=fs.readFileSync('public/invitation.js','utf8');
 const render=source.slice(source.indexOf('const guestDetailsKey='),source.indexOf('async function renderFloorplan()'));
 const poll=source.slice(source.indexOf('async function refreshArrival()'),source.indexOf('setInterval(()=>{if(document.visibilityState'));
 const elements=new Map(),el=()=>({textContent:'',hidden:false,classList:{add(){},remove(){}}});
 const $=selector=>{if(!elements.has(selector))elements.set(selector,el());return elements.get(selector)};
 const initial={name:'Jean',title:'mr',partnerName:'',table:'Ancienne',seat:1,partnerSeat:null},next={...initial,partnerName:'Marie',partnerTitle:'mme',displayName:'Monsieur Jean et Madame Marie',table:'Nouvelle',seat:2,partnerSeat:3,arrivedAt:'2026-12-27'};
 let planCalls=0,guest=next;const events=[];
 const context={$,initial,api:async()=>({guest}),sessionStorage:{getItem:()=> 'token'},experienceWasOpen:false,document:{querySelector:$,dispatchEvent:event=>events.push(event)},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},Event:class{constructor(type){this.type=type}},renderFloorplan:()=>{planCalls++}};
 vm.runInNewContext(render+'\n'+poll+'\nlastGuestDetails=guestDetailsKey(initial);lastGuestTable=initial.table;this.poll=refreshArrival;',context);
 await context.poll();assert.equal($('#table-name').textContent,'Nouvelle');assert.equal($('#seat-number').textContent,'02 & 03');assert.equal($('#pass-name').textContent,'Monsieur Jean et Madame Marie');assert.equal($('[data-rsvp=declined]').textContent,'Nous ne pourrons pas venir');assert.equal(planCalls,1);assert.equal(events[0].detail.partnerName,'Marie');
 await context.poll();assert.equal(planCalls,1);
});
