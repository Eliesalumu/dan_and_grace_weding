const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('le diaporama charge les portraits et peut être mis en pause',async()=>{
 function el(){return {style:{},attrs:{},classList:{toggle(name,on){if(name==='active')this.active=on},add(){},remove(){}},addEventListener(event,fn){this[event]=fn},setAttribute(k,v){this.attrs[k]=v}}}
 const slides=Array.from({length:5},el),prev=el(),next=el(),pause=el(),count=el(),images=[],delays=[];
 const media={matches:false,addEventListener(){}};
 const context={document:{hidden:false,querySelectorAll:()=>slides,querySelector:s=>({'.slide-count':count,'.slide-pause':pause,'.slide-prev':prev,'.slide-next':next}[s]),addEventListener(){}},matchMedia:()=>media,setTimeout:(fn,delay)=>{delays.push(delay);return 1},clearTimeout(){},Image:class{set src(value){images.push(value);this.onload()}}};
 vm.runInNewContext(fs.readFileSync('public/slideshow.js','utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(slides[0].classList.active,true);
 assert.ok(delays.includes(4000));
 assert.match(count.innerHTML,/01/);
 next.click();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(slides[1].classList.active,true);
 assert.match(slides[1].style.backgroundImage,/dan-grace-02.webp/);
 pause.click();
 assert.equal(pause.attrs['aria-pressed'],'true');
 assert.ok(images.includes('/dan-grace-01.webp'));
});
