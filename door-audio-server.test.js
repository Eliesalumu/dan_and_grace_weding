const {test,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.WEDDING_DB=':memory:';
const server=require('./server');after(()=>server.close());
test('le bruitage est disponible en MP3 depuis le site',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const response=await fetch('http://127.0.0.1:'+server.address().port+'/door-opening.mp3');
 assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'audio/mpeg');
 const bytes=Buffer.from(await response.arrayBuffer());assert.ok(bytes.length>1000&&bytes.length<100000);assert.equal(bytes.subarray(0,3).toString(),'ID3');
});
