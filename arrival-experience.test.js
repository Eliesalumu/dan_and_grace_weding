const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');

test('l’accueil remplace les rappels avant arrivée sans perdre la place ni le pass',()=>{
 const elements={
  '#personal-details-wrapper':{open:true},
  '#guest-message':{textContent:'Un message des mariés.'},
  '.discover':{firstChild:{nodeValue:'DÉCOUVRIR MON INVITATION '},setAttribute(key,value){this[key]=value}},
  '#place-panel h2 i':{textContent:'vous attend.'},
  '#seat-message':{textContent:'Nous serons heureux de vous accueillir à cette place.'},
  '.pass-panel > p:not(.eyebrow)':{textContent:'Présentez ce QR à notre équipe.'},
  '.inv-ending > p':{innerHTML:'Nous avons hâte de vivre<br>ce moment avec vous.'},
  '#arrival-place':{hidden:true,textContent:''},
  '#livre-dor':{draft:'Un mot en cours'},
  '#arrival-welcome':{after(book){book.location='arrival'}},
  '#download-pass':{after(book){book.location='pass'}}
 };
 const classes=new Set(),listeners={};
 const document={querySelector:selector=>elements[selector],body:{classList:{toggle(name,on){on?classes.add(name):classes.delete(name)}}},addEventListener(type,fn){listeners[type]=fn}};
 vm.runInNewContext(fs.readFileSync('public/arrival-experience.js','utf8'),{document});
 const guest={arrivedAt:null,table:'Jasmin',seat:4,partnerName:''};
 listeners['wedding:guest']({detail:guest});
 assert.equal(elements['#personal-details-wrapper'].open,true);assert.equal(elements['#arrival-place'].hidden,true);assert.equal(elements['.discover'].href,'#carte');assert.equal(elements['#livre-dor'].location,'pass');
 guest.experienceOpen=true;listeners['wedding:guest']({detail:guest});assert.equal(guest.arrivedAt,null);assert.ok(classes.has('guest-arrived'));assert.equal(elements['.discover'].href,'#arrival-welcome');
 guest.experienceOpen=false;listeners['wedding:guest']({detail:guest});assert.equal(elements['.discover'].href,'#carte');
 guest.arrivedAt='2026-12-27T18:00:00Z';listeners['wedding:guest']({detail:guest});
 assert.ok(classes.has('guest-arrived'));assert.equal(elements['#personal-details-wrapper'].open,false);assert.equal(elements['#livre-dor'].location,'arrival');assert.equal(elements['#livre-dor'].draft,'Un mot en cours');
 assert.match(elements['#guest-message'].textContent,/bonheur.*retrouver/);assert.equal(elements['.discover'].href,'#arrival-welcome');
 assert.match(elements['#arrival-place'].textContent,/Table Jasmin · Siège 04/);assert.equal(elements['#arrival-place'].hidden,false);
 assert.doesNotMatch(elements['#place-panel h2 i'].textContent,/attend/);assert.match(elements['.pass-panel > p:not(.eyebrow)'].textContent,/disponible/);
 elements['#personal-details-wrapper'].open=true;listeners['wedding:guest']({detail:guest});assert.equal(elements['#personal-details-wrapper'].open,true);
 guest.partnerName='Marie';listeners['wedding:guest']({detail:guest});assert.match(elements['#arrival-place'].textContent,/première personne/);
 guest.seatedAt='2026-12-27T18:10:00Z';listeners['wedding:guest']({detail:guest});assert.match(elements['#arrival-place'].textContent,/Profitez/);assert.doesNotMatch(elements['#seat-message'].textContent,/accompagne/);
 guest.arrivedAt=null;listeners['wedding:guest']({detail:guest});assert.equal(elements['#personal-details-wrapper'].open,true);assert.equal(elements['#arrival-place'].hidden,true);assert.equal(elements['#guest-message'].textContent,'Un message des mariés.');assert.equal(elements['.discover'].href,'#carte');assert.equal(elements['#livre-dor'].location,'pass');
});

test('la nouvelle section de bienvenue précède les informations de l’invitation',()=>{
 const html=fs.readFileSync('public/invitation.html','utf8');
 const css=fs.readFileSync('public/invitation-compact.css','utf8');
 assert.ok(html.indexOf('id="arrival-welcome"')<html.indexOf('class="inv-information"'));
 assert.ok(html.indexOf('id="personal-details-wrapper"')<html.indexOf('class="personal-details"'));
 assert.match(html,/<details id="personal-details-wrapper"[^>]* open>/);
 assert.match(html,/src="\/arrival-experience\.js(?:\?[^\"]+)?" defer/);
 assert.match(css,/\.guest-arrived \.event-program,\.guest-arrived \.inv-card-section\{display:none\}/);
});

test('le programme est révélé par une couverture unique qui s’ouvre latéralement comme un livre',()=>{
 const html=fs.readFileSync('public/invitation.html','utf8'),css=fs.readFileSync('public/invitation-compact.css','utf8'),motion=fs.readFileSync('public/motion.js','utf8');
 assert.match(html,/class="book-invitation"/);assert.equal((html.match(/class="book-cover"/g)||[]).length,1);assert.ok(html.indexOf('id="programme"')<html.indexOf('class="book-cover"'));
 assert.doesNotMatch(html,/Deux rendez-vous/);assert.match(html,/Le programme<br><i>du grand jour\.<\/i>/);
 assert.match(css,/@keyframes book-cover-opening/);assert.match(css,/rotateY\(-176deg\)/);assert.doesNotMatch(css,/\.book-cover\{[^}]*rotateX/);assert.match(css,/book-cover-opening 2\.2s \.15s/);assert.match(motion,/intersectionRatio>=bookThreshold/);assert.match(motion,/Math\.min\(\.65,Math\.max\(\.48/);assert.match(motion,/setTimeout\([^]*1400/);
});

test('sur mobile le portrait remplit l’écran et la carte garde des proportions d’invitation',()=>{
 const css=fs.readFileSync('public/invitation-compact.css','utf8');
 assert.match(css,/\.inv-hero\{height:100svh;min-height:100svh\}/);
 assert.match(css,/\.inv-hero \.discover\{left:24px;right:auto;bottom:24px;[^}]*justify-content:center[^}]*font-size:0/);
 assert.match(css,/\.inv-hero \.discover:before\{content:'👇'/);
 assert.match(css,/\.book-shell\{width:96%;margin:0 auto\}/);
 assert.match(css,/\.book-page\.book-inside\.event-program\{min-height:90svh;[^}]*padding:34px 18px 30px\}/);
 assert.match(css,/\.book-inside \.event-program-date\{width:100%;max-width:none;[^}]*font-size:11px;[^}]*text-align:center\}/);
 assert.match(css,/\.book-cover-front \.card-date\{display:inline-block;[^}]*font-size:clamp\(25px,7vw,30px\)/);
 assert.match(css,/\.book-inside \.event-program-grid\{grid-template-columns:1fr;gap:10px;border:0\}/);
 assert.match(css,/\.book-inside \.event-program-card\.evening\{background:#334138;color:#fff\}/);
 assert.match(css,/\.inv-ending\{padding-bottom:0\}/);
 assert.match(css,/\.invitation-credit\{display:flex;min-height:54px;[^}]*padding:14px 70px 14px 10px[^}]*\}/);
 assert.match(css,/\.whatsapp-contact-copy\{display:grid\}/);
 assert.match(css,/\.whatsapp-contact-copy small\{display:block\}/);
});

test('le livret reste plat et la table avec le siege dominent la carte de placement',()=>{
 const css=fs.readFileSync('public/invitation-compact.css','utf8');
 assert.match(css,/\.book-card-section\{padding:36px 18px 28px;background:#f8f5ef\}/);
 assert.match(css,/\.book-invitation\{filter:none\}/);
 assert.match(css,/\.book-shell:before,\.book-shell:after\{display:none\}/);
 assert.match(css,/\.book-cover-front\{box-shadow:none\}/);
 assert.match(css,/\.place-values\{display:grid;grid-template-columns:minmax\(0,1\.2fr\) minmax\(150px,\.8fr\)/);
 assert.match(css,/\.place-values>div:last-child\{border-color:#2f3d32;background:#2f3d32;color:#fff\}/);
});

test('la tablette et le bureau conservent le programme vertical et lisible',()=>{
 const css=fs.readFileSync('public/invitation-compact.css','utf8');
 assert.match(css,/@media\(min-width:761px\)\{[^]*\.book-inside \.event-program-grid\{grid-template-columns:1fr;gap:14px;border:0\}/);
 assert.match(css,/@media\(min-width:761px\) and \(max-width:1100px\)\{[^]*\.book-card-section\{padding:32px 12px 38px\}/);
 assert.match(css,/\.book-page\.book-inside\.event-program\{min-height:720px;padding:38px 28px 30px\}/);
});
