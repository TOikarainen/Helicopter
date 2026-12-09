// Maaston muoto: laaksot, mäet, lumihuippuiset vuoret, joet, järvet ja tiet.
// Pelin koordinaatit: x oikealle, z eteenpäin, y ylös (metreinä).

const PERM=new Uint8Array(512),GX=new Float32Array(256),GZ=new Float32Array(256);
{
  let s=20261209;
  const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
  const p=Array.from({length:256},(_,i)=>i);
  for(let i=255;i>0;i--){const j=Math.floor(rnd()*(i+1));const t=p[i];p[i]=p[j];p[j]=t}
  for(let i=0;i<512;i++)PERM[i]=p[i&255];
  for(let i=0;i<256;i++){const a=rnd()*Math.PI*2;GX[i]=Math.cos(a);GZ[i]=Math.sin(a)}
}
// gradienttikohina, noin -1..1
export function noise(x,z){
  const xf=Math.floor(x),zf=Math.floor(z),fx=x-xf,fz=z-zf,X=xf&255,Z=zf&255;
  const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fz*fz*fz*(fz*(fz*6-15)+10);
  const a=PERM[X]+Z,b=PERM[X+1]+Z;
  const g00=PERM[a],g01=PERM[a+1],g10=PERM[b],g11=PERM[b+1];
  const n00=GX[g00]*fx+GZ[g00]*fz,n10=GX[g10]*(fx-1)+GZ[g10]*fz;
  const n01=GX[g01]*fx+GZ[g01]*(fz-1),n11=GX[g11]*(fx-1)+GZ[g11]*(fz-1);
  const x0=n00+(n10-n00)*u,x1=n01+(n11-n01)*u;
  return (x0+(x1-x0)*v)*1.4;
}
export function fbm(x,z,oct){let s=0,a=1,f=1,n=0;for(let o=0;o<oct;o++){s+=a*noise(x*f+o*31.7,z*f-o*17.3);n+=a;a*=0.5;f*=2.02}return s/n}
export function ridged(x,z,oct){
  let s=0,a=1,f=1,n=0,w=1;
  for(let o=0;o<oct;o++){let r=1-Math.abs(noise(x*f+o*13.1,z*f+o*7.7));r*=r;r*=w;w=Math.min(1,r*1.8);s+=a*r;n+=a;a*=0.5;f*=2.1}
  return s/n;
}
export const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export function hash(i,j,s){let h=Math.imul(i|0,374761393)+Math.imul(j|0,668265263)+Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967296}

export const WATER=0;

/* ---------- korkeus ---------- */
export function mountainMask(x,z){
  const m=fbm(x*0.00017+3.1,z*0.00017-1.7,2);
  return smooth(0.0,0.3,m)*smooth(1100,2600,Math.hypot(x,z));   // aloitusalue pysyy loivana
}
export function baseH(x,z){
  const c=fbm(x*0.00042+7.3,z*0.00042-2.1,3);
  const hl=fbm(x*0.0023,z*0.0023,4);
  let h=24+c*75+hl*26;
  const mm=mountainMask(x,z);
  if(mm>0.001){const r=ridged(x*0.0008,z*0.0008,5);h+=mm*(r*r*900+r*120)}
  return h;
}
/* ---------- joet ---------- */
const RSX=2700,RSZ=3300;
const riverXc=z=>420+260*Math.sin(z*0.0011)+110*Math.sin(z*0.0031+1.3);
const riverZc=x=>-700+300*Math.sin(x*0.0009+2)+120*Math.sin(x*0.0029+0.4);
export function riverDist(x,z){
  let a=x-riverXc(z);a-=RSX*Math.round(a/RSX);
  let b=z-riverZc(x);b-=RSZ*Math.round(b/RSZ);
  return Math.min(Math.abs(a),Math.abs(b))*0.88;
}
function carve(h,x,z){
  const d=riverDist(x,z),w=70+Math.max(0,h)*0.4;
  if(d>=w)return h;
  const t=smooth(11,w,d),v=-5+(h+5)*t;
  return v<h?v:h;
}
export const groundNoRoad=(x,z)=>carve(baseH(x,z),x,z);

/* ---------- tiet ---------- */
const RDX=1500,RDZ=1700;
export const roadXc=(z,k)=>k*RDX+380+160*Math.sin(z*0.0019+k*1.7)+55*Math.sin(z*0.0053+k);   // tie kulkee z-suunnassa
export const roadZc=(x,m)=>m*RDZ-260+170*Math.sin(x*0.0016+m*2.3)+50*Math.sin(x*0.0047-m);   // tie kulkee x-suunnassa
export const roadKRange=(x0,x1)=>[Math.floor((x0-380-300)/RDX),Math.ceil((x1-380+300)/RDX)];
export const roadMRange=(z0,z1)=>[Math.floor((z0+260-300)/RDZ),Math.ceil((z1+260+300)/RDZ)];
export const roadActive=(x,z)=>mountainMask(x,z)<0.12;
export const roadY=(x,z)=>Math.max(groundNoRoad(x,z),WATER+3);
export const NR={d:1e9,x:0,z:0};
export function nearestRoad(x,z){
  let best=1e9,px=0,pz=0;
  const k=Math.round((x-380)/RDX);
  for(let kk=k-1;kk<=k+1;kk++){const r=roadXc(z,kk),d=Math.abs(x-r);if(d<best){best=d;px=r;pz=z}}
  const m=Math.round((z+260)/RDZ);
  for(let mm=m-1;mm<=m+1;mm++){const r=roadZc(x,mm),d=Math.abs(z-r);if(d<best){best=d;px=x;pz=r}}
  NR.d=best*0.9;NR.x=px;NR.z=pz;return NR;
}

/* ---------- helikopterikentät (korjaamot) ---------- */
// Jokaisessa 3 km ruudussa on yksi kenttä tasaisella maalla, kaukana vedestä ja teistä.
export const PADC=3000,PAD_FLAT=52,PAD_BLEND=88;
const padCache=new Map();
function padOK(x,z){
  const h=groundNoRoad(x,z);
  if(h<WATER+4||h>240||riverDist(x,z)<120)return null;
  nearestRoad(x,z);if(NR.d<105)return null;
  let s=h,n=1;
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;
    for(const r of [25,50]){const g=groundNoRoad(x+Math.cos(a)*r,z+Math.sin(a)*r);if(g<WATER+3||Math.abs(g-h)>(r>30?9:5))return null;s+=g;n++}
  }
  return s/n;
}
export function padInCell(i,j){
  const key=(i+5000)*10000+(j+5000);
  let p=padCache.get(key);if(p!==undefined)return p;
  const first=i===0&&j===0;   // ensimmäinen kenttä aloituspaikan edessä
  const tx=first?60:i*PADC+(hash(i,j,71)-0.5)*1200,tz=first?650:j*PADC+(hash(i,j,72)-0.5)*1200;
  p=null;
  search:for(let r=0;r<=480;r+=40){
    const n=r?Math.ceil(Math.PI*2*r/40):1;
    for(let k=0;k<n;k++){
      const a=k/n*Math.PI*2+hash(i,j,73)*6,x=tx+Math.cos(a)*r,z=tz+Math.sin(a)*r,y=padOK(x,z);
      if(y!==null){p={x,z,y:Math.max(y,WATER+4)};break search}
    }
  }
  padCache.set(key,p);return p;
}
export const padNear=(x,z)=>padInCell(Math.round(x/PADC),Math.round(z/PADC));
export function nearestPad(x,z){
  const i0=Math.round(x/PADC),j0=Math.round(z/PADC);let best=null,bd=1e18;
  for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){const p=padInCell(i,j);if(!p)continue;const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=p}}
  return best;
}

/* ---------- lopullinen korkeus ---------- */
export function terrainH(x,z){
  const p=padNear(x,z);           // ensin: kentän haku käyttää NR:ää
  let h=groundNoRoad(x,z);
  nearestRoad(x,z);
  if(NR.d<24){
    const rx=NR.x,rz=NR.z,d=NR.d;
    if(roadActive(rx,rz)){
      const hc=groundNoRoad(rx,rz);
      if(hc>WATER+1.5)h=hc+(h-hc)*smooth(6,24,d);   // tie tasoittaa maaston
    }
  }
  if(p){const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;if(d2<PAD_BLEND*PAD_BLEND)h=p.y+(h-p.y)*smooth(PAD_FLAT,PAD_BLEND,Math.sqrt(d2))}   // kenttä on tasainen
  return h;
}

/* ---------- kasvillisuus ja asutus ---------- */
export const forestD=(x,z)=>fbm(x*0.0031+50,z*0.0031-20,3)+0.22*noise(x*0.021,z*0.021);
export const snowLine=(x,z)=>360+noise(x*0.004,z*0.004)*55;
export const villageD=(x,z)=>smooth(0.02,0.32,fbm(x*0.0011+9,z*0.0011-4,2));
