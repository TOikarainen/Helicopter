// Eläimet maastossa: lehmät, lampaat, hevoset, hirvet, porot ja karhut.
// Ne laiduntavat, kävelevät laumassa ja pakenevat, kun helikopteri lentää matalalla niiden yli.
import * as THREE from 'three';
import {G,TAU,rand,clamp,angDiff} from './state.js';
import {terrainH,forestD,WATER,nearestRoad,NR,padNear,snowLine} from './terrain.js';
import {mergeGeos,box,ball,blob} from './props.js';

const rx=(geo,a)=>geo.rotateX(a);
const part=(g,c)=>({g,c});

/* ================= MALLIT ================= */
// Jokainen laji: runko, pää (kääntyy niskasta) ja jalka (heiluu lonkasta). Nokka osoittaa +z-suuntaan.
function cowParts(){
  const WH=[0.95,0.94,0.9],BK=[0.12,0.11,0.11],PK=[0.95,0.68,0.66],HORN=[0.9,0.85,0.7];
  return {
    body:[box(1,0.95,2,0,0.75,0,WH),box(1.04,0.45,0.55,0,1.05,0.35,BK),box(1.04,0.4,0.5,0,0.9,-0.55,BK),box(0.5,0.04,0.6,0.15,1.69,-0.2,BK),
      box(0.35,0.2,0.35,0,0.58,-0.55,PK),box(0.08,0.8,0.08,0,0.85,-1.02,WH),box(0.14,0.2,0.14,0,0.72,-1.02,BK)],
    head:[box(0.42,0.42,0.6,0,-0.15,0.35,WH),box(0.44,0.22,0.2,0,-0.2,0.7,PK),box(0.08,0.2,0.08,0.17,0.25,0.22,HORN),box(0.08,0.2,0.08,-0.17,0.25,0.22,HORN),
      box(0.22,0.08,0.12,0.3,0.1,0.22,WH),box(0.22,0.08,0.12,-0.3,0.1,0.22,WH),box(0.05,0.06,0.04,0.21,0.06,0.5,BK),box(0.05,0.06,0.04,-0.21,0.06,0.5,BK),box(0.43,0.2,0.3,0,-0.12,0.32,BK)],
    leg:[box(0.2,0.7,0.2,0,-0.7,0,WH),box(0.21,0.12,0.21,0,-0.8,0,BK)],
    hips:[[0.33,0.8,0.72],[-0.33,0.8,0.72],[0.33,0.8,-0.72],[-0.33,0.8,-0.72]],neck:[0,1.45,0.95]};
}
function sheepParts(){
  const W=[0.93,0.91,0.84],F=[0.2,0.18,0.17];
  return {
    body:[blob(1,0,0.95,0,1,W,0.55,0.48,0.75),blob(0.14,0,1.05,-0.75,0,W)],
    head:[box(0.28,0.3,0.42,0,-0.2,0.2,F),blob(0.2,0,0.08,0.12,0,W),box(0.2,0.06,0.1,0.18,0,0.12,F),box(0.2,0.06,0.1,-0.18,0,0.12,F)],
    leg:[box(0.1,0.55,0.1,0,-0.55,0,F)],
    hips:[[0.22,0.55,0.42],[-0.22,0.55,0.42],[0.22,0.55,-0.42],[-0.22,0.55,-0.42]],neck:[0,1.15,0.68]};
}
function horseParts(){
  const BR=[0.47,0.29,0.16],DK=[0.14,0.1,0.07],WS=[0.95,0.93,0.9];
  return {
    body:[box(0.7,0.75,1.8,0,1.15,0,BR),part(rx(new THREE.BoxGeometry(0.14,0.95,0.16).translate(0,-0.45,0),0.35).translate(0,1.85,-0.92),DK)],
    head:[part(rx(new THREE.BoxGeometry(0.32,1.0,0.45).translate(0,0.45,0),0.55),BR),part(rx(new THREE.BoxGeometry(0.08,0.95,0.14).translate(0,0.5,-0.24),0.55),DK),
      box(0.3,0.32,0.75,0,0.62,0.78,BR),box(0.2,0.06,0.3,0,0.94,0.8,WS),box(0.06,0.2,0.06,0.1,0.92,0.52,BR),box(0.06,0.2,0.06,-0.1,0.92,0.52,BR)],
    leg:[box(0.16,1.05,0.16,0,-1.05,0,BR),box(0.17,0.12,0.17,0,-1.15,0,DK)],
    hips:[[0.24,1.15,0.68],[-0.24,1.15,0.68],[0.24,1.15,-0.68],[-0.24,1.15,-0.68]],neck:[0,1.75,0.82]};
}
function mooseParts(){
  const MB=[0.27,0.19,0.13],ANT=[0.84,0.76,0.6],LG=[0.58,0.52,0.46];
  const ant=s=>[part(new THREE.BoxGeometry(0.85,0.07,0.45).rotateZ(s*0.4).translate(s*0.6,0.38,0.32),ANT),box(0.06,0.3,0.06,s*0.95,0.5,0.2,ANT),box(0.06,0.3,0.06,s*0.75,0.5,0.5,ANT),box(0.06,0.25,0.06,s*1.0,0.5,0.45,ANT)];
  return {
    body:[box(0.85,0.95,2.1,0,1.35,0,MB),box(0.7,0.35,0.85,0,2.2,0.5,MB),box(0.12,0.25,0.1,0,1.9,-1.08,MB)],
    head:[box(0.5,0.6,0.7,0,-0.35,0.2,MB),box(0.38,0.42,0.85,0,-0.4,0.75,MB),box(0.42,0.32,0.32,0,-0.55,1.08,MB),box(0.08,0.4,0.2,0,-0.9,0.45,MB),
      box(0.25,0.1,0.12,0.3,0.0,0.3,MB),box(0.25,0.1,0.12,-0.3,0.0,0.3,MB),...ant(1),...ant(-1)],
    leg:[box(0.17,1.35,0.17,0,-1.35,0,LG)],
    hips:[[0.3,1.35,0.8],[-0.3,1.35,0.8],[0.3,1.35,-0.8],[-0.3,1.35,-0.8]],neck:[0,2.15,1.05]};
}
function reindeerParts(){
  const GB=[0.5,0.44,0.38],WN=[0.9,0.88,0.82],ANT=[0.78,0.7,0.55],DK=[0.15,0.13,0.12];
  const ant=s=>[part(new THREE.BoxGeometry(0.05,0.85,0.05).rotateX(-0.35).rotateZ(s*0.3).translate(s*0.22,0.75,0.25),ANT),
    part(new THREE.BoxGeometry(0.05,0.4,0.05).rotateX(0.7).translate(s*0.3,0.95,0.35),ANT),part(new THREE.BoxGeometry(0.05,0.35,0.05).rotateX(-1).translate(s*0.33,1.1,0.0),ANT)];
  return {
    body:[box(0.65,0.65,1.5,0,0.95,0,GB),box(0.66,0.35,0.16,0,1.1,-0.76,WN),box(0.67,0.12,1.2,0,0.95,0.05,WN)],
    head:[part(rx(new THREE.BoxGeometry(0.36,0.62,0.42).translate(0,0.25,0),0.4),WN),box(0.28,0.3,0.55,0,0.42,0.55,GB),box(0.1,0.08,0.06,0,0.5,0.84,DK),...ant(1),...ant(-1)],
    leg:[box(0.13,0.88,0.13,0,-0.88,0,GB),box(0.14,0.1,0.15,0,-0.95,0,WN)],
    hips:[[0.22,0.95,0.55],[-0.22,0.95,0.55],[0.22,0.95,-0.55],[-0.22,0.95,-0.55]],neck:[0,1.45,0.75]};
}
function bearParts(){
  const BB=[0.32,0.22,0.14],SN=[0.48,0.36,0.24],DK=[0.08,0.07,0.07];
  return {
    body:[blob(1,0,1.05,0,1,BB,0.65,0.6,1.05),blob(0.5,0,1.5,0.45,1,BB)],
    head:[ball(0.38,0,0,0.2,BB),box(0.26,0.22,0.32,0,-0.2,0.52,SN),ball(0.07,0,-0.05,0.69,DK),ball(0.12,0.25,0.28,0.1,BB),ball(0.12,-0.25,0.28,0.1,BB),
      ball(0.04,0.13,0.08,0.52,DK),ball(0.04,-0.13,0.08,0.52,DK)],
    leg:[box(0.26,0.65,0.3,0,-0.65,0,BB)],
    hips:[[0.32,0.65,0.55],[-0.32,0.65,0.55],[0.32,0.65,-0.55],[-0.32,0.65,-0.55]],neck:[0,1.25,0.95]};
}
// laji: malli, koko, nopeudet, laumakoko ja ääni
export const SPECIES=[
  {id:'lehma',make:cowParts,scale:1.5,walk:1.0,run:5,leg:0.8,herd:[3,6],snd:'moo',farm:5},
  {id:'lammas',make:sheepParts,scale:1.6,walk:1.0,run:6,leg:0.55,herd:[4,8],snd:'baa',farm:3},
  {id:'hevonen',make:horseParts,scale:1.4,walk:1.4,run:10,leg:1.15,herd:[2,4],snd:'neigh',farm:2},
  {id:'hirvi',make:mooseParts,scale:1.35,walk:1.3,run:9,leg:1.35,herd:[1,3],snd:'grunt'},
  {id:'poro',make:reindeerParts,scale:1.5,walk:1.3,run:9,leg:0.95,herd:[3,7],snd:'grunt'},
  {id:'karhu',make:bearParts,scale:1.5,walk:1.0,run:7,leg:0.65,herd:[1,2],snd:'growl'},
];
const SP=Object.fromEntries(SPECIES.map(s=>[s.id,s]));
const CAP=24;

/* ================= TILA ================= */
let herds=[],animals=[],spawnT=0,onSound=null;
export function setSoundHandler(f){onSound=f}

export function init(scene){
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  for(const s of SPECIES){
    const P=s.make();s.hips=P.hips;s.neck=P.neck;
    const mk=(list,n)=>{const m=new THREE.InstancedMesh(mergeGeos(list),mat,n);m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);return m};
    s.mBody=mk(P.body,CAP);s.mHead=mk(P.head,CAP);s.mLeg=mk(P.leg,CAP*4);s.alive=0;
  }
}

// sopiva laji paikalle: kotieläimet pelloilla, hirvet ja karhut metsän reunassa, porot ylhäällä
function habitat(x,z){
  const h=terrainH(x,z);if(h<WATER+2.5||h>snowLine(x,z)-15)return null;
  nearestRoad(x,z);if(NR.d<12)return null;
  const p=padNear(x,z);if(p&&Math.hypot(x-p.x,z-p.z)<75)return null;
  const h2=terrainH(x+6,z),h3=terrainH(x,z+6);if(Math.hypot(h2-h,h3-h)/6>0.35)return null;
  const fd=forestD(x,z);
  if(h>170&&fd<0.3)return SP.poro;
  if(fd<-0.08&&h<140){
    const farm=SPECIES.filter(s=>s.farm),tot=farm.reduce((a,s)=>a+s.farm,0);let r=Math.random()*tot;
    for(const s of farm){r-=s.farm;if(r<=0)return s}
    return farm[0];
  }
  if(fd>-0.08&&fd<0.22&&h<330)return Math.random()<0.2?SP.karhu:SP.hirvi;
  return null;
}
function spawnHerd(near){
  const c=G.cam;
  for(let k=0;k<14;k++){
    const ahead=Math.random()<0.65,a=ahead?c.yaw+rand(-1.1,1.1):rand(0,TAU),r=near?rand(110,600):ahead?rand(380,700):rand(180,650);
    const x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r,s=habitat(x,z);if(!s)continue;
    const n=Math.round(rand(s.herd[0],s.herd[1]+0.49));if(s.alive+n>CAP)continue;
    const hd={sp:s,cx:x,cz:z,flee:0,fx:0,fz:0,members:[]};
    for(let i=0;i<n;i++){
      const ax=x+rand(-8,8),az=z+rand(-8,8),g=terrainH(ax,az);if(g<WATER+1.5)continue;
      const an={sp:s,herd:hd,x:ax,z:az,y:g,h:rand(0,TAU),th:0,state:'graze',timer:rand(0,4),ph:rand(0,TAU),spd:0,head:0.8,off:rand(-0.4,0.4)};
      an.th=an.h;hd.members.push(an);animals.push(an);s.alive++;
    }
    if(hd.members.length)herds.push(hd);
    return;
  }
}
function maintain(){
  const c=G.cam;
  for(const hd of herds){
    if(Math.hypot(hd.cx-c.x,hd.cz-c.z)>1100){for(const a of hd.members)a.dead=true;hd.sp.alive-=hd.members.length;hd.dead=true}
  }
  if(herds.some(h=>h.dead)){herds=herds.filter(h=>!h.dead);animals=animals.filter(a=>!a.dead)}
  if(herds.length<10)spawnHerd(G.state==='loading'||G.state==='menu'||herds.length<4);
}
// laukaukset ja helikopteri säikäyttävät eläimet
export function scare(x,z,r=45){
  for(const hd of herds){const dx=hd.cx-x,dz=hd.cz-z,d=Math.hypot(dx,dz);if(d<r)flee(hd,dx/(d||1),dz/(d||1),d)}
}
function flee(hd,fx,fz,d){
  if(hd.flee<=0&&onSound)onSound(hd.sp.snd,d);
  hd.flee=5;hd.fx=fx;hd.fz=fz;
}

/* ================= PÄIVITYS ================= */
const mB=new THREE.Matrix4(),mL=new THREE.Matrix4(),mP=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),PV=new THREE.Vector3(),SV=new THREE.Vector3();
export function update(dt){
  spawnT-=dt;if(spawnT<=0){spawnT=G.state==='loading'?0.05:0.5;maintain()}
  const c=G.cam,low=G.state!=='shop'&&G.agl<55;
  for(const hd of herds){
    hd.flee-=dt;
    if(low){const dx=hd.cx-c.x,dz=hd.cz-c.z,d=Math.hypot(dx,dz);if(d<80)flee(hd,dx/(d||1),dz/(d||1),d)}
  }
  for(const a of animals){
    const s=a.sp,hd=a.herd;
    if(hd.flee>0){a.state='run';a.th=Math.atan2(hd.fx,hd.fz)+a.off}
    else{
      if(a.state==='run'){a.state='look';a.timer=rand(1,3)}
      a.timer-=dt;
      if(a.timer<=0){
        const dx=hd.cx-a.x,dz=hd.cz-a.z;
        if(Math.hypot(dx,dz)>12){a.state='walk';a.th=Math.atan2(dx,dz)+rand(-0.4,0.4);a.timer=rand(3,6)}
        else{const r=Math.random();a.state=r<0.55?'graze':r<0.9?'walk':'look';if(a.state==='walk')a.th=a.h+rand(-1.5,1.5);a.timer=rand(2.5,7)}
      }
    }
    const tsp=a.state==='run'?s.run:a.state==='walk'?s.walk:0;
    a.spd+=(tsp-a.spd)*Math.min(1,dt*(a.state==='run'?3:2));
    if(a.spd>0.05){
      a.h+=clamp(angDiff(a.th,a.h),-dt*2.5,dt*2.5);
      const nx=a.x+Math.sin(a.h)*a.spd*dt,nz=a.z+Math.cos(a.h)*a.spd*dt,g=terrainH(nx,nz);
      if(g<WATER+1.2||g-a.y>a.spd*dt*1.3){a.th=a.h+Math.PI;if(hd.flee>0){hd.fx=-hd.fx;hd.fz=-hd.fz}}
      else{a.x=nx;a.z=nz;a.y=g}
      a.ph+=a.spd*dt*2.4/s.leg;
    }
    const th=a.state==='graze'?0.95+0.08*Math.sin(G.time*2+a.off*9):a.state==='look'?-0.2:a.state==='run'?-0.1:0.1;
    a.head+=(th-a.head)*Math.min(1,dt*3);
  }
  for(const hd of herds){
    if(hd.flee>0&&hd.members.length){let x=0,z=0;for(const a of hd.members){x+=a.x;z+=a.z}hd.cx=x/hd.members.length;hd.cz=z/hd.members.length}
  }
  // matriisit
  for(const s of SPECIES){s.nB=0}
  for(const a of animals){
    const s=a.sp,k=s.nB++,sc=s.scale;
    Q.setFromAxisAngle(Y,-a.h);mB.compose(PV.set(-a.x,a.y,a.z),Q,SV.set(sc,sc,sc));
    s.mBody.setMatrixAt(k,mB);
    mL.makeRotationX(a.head).setPosition(s.neck[0],s.neck[1],s.neck[2]);mP.multiplyMatrices(mB,mL);s.mHead.setMatrixAt(k,mP);
    const amp=Math.min(0.85,a.spd/s.walk*0.35),sw=Math.sin(a.ph)*amp;
    for(let i=0;i<4;i++){
      const hp=s.hips[i],sg=(i===0||i===3)?1:-1;
      mL.makeRotationX(sw*sg).setPosition(hp[0],hp[1],hp[2]);mP.multiplyMatrices(mB,mL);s.mLeg.setMatrixAt(k*4+i,mP);
    }
  }
  for(const s of SPECIES){
    s.mBody.count=s.mHead.count=s.nB;s.mLeg.count=s.nB*4;
    s.mBody.instanceMatrix.needsUpdate=s.mHead.instanceMatrix.needsUpdate=s.mLeg.instanceMatrix.needsUpdate=true;
  }
}
