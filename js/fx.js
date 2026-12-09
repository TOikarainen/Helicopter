// Pilvet, sade, lumi, linnut, kuumailmapallot, lentokone, räjähdykset ja valojuovat.
import * as THREE from 'three';
import {G,TAU,rand} from './state.js';
import {hash,smooth,terrainH} from './terrain.js';
import {lin} from './props.js';

let scene;
const T3=(x,y,z,v)=>v.set(-x,y,z);          // pelin koordinaatit -> three.js
const V=new THREE.Vector3(),Q=new THREE.Quaternion(),Z1=new THREE.Vector3(0,0,1),DUM=new THREE.Object3D();

/* ---------- tekstuurit ---------- */
function canvasTex(size,draw,srgb=true){
  const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
  const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;
}
let seed=7;const srnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const glowTex=()=>canvasTex(128,(x,s)=>{const g=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.2,'rgba(255,245,220,0.85)');g.addColorStop(0.5,'rgba(255,200,120,0.3)');g.addColorStop(1,'rgba(255,160,60,0)');x.fillStyle=g;x.fillRect(0,0,s,s)});
const puffTex=(n,soft)=>canvasTex(256,(x,s)=>{
  for(let i=0;i<n;i++){
    const a=srnd()*TAU,r=srnd()*s*0.22,px=s/2+Math.cos(a)*r,py=s/2+Math.sin(a)*r*0.8,rad=s*(0.12+srnd()*0.16);
    const g=x.createRadialGradient(px,py,0,px,py,rad);g.addColorStop(0,`rgba(255,255,255,${soft})`);g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g;x.beginPath();x.arc(px,py,rad,0,TAU);x.fill();
  }
});
const dotTex=()=>canvasTex(32,(x,s)=>{const g=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,s,s)});
function cirrusTex(){
  const t=canvasTex(512,(x,s)=>{
    x.lineCap='round';
    for(let i=0;i<70;i++){
      const px=srnd()*s,py=srnd()*s,len=60+srnd()*200,w=2+srnd()*10,a=-0.25+srnd()*0.2;
      for(const ox of [-s,0,s])for(const oy of [-s,0,s]){
        x.strokeStyle=`rgba(255,255,255,${0.03+srnd()*0.06})`;x.lineWidth=w;x.beginPath();
        x.moveTo(px+ox,py+oy);x.quadraticCurveTo(px+ox+len*0.5,py+oy+len*a-10,px+ox+len,py+oy+len*a*1.6);x.stroke();
      }
    }
    for(let i=0;i<160;i++){const px=srnd()*s,py=srnd()*s,r=3+srnd()*7;x.fillStyle=`rgba(255,255,255,${0.04+srnd()*0.05})`;x.beginPath();x.arc(px,py,r,0,TAU);x.fill()}
  });
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,8);return t;
}

/* ---------- billboard-järjestelmä (yksi piirtokutsu) ---------- */
const BB_VS=`attribute vec3 iPos;attribute vec2 iSR;attribute vec4 iCol;
varying vec2 vUv;varying vec4 vCol;
#include <fog_pars_vertex>
void main(){
  vUv=uv;vCol=iCol;
  vec4 mvPosition=viewMatrix*vec4(iPos,1.0);
  float c=cos(iSR.y),s=sin(iSR.y);
  mvPosition.xy+=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*iSR.x;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`;
const BB_FS=`uniform sampler2D map;varying vec2 vUv;varying vec4 vCol;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec4 t=texture2D(map,vUv);
  gl_FragColor=vec4(vCol.rgb*t.rgb,t.a*vCol.a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function makeBB(max,tex,blending,fog=true){
  const base=new THREE.PlaneGeometry(1,1),geo=new THREE.InstancedBufferGeometry();
  geo.index=base.index;geo.setAttribute('position',base.getAttribute('position'));geo.setAttribute('uv',base.getAttribute('uv'));
  const mk=(n)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
  const iPos=mk(3),iSR=mk(2),iCol=mk(4);
  geo.setAttribute('iPos',iPos);geo.setAttribute('iSR',iSR);geo.setAttribute('iCol',iCol);geo.instanceCount=0;
  const mat=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{map:{value:null}}]),
    vertexShader:BB_VS,fragmentShader:BB_FS,transparent:true,depthWrite:false,blending,fog});
  mat.uniforms.map.value=tex;
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);
  return {mesh,geo,iPos,iSR,iCol,max,n:0,
    begin(){this.n=0},
    add(x,y,z,size,rot,r,g,b,a){if(this.n>=this.max)return;const i=this.n++;
      this.iPos.array[i*3]=-x;this.iPos.array[i*3+1]=y;this.iPos.array[i*3+2]=z;
      this.iSR.array[i*2]=size;this.iSR.array[i*2+1]=rot;
      this.iCol.array[i*4]=r;this.iCol.array[i*4+1]=g;this.iCol.array[i*4+2]=b;this.iCol.array[i*4+3]=a},
    end(){this.geo.instanceCount=this.n;this.iPos.needsUpdate=this.iSR.needsUpdate=this.iCol.needsUpdate=true}};
}

/* ---------- pilvet ---------- */
let clouds,cloudKey='',cloudT=0,highLayer;
const CC=760,CR=4300;
function rebuildClouds(){
  const w=G.weather,cover=w.cover;
  const ci=Math.floor(G.cam.x/CC),cj=Math.floor(G.cam.z/CC),n=Math.ceil(CR/CC);
  const hor=w.hor.map(lin),sunI=w.sun;
  const top=[0,1,2].map(i=>(1*0.85+hor[i]*0.15)*(0.78+0.3*sunI));
  const gray=[0.36,0.40,0.46];
  const bot=[0,1,2].map(i=>top[i]*0.62*(1-w.dark)+gray[i]*w.dark*0.8);
  const list=[];
  for(let j=cj-n;j<=cj+n;j++)for(let i=ci-n;i<=ci+n;i++){
    const r=hash(i,j,21);if(r>cover)continue;
    const fade=smooth(cover,cover-0.1,r);
    const cx=(i+hash(i,j,23))*CC,cz=(j+hash(i,j,24))*CC;
    if(Math.hypot(cx-G.cam.x,cz-G.cam.z)>CR)continue;
    const base=520+hash(i,j,22)*420,wd=150+hash(i,j,25)*240,hh=50+hash(i,j,26)*80,puffs=8+Math.floor(hash(i,j,27)*10);
    for(let p=0;p<puffs;p++){
      const u=hash(i,j,30+p)-0.5,v=hash(i,j,60+p)-0.5,e=1-Math.min(1,Math.hypot(u*2,v*2));
      const py=base+hash(i,j,90+p)*hh*(0.3+0.7*e),size=(60+hash(i,j,120+p)*90)*wd/260+30;
      const sh=Math.min(1,(py-base)/hh*0.9+0.15);
      list.push([cx+u*wd*1.7,py,cz+v*wd*1.1,size*2,hash(i,j,150+p)*TAU,
        bot[0]+(top[0]-bot[0])*sh,bot[1]+(top[1]-bot[1])*sh,bot[2]+(top[2]-bot[2])*sh,0.8*fade]);
    }
  }
  const cx=G.cam.x,cz=G.cam.z;
  list.sort((a,b)=>((b[0]-cx)**2+(b[2]-cz)**2)-((a[0]-cx)**2+(a[2]-cz)**2));
  clouds.begin();for(const c of list)clouds.add(...c);clouds.end();
}

/* ---------- sade ja lumi ---------- */
let rain,rainPos,rainBase,snow,snowPos;
const RN=1800,SN=2600,RB=55;
function initRain(){
  rainBase=new Float32Array(RN*3);for(let i=0;i<RN;i++){rainBase[i*3]=rand(-RB,RB);rainBase[i*3+1]=rand(-RB,RB);rainBase[i*3+2]=rand(-RB,RB)}
  rainPos=new Float32Array(RN*6);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(rainPos,3).setUsage(THREE.DynamicDrawUsage));
  rain=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xa9b8c8,transparent:true,opacity:0.5,depthWrite:false}));
  rain.frustumCulled=false;scene.add(rain);
  snowPos=new Float32Array(SN*3);for(let i=0;i<SN;i++){snowPos[i*3]=rand(-RB,RB);snowPos[i*3+1]=rand(-RB,RB);snowPos[i*3+2]=rand(-RB,RB)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(snowPos,3).setUsage(THREE.DynamicDrawUsage));
  snow=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:0.45,map:dotTex(),transparent:true,depthWrite:false}));
  snow.frustumCulled=false;scene.add(snow);
}
const wrap=v=>{v=(v+RB)%(2*RB);return v<0?v+2*RB-RB:v-RB};
function updateRain(dt){
  const w=G.weather,c=G.cam,cx=-c.x,cy=c.y,cz=c.z;
  // helikopterin liike suhteessa sateeseen (three.js-koordinaateissa)
  const vx=-Math.sin(c.yaw)*22,vz=Math.cos(c.yaw)*22;
  const n=Math.floor(RN*w.rain);
  rain.visible=n>10;
  if(rain.visible){
    const fall=30*dt,rx=vx*0.045,rz=vz*0.045;
    for(let i=0;i<n;i++){
      let y=rainBase[i*3+1]-fall;if(y<-RB)y+=2*RB;rainBase[i*3+1]=y;
      const x=cx+wrap(rainBase[i*3]-cx),z=cz+wrap(rainBase[i*3+2]-cz),yy=cy+y;
      rainBase[i*3]=x;rainBase[i*3+2]=z;
      rainPos[i*6]=x;rainPos[i*6+1]=yy;rainPos[i*6+2]=z;
      rainPos[i*6+3]=x+rx;rainPos[i*6+4]=yy+1.5;rainPos[i*6+5]=z+rz;
    }
    rain.geometry.setDrawRange(0,n*2);rain.geometry.attributes.position.needsUpdate=true;
    rain.material.opacity=0.25+0.35*w.rain;
  }
  const sn=Math.floor(SN*w.snow);
  snow.visible=sn>10;
  if(snow.visible){
    const t=G.time;
    for(let i=0;i<sn;i++){
      let x=snowPos[i*3],y=snowPos[i*3+1],z=snowPos[i*3+2];
      y-=2.4*dt;x+=Math.sin(t*0.9+i)*0.6*dt;
      snowPos[i*3]=cx+wrap(x-cx);snowPos[i*3+1]=cy+wrap(y-cy);snowPos[i*3+2]=cz+wrap(z-cz);
    }
    snow.geometry.setDrawRange(0,sn);snow.geometry.attributes.position.needsUpdate=true;
  }
}

/* ---------- linnut ---------- */
const flocks=[];
function makeBird(){
  const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0x1d1f22,side:THREE.DoubleSide});
  const body=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.22,1.0),m);g.add(body);
  const wingG=new THREE.BufferGeometry();wingG.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-0.25, 1.6,0,0.1, 0,0,0.35],3));
  const L=new THREE.Mesh(wingG,m),R=new THREE.Mesh(wingG,m);R.scale.x=-1;g.add(L,R);g.userData={L,R};
  g.scale.setScalar(1.8);return g;
}
function placeFlock(f){
  const c=G.cam,a=c.yaw+rand(-1.2,1.2),d=rand(350,900);
  f.x=c.x+Math.sin(a)*d;f.z=c.z+Math.cos(a)*d;
  f.y=Math.max(terrainH(f.x,f.z)+60,c.y+rand(-20,90));f.h=rand(0,TAU);f.turn=rand(-0.15,0.15);
}
function initBirds(){
  for(let k=0;k<3;k++){
    const f={birds:[],x:0,y:0,z:0,h:0,turn:0};
    const n=5+Math.floor(Math.random()*5);
    for(let i=0;i<n;i++){const b=makeBird();b.userData.ph=Math.random()*TAU;b.userData.off=[(i%2?1:-1)*Math.ceil(i/2)*3.2,rand(-0.6,0.6),-Math.ceil(i/2)*3.0];scene.add(b);f.birds.push(b)}
    placeFlock(f);flocks.push(f);
  }
}
function updateBirds(dt){
  const vis=G.weather.extras>0.25;
  for(const f of flocks){
    f.h+=f.turn*dt;f.x+=Math.sin(f.h)*12*dt;f.z+=Math.cos(f.h)*12*dt;
    if(Math.hypot(f.x-G.cam.x,f.z-G.cam.z)>1600)placeFlock(f);
    const c=Math.cos(f.h),s=Math.sin(f.h);
    for(const b of f.birds){
      b.visible=vis;if(!vis)continue;
      const [ox,oy,oz]=b.userData.off;
      const x=f.x+ox*c+oz*s,z=f.z-ox*s+oz*c;
      T3(x,f.y+oy,z,b.position);b.rotation.y=Math.PI-f.h;
      const fl=Math.sin(G.time*7+b.userData.ph)*0.7;b.userData.L.rotation.z=fl;b.userData.R.rotation.z=-fl;
    }
  }
}

/* ---------- kuumailmapallot ---------- */
const balloons=[];
function balloonTex(colors){
  return canvasTex(256,(x,s)=>{const n=colors.length*2;for(let i=0;i<n;i++){x.fillStyle=colors[i%colors.length];x.fillRect(i*s/n,0,s/n+1,s)}
    x.fillStyle='rgba(255,255,255,0.85)';x.fillRect(0,s*0.62,s,s*0.05);x.fillStyle='rgba(0,0,0,0.25)';x.fillRect(0,s*0.9,s,s*0.1)});
}
function initBalloons(){
  const pal=[['#e53935','#ffd23f'],['#1e88e5','#ffffff','#43a047'],['#8e24aa','#ff9800'],['#00897b','#fdd835','#e53935']];
  const prof=[[0.01,-11],[2.4,-10.2],[5,-7.5],[7.8,-3],[9.4,2],[9.2,6.5],[7.2,10],[4,12.2],[0.01,12.8]].map(([r,y])=>new THREE.Vector2(r,y));
  const env=new THREE.LatheGeometry(prof,20);
  for(let k=0;k<3;k++){
    const g=new THREE.Group();
    const m=new THREE.Mesh(env,new THREE.MeshLambertMaterial({map:balloonTex(pal[k%pal.length])}));g.add(m);
    const basket=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.3,1.8),new THREE.MeshLambertMaterial({color:0x7a5230}));basket.position.y=-15;g.add(basket);
    const rp=[];for(const sx of [-0.8,0.8])for(const sz of [-0.8,0.8])rp.push(sx,-14.4,sz,sx*2.2,-10.6,sz*2.2);
    const ropes=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(rp,3)),new THREE.LineBasicMaterial({color:0x333333}));g.add(ropes);
    g.scale.setScalar(1.4);scene.add(g);
    const b={g,x:0,y:0,z:0};placeBalloon(b,true);balloons.push(b);
  }
}
function placeBalloon(b,first){
  const c=G.cam,a=c.yaw+(first?rand(-1,1):rand(-0.9,0.9)),d=first?rand(500,1600):rand(1300,2200);
  b.x=c.x+Math.sin(a)*d;b.z=c.z+Math.cos(a)*d;b.y=Math.max(terrainH(b.x,b.z)+90,rand(180,420));b.ph=rand(0,TAU);
}
function updateBalloons(dt){
  const vis=G.weather.extras>0.5;
  for(const b of balloons){
    b.x+=2.5*dt;b.z+=1.2*dt;
    const dx=b.x-G.cam.x,dz=b.z-G.cam.z;
    if(Math.hypot(dx,dz)>2600)placeBalloon(b,false);
    b.g.visible=vis;
    T3(b.x,b.y+Math.sin(G.time*0.3+b.ph)*3,b.z,b.g.position);b.g.rotation.y=G.time*0.05+b.ph;
  }
}

/* ---------- matkustajakone ja tiivistysvana ---------- */
let plane,trail,pl={x:0,y:3200,z:0,h:0};
function initPlane(){
  const white=new THREE.MeshLambertMaterial({color:0xf2f4f6,fog:false}),gray=new THREE.MeshLambertMaterial({color:0x9aa3ad,fog:false});
  plane=new THREE.Group();
  const fus=new THREE.Mesh(new THREE.CylinderGeometry(2,2,38,10),white);fus.rotation.x=Math.PI/2;plane.add(fus);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(36,0.5,6),gray);wing.position.z=1;plane.add(wing);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(0.5,7,5),white);tail.position.set(0,4,17);plane.add(tail);
  const stab=new THREE.Mesh(new THREE.BoxGeometry(13,0.4,3.5),gray);stab.position.set(0,1,17.5);plane.add(stab);
  scene.add(plane);
  const tt=canvasTex(256,(x,s)=>{const g=x.createLinearGradient(0,0,0,s);g.addColorStop(0,'rgba(255,255,255,0.9)');g.addColorStop(0.15,'rgba(255,255,255,0.7)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,s,s)});
  const tm=new THREE.MeshBasicMaterial({map:tt,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide});
  trail=new THREE.Group();
  for(const sx of [-9,9]){const m=new THREE.Mesh(new THREE.PlaneGeometry(5,2600),tm);m.rotation.x=-Math.PI/2;m.position.set(sx,0,1300+20);trail.add(m)}
  plane.add(trail);placePlane();
}
function placePlane(){const a=rand(0,TAU),d=9000;pl.x=G.cam.x+Math.cos(a)*d;pl.z=G.cam.z+Math.sin(a)*d;pl.h=Math.atan2(G.cam.x-pl.x,G.cam.z-pl.z)+rand(-0.5,0.5);pl.y=rand(2800,3600)}
function updatePlane(dt){
  pl.x+=Math.sin(pl.h)*230*dt;pl.z+=Math.cos(pl.h)*230*dt;
  if(Math.hypot(pl.x-G.cam.x,pl.z-G.cam.z)>11000)placePlane();
  plane.visible=G.weather.extras>0.5&&G.weather.cover<0.75;
  T3(pl.x,pl.y,pl.z,plane.position);plane.rotation.y=Math.PI-pl.h;
}

/* ---------- räjähdykset, savu, sirpaleet, valojuovat ---------- */
let fire,smoke,debris,tracer,tracerGlow;
const fireTint=[1,0.82,0.5];
function initFX(){
  fire=makeBB(500,glowTex(),THREE.AdditiveBlending,false);
  smoke=makeBB(500,puffTex(10,0.5),THREE.NormalBlending);
  debris=new THREE.InstancedMesh(new THREE.BoxGeometry(1,0.4,1),new THREE.MeshLambertMaterial(),220);
  debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);debris.frustumCulled=false;debris.count=0;scene.add(debris);
  debris.setColorAt(0,new THREE.Color());
  tracer=new THREE.InstancedMesh(new THREE.BoxGeometry(0.22,0.22,10),new THREE.MeshBasicMaterial({color:0xfff2b0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),140);
  tracerGlow=new THREE.InstancedMesh(new THREE.BoxGeometry(0.9,0.9,11),new THREE.MeshBasicMaterial({color:0xff8a20,transparent:true,opacity:0.35,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),140);
  for(const m of [tracer,tracerGlow]){m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.count=0;scene.add(m)}
}
const tmpC=new THREE.Color();
function updateFX(){
  fire.begin();smoke.begin();let nd=0;
  for(const p of G.parts){
    const a=Math.max(0,Math.min(1,p.life/p.max));
    if(p.type==='flash'){const s=p.size*(1+(1-a)*1.6)*2.2;fire.add(p.x,p.y,p.z,s,0,fireTint[0]*a,fireTint[1]*a,fireTint[2]*a,1)}
    else if(p.type==='fire'){const s=p.size*2.2;fire.add(p.x,p.y,p.z,s,p.rot||0,a,(0.3+0.45*a)*a,0.1*a*a,1)}
    else if(p.type==='spark'){const c=p.c;fire.add(p.x,p.y,p.z,Math.max(0.5,p.size*1.4),0,lin(c[0])*a,lin(c[1])*a,lin(c[2])*a,1)}
    else if(p.type==='smoke'){const c=p.c;smoke.add(p.x,p.y,p.z,p.size*2.4,p.rot||0,lin(c[0]),lin(c[1]),lin(c[2]),a*0.6)}
    else if(p.type==='debris'&&nd<220){
      T3(p.x,p.y,p.z,DUM.position);DUM.rotation.set(p.rot,p.rot*0.7,p.rot*0.3);DUM.scale.setScalar(p.size);DUM.updateMatrix();
      debris.setMatrixAt(nd,DUM.matrix);tmpC.setRGB(p.c[0],p.c[1],p.c[2],THREE.SRGBColorSpace);debris.setColorAt(nd,tmpC);nd++;
    }
  }
  // droonien ammukset: hehkuva oranssi pallo ja valojuova
  for(const s of G.enemyShots){
    const pu=0.85+0.15*Math.sin(G.time*22+s.ph);
    for(let k=4;k>=1;k--){const t=k*0.03,a=0.55*(1-k/5);fire.add(s.x-s.vx*t,s.y-s.vy*t,s.z-s.vz*t,6-k*0.9,0,a,a*0.35,a*0.06,1)}
    fire.add(s.x,s.y,s.z,9*pu,0,1,0.42,0.07,1);fire.add(s.x,s.y,s.z,3.6,0,1,0.95,0.7,1);
  }
  fire.end();smoke.end();
  debris.count=nd;debris.instanceMatrix.needsUpdate=true;if(debris.instanceColor)debris.instanceColor.needsUpdate=true;
  let nt=0;
  for(const b of G.bullets){
    if(nt>=140)break;
    const sp=Math.hypot(b.vx,b.vy,b.vz)||1;V.set(-b.vx/sp,b.vy/sp,b.vz/sp);
    Q.setFromUnitVectors(Z1,V);
    DUM.position.set(-b.x,b.y,b.z).addScaledVector(V,-5);DUM.quaternion.copy(Q);DUM.scale.setScalar(1);DUM.updateMatrix();
    tracer.setMatrixAt(nt,DUM.matrix);tracerGlow.setMatrixAt(nt,DUM.matrix);nt++;
  }
  tracer.count=tracerGlow.count=nt;tracer.instanceMatrix.needsUpdate=tracerGlow.instanceMatrix.needsUpdate=true;
}

/* ---------- julkiset ---------- */
export function init(sc){
  scene=sc;
  clouds=makeBB(1600,puffTex(16,0.32),THREE.NormalBlending);
  highLayer=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial({map:cirrusTex(),transparent:true,opacity:0.4,depthWrite:false,fog:false,side:THREE.DoubleSide}));
  highLayer.rotation.x=Math.PI/2;highLayer.renderOrder=-5;scene.add(highLayer);
  initRain();initBirds();initBalloons();initPlane();initFX();
}
export function update(dt){
  const w=G.weather;
  cloudT-=dt;
  const key=Math.floor(G.cam.x/CC)+','+Math.floor(G.cam.z/CC);
  if(key!==cloudKey||cloudT<=0){cloudKey=key;cloudT=1;rebuildClouds()}
  highLayer.position.set(-G.cam.x,2600,G.cam.z);
  const m=highLayer.material;m.opacity=0.15+0.55*w.high;
  m.map.offset.set(-G.cam.x/3750+G.time*0.0015,G.cam.z/3750);
  tmpC.setRGB(w.hor[0]*0.3+0.7,w.hor[1]*0.3+0.7,w.hor[2]*0.3+0.7,THREE.SRGBColorSpace);m.color.copy(tmpC);
  updateRain(dt);updateBirds(dt);updateBalloons(dt);updatePlane(dt);updateFX();
}
