(() => {
 const dialog=document.querySelector('#guest-edit-dialog'),form=document.querySelector('#guest-edit-form');
 const get=id=>document.querySelector('#guest-edit-'+id);
 const type=get('type'),table=get('table'),seat=get('seat'),partnerSeat=get('partner-seat'),partnerFields=get('partner-fields'),partnerSeatField=get('partner-seat-field'),name=get('name'),title=get('title-primary'),partnerName=get('partner-name'),partnerTitle=get('partner-title'),message=get('message'),save=get('save'),hint=get('table-hint');
 let current=null,tables=[],requestVersion=0;
 const option=(value,label)=>{const item=document.createElement('option');item.value=value;item.textContent=label;return item};
 const selectedTable=()=>tables.find(item=>'table:'+item.name===table.value);
 const tableKey=value=>String(value||'').normalize('NFC').toLocaleLowerCase('fr');
 function populateTables(preferredTable){
  const minimum=type.value==='couple'?2:1,eligible=tables.filter(item=>item.availableSeats.length>=minimum);
  table.replaceChildren(option('','Choisir une table'),option('__none__','Sans table pour le moment'));
  eligible.forEach(item=>table.append(option('table:'+item.name,item.name+' · '+item.availableSeats.length+' libre'+(item.availableSeats.length===1?'':'s'))));
  const preferredName=preferredTable.startsWith('table:')?preferredTable.slice(6):preferredTable;
  const match=eligible.find(item=>tableKey(item.name)===tableKey(preferredName));
  table.value=preferredTable==='__none__'?'__none__':match?'table:'+match.name:'';
 }
 function populateSeats(preferredSeat='',preferredPartner='',suggestPartner=false){
  const selected=selectedTable(),available=selected?.availableSeats||[],first=String(preferredSeat||'');
  seat.replaceChildren(option('',selected?'Choisir un siège':'Choisissez une table'));
  available.forEach(number=>seat.append(option(String(number),'Siège '+number)));
  seat.value=available.includes(Number(first))?first:'';seat.disabled=!selected;seat.required=!!selected;
  const choices=available.filter(number=>number!==Number(seat.value)),second=String(preferredPartner||'');
  partnerSeat.replaceChildren(option('',seat.value?'Choisir un siège':'Choisissez le premier siège'));
  choices.forEach(number=>partnerSeat.append(option(String(number),'Siège '+number)));
  partnerSeat.value=choices.includes(Number(second))?second:'';
  if(suggestPartner&&!partnerSeat.value&&seat.value){const suggested=choices.includes(Number(seat.value)+1)?Number(seat.value)+1:choices[0];if(suggested)partnerSeat.value=String(suggested)}
  partnerSeat.disabled=!selected||!seat.value||type.value!=='couple';partnerSeat.required=!!selected&&type.value==='couple';
  hint.textContent=selected?available.length+' place'+(available.length===1?'':'s')+' disponible'+(available.length===1?'':'s')+' pour cette invitation.':'Seules les tables ayant assez de places sont proposées. Vous pouvez aussi choisir « Sans table ».';
 }
 function toggleType(){const couple=type.value==='couple',previousTable=table.value,previousSeat=seat.value,previousPartner=partnerSeat.value;partnerFields.hidden=!couple;partnerSeatField.hidden=!couple;partnerName.required=couple;partnerTitle.required=couple;populateTables(previousTable);populateSeats(previousSeat,previousPartner,couple)}
 async function loadTables(preferredTable='',preferredSeat='',preferredPartner=''){
  const version=++requestVersion;table.disabled=true;save.disabled=true;hint.textContent='Chargement des places disponibles…';
  try{
   const result=await api('/api/admin/tables/availability?excludeGuestId='+encodeURIComponent(current.id));if(version!==requestVersion)return;
   tables=result;populateTables(preferredTable?'table:'+preferredTable:'__none__');
   table.disabled=false;save.disabled=false;populateSeats(preferredSeat,preferredPartner,type.value==='couple');
  }catch(error){if(version!==requestVersion)return;hint.textContent='Impossible de charger les places. Fermez et réessayez.';message.textContent=error.message}
 }
 window.openGuestEditor=guest=>{
  current=guest;message.textContent='';name.value=guest.name||'';title.value=guest.title||'';type.value=guest.partnerName?'couple':'individual';partnerName.value=guest.partnerName||'';partnerTitle.value=guest.partnerTitle||'';get('notice').hidden=!guest.arrivedAt&&!guest.seatedAt;get('notice').textContent=(guest.arrivedAt?'L’arrivée enregistrée concerne toutes les personnes de cette invitation. ':'')+(guest.seatedAt?'Un changement de placement ou de deuxième personne nécessite de confirmer à nouveau l’installation.':'');
  partnerFields.hidden=type.value!=='couple';partnerSeatField.hidden=type.value!=='couple';partnerName.required=type.value==='couple';partnerTitle.required=type.value==='couple';
  dialog.showModal();loadTables(guest.table||'',guest.seat||'',guest.partnerSeat||'');
 };
 get('close').addEventListener('click',()=>dialog.close());get('cancel').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{requestVersion++;current=null});
 type.addEventListener('change',toggleType);
 table.addEventListener('change',()=>populateSeats('','',false));
 seat.addEventListener('change',()=>populateSeats(seat.value,partnerSeat.value,type.value==='couple'));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!current||save.disabled||!form.reportValidity())return;
  const couple=type.value==='couple',selected=table.value;
  if(!selected){message.textContent='Choisissez une table ou « Sans table ». ';return}
  const newPartner=couple?partnerName.value.trim():'';
  if(current.partnerName&&current.partnerName!==newPartner&&!confirm('Modifier ou retirer la deuxième personne effacera ses commandes de boissons. Continuer ?'))return;
  const data={id:current.id,name:name.value.trim(),title:title.value,partnerName:newPartner,partnerTitle:couple?partnerTitle.value:'',table:selected==='__none__'?'':selected.slice(6),seat:selected==='__none__'?'':seat.value,partnerSeat:couple&&selected!=='__none__'?partnerSeat.value:''};
  save.disabled=true;message.textContent='Enregistrement…';
  try{await api('/api/admin/guest',{method:'PUT',body:JSON.stringify(data)});dialog.close();showMessage('Invitation modifiée. Le placement est mis à jour.');try{await refresh()}catch{showMessage('Invitation modifiée. Actualisez la liste pour voir les changements.')}}
  catch(error){message.textContent=error.status===409?'Une place vient d’être attribuée. Vérifiez les places disponibles.':error.message;if(error.status===409)await loadTables(data.table,data.seat,data.partnerSeat);else save.disabled=false}
 });
})();
