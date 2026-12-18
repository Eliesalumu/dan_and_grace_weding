const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('la page d’accueil affiche la date et le lieu du mariage en heure de Kinshasa',async()=>{
 const ids=['recovery','open-demo','home-date','home-venue','home-address','home-city','home-reference','home-note','home-note-details','home-map'];
 const elements=new Map(ids.map(id=>['#'+id,{textContent:'',hidden:true,addEventListener(){}}]));
 const event={date:'2026-12-27T19:00:00+01:00',venue:'Salle de fête Astrout Place',address:'N° 172, avenue de l’École, quartier Kinsuka Pêcheur',city:'Ngaliema, Kinshasa',reference:'Repère : station Brikin, en face de l’église Logos Rhema',addressNote:'',mapUrl:'https://www.google.com/maps/search/?api=1&query=Astrout%20Place'};
 const context={location:{hash:''},document:{querySelector:s=>elements.get(s)},Intl,Date,URL,fetch:async()=>({ok:true,json:async()=>event})};
 vm.runInNewContext(fs.readFileSync('public/landing.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(elements.get('#home-date').textContent,/27 décembre 2026.*19:00/);
 assert.equal(elements.get('#home-venue').textContent,'Salle de fête Astrout Place');
 assert.match(elements.get('#home-address').textContent,/172/);
 assert.match(elements.get('#home-reference').textContent,/Logos Rhema/);
 assert.equal(elements.get('#home-note-details').hidden,true);
 assert.equal(elements.get('#home-map').hidden,false);
 assert.match(elements.get('#home-map').href,/google\.com/);
});
