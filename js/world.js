// Kolmiulotteinen maailma: maasto, vesi, taivas, sää, metsät, kalliot, talot, tiet ja dronet.
import * as THREE from 'three';
import {G,TAU,rand,pick} from './state.js';
import * as TR from './terrain.js';
import {lin,mergeGeos,buildTreeGeos,TREE_TYPES,buildHouseTypes,makeDroneTemplate,buildPadGeo,makePadSignTex} from './props.js';
import * as FX from './fx.js';

const {terrainH,WATER,smooth,hash,noise,fbm,forestD,snowLine,nearestRoad,NR,roadXc,roadZc,roadKRange,roadMRange,roadActive,groundNoRoad,villageD}=TR;

export let renderer,scene,camera;
let hemi,sun,sky,water,terrainMat,farMat,roadMat;
const SUN=new THREE.Vector3(-0.55,0.47,-0.69).normalize();          // aurinko three.js-koordinaateissa
export const SUN_GAME={x:-SUN.x,y:SUN.y,z:SUN.z};                   // sama pelin koordinaateissa

/* ================= SÄÄ ================= */
export const WEATHERS=[
  {id:'selkea',name:'Selkeää',say:'Aurinko paistaa!',zen:[0.20,0.47,0.86],hor:[0.75,0.86,0.95],fogN:1700,fogF:7800,sun:1,hemi:1,cover:0.22,dark:0,high:0.35,rain:0,snow:0,extras:1,w:3},
  {id:'puoli',name:'Puolipilvistä',say:'Pilviä tulee.',zen:[0.25,0.51,0.85],hor:[0.77,0.86,0.93],fogN:1500,fogF:6800,sun:0.9,hemi:1,cover:0.5,dark:0.1,high:0.6,rain:0,snow:0,extras:1,w:3},
  {id:'pilvi',name:'Pilvistä',say:'Taivas menee pilveen.',zen:[0.50,0.58,0.66],hor:[0.76,0.80,0.84],fogN:1100,fogF:5200,sun:0.45,hemi:0.95,cover:0.9,dark:0.4,high:0.85,rain:0,snow:0,extras:0.6,w:2},
  {id:'sade',name:'Sade',say:'Alkaa sataa!',zen:[0.40,0.46,0.52],hor:[0.62,0.66,0.70],fogN:350,fogF:2700,sun:0.3,hemi:0.85,cover:0.98,dark:0.68,high:0.9,rain:1,snow:0,extras:0,w:2},
  {id:'sumu',name:'Sumu',say:'Sumu tulee!',zen:[0.66,0.72,0.78],hor:[0.83,0.86,0.88],fogN:30,fogF:950,sun:0.55,hemi:1.05,cover:0.4,dark:0.15,high:0.5,rain:0,snow:0,extras:0.3,w:1},
  {id:'lumi',name:'Lumisade',say:'Lunta sataa!',zen:[0.55,0.61,0.68],hor:[0.81,0.85,0.89],fogN:260,fogF:2300,sun:0.45,hemi:1.0,cover:0.93,dark:0.45,high:0.9,rain:0,snow:1,extras:0,w:1},
];
const WX={cur:WEATHERS[0],next:null,t:0,timer:75};
function lerpW(a,b,t){const o={};for(const k in a){const va=a[k],vb=b[k];if(Array.isArray(va))o[k]=va.map((v,i)=>v+(vb[i]-v)*t);else if(typeof va==='number')o[k]=va+(vb-va)*t;else o[k]=t<0.5?va:vb}return o}
function pickWeather(){
  const opts=WEATHERS.filter(w=>w!==WX.cur&&!(WX.cur.id==='sade'&&w.id==='lumi')&&!(WX.cur.id==='lumi'&&w.id==='sade'));
  let s=opts.reduce((a,w)=>a+w.w,0)*Math.random();
  for(const w of opts){s-=w.w;if(s<=0)return w}
  return opts[0];
}
export function setWeather(id){const w=WEATHERS.find(x=>x.id===id);if(w){WX.cur=w;WX.next=null;WX.timer=rand(55,85)}}
function updateWeather(dt){
  if(G.state==='play'||G.state==='between'){
    if(!WX.next){WX.timer-=dt;if(WX.timer<=0){WX.next=pickWeather();WX.t=0;G.events.push({type:'weather',w:WX.next})}}
    else{
      WX.t+=dt/14;
      if(WX.t>=1){
        if(WX.cur.id==='sade'&&(WX.next.id==='selkea'||WX.next.id==='puoli')){G.rainbow=1;G.events.push({type:'rainbow'})}
        WX.cur=WX.next;WX.next=null;WX.timer=rand(50,85);
      }
    }
  }
  const t=WX.next?WX.t*WX.t*(3-2*WX.t):0;
  G.weather=WX.next?lerpW(WX.cur,WX.next,t):WX.cur;
  G.weatherName=(WX.next&&WX.t>0.5?WX.next:WX.cur).name;
  G.rainbow=Math.max(0,G.rainbow-dt/45);
}

/* ================= TAIVAS JA VESI ================= */
const SKY_VS=`varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}`;
const SKY_FS=`uniform vec3 uZen,uHor,uSun;uniform float uSunI,uBow;varying vec3 vDir;
vec3 spec(float k){return clamp(vec3(abs(k*6.0-3.0)-1.0,2.0-abs(k*6.0-2.0),2.0-abs(k*6.0-4.0)),0.0,1.0);}
void main(){
  vec3 d=normalize(vDir);float h=d.y;
  vec3 col=mix(uHor,uZen,pow(clamp(h,0.0,1.0),0.5));
  float s=max(dot(d,uSun),0.0);
  col+=vec3(1.0,0.86,0.62)*pow(s,6.0)*0.20*uSunI;
  col+=vec3(1.0,0.95,0.85)*pow(s,80.0)*0.45*uSunI;
  col=mix(col,vec3(1.0,0.99,0.94),smoothstep(0.99935,0.9997,s)*uSunI);
  if(uBow>0.001){
    float a=degrees(acos(clamp(dot(d,-uSun),-1.0,1.0)));
    float k=(a-39.5)/3.0;
    float m=smoothstep(0.0,0.18,k)*smoothstep(1.0,0.82,k)*smoothstep(-0.01,0.06,h);
    col=mix(col,col*0.75+spec((1.0-k)*0.8)*0.5,m*0.55*uBow);
  }
  col=mix(col,uHor,smoothstep(0.06,-0.01,h));
  gl_FragColor=vec4(col,1.0);
}`;
const WATER_VS=`varying vec3 vW;
#include <fog_pars_vertex>
void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const WATER_FS=`uniform float uTime,uSunI,uRough;uniform vec3 uSun,uSky,uHor,uDeep,uCam;varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec2 p=vW.xz;float t=uTime;vec2 g=vec2(0.0);
  g.x+=cos(p.x*0.071+p.y*0.023+t*1.1)*0.05;
  g.y+=cos(p.y*0.083-p.x*0.031+t*0.9)*0.05;
  g+=vec2(cos(dot(p,vec2(0.21,0.17))+t*2.1),cos(dot(p,vec2(-0.19,0.23))+t*1.7))*0.03;
  g+=vec2(cos(dot(p,vec2(-0.57,0.39))+t*3.7),cos(dot(p,vec2(0.61,-0.43))+t*3.3))*0.018;
  g+=vec2(cos(dot(p,vec2(1.31,0.87))+t*5.1),cos(dot(p,vec2(-0.93,1.21))+t*4.7))*0.01;
  g*=uRough;
  vec3 n=normalize(vec3(-g.x,1.0,-g.y));
  vec3 v=normalize(uCam-vW);
  float fr=0.03+0.97*pow(1.0-max(dot(n,v),0.0),5.0);
  vec3 r=reflect(-v,n);
  vec3 sk=mix(uHor,uSky,pow(clamp(r.y,0.0,1.0),0.5));
  vec3 col=mix(uDeep,sk,clamp(fr*1.1+0.12,0.0,1.0));
  col+=vec3(1.0,0.95,0.85)*pow(max(dot(r,uSun),0.0),220.0)*2.2*uSunI;
  gl_FragColor=vec4(col,0.94);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function buildSky(){
  const mat=new THREE.ShaderMaterial({uniforms:{uZen:{value:new THREE.Vector3()},uHor:{value:new THREE.Vector3()},uSun:{value:SUN.clone()},uSunI:{value:1},uBow:{value:0}},
    vertexShader:SKY_VS,fragmentShader:SKY_FS,side:THREE.BackSide,depthWrite:false,fog:false});
  sky=new THREE.Mesh(new THREE.SphereGeometry(1000,32,16),mat);sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
}
function buildWater(){
  const mat=new THREE.ShaderMaterial({
    uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uTime:{value:0},uSunI:{value:1},uRough:{value:1},uSun:{value:SUN.clone()},uSky:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uDeep:{value:new THREE.Color()},uCam:{value:new THREE.Vector3()}}]),
    vertexShader:WATER_VS,fragmentShader:WATER_FS,transparent:true,fog:true});
  water=new THREE.Mesh(new THREE.PlaneGeometry(26000,26000),mat);water.rotation.x=-Math.PI/2;water.position.y=WATER;water.renderOrder=1;scene.add(water);
}

/* ================= MAASTON VÄRIT ================= */
const C={sand:[0.80,0.74,0.55],bed:[0.36,0.39,0.33],grass:[0.36,0.58,0.23],grass2:[0.47,0.63,0.28],dry:[0.62,0.63,0.36],
  forest:[0.15,0.29,0.13],rock:[0.50,0.48,0.45],rock2:[0.37,0.36,0.35],snow:[0.95,0.96,0.99],gravel:[0.58,0.55,0.48]};
const FIELDS=[[0.85,0.75,0.40],[0.50,0.70,0.28],[0.52,0.42,0.30],[0.72,0.72,0.40],[0.92,0.84,0.30],[0.42,0.62,0.26],[0.66,0.58,0.36],[0.60,0.68,0.34]];
const tc=[0,0,0];
const mix3=(c,t)=>{if(t<=0)return;if(t>1)t=1;tc[0]+=(c[0]-tc[0])*t;tc[1]+=(c[1]-tc[1])*t;tc[2]+=(c[2]-tc[2])*t};
function terrainColor(x,z,h,ny,detail){
  const slope=1-ny;
  const m=noise(x*0.0016+3,z*0.0016)*0.5+0.5,m2=noise(x*0.004-9,z*0.004+2)*0.5+0.5;
  tc[0]=C.grass[0];tc[1]=C.grass[1];tc[2]=C.grass[2];
  mix3(C.grass2,m);mix3(C.dry,smooth(0.6,0.9,m2)*0.7);
  const fd=forestD(x,z);
  // pellot
  if(h<140&&slope<0.16){
    const fx=Math.floor((x+45*noise(z*0.003,1.7))/135),fz=Math.floor((z+45*noise(x*0.003,4.2))/100),hv=hash(fx,fz,3);
    if(hv<0.62){
      const fc=FIELDS[Math.floor(hash(fx,fz,4)*FIELDS.length)];
      const ang=hash(fx,fz,5)*3.14,str=detail?0.93+0.07*Math.sin((x*Math.cos(ang)+z*Math.sin(ang))*1.3):1;
      const fm=smooth(0.0,-0.14,fd)*smooth(0.16,0.06,slope)*smooth(140,100,h)*smooth(2.5,5,h);
      mix3([fc[0]*str,fc[1]*str,fc[2]*str],fm);
    }
  }
  mix3(C.forest,smooth(0.0,0.12,fd)*smooth(360,320,h)*smooth(1.5,4,h));                // metsänpohja
  mix3(C.rock2,smooth(0.3,0.55,slope));mix3(C.rock,smooth(0.28,0.5,slope)*0.5+smooth(300,420,h)*0.6*(1-smooth(0.3,0.55,slope)));
  const sl=snowLine(x,z);mix3(C.snow,smooth(sl-30,sl+20,h)*smooth(0.9,0.62,slope));     // lumi
  mix3(C.sand,smooth(3.4,1.4,h));mix3(C.bed,smooth(-0.3,-2.5,h));                       // ranta ja pohja
  const pp=TR.padNear(x,z);if(pp){const d=Math.hypot(x-pp.x,z-pp.z);if(d<80){mix3(C.grass2,smooth(80,55,d));mix3(C.gravel,smooth(36,28,d)*0.75)}}   // kentän nurmi
  nearestRoad(x,z);if(NR.d<11&&roadActive(NR.x,NR.z))mix3(C.gravel,smooth(11,6,NR.d)*0.8);
  const v=0.93+0.14*noise(x*0.045,z*0.045);
  return [lin(tc[0]*v),lin(tc[1]*v),lin(tc[2]*v)];
}
function makeDetailTex(){
  const s=256,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d'),img=x.createImageData(s,s);
  const tn=(px,py,p)=>{const xi=Math.floor(px),yi=Math.floor(py),fx=px-xi,fy=py-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const h=(a,b)=>hash(((a%p)+p)%p,((b%p)+p)%p,77);const a=h(xi,yi),b=h(xi+1,yi),cc=h(xi,yi+1),d=h(xi+1,yi+1);return a+(b-a)*u+(cc-a)*v+(a-b-cc+d)*u*v};
  for(let j=0;j<s;j++)for(let i=0;i<s;i++){
    let v=0,a=0.5,f=8,n=0;for(let o=0;o<4;o++){v+=a*tn(i/s*f,j/s*f,f);n+=a;a*=0.5;f*=2}v/=n;
    const sp=hash(i,j,5)<0.04?-0.12:0;
    const b=Math.max(0,Math.min(1,0.8+v*0.28+sp))*255;
    const k=(j*s+i)*4;img.data[k]=img.data[k+1]=img.data[k+2]=b;img.data[k+3]=255;
  }
  x.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;return t;
}

/* ================= MAASTON PALAT ================= */
const CH=400,SEG=40,STEP=CH/SEG,NRAD=4,TREE_HI=1,TREE_LO=3,HOUSE_R=3;
const chunks=new Map();let ccKey='',queue=[],instDirty=false,ci0=0,cj0=0;
const N=SEG+1,B=SEG+3;
const IDX=(()=>{const a=new Uint16Array(SEG*SEG*6);let o=0;for(let b=0;b<SEG;b++)for(let c=0;c<SEG;c++){const v00=b*N+c,v10=v00+1,v01=v00+N,v11=v01+1;a[o++]=v00;a[o++]=v10;a[o++]=v01;a[o++]=v10;a[o++]=v11;a[o++]=v01}return a})();

function buildChunk(ci,cj){
  const x0=ci*CH,z0=cj*CH,hb=new Float32Array(B*B);
  for(let b=0;b<B;b++)for(let a=0;a<B;a++)hb[b*B+a]=terrainH(x0+(a-1)*STEP,z0+(b-1)*STEP);
  const pos=new Float32Array(N*N*3),nor=new Float32Array(N*N*3),col=new Float32Array(N*N*3),uv=new Float32Array(N*N*2);
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const i=b*N+a,gx=x0+a*STEP,gz=z0+b*STEP,h=hb[(b+1)*B+a+1];
    let nx=(hb[(b+1)*B+a+2]-hb[(b+1)*B+a])/(2*STEP),nz=-(hb[(b+2)*B+a+1]-hb[b*B+a+1])/(2*STEP);
    const l=Math.hypot(nx,1,nz);nx/=l;nz/=l;const ny=1/l;
    pos[i*3]=-gx;pos[i*3+1]=h;pos[i*3+2]=gz;nor[i*3]=nx;nor[i*3+1]=ny;nor[i*3+2]=nz;
    const c=terrainColor(gx,gz,h,ny,true);col[i*3]=c[0];col[i*3+1]=c[1];col[i*3+2]=c[2];
    uv[i*2]=gx/28;uv[i*2+1]=gz/28;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.setIndex(new THREE.BufferAttribute(IDX,1));geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,terrainMat);
  const ch={i:ci,j:cj,mesh,road:buildRoads(x0,z0),trees:placeTrees(x0,z0),houses:placeHouses(x0,z0),rocks:placeRocks(x0,z0)};
  return ch;
}

/* ---------- metsät ---------- */
function placeTrees(x0,z0){
  const out=TREE_TYPES.map(()=>[]),TC=12.5;
  const gi0=Math.ceil(x0/TC),gi1=Math.floor((x0+CH-0.001)/TC),gj0=Math.ceil(z0/TC),gj1=Math.floor((z0+CH-0.001)/TC);
  for(let gj=gj0;gj<=gj1;gj++)for(let gi=gi0;gi<=gi1;gi++){
    const gx=(gi+hash(gi,gj,2))*TC,gz=(gj+hash(gi,gj,3))*TC;
    const fd=forestD(gx,gz),r=hash(gi,gj,1);
    const p=fd>0.05?0.88:fd>-0.04?0.16:0.03;
    if(r>p)continue;
    const h=terrainH(gx,gz);
    if(h<2.6||NR.d<9)continue;
    {const pp=TR.padNear(gx,gz);if(pp&&Math.hypot(gx-pp.x,gz-pp.z)<70)continue}
    if(h>snowLine(gx,gz)-45)continue;
    const h2=terrainH(gx+4,gz),h3=terrainH(gx,gz+4);
    if(Math.hypot(h2-h,h3-h)/4>0.85)continue;
    const tv=hash(gi,gj,5),grove=noise(gx*0.006+7,gz*0.006);
    let t;
    if(fd>-0.04&&fd<0.05&&tv<0.35)t=4;
    else if(h>230)t=tv<0.72?0:1;
    else if(grove>0.18)t=tv<0.45?2:tv<0.9?3:0;
    else t=tv<0.55?0:tv<0.85?1:tv<0.95?2:3;
    const sc=0.75+hash(gi,gj,6)*0.6,sy=sc*(0.88+hash(gi,gj,7)*0.3),tint=0.82+hash(gi,gj,8)*0.3;
    out[t].push(-gx,h-0.3,gz,sc,sy,hash(gi,gj,9)*TAU,tint,tint*(0.96+hash(gi,gj,10)*0.08),tint*0.95);
  }
  return out;
}

/* ---------- kivet ja kalliot ---------- */
// Pienet kivet metsissä ja rannoilla, isot kalliot (joihin voi törmätä) siellä täällä.
function placeRocks(x0,z0){
  const out=[],RC=26;
  for(let gj=Math.ceil(z0/RC);gj*RC<z0+CH;gj++)for(let gi=Math.ceil(x0/RC);gi*RC<x0+CH;gi++){
    const r=hash(gi,gj,61);if(r>0.05)continue;
    const big=r<0.011,gx=(gi+hash(gi,gj,62))*RC,gz=(gj+hash(gi,gj,63))*RC;
    const pp=TR.padNear(gx,gz);if(pp&&Math.hypot(gx-pp.x,gz-pp.z)<(big?95:75))continue;
    const h=terrainH(gx,gz);if(h<WATER+(big?3:1.2))continue;
    nearestRoad(gx,gz);if(NR.d<(big?22:10))continue;
    const fd=forestD(gx,gz);
    if(!big&&fd<-0.05&&h>6)continue;                         // pellot pidetään kivettöminä
    if(big&&villageD(gx,gz)>0.45)continue;
    const h2=terrainH(gx+5,gz),h3=terrainH(gx,gz+5);if(Math.hypot(h2-h,h3-h)/5>0.9)continue;
    const R=big?6+hash(gi,gj,64)*7:0.7+hash(gi,gj,64)*1.8,H=R*(big?0.75+hash(gi,gj,65)*0.6:0.55+hash(gi,gj,65)*0.4);
    const t=0.8+hash(gi,gj,66)*0.35;
    out.push(-gx,h-0.12*H,gz,R,H,hash(gi,gj,67)*TAU,t,t*0.99,t*0.96);
  }
  return out;
}
function buildRockGeo(){
  const g=new THREE.IcosahedronGeometry(1,1),p=g.getAttribute('position'),key=v=>Math.round(v*1000);
  const jit=new Map();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=key(x)+','+key(y)+','+key(z);
    if(!jit.has(k))jit.set(k,0.8+hash(key(x),key(z),key(y)+7)*0.38);
    const j=jit.get(k);p.setXYZ(i,x*j,Math.max(-0.35,y*j*0.8)+0.3,z*j);
  }
  const ng=g.index?g.toNonIndexed():g;ng.computeVertexNormals();
  const n=ng.getAttribute('position').count,col=new Float32Array(n*3),q=ng.getAttribute('position');
  for(let i=0;i<n;i++){const y=q.getY(i),m=y>0.95?0.25:0,v=0.5+hash(i,3,9)*0.08;col[i*3]=lin(v-m*0.25);col[i*3+1]=lin(v+m*0.05);col[i*3+2]=lin(v-m*0.3)}
  ng.setAttribute('color',new THREE.BufferAttribute(col,3));
  return ng;
}

/* ---------- törmäykset ---------- */
// Palauttaa esteen, johon pisteen ympärillä oleva pallo (säde r) osuu: puu, talo, kallio tai korjaamon halli.
const TREE_COL=[[2.3,15],[2.3,15],[2.1,12.5],[3.0,12.5]],HOUSE_COL=[[6,7],[8.5,10.5],[9,14.5],[3,4],[11,16]];
export function obstacleAt(x,y,z,r){
  const ci=Math.floor(x/CH),cj=Math.floor(z/CH);
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
    const c=chunks.get((ci+di)+','+(cj+dj));if(!c)continue;
    const x0=c.i*CH,z0=c.j*CH;
    if(x<x0-r-14||x>x0+CH+r+14||z<z0-r-14||z>z0+CH+r+14)continue;
    for(let t=0;t<4;t++){
      const a=c.trees[t],tc=TREE_COL[t];
      for(let i=0;i<a.length;i+=9){
        const dx=-a[i]-x;if(dx>9||dx<-9)continue;const dz=a[i+2]-z;if(dz>9||dz<-9)continue;
        const R=tc[0]*a[i+3]+r,top=a[i+1]+tc[1]*a[i+4];
        if(dx*dx+dz*dz<R*R&&y<top)return {kind:'puu',top};
      }
    }
    for(const h of c.houses){
      const dx=-h.x-x,dz=h.z-z,hc=HOUSE_COL[h.type],R=hc[0]+r,top=h.y+hc[1];
      if(dx*dx+dz*dz<R*R&&y<top)return {kind:'talo',top};
    }
    const a=c.rocks;
    for(let i=0;i<a.length;i+=9){
      if(a[i+3]<4)continue;
      const dx=-a[i]-x,dz=a[i+2]-z,R=a[i+3]*0.85+r,top=a[i+1]+a[i+4]*1.1;
      if(dx*dx+dz*dz<R*R&&y<top)return {kind:'kallio',top};
    }
  }
  const p=TR.padNear(x,z);
  if(p&&x>p.x-13-r&&x<p.x+13+r&&z>p.z-47-r&&z<p.z-29+r&&y<p.y+13.5)return {kind:'halli',top:p.y+13.5};
  return null;
}

/* ---------- talot ja kylät ---------- */
let HTYPES=[];
function houseAt(out,type,x,z,rot){
  const pp=TR.padNear(x,z);if(pp&&Math.hypot(x-pp.x,z-pp.z)<100)return;
  const h=terrainH(x,z);if(h<WATER+2.2)return;
  const h2=terrainH(x+7,z+5),h3=terrainH(x-7,z-5);
  if(Math.abs(h2-h)>3.5||Math.abs(h3-h)>3.5)return;
  const T=HTYPES[type],k=Math.floor(hash(Math.round(x),Math.round(z),31)*1e6);
  out.push({type,x:-x,y:h,z,rot,body:T.bodyColors[k%T.bodyColors.length],roof:T.roofColors[(k>>3)%T.roofColors.length]});
}
function pickType(vd,r){if(vd>0.65&&r<0.012)return 4;if(vd>0.55&&r<0.16)return 2;if(r<0.3)return 1;return 0}
function placeHouses(x0,z0){
  const out=[];
  const [k0,k1]=roadKRange(x0,x0+CH);
  for(let k=k0;k<=k1;k++){
    for(let z=z0;z<z0+CH;z+=23){
      const cx=roadXc(z,k);if(cx<x0||cx>=x0+CH||!roadActive(cx,z))continue;
      const vd=villageD(cx,z),zi=Math.round(z/23);
      for(const side of [-1,1]){
        const r=hash(zi,k*7+side,11);if(r>vd*0.75+0.035)continue;
        const t=pickType(vd,hash(zi,k*7+side,12)),off=side*(16+hash(zi,k,13)*9+(t>=2?6:0));
        houseAt(out,t,cx+off,z,side>0?Math.PI/2:-Math.PI/2);
      }
    }
  }
  const [m0,m1]=roadMRange(z0,z0+CH);
  for(let m=m0;m<=m1;m++){
    for(let x=x0;x<x0+CH;x+=23){
      const cz=roadZc(x,m);if(cz<z0||cz>=z0+CH||!roadActive(x,cz))continue;
      const vd=villageD(x,cz),xi=Math.round(x/23);
      for(const side of [-1,1]){
        const r=hash(xi,m*7+side,21);if(r>vd*0.75+0.035)continue;
        const t=pickType(vd,hash(xi,m*7+side,22)),off=side*(16+hash(xi,m,23)*9+(t>=2?6:0));
        houseAt(out,t,x,cz+off,side>0?Math.PI:0);
      }
    }
  }
  // rantasaunat ja mökit
  const LC=70;
  for(let gj=Math.ceil(z0/LC);gj*LC<z0+CH;gj++)for(let gi=Math.ceil(x0/LC);gi*LC<x0+CH;gi++){
    if(hash(gi,gj,41)>0.22)continue;
    const x=(gi+hash(gi,gj,42))*LC,z=(gj+hash(gi,gj,43))*LC,h=groundNoRoad(x,z);
    if(h<2.4||h>6)continue;
    houseAt(out,hash(gi,gj,44)<0.65?3:0,x,z,hash(gi,gj,45)*TAU);
  }
  return out;
}

/* ---------- tiet ja sillat ---------- */
function buildRoads(x0,z0){
  const P=[],Cc=[];
  const ASPH=[0.27,0.28,0.30].map(lin),LINE=[0.86,0.84,0.70].map(lin),RAIL=[0.62,0.64,0.66].map(lin),CONC=[0.55,0.55,0.53].map(lin);
  const quad=(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,col)=>{P.push(-ax,ay,az,-bx,by,bz,-cx,cy,cz,-ax,ay,az,-cx,cy,cz,-dx,dy,dz);for(let i=0;i<6;i++)Cc.push(col[0],col[1],col[2])};
  const strip=(a,b,idx)=>{
    const [ax,az]=a,[bx,bz]=b;
    if(!roadActive(ax,az)||!roadActive(bx,bz))return;
    const ga=groundNoRoad(ax,az),gb=groundNoRoad(bx,bz);
    const ya=Math.max(ga,WATER+3)+0.35,yb=Math.max(gb,WATER+3)+0.35;
    let tx=bx-ax,tz=bz-az;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const nx=tz,nz=-tx,w=3.6;
    quad(ax+nx*w,ya,az+nz*w,ax-nx*w,ya,az-nz*w,bx-nx*w,yb,bz-nz*w,bx+nx*w,yb,bz+nz*w,ASPH);
    if(idx%2===0){const lw=0.14;quad(ax+nx*lw,ya+0.04,az+nz*lw,ax-nx*lw,ya+0.04,az-nz*lw,bx-nx*lw,yb+0.04,bz-nz*lw,bx+nx*lw,yb+0.04,bz+nz*lw,LINE)}
    if(ga<WATER+1.6||gb<WATER+1.6){   // silta
      for(const s of [1,-1]){
        const ex=nx*w*s,ez=nz*w*s;
        quad(ax+ex,ya,az+ez,bx+ex,yb,bz+ez,bx+ex,yb+1.1,bz+ez,ax+ex,ya+1.1,az+ez,RAIL);
        quad(ax+ex,ya-1.4,az+ez,bx+ex,yb-1.4,bz+ez,bx+ex,yb,bz+ez,ax+ex,ya,az+ez,CONC);
      }
      if(idx%5===0){const yy=Math.min(ya,yb);quad(ax-1,WATER-2,az,ax+1,WATER-2,az,ax+1,yy-1.4,az,ax-1,yy-1.4,az,CONC);quad(ax,WATER-2,az-1,ax,WATER-2,az+1,ax,yy-1.4,az+1,ax,yy-1.4,az-1,CONC)}
    }
  };
  const S=8;
  const [k0,k1]=roadKRange(x0,x0+CH);
  for(let k=k0;k<=k1;k++){
    for(let z=z0;z<z0+CH-0.01;z+=S){const ax=roadXc(z,k);if(ax>=x0&&ax<x0+CH)strip([ax,z],[roadXc(z+S,k),z+S],Math.round(z/S))}
  }
  const [m0,m1]=roadMRange(z0,z0+CH);
  for(let m=m0;m<=m1;m++){
    for(let x=x0;x<x0+CH-0.01;x+=S){const az=roadZc(x,m);if(az>=z0&&az<z0+CH)strip([x,az],[x+S,roadZc(x+S,m)],Math.round(x/S))}
  }
  if(!P.length)return null;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));
  const nrm=new Float32Array(P.length);for(let i=1;i<nrm.length;i+=3)nrm[i]=1;g.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
  g.computeBoundingSphere();
  return new THREE.Mesh(g,roadMat);
}

/* ---------- instanssit (puut ja talot) ---------- */
let treeHi=[],treeLo=[],houseParts=[],rockMesh=null;
const CAP_HI=7000,CAP_LO=22000,CAP_H=900,CAP_R=9000;
function writeInst(mesh,idx,x,y,z,sc,sy,rot){
  const a=mesh.instanceMatrix.array,o=idx*16,c=Math.cos(rot)*sc,s=Math.sin(rot)*sc;
  a[o]=c;a[o+1]=0;a[o+2]=-s;a[o+3]=0;a[o+4]=0;a[o+5]=sy;a[o+6]=0;a[o+7]=0;a[o+8]=s;a[o+9]=0;a[o+10]=c;a[o+11]=0;a[o+12]=x;a[o+13]=y;a[o+14]=z;a[o+15]=1;
}
function rebuildInstances(){
  const nHi=TREE_TYPES.map(()=>0),nLo=TREE_TYPES.map(()=>0),nH=HTYPES.map(()=>0);let nR=0;const rc=rockMesh.instanceColor.array;
  for(const c of chunks.values()){
    const d=Math.max(Math.abs(c.i-ci0),Math.abs(c.j-cj0));
    if(d<=TREE_LO){
      const hi=d<=TREE_HI;
      for(let t=0;t<TREE_TYPES.length;t++){
        const arr=c.trees[t],mesh=hi?treeHi[t]:treeLo[t],cnt=hi?nHi:nLo,cap=hi?CAP_HI:CAP_LO,col=mesh.instanceColor.array;
        for(let i=0;i<arr.length;i+=9){
          const k=cnt[t];if(k>=cap)break;
          writeInst(mesh,k,arr[i],arr[i+1],arr[i+2],arr[i+3],arr[i+4],arr[i+5]);
          col[k*3]=arr[i+6];col[k*3+1]=arr[i+7];col[k*3+2]=arr[i+8];cnt[t]++;
        }
      }
    }
    if(d<=HOUSE_R){
      for(const h of c.houses){
        const k=nH[h.type];if(k>=CAP_H)continue;
        const P=houseParts[h.type];
        for(const part of P){
          writeInst(part.mesh,k,h.x,h.y,h.z,1,1,h.rot);
          if(part.kind!=='fixed'){const cc=part.kind==='body'?h.body:h.roof;const ca=part.mesh.instanceColor.array;ca[k*3]=lin(cc[0]);ca[k*3+1]=lin(cc[1]);ca[k*3+2]=lin(cc[2])}
        }
        nH[h.type]++;
      }
      const a=c.rocks;
      for(let i=0;i<a.length&&nR<CAP_R;i+=9){
        if(d>1&&a[i+3]<2)continue;          // kaukana vain isot kivet
        writeInst(rockMesh,nR,a[i],a[i+1],a[i+2],a[i+3],a[i+4],a[i+5]);rc[nR*3]=a[i+6];rc[nR*3+1]=a[i+7];rc[nR*3+2]=a[i+8];nR++;
      }
    }
  }
  rockMesh.count=nR;rockMesh.instanceMatrix.needsUpdate=true;rockMesh.instanceColor.needsUpdate=true;
  for(let t=0;t<TREE_TYPES.length;t++){
    for(const [m,n] of [[treeHi[t],nHi[t]],[treeLo[t],nLo[t]]]){m.count=n;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  }
  HTYPES.forEach((T,i)=>{for(const p of houseParts[i]){p.mesh.count=nH[i];p.mesh.instanceMatrix.needsUpdate=true;if(p.mesh.instanceColor)p.mesh.instanceColor.needsUpdate=true}});
  instDirty=false;
}
function makeInst(geo,mat,cap,colored){
  const m=new THREE.InstancedMesh(geo,mat,cap);m.count=0;m.frustumCulled=false;
  if(colored){m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3)}
  scene.add(m);return m;
}

function refreshChunkSet(){
  ci0=Math.floor(G.cam.x/CH);cj0=Math.floor(G.cam.z/CH);
  const key=ci0+','+cj0;if(key===ccKey)return;ccKey=key;
  for(const [k,c] of chunks){
    if(Math.max(Math.abs(c.i-ci0),Math.abs(c.j-cj0))>NRAD+1){
      scene.remove(c.mesh);c.mesh.geometry.dispose();if(c.road){scene.remove(c.road);c.road.geometry.dispose()}chunks.delete(k);
    }
  }
  queue=[];
  for(let dj=-NRAD;dj<=NRAD;dj++)for(let di=-NRAD;di<=NRAD;di++){const k=(ci0+di)+','+(cj0+dj);if(!chunks.has(k))queue.push([ci0+di,cj0+dj,di*di+dj*dj])}
  queue.sort((a,b)=>a[2]-b[2]);instDirty=true;
}
function buildNext(){
  const q=queue.shift();if(!q)return false;
  const k=q[0]+','+q[1];if(chunks.has(k))return true;
  const c=buildChunk(q[0],q[1]);chunks.set(k,c);scene.add(c.mesh);if(c.road)scene.add(c.road);instDirty=true;return true;
}

/* ---------- kaukainen maasto (vuoret horisontissa) ---------- */
const FN=112,FS=92;
let far=null,farB=null;
function startFar(){
  const cx=Math.round(G.cam.x/300)*300,cz=Math.round(G.cam.z/300)*300,M=FN+1;
  farB={cx,cz,row:0,phase:0,h:new Float32Array(M*M),pos:new Float32Array(M*M*3),col:new Float32Array(M*M*3)};
}
function stepFar(rows){
  const M=FN+1,b=farB,x0=b.cx-FN*FS/2,z0=b.cz-FN*FS/2;
  for(let r=0;r<rows&&b.row<M;r++,b.row++){
    const j=b.row;
    if(b.phase===0){for(let i=0;i<M;i++){const gx=x0+i*FS,gz=z0+j*FS,h=terrainH(gx,gz);b.h[j*M+i]=h;b.pos[(j*M+i)*3]=-gx;b.pos[(j*M+i)*3+1]=h-2;b.pos[(j*M+i)*3+2]=gz}}
    else{
      for(let i=0;i<M;i++){
        const h=b.h[j*M+i],hx=b.h[j*M+Math.min(M-1,i+1)]-b.h[j*M+Math.max(0,i-1)],hz=b.h[Math.min(M-1,j+1)*M+i]-b.h[Math.max(0,j-1)*M+i];
        const ny=1/Math.hypot(hx/(2*FS),1,hz/(2*FS));
        const c=terrainColor(x0+i*FS,z0+j*FS,h,ny,false);b.col.set(c,(j*M+i)*3);
      }
    }
  }
  if(b.row>=M){
    if(b.phase===0){b.phase=1;b.row=0;return}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(b.pos,3));g.setAttribute('color',new THREE.BufferAttribute(b.col,3));
    const idx=new Uint16Array(FN*FN*6);let o=0;
    for(let j=0;j<FN;j++)for(let i=0;i<FN;i++){const v00=j*M+i,v10=v00+1,v01=v00+M,v11=v01+1;idx[o++]=v00;idx[o++]=v10;idx[o++]=v01;idx[o++]=v10;idx[o++]=v11;idx[o++]=v01}
    g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,farMat);mesh.frustumCulled=false;
    if(far){scene.remove(far.mesh);far.mesh.geometry.dispose()}
    far={mesh,cx:b.cx,cz:b.cz};scene.add(mesh);farB=null;
  }
}

/* ---------- helikopterikentät ---------- */
let padGeo,padMat,padSignGeo,padSignMat,hangarRoofMat;const padObjs=new Map();
// korjaamossa hallin katto muuttuu läpinäkyväksi, kun mekaanikko on sisällä
export function setRoofOpacity(a){hangarRoofMat.opacity=a;hangarRoofMat.depthWrite=a>0.98;padSignMat.opacity=Math.max(0,a*1.3-0.3);padSignMat.visible=a>0.25}
function syncPads(){
  const i0=Math.round(G.cam.x/TR.PADC),j0=Math.round(G.cam.z/TR.PADC),keep=new Set();
  for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){
    const p=TR.padInCell(i,j);if(!p)continue;
    const k=i+','+j;keep.add(k);if(padObjs.has(k))continue;
    const g=new THREE.Group();g.add(new THREE.Mesh(padGeo.base,padMat));g.add(new THREE.Mesh(padGeo.roof,hangarRoofMat));
    const sign=new THREE.Mesh(padSignGeo,padSignMat);sign.position.set(0,8.3,-28.9);g.add(sign);
    g.position.set(-p.x,p.y,p.z);scene.add(g);padObjs.set(k,g);
  }
  for(const [k,g] of padObjs)if(!keep.has(k)){scene.remove(g);padObjs.delete(k)}
}

/* ---------- dronet ---------- */
let droneTpl;const droneMeshes=new Map(),dronePool=[];
function droneMesh(d){
  let m=droneMeshes.get(d);if(m)return m;
  m=dronePool.pop();
  if(!m){
    const g=droneTpl.clone(true),parts={rotors:[],leds:{}};
    g.traverse(o=>{if(o.name==='body'){o.material=o.material.clone();parts.body=o}if(o.name==='rotor')parts.rotors.push(o);if(o.name.startsWith('led')||o.name==='strobe')parts.leds[o.name]=o});
    m={g,...parts};
  }
  m.body.material.color.set(d.col);m.g.scale.setScalar(d.s);scene.add(m.g);droneMeshes.set(d,m);return m;
}
function syncDrones(){
  const alive=new Set(G.drones);
  for(const [d,m] of droneMeshes)if(!alive.has(d)){scene.remove(m.g);droneMeshes.delete(d);dronePool.push(m)}
  for(const d of G.drones){
    const m=droneMesh(d);
    m.g.position.set(-d.x,d.y+Math.sin(d.t*2)*1.2,d.z);
    m.g.rotation.set(-0.16,Math.PI-d.h,Math.sin(d.t*1.3)*0.06,'YXZ');
    for(const r of m.rotors)r.rotation.y+=0.9;
    const on=Math.sin(G.time*6+d.t)>0;m.leds.ledR.visible=on;m.leds.ledG.visible=on;m.leds.strobe.visible=(G.time*1.5+d.t)%1<0.08;
    m.body.material.emissive.setScalar(d.flash*0.9);
  }
}

/* ================= JULKISET ================= */
export function init(canvas){
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  scene=new THREE.Scene();scene.fog=new THREE.Fog(0xbfd8ea,1600,7500);
  camera=new THREE.PerspectiveCamera(60,1,1,16000);camera.rotation.order='YXZ';
  hemi=new THREE.HemisphereLight(0xdbe8ff,0x5a5236,1.5);scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff0d8,2.4);sun.position.copy(SUN).multiplyScalar(1000);scene.add(sun);
  buildSky();buildWater();
  terrainMat=new THREE.MeshLambertMaterial({vertexColors:true,map:makeDetailTex()});
  roadMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  farMat=new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:3,polygonOffsetUnits:6});
  const farU={uCam:{value:new THREE.Vector3()},uR:{value:NRAD*CH-60}};farMat.userData.u=farU;
  farMat.onBeforeCompile=sh=>{
    sh.uniforms.uCam=farU.uCam;sh.uniforms.uR=farU.uR;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform vec3 uCam;uniform float uR;').replace('void main() {','void main() {\nif(max(abs(vWp.x-uCam.x),abs(vWp.z-uCam.z))<uR) discard;');
  };
  const tg=buildTreeGeos(),treeMat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  treeHi=TREE_TYPES.map(t=>makeInst(tg.hi[t],treeMat,CAP_HI,true));
  treeLo=TREE_TYPES.map(t=>makeInst(tg.lo[t],treeMat,CAP_LO,true));
  HTYPES=buildHouseTypes();
  const bodyMat=new THREE.MeshLambertMaterial(),roofMat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),fixMat=new THREE.MeshLambertMaterial({vertexColors:true});
  houseParts=HTYPES.map(T=>[{kind:'body',mesh:makeInst(T.body,bodyMat,CAP_H,true)},{kind:'roof',mesh:makeInst(T.roof,roofMat,CAP_H,true)},{kind:'fixed',mesh:makeInst(T.fixed,fixMat,CAP_H,false)}]);
  droneTpl=makeDroneTemplate();
  padGeo=buildPadGeo();padMat=new THREE.MeshLambertMaterial({vertexColors:true});
  hangarRoofMat=new THREE.MeshLambertMaterial({color:0x9da39c,transparent:true,side:THREE.DoubleSide});
  rockMesh=makeInst(buildRockGeo(),new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),CAP_R,true);
  padSignGeo=new THREE.PlaneGeometry(11,2.4);padSignMat=new THREE.MeshBasicMaterial({map:makePadSignTex(),transparent:true});
  updateWeather(0);
  FX.init(scene);
  refreshChunkSet();startFar();syncPads();
}
// hidas laite: pienennetään piirtotarkkuutta
export function lowerQuality(){
  const pr=renderer.getPixelRatio();if(pr<=1)return false;
  renderer.setPixelRatio(Math.max(1,pr-0.5));resize();return true;
}
const projCockpit=new THREE.Matrix4(),projExt=new THREE.Matrix4();
export function resize(){
  const V=G.view;renderer.setSize(V.W,V.H,false);
  const n=1,f=16000;
  projCockpit.makePerspective(-V.cx/V.F*n,(V.W-V.cx)/V.F*n,V.cy/V.F*n,-(V.H-V.cy)/V.F*n,n,f);
  const Fe=Math.min(V.W,V.H)*0.95;   // korjaamon ulkokamera: koko ruutu
  projExt.makePerspective(-V.W/2/Fe*n,V.W/2/Fe*n,V.H/2/Fe*n,-V.H/2/Fe*n,n,f);
  camera.projectionMatrix.copy(projCockpit);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
export const pending=()=>queue.length;   // rakentamattomat palat
// lataus: rakennetaan palat aikarajan sisällä, palauttaa edistymisen 0..1
export function loadStep(ms){
  const t0=performance.now(),total=(2*NRAD+1)**2;
  while(performance.now()-t0<ms){
    if(queue.length){buildNext();continue}
    if(farB){stepFar(8);continue}
    break;
  }
  if(!queue.length&&instDirty)rebuildInstances();
  return Math.min(1,(chunks.size/total)*0.85+(farB?farB.phase*0.07+farB.row/(FN+1)*0.07:0.15));
}
let frame=0;
export function update(dt){
  frame++;
  updateWeather(dt);
  refreshChunkSet();
  if(queue.length&&frame%3===0)buildNext();
  if(instDirty&&(queue.length===0||frame%30===0))rebuildInstances();
  if(!farB&&far&&Math.hypot(G.cam.x-far.cx,G.cam.z-far.cz)>1200)startFar();
  if(farB&&frame%2===0)stepFar(6);
  if(frame%20===0)syncPads();
  syncDrones();
  FX.update(dt);
}
const cZ=new THREE.Color(),cH=new THREE.Color();
export function render(){
  const c=G.cam,w=G.weather,sh=G.shake,e=G.extCam;
  if(e){camera.projectionMatrix.copy(projExt);camera.position.set(e.px,e.py,e.pz);camera.lookAt(e.tx,e.ty,e.tz)}
  else{
    camera.projectionMatrix.copy(projCockpit);
    camera.position.set(-c.x,c.y,c.z);
    camera.rotation.set(c.pitch+(Math.random()-0.5)*sh*0.003,Math.PI-c.yaw+(Math.random()-0.5)*sh*0.003,-G.bank,'YXZ');
  }
  // sää: värit, sumu ja valot
  const su=sky.material.uniforms;
  su.uZen.value.set(...w.zen);su.uHor.value.set(...w.hor);su.uSunI.value=w.sun;su.uBow.value=G.rainbow;
  scene.fog.color.setRGB(w.hor[0],w.hor[1],w.hor[2],THREE.SRGBColorSpace);scene.fog.near=w.fogN;scene.fog.far=w.fogF;
  sun.intensity=2.5*w.sun+0.3;hemi.intensity=1.25*w.hemi+0.35*(1-w.sun);
  cZ.setRGB(w.zen[0]*0.5+0.5,w.zen[1]*0.5+0.5,w.zen[2]*0.5+0.5,THREE.SRGBColorSpace);hemi.color.copy(cZ);
  const wu=water.material.uniforms;
  wu.uTime.value=G.time;wu.uSunI.value=w.sun;wu.uRough.value=1+w.rain*0.8;
  wu.uSky.value.setRGB(...w.zen,THREE.SRGBColorSpace);wu.uHor.value.setRGB(...w.hor,THREE.SRGBColorSpace);
  wu.uDeep.value.setRGB(0.08+w.hor[0]*0.06,0.20+w.hor[1]*0.06,0.26+w.hor[2]*0.06,THREE.SRGBColorSpace);
  wu.uCam.value.copy(camera.position);
  water.position.set(camera.position.x,WATER,camera.position.z);sky.position.copy(camera.position);
  farMat.userData.u.uCam.value.copy(camera.position);
  renderer.render(scene,camera);
}
