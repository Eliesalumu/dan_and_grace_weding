import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';

const ease=(f, start, end)=>interpolate(f,[start,end],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const scenes=[
 {start:0,end:90,title:'Daniel & Grace',sub:'UNE HISTOIRE À CÉLÉBRER',file:'01-bienvenue.png'},
 {start:90,end:270,title:'Votre boisson, en un geste',sub:'CHOISISSEZ POUR VOUS',file:'02-individuel.png'},
 {start:270,end:360,title:'La même pour vous deux',sub:'SÉLECTIONNEZ « POUR NOUS DEUX »',file:'03-couple.png'},
 {start:360,end:450,title:'Ou chacun son choix',sub:'SÉLECTIONNEZ CHAQUE PRÉNOM',file:'04-autre-personne.png'},
 {start:450,end:690,title:'Un mot pour les mariés',sub:'QUELQUES MOTS QUI RESTENT',file:'05-livre-ouvert.png'},
 {start:690,end:750,title:'Daniel & Grace',sub:'UNE HISTOIRE À CÉLÉBRER',file:'01-bienvenue.png'},
];

function Scene({scene,frame}) {
 const local=frame-scene.start, duration=scene.end-scene.start;
 const opacity=Math.min(ease(local,0,12),1-ease(local,duration-12,duration));
 const move=interpolate(local,[0,duration],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 let file=scene.file;
 if(scene.start===450&&local>=30)file=`06-saisie-${Math.min(8,Math.floor((local-30)/23)+1)}.png`;
 const hero=scene.start===0||scene.start===690;
 return <AbsoluteFill style={{opacity,alignItems:'center'}}>
  <div style={{position:'absolute',top:100,color:'#dfc9a4',fontFamily:'Georgia, serif',fontSize:27,letterSpacing:7}}>D & G · L’EXPÉRIENCE INVITÉ</div>
  <div style={{position:'absolute',top:176,textAlign:'center',width:980,color:'#f8f2e8'}}>
   <div style={{fontFamily:'Georgia, serif',fontSize:hero?78:59,lineHeight:1.12,letterSpacing:hero?1:-1}}>{scene.title}</div>
   <div style={{marginTop:20,fontFamily:'Arial, sans-serif',fontSize:22,letterSpacing:3,color:'#d9c49f'}}>{scene.sub}</div>
  </div>
  <div style={{position:'absolute',top:hero?390:365,width:650,height:1405,borderRadius:82,padding:17,background:'linear-gradient(135deg,#e6d5b8,#8e7654 45%,#d4c09f)',boxShadow:'0 35px 90px #050d0aaa',transform:`translateY(${(1-move)*18}px) scale(${1+move*.014})`}}>
   <div style={{width:'100%',height:'100%',borderRadius:68,overflow:'hidden',background:'#f8f5ee',position:'relative'}}>
    <Img src={staticFile('captures/'+file)} style={{width:'100%',height:'100%',objectFit:'cover'}} />
    {[90,270,360].includes(scene.start)&&local<55&&<div style={{position:'absolute',left:'50%',top:scene.start===270?'42.5%':scene.start===360?'55.4%':'50.4%',width:88,height:88,border:'4px solid #f4db9c',borderRadius:'50%',background:'rgba(244,219,156,.22)',boxShadow:'0 0 0 10px rgba(244,219,156,.16)',opacity:Math.min(ease(local,5,14),1-ease(local,38,55)),transform:`translate(-50%,-50%) scale(${.8+ease(local,5,35)*.35})`,pointerEvents:'none'}} />}
    <div style={{position:'absolute',top:0,left:'34%',width:'32%',height:26,borderRadius:'0 0 18px 18px',background:'#101813'}} />
   </div>
  </div>
  <div style={{position:'absolute',bottom:48,color:'#c8b18a',fontFamily:'Arial, sans-serif',fontSize:19,letterSpacing:3}}>UNE ATTENTION POUR VOUS</div>
 </AbsoluteFill>;
}

export function Demo(){
 const frame=useCurrentFrame();
 return <AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 35%,#415548 0%,#21372b 47%,#101d17 100%)',overflow:'hidden'}}>
  <div style={{position:'absolute',inset:38,border:'1px solid rgba(224,204,169,.27)',borderRadius:10}} />
  <div style={{position:'absolute',width:920,height:920,border:'1px solid rgba(224,204,169,.13)',borderRadius:'50%',left:80,top:500}} />
  {scenes.filter(scene=>frame>=scene.start&&frame<scene.end).map(scene=><Scene key={scene.start} scene={scene} frame={frame}/>)}
 </AbsoluteFill>;
}
