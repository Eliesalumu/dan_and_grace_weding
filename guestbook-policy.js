const zone='Africa/Kinshasa';
function guestbookPolicy(eventDate,at=new Date(),arrived=false,manual=false){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(eventDate));
 const opensAt=new Date(day+'T00:00:00+01:00');
 return {open:!!arrived||!!manual||at>=opensAt,opensAt:opensAt.toISOString()};
}
module.exports={guestbookPolicy};
