const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('la carte et la réponse restent visibles sans attendre le défilement',()=>{
 const selectors=['.inv-card','.response-section','.pass-panel','.landing-message'];
 const elements=Object.fromEntries(selectors.map(name=>[name,{
  classes:new Set(),classList:{add(value){elements[name].classes.add(value)}},style:{setProperty(){}}
 }]));
 const observed=[];
 class Observer{observe(element){observed.push(element)}unobserve(){}}
 const document={querySelectorAll(selector){return selectors.filter(name=>selector.split(', ').includes(name)).map(name=>elements[name])},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('public/motion.js','utf8'),{document,window:{IntersectionObserver:Observer},IntersectionObserver:Observer,matchMedia:()=>({matches:false})});
 assert.equal(elements['.inv-card'].classes.has('motion-reveal'),false);
 assert.equal(elements['.response-section'].classes.has('motion-reveal'),false);
 assert.ok(observed.includes(elements['.pass-panel']));
 assert.ok(observed.includes(elements['.landing-message']));
});

test('le livre attend d’être vraiment visible et annule l’ouverture si on repart',()=>{
 const classes=new Set(),book={classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}};
 const observers=[],timers=new Map();let timerId=0;
 class Observer{constructor(callback,options){this.callback=callback;this.options=options;this.unobserved=false;observers.push(this)}observe(){}unobserve(){this.unobserved=true}}
 const document={querySelectorAll(selector){return selector==='.book-invitation'?[book]:[]},addEventListener(){}};
 const context={document,window:{IntersectionObserver:Observer},IntersectionObserver:Observer,matchMedia:()=>({matches:false}),setTimeout:(fn,delay)=>{const id=++timerId;timers.set(id,{fn,delay});return id},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync('public/motion.js','utf8'),context);
 const observer=observers.find(item=>Array.isArray(item.options.threshold));assert.ok(observer);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.64}]);assert.equal(timers.size,0);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.7}]);assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,1400);assert.equal(classes.has('book-open'),false);
 observer.callback([{target:book,isIntersecting:false,intersectionRatio:0}]);assert.equal(timers.size,0);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.8}]);const timer=[...timers.values()][0];timer.fn();
 assert.equal(classes.has('book-open'),true);assert.equal(observer.unobserved,false);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.4}]);assert.equal(classes.has('book-open'),true);
 observer.callback([{target:book,isIntersecting:false,intersectionRatio:0}]);assert.equal(classes.has('book-open'),false);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.72}]);assert.equal(timers.size,2);
});

test('les changements rapides du diaporama attendent la fin du fondu',async()=>{
 function el(initial=[]){
  const classes=new Set(initial);
  return {style:{},classes,classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name),toggle(name,on){on?classes.add(name):classes.delete(name)}},addEventListener(event,fn){this[event]=fn},setAttribute(){},offsetWidth:1};
 }
 const slides=Array.from({length:5},(_,i)=>el(i===0?['active']:[])),prev=el(),next=el(),pause=el(),count=el();
 const timers=new Map();let timerId=0;
 const document={body:{classList:{contains:name=>name==='invitation-page'}},hidden:false,querySelectorAll:()=>slides,querySelector:s=>({'.slide-count':count,'.slide-pause':pause,'.slide-prev':prev,'.slide-next':next}[s]),addEventListener(){}};
 const context={document,matchMedia:()=>({matches:false,addEventListener(){}}),setTimeout:(fn,delay)=>{const id=++timerId;timers.set(id,{fn,delay});return id},clearTimeout:id=>timers.delete(id),Image:class{set src(value){this.onload()}}};
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const finishTransition=()=>{const entry=[...timers].find(([,timer])=>timer.delay===950);assert.ok(entry);timers.delete(entry[0]);entry[1].fn()};
 vm.runInNewContext(fs.readFileSync('public/slideshow.js','utf8'),context);
 await flush();
 next.click();await flush();
 assert.equal(slides[0].classes.has('leaving'),true);
 assert.equal(slides[1].classes.has('active'),true);
 prev.click();
 assert.equal(slides[1].classes.has('active'),true);
 finishTransition();await flush();
 assert.equal(slides[0].classes.has('active'),true);
 assert.equal(slides[1].classes.has('leaving'),true);
 finishTransition();
 assert.equal(slides[1].classes.has('leaving'),false);
 assert.equal(slides[1].classes.has('slide-reset'),false);
});

test('le carrousel masque les fleches et les textes attendent la fin de l ouverture',()=>{
 const css=fs.readFileSync('public/motion.css','utf8');
 assert.match(css,/\.slide-controls\{display:none\}/);
 assert.match(css,/\.invitation-page:not\(\.invitation-revealed\) \.inv-hero-copy>\*\{opacity:0;transform:translateY\(28px\)\}/);
 assert.match(css,/\.invitation-revealed \.inv-top\{animation:soft-appear \.9s \.15s both\}/);
 assert.match(css,/\.invitation-revealed \.inv-hero-copy>\*\{animation:words-rise \.95s/);
});

test('le seuil du livre s adapte aux ecrans tablette moins hauts',()=>{
 const classes=new Set(),book={getBoundingClientRect:()=>({height:1200}),classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)}};
 const observers=[],timers=[];
 class Observer{constructor(callback,options){this.callback=callback;this.options=options;observers.push(this)}observe(){}unobserve(){}}
 const document={querySelectorAll:selector=>selector==='.book-invitation'?[book]:[],addEventListener(){}};
 const context={document,window:{IntersectionObserver:Observer,innerHeight:800},IntersectionObserver:Observer,matchMedia:()=>({matches:false}),setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length},clearTimeout(){}};
 vm.runInNewContext(fs.readFileSync('public/motion.js','utf8'),context);
 const observer=observers.find(item=>Array.isArray(item.options.threshold));
 assert.ok(observer);assert.ok(observer.options.threshold.includes(.48));
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.47}]);assert.equal(timers.length,0);
 observer.callback([{target:book,isIntersecting:true,intersectionRatio:.5}]);assert.equal(timers.length,1);assert.equal(timers[0].delay,1400);
});
