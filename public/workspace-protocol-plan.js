(()=>{
 const details=document.querySelector('#arrival-plan-details'),container=document.querySelector('#arrival-plan'),status=document.querySelector('#arrival-plan-status');
 let current=null,version=0,loading=false;
 const key=name=>String(name||'').normalize('NFC').toLocaleLowerCase('fr');
 window.updateProtocolPlan=(guest,forceOpen=false)=>{
  const changed=!current||!guest||current.id!==guest.id||key(current.table)!==key(guest.table);
  current=guest;
  if(changed){version++;loading=false;details.hidden=!guest;container.replaceChildren();status.textContent='';if(!guest){details.open=false;return}}
  if(changed||forceOpen){details.open=true;if(changed||!container.hasChildNodes())loadPlan()}
 };
 async function loadPlan(){
  if(!details.open||!current||loading)return;
  const guest=current,request=++version;loading=true;status.textContent='Chargement du plan…';container.replaceChildren();
  try{
   const [plan,response]=await Promise.all([api('/api/staff/floorplan'),fetch('/plan-salle.svg?v=room-plan-1')]);if(!response.ok)throw Error();
   const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
   svg.querySelectorAll('text').forEach(text=>{const y=Number(text.getAttribute('y'));if(y<145||y>=1700)text.remove()});
   svg.querySelectorAll('line').forEach(line=>{if(Number(line.getAttribute('y1'))>=1700)line.remove()});
   const groups=[...svg.querySelectorAll('g[data-table-id]')],honourName=String.fromCodePoint(71,97,114,231,111,110,115,32,101,116,32,102,105,108,108,101,115,32,100,8217,104,111,110,110,101,117,114);
   const fixed=new Set(groups.map(group=>group.dataset.name).filter(name=>plan.tables.some(table=>table.name===name)));fixed.add(honourName);
   const unnamed=plan.tables.filter(table=>!fixed.has(table.name));let index=0,found=false;
   groups.forEach(group=>{
    let name=group.dataset.name;const texts=[...group.querySelectorAll('text')];
    if(group.id==='T01'){name=honourName;group.dataset.name=name;texts[0].textContent='T01';texts.at(-1).textContent=name;texts.at(-1).setAttribute('font-size','8')}
    else if(!name||!plan.tables.some(table=>table.name===name)){name=unnamed[index++]?.name||'Sans nom';group.dataset.name=name;if(name!=='Sans nom')texts.at(-1).textContent=name;const title=group.querySelector('title');if(title)title.textContent=group.dataset.tableId+' — '+name}
    const record=plan.tables.find(table=>table.name===name),ellipses=[...group.querySelectorAll('ellipse')];ellipses.forEach((ellipse,i)=>{const radius=[60,58,52][i]||58;ellipse.setAttribute('rx',radius);ellipse.setAttribute('ry',radius)});
    if(!record)return;const center=ellipses[1]||ellipses[0],x=Number(center.getAttribute('cx')),y=Number(center.getAttribute('cy'));
    const seed=(value,start,step)=>[0,1,2,3,4,5].some(i=>value===start+i*step),defaultLayout=(record.x===50&&record.y===50)||(seed(record.x,10,16)&&seed(record.y,15,14));
    if(!defaultLayout)group.setAttribute('transform','translate('+(record.x*14-x)+' '+(record.y*18.7-y)+')');
    if(guest.table&&key(name)===key(guest.table)){
     found=true;group.classList.add('guest-table-highlight');group.setAttribute('aria-label','Table de l’invité : '+name);
     const finger=document.createElementNS('http://www.w3.org/2000/svg','text');finger.setAttribute('class','guest-table-finger');finger.setAttribute('x',x);finger.setAttribute('y',y-60);finger.setAttribute('text-anchor','middle');finger.setAttribute('font-size','112');finger.setAttribute('aria-hidden','true');finger.textContent='👇';group.append(finger);
     ellipses.forEach(ellipse=>{if(ellipse.getAttribute('stroke')!=='none'){ellipse.setAttribute('stroke','#1f563b');ellipse.setAttribute('stroke-width','6')}});
    }
   });
   if(request!==version||!details.open)return;
   container.replaceChildren(document.importNode(svg,true));status.textContent=!guest.table?'Aucune table attribuée pour le moment.':found?'Table '+guest.table+' indiquée sur le plan.':'Table '+guest.table+' non localisée sur le plan : contactez l’organisation.';
  }catch{if(request===version)status.textContent='Plan indisponible. Refermez puis rouvrez pour réessayer.'}
  finally{if(request===version)loading=false}
 }
 details.addEventListener('toggle',()=>{if(details.open&&!container.hasChildNodes())loadPlan()});
})();
