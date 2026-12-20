const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
process.env.WEDDING_DB=':memory:';
process.env.PUBLIC_BASE_URL='https://wedding.example';
const server=require('./server');
after(()=>server.close());
test('aperçu social public et neutre, sans données de l’invité',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 for(const route of ['/','/invitation.html?token=SECRET_TEST']){
  const response=await fetch(base+route),html=await response.text();
  assert.equal(response.status,200);
  assert.match(html,/property="og:title" content="Daniel &amp; Grace se marient"/);
  assert.match(html,/property="og:image" content="https:\/\/wedding\.example\/social-cover\.jpg"/);
  assert.match(html,/property="og:image:width" content="1200"/);
  assert.match(html,/property="og:image:height" content="630"/);
  assert.match(html,/name="twitter:card" content="summary_large_image"/);
  const metadata=html.match(/<meta (?:property="og:|name="twitter:)[^>]*>/g).join('');
  assert.doesNotMatch(metadata,/SECRET_TEST|Élie Exemple|QR|siège/i);
  assert.equal((html.match(/property="og:title"/g)||[]).length,1);
 }
 const image=await fetch(base+'/social-cover.jpg');
 assert.equal(image.headers.get('content-type'),'image/jpeg');
 assert.equal(image.headers.get('cache-control'),'public, max-age=3600');
 const meta=await sharp(Buffer.from(await image.arrayBuffer())).metadata();
 assert.equal(meta.width,1200);assert.equal(meta.height,630);
 const workspace=await (await fetch(base+'/workspace.html')).text();
 assert.match(workspace,/Envoyer l’invitation sur WhatsApp/);
 assert.match(workspace,/src="social-cover\.jpg"/);
});
