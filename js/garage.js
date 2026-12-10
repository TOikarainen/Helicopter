// Korjaamo ulkoa kuvattuna: helikopteri seisoo kentällä ja mekaanikko hakee hallista
// työkalupakin, öljyn, polttoaineen ja ammukset. Mukana on koira ja kissa.
// Kaikki paikat ovat kentän omissa koordinaateissa (three.js-akselit, kentän keskipiste = 0,0).
import * as THREE from 'three';
import {G,TAU,AMMO_MAX,clamp,rand,angDiff} from './state.js';
import {smooth} from './terrain.js';
import {mergeGeos,box,ball,tubeY,tubeZ,makeHeliModel,STATIONS} from './props.js';
import * as World from './world.js';

export const KEYS=['hp','oil','fuel','ammo'];
export const INFO={
  hp:{icon:'🔧',name:'KUNTO',item:'työkalupakki',verb:'Korjataan',done:'Helikopteri korjattu!',max:1,snd:'wrench',every:0.25,col:'#ff6b5e',label:'KORJAA'},
  oil:{icon:'🛢️',name:'ÖLJY',item:'öljykannu',verb:'Öljytään',done:'Öljyt lisätty!',max:1,snd:'glug',every:0.22,col:'#4da3ff',label:'ÖLJY'},
  fuel:{icon:'⛽',name:'POLTTOAINE',item:'polttoainekanisteri',verb:'Tankataan',done:'Tankki täynnä!',max:1,snd:'bubble',every:0.1,col:'#ffb020',label:'POLTTOAINE'},
  ammo:{icon:'🎯',name:'AMMUKSET',item:'ammuslaatikko',verb:'Ladataan ammuksia',done:'Ammukset täynnä!',max:AMMO_MAX,snd:'crate',every:0.3,col:'#5dff8a',label:'AMMUKSET'},
};
const PICK={};for(const k of KEYS)PICK[k]={x:STATIONS[k].x,z:-43.4};   // tästä tavaran saa käteen
const DELIVER={x:4.4,z:0.6};                                           // tähän tavara viedään (helikopterin kylki)
const WORK_T=1.7,MS=6.2,MR=0.42;
// esteet: [x0,x1,z0,z1]
const OBST=[
  [-13.2,13.2,-47.4,-46.5],[-13.2,-12.5,-47,-29],[12.5,13.2,-47,-29],[-13.2,-9,-29.5,-28.9],[9,13.2,-29.5,-28.9],[-17.8,-12.9,-29.0,-28.5],[12.9,17.8,-29.0,-28.5],
  [-10.2,-6.8,-46.5,-44.8],[-4.6,-0.4,-46.5,-44.6],[1.4,5.9,-46.5,-44.7],[6.7,10.3,-46.2,-44.7],
  [-1.1,1.1,-4.5,3.1],[-2.2,2.2,-0.4,1.0],[-0.5,0.5,3.1,9.8],[-1.5,1.5,8.0,8.8],
  [17.7,20.3,-10.1,-1.9],[14.4,15.6,6.5,7.5],[-20,-16,-6.5,-3.5],[-15.2,-14,-5.8,-4.2],[-20,-16,4.3,7.1],[22.7,23.3,12.7,13.3],
];
function collide(o,r){
  for(let it=0;it<2;it++)for(const b of OBST){
    const cx=clamp(o.x,b[0],b[1]),cz=clamp(o.z,b[2],b[3]),dx=o.x-cx,dz=o.z-cz,d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2>1e-6){const d=Math.sqrt(d2);o.x=cx+dx/d*r;o.z=cz+dz/d*r}
      else{const l=o.x-b[0],rr=b[1]-o.x,t=o.z-b[2],bt=b[3]-o.z,m=Math.min(l,rr,t,bt);if(m===l)o.x=b[0]-r;else if(m===rr)o.x=b[1]+r;else if(m===t)o.z=b[2]-r;else o.z=b[3]+r}
    }
  }
  o.x=clamp(o.x,-27,27);o.z=clamp(o.z,-46.3,24);
}

/* ================= MALLIT ================= */
const lam=()=>new THREE.MeshLambertMaterial({vertexColors:true});
function mesh(list,mat){return new THREE.Mesh(mergeGeos(list),mat||lam())}
function makeMechanic(){
  const OR=[1,0.5,0.1],SK=[0.96,0.76,0.6],CAP=[0.15,0.35,0.78],BT=[0.22,0.15,0.1],DK=[0.1,0.1,0.1];
  const g=new THREE.Group(),mat=lam();
  g.add(mesh([box(0.56,0.66,0.32,0,0.82,0,OR),box(0.58,0.08,0.34,0,0.82,0,DK),box(0.2,0.14,0.02,0,1.2,0.165,[0.95,0.95,0.95]),
    box(0.12,0.08,0.12,0,1.47,0,SK),ball(0.22,0,1.72,0,SK),ball(0.05,0,1.7,0.22,SK),ball(0.035,0.08,1.77,0.19,DK,1,1,1,8),ball(0.035,-0.08,1.77,0.19,DK,1,1,1,8),
    box(0.16,0.04,0.04,0,1.63,0.2,[0.4,0.22,0.1]),ball(0.235,0,1.8,0,CAP,1,0.62,1),box(0.3,0.04,0.22,0,1.82,0.2,CAP)],mat));
  const arm=()=>mesh([box(0.15,0.55,0.17,0,-0.55,0,OR),ball(0.08,0,-0.6,0,SK,1,1,1,8)],mat);
  const leg=()=>mesh([box(0.2,0.7,0.24,0,-0.7,0,OR),box(0.22,0.12,0.32,0,-0.82,0.04,BT)],mat);
  const aL=arm(),aR=arm(),lL=leg(),lR=leg();
  aL.position.set(0.36,1.42,0);aR.position.set(-0.36,1.42,0);lL.position.set(0.14,0.82,0);lR.position.set(-0.14,0.82,0);
  g.add(aL,aR,lL,lR);
  // kannettavat tavarat
  const RED=[0.85,0.15,0.12],BL=[0.2,0.45,0.85],OL=[0.32,0.4,0.22],YL=[0.98,0.8,0.16];
  const items={
    hp:mesh([box(0.6,0.3,0.3,0,0,0,RED),box(0.62,0.06,0.32,0,0.26,0,[0.3,0.3,0.32]),box(0.3,0.06,0.06,0,0.36,0,DK)],mat),
    oil:mesh([tubeY(0.17,0.42,0,0,0,BL,10),tubeY(0.04,0.18,0.12,0.38,0,[0.8,0.8,0.8],6),box(0.2,0.12,0.02,0,0.15,0.17,YL)],mat),
    fuel:mesh([box(0.34,0.46,0.17,0,0,0,RED),box(0.1,0.1,0.1,0.08,0.46,0,DK),box(0.18,0.05,0.05,-0.05,0.5,0,DK)],mat),
    ammo:mesh([box(0.62,0.34,0.38,0,0,0,OL),box(0.64,0.07,0.4,0,0.14,0,YL)],mat),
  };
  for(const k in items){items[k].position.set(0,0.98,0.42);items[k].visible=false;g.add(items[k])}
  g.scale.setScalar(1.3);
  return {g,aL,aR,lL,lR,items};
}
function makeDog(){
  const GD=[0.82,0.6,0.3],DK=[0.12,0.1,0.1],WH=[0.97,0.94,0.88];
  const g=new THREE.Group(),mat=lam();
  g.add(mesh([box(0.32,0.3,0.72,0,0.36,0,GD),box(0.26,0.26,0.3,0,0.62,0.42,GD),box(0.16,0.14,0.2,0,0.6,0.64,WH),ball(0.05,0,0.69,0.75,DK,1,1,1,8),
    box(0.08,0.16,0.06,0.11,0.82,0.36,GD),box(0.08,0.16,0.06,-0.11,0.82,0.36,GD),ball(0.03,0.07,0.76,0.58,DK,1,1,1,6),ball(0.03,-0.07,0.76,0.58,DK,1,1,1,6),box(0.33,0.12,0.3,0,0.36,0.15,WH)],mat));
  const tail=mesh([box(0.06,0.06,0.32,0,0,-0.16,GD)],mat);tail.position.set(0,0.62,-0.36);tail.rotation.x=-0.6;g.add(tail);
  const legs=[];
  for(const [x,z] of [[0.11,0.26],[-0.11,0.26],[0.11,-0.26],[-0.11,-0.26]]){const l=mesh([box(0.09,0.36,0.09,0,-0.36,0,GD)],mat);l.position.set(x,0.38,z);legs.push(l);g.add(l)}
  g.scale.setScalar(1.6);
  return {g,tail,legs};
}
function makeCat(){
  const OR=[0.95,0.6,0.25],WH=[0.98,0.95,0.9],DK=[0.12,0.1,0.1],GN=[0.4,0.9,0.4];
  const g=new THREE.Group(),mat=lam();
  g.add(mesh([ball(0.2,0,0.2,0,OR,1,1,1.3),ball(0.12,0,0.14,0.15,WH,1,1,1)],mat));
  const head=new THREE.Group();head.position.set(0,0.42,0.12);g.add(head);
  head.add(mesh([ball(0.14,0,0,0,OR),{g:new THREE.ConeGeometry(0.05,0.12,4).translate(0.08,0.14,0),c:OR},{g:new THREE.ConeGeometry(0.05,0.12,4).translate(-0.08,0.14,0),c:OR},
    ball(0.025,0.05,0.02,0.125,GN,1,1,1,6),ball(0.025,-0.05,0.02,0.125,GN,1,1,1,6),ball(0.02,0,-0.03,0.14,[0.95,0.5,0.55],1,1,1,6)],mat));
  const tail=mesh([tubeZ(0.035,0.035,0.45,0,0,-0.22,OR,6)],mat);tail.position.set(0,0.1,-0.22);g.add(tail);
  g.scale.setScalar(1.7);
  return {g,head,tail};
}
function labelSprite(text,bg){
  const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');
  x.fillStyle=bg;x.beginPath();x.roundRect(6,6,500,116,40);x.fill();x.lineWidth=8;x.strokeStyle='#fff';x.stroke();
  x.fillStyle='#fff';x.font='900 60px system-ui,"Segoe UI",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,68);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(4.4,1.1,1);s.renderOrder=20;return s;
}
function emojiSprite(e){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  x.font='100px system-ui,"Segoe UI Emoji",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(e,64,70);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.renderOrder=21;return s;
}
function shadow(rx,rz){
  const m=new THREE.Mesh(new THREE.CircleGeometry(1,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:0.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  m.scale.set(rx,1,rz);return m;
}
function ring(col,r0=1.0,r1=1.4){
  const m=new THREE.Mesh(new THREE.RingGeometry(r0,r1,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.8,depthWrite:false,side:THREE.DoubleSide}));
  m.renderOrder=5;return m;
}

/* ================= TILA ================= */
let root,heli,M,dog,cat,arrow,rings={},deliverRing,deliverLabel,hearts=[],heartTex=null,D=null;
const me={x:0,z:0,h:0,vx:0,vz:0,ph:0,carry:null,work:null};
const dg={x:0,z:0,h:0,ph:0,sit:0};
const camT={x:0,z:0,intro:0};
let roofA=1,rotorSpin=0,meowT=0,fullT={},hint='',hintSpoken='',hintT=0,stepT=0;
export const GS={hint:'',allFull:false,carry:null,work:null,rotor:0};

export function init(scene,deps){
  D=deps;
  root=new THREE.Group();root.visible=false;scene.add(root);
  heli=makeHeliModel();heli.rotation.y=Math.PI;heli.position.set(0,0.5,0);root.add(heli);
  const hs=shadow(2.4,6.5);hs.position.set(0,0.53,2.4);root.add(hs);
  M=makeMechanic();root.add(M.g);const ms=shadow(0.55,0.55);M.shadow=ms;root.add(ms);
  dog=makeDog();root.add(dog.g);const ds=shadow(0.45,0.7);dog.shadow=ds;root.add(ds);
  cat=makeCat();cat.g.position.set(-18,1.8,5.7);cat.g.rotation.y=0.4;root.add(cat.g);
  for(const k of KEYS){
    const r=ring(INFO[k].col);r.position.set(PICK[k].x,0.56,PICK[k].z);root.add(r);
    const lb=labelSprite(INFO[k].icon+' '+INFO[k].label,'rgba(20,40,70,0.88)');lb.position.set(STATIONS[k].x,4.6,STATIONS[k].z+0.8);root.add(lb);
    rings[k]={r,lb};
  }
  deliverRing=ring('#ffe066',1.1,1.6);deliverRing.position.set(DELIVER.x,0.58,DELIVER.z);root.add(deliverRing);
  deliverLabel=labelSprite('🚁 VIE TÄNNE','rgba(200,120,0,0.9)');deliverLabel.position.set(DELIVER.x+0.6,4.2,DELIVER.z);root.add(deliverLabel);
  arrow=new THREE.Mesh(new THREE.ConeGeometry(0.5,1.0,14).rotateX(Math.PI),new THREE.MeshBasicMaterial({color:0xffd23f,depthTest:false}));arrow.renderOrder=22;root.add(arrow);
  const ao=new THREE.Mesh(new THREE.ConeGeometry(0.62,1.2,14).rotateX(Math.PI),new THREE.MeshBasicMaterial({color:0x5a3d00,depthTest:false,side:THREE.BackSide}));ao.renderOrder=21;arrow.add(ao);
}

export function enter(p){
  root.position.set(-p.x,p.y,p.z);root.visible=true;
  me.x=2.6;me.z=-6.5;me.h=Math.PI;me.vx=me.vz=0;me.carry=null;me.work=null;
  dg.x=4.5;dg.z=-5;dg.h=Math.PI;dg.sit=0;
  camT.x=0;camT.z=-4;camT.intro=1;roofA=1;World.setRoofOpacity(1);
  rotorSpin=1;hint='';hintSpoken='';hintT=1.5;fullT={};
  for(const k in M.items)M.items[k].visible=false;
  for(const h of hearts)root.remove(h.s);hearts=[];
  updateCam(0);
}
export function exit(){
  root.visible=false;World.setRoofOpacity(1);G.extCam=null;
}
export function spinUp(dt){rotorSpin=Math.min(1,rotorSpin+dt*1.2)}

function updateCam(dt){
  const k=dt?Math.min(1,dt*2.5):1;
  camT.x+=(clamp(me.x*0.75,-13,13)-camT.x)*k;camT.z+=(clamp(me.z,-41,12)-camT.z)*k;
  camT.intro=Math.max(0,camT.intro-dt*0.7);const it=smooth(0,1,camT.intro);
  const oy=15+it*12,oz=16+it*16;
  const rp=root.position;
  G.extCam={px:rp.x+camT.x,py:rp.y+oy,pz:rp.z+camT.z+oz,tx:rp.x+camT.x,ty:rp.y+0.8,tz:rp.z+camT.z-1};
}
function setHint(t){
  if(t!==hint){hint=t;hintT=2.4}
  GS.hint=t;
}
function addHeart(x,y,z){
  const s=emojiSprite('❤️');s.position.set(x,y,z);s.scale.set(0.8,0.8,1);root.add(s);hearts.push({s,t:0});
}

export function update(dt,inp){
  const H=G.heli;
  // mekaanikko liikkuu (ei työn aikana)
  let mx=inp.mx,mz=inp.mz;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}
  if(me.work){mx=0;mz=0}
  me.vx+=(mx*MS-me.vx)*Math.min(1,dt*10);me.vz+=(mz*MS-me.vz)*Math.min(1,dt*10);
  me.x+=me.vx*dt;me.z+=me.vz*dt;collide(me,MR);
  const sp=Math.hypot(me.vx,me.vz);
  if(sp>0.3){me.h+=clamp(angDiff(Math.atan2(me.vx,me.vz),me.h),-dt*12,dt*12);me.ph+=sp*dt*2.2;stepT-=dt*sp/MS;if(stepT<=0){stepT=0.32;D.sfx.step()}}
  // tavaran nosto
  if(!me.work){
    for(const k of KEYS){
      if(me.carry)break;                 // yksi tavara kerrallaan
      const p=PICK[k];if(Math.hypot(me.x-p.x,me.z-p.z)>1.35)continue;
      if(H[k]>=INFO[k].max*0.995){if(!(fullT[k]>G.time)){fullT[k]=G.time+3;G.toast={text:INFO[k].icon+' Jo täynnä!',t:1.6};D.sfx.click()}continue}
      me.carry=k;for(const q in M.items)M.items[q].visible=q===k;D.sfx.pop();
      if(Math.random()<0.5)D.sfx.bark();
    }
    if(me.carry&&Math.hypot(me.x-DELIVER.x,me.z-DELIVER.z)<1.7){
      me.work={k:me.carry,t:0,from:H[me.carry],snd:0};me.h=-Math.PI/2;D.sfx.pop();
    }
  }
  // työ helikopterin luona: mittari täyttyy
  if(me.work){
    const w=me.work,F=INFO[w.k];w.t+=dt;
    H[w.k]=w.from+(F.max-w.from)*smooth(0,1,w.t/WORK_T);
    w.snd-=dt;if(w.snd<=0){w.snd=F.every;D.sfx[F.snd]()}
    M.items[w.k].position.set(0,0.98,0.42+Math.min(0.5,w.t*0.6));
    if(w.t>=WORK_T){
      H[w.k]=F.max;M.items[w.k].visible=false;M.items[w.k].position.set(0,0.98,0.42);
      me.carry=null;me.work=null;D.sfx.ding();D.speak(F.done,true);G.toast={text:F.icon+' '+F.done,t:2.5};
      setTimeout(()=>D.sfx.bark(),350);addHeart(dg.x*1,2.6,dg.z);
    }
  }
  // animaatio
  const sw=Math.sin(me.ph*1.0)*Math.min(1,sp/MS)*0.8;
  M.g.position.set(me.x,0.5+Math.abs(Math.sin(me.ph))*0.06*Math.min(1,sp/MS),me.z);M.g.rotation.y=me.h;
  M.lL.rotation.x=sw;M.lR.rotation.x=-sw;
  if(me.work){const a=Math.sin(G.time*14)*0.5;M.aL.rotation.x=-1.4+a;M.aR.rotation.x=-1.4-a}
  else if(me.carry){M.aL.rotation.x=M.aR.rotation.x=-1.25}
  else{M.aL.rotation.x=-sw*0.9;M.aR.rotation.x=sw*0.9}
  M.shadow.position.set(me.x,0.53,me.z);
  // koira seuraa mekaanikkoa
  {
    const fx=Math.sin(me.h),fz=Math.cos(me.h),tx=me.x-fx*2.0+fz*1.3,tz=me.z-fz*2.0-fx*1.3,dx=tx-dg.x,dz=tz-dg.z,d=Math.hypot(dx,dz);
    let v=0;
    if(d>0.5){v=Math.min(8,d*3);dg.x+=dx/d*v*dt;dg.z+=dz/d*v*dt;dg.h+=clamp(angDiff(Math.atan2(dx,dz),dg.h),-dt*8,dt*8);collide(dg,0.4)}
    else dg.h+=clamp(angDiff(Math.atan2(me.x-dg.x,me.z-dg.z),dg.h),-dt*4,dt*4);
    dg.ph+=v*dt*3;
    dog.g.position.set(dg.x,0.5,dg.z);dog.g.rotation.y=dg.h;
    const ls=Math.sin(dg.ph)*Math.min(1,v/3)*0.7;dog.legs.forEach((lg,i)=>lg.rotation.x=(i===0||i===3?ls:-ls));
    dog.tail.rotation.y=Math.sin(G.time*(v>0.1?10:16))*0.7;dog.shadow.position.set(dg.x,0.53,dg.z);
  }
  // kissa katsoo mekaanikkoa ja naukuu, kun tämä tulee lähelle
  {
    const c=cat.g.position,dx=me.x-c.x,dz=me.z-c.z,d=Math.hypot(dx,dz);
    cat.head.rotation.y=clamp(angDiff(Math.atan2(dx,dz),cat.g.rotation.y),-1.2,1.2);
    cat.tail.rotation.y=Math.sin(G.time*2.2)*0.6;
    meowT-=dt;if(d<3.6&&meowT<=0){meowT=6;D.sfx.meow();addHeart(c.x,c.y+1.3,c.z)}
  }
  for(const h of hearts){h.t+=dt;h.s.position.y+=dt*0.9;h.s.material.opacity=Math.max(0,1-h.t/1.6)}
  if(hearts.some(h=>h.t>1.6)){for(const h of hearts)if(h.t>1.6)root.remove(h.s);hearts=hearts.filter(h=>h.t<=1.6)}
  // ohjeet: mitä seuraavaksi
  const need=KEYS.filter(k=>H[k]<INFO[k].max*0.995).sort((a,b)=>H[a]/INFO[a].max-H[b]/INFO[b].max);
  let target=null;
  if(me.work)setHint(INFO[me.work.k].verb+'…');
  else if(me.carry){const I=INFO[me.carry];setHint('Vie '+I.item+' helikopterille!');target=DELIVER}
  else if(need.length){const I=INFO[need[0]];setHint('Hae '+I.item+' hallista!');target=PICK[need[0]]}
  else setHint('Kaikki valmista! Paina LENNÄ!');
  GS.allFull=!need.length&&!me.carry&&!me.work;GS.carry=me.carry;GS.work=me.work;
  hintT-=dt;if(hintT<=0&&hint!==hintSpoken&&!me.work){hintSpoken=hint;D.speak(hint)}
  // renkaat, kyltit ja nuoli
  const pulse=0.55+0.35*Math.sin(G.time*5);
  for(const k of KEYS){const R=rings[k],on=!me.carry&&!me.work&&H[k]<INFO[k].max*0.995;R.r.material.opacity=on?pulse:0.15;R.lb.material.opacity=on?1:0.45}
  deliverRing.visible=deliverLabel.visible=!!me.carry&&!me.work;deliverRing.material.opacity=pulse;
  arrow.visible=!!target;if(target)arrow.position.set(target.x,3.4+Math.abs(Math.sin(G.time*3.5))*0.8,target.z);arrow.rotation.y+=dt*2;
  // katto läpinäkyväksi hallissa, roottori pysähtyy
  roofA+=((me.z<-28.4?0.12:1)-roofA)*Math.min(1,dt*5);World.setRoofOpacity(roofA);
  rotorSpin=Math.max(0,rotorSpin-dt*0.22);GS.rotor=rotorSpin;
  heli.getObjectByName('rotor').rotation.y+=rotorSpin*dt*28;heli.getObjectByName('tail').rotation.x+=rotorSpin*dt*60;
  updateCam(dt);
}
