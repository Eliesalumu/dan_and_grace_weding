const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guestbookPolicy}=require('./guestbook-policy');
test('ouverture \u00e0 minuit au fuseau de Kinshasa, \u00e0 l\u2019arriv\u00e9e ou sur demande',()=>{
 const event='2026-12-27T19:00:00+01:00';
 const before=new Date('2026-12-26T22:59:59.999Z'),midnight=new Date('2026-12-26T23:00:00Z');
 assert.deepEqual(guestbookPolicy(event,before),{open:false,opensAt:'2026-12-26T23:00:00.000Z'});
 assert.equal(guestbookPolicy(event,midnight).open,true);
 assert.equal(guestbookPolicy(event,before,true).open,true);
 assert.equal(guestbookPolicy(event,before,false,true).open,true);
});
