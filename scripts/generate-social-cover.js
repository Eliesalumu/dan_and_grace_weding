// Generate a neutral social card from the couple's photo, without guest data.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const root=path.join(__dirname,'..');
const output=path.join(root,'public','social-cover.jpg');
const photo=path.join(root,'public','dan-grace-02.webp');
const artwork=Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="630" height="630" fill="#26362a"/>
  <path d="M600 0 H710 V630 H600 Z" fill="#26362a"/>
  <rect x="25" y="25" width="1150" height="580" fill="none" stroke="#c8ac7f" stroke-width="1.5" opacity=".85"/>
  <rect x="36" y="36" width="1128" height="558" fill="none" stroke="#c8ac7f" stroke-width=".6" opacity=".45"/>
  <text x="82" y="112" font-family="Georgia, serif" font-size="28" fill="#dfc7a2" letter-spacing="4">D &amp; G</text>
  <text x="82" y="209" font-family="Arial, sans-serif" font-size="16" fill="#dcc6a7" letter-spacing="3">UNE HISTOIRE À CÉLÉBRER</text>
  <text x="78" y="305" font-family="Georgia, serif" font-size="70" fill="#fffaf1">Daniel</text>
  <text x="80" y="385" font-family="Georgia, serif" font-size="70" fill="#fffaf1">&amp; Grace</text>
  <path d="M84 430 H154" stroke="#c8ac7f" stroke-width="1"/>
  <text x="82" y="487" font-family="Georgia, serif" font-style="italic" font-size="27" fill="#e8d9c5">ont la joie de vous inviter</text>
  <text x="82" y="552" font-family="Arial, sans-serif" font-size="13" fill="#d4bea0" letter-spacing="2.3">THE WEDDING EXPERIENCE</text>
</svg>`);
(async()=>{
 const portrait=await sharp(photo).resize(600,630,{fit:'cover',position:'centre'}).toBuffer();
 await sharp({create:{width:1200,height:630,channels:3,background:'#26362a'}})
  .composite([{input:portrait,left:600,top:0},{input:artwork,left:0,top:0}])
  .jpeg({quality:85,mozjpeg:true}).toFile(output);
 console.log('Couverture créée : '+output);
})().catch(error=>{console.error(error.message);process.exitCode=1});
