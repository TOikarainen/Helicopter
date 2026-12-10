// Puiden, talojen ja dronen 3D-mallit. Kaikki rakennetaan koodista, ei kuvatiedostoja.
import * as THREE from 'three';

export const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);   // sRGB -> lineaarinen

// yhdistää osat yhdeksi geometriaksi, jokaisella osalla oma väri (sRGB 0..1, null = valkoinen)
export function mergeGeos(list){
  let n=0;
  const parts=list.map(({g,c})=>{const ng=g.index?g.toNonIndexed():g;if(!ng.getAttribute('normal'))ng.computeVertexNormals();n+=ng.getAttribute('position').count;return {ng,c}});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
  for(const {ng,c} of parts){
    const p=ng.getAttribute('position'),q=ng.getAttribute('normal'),cnt=p.count;
    const cc=c?[lin(c[0]),lin(c[1]),lin(c[2])]:[1,1,1];
    for(let i=0;i<cnt;i++){
      const k=(o+i)*3;
      pos[k]=p.getX(i);pos[k+1]=p.getY(i);pos[k+2]=p.getZ(i);
      nor[k]=q.getX(i);nor[k+1]=q.getY(i);nor[k+2]=q.getZ(i);
      col[k]=cc[0];col[k+1]=cc[1];col[k+2]=cc[2];
    }
    o+=cnt;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  geo.computeBoundingSphere();
  return geo;
}
const tris=arr=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.computeVertexNormals();return g};
// osien apufunktiot: box lepää y:n päällä (y = pohja), muut keskitetään annettuun pisteeseen
export const box=(w,h,d,x,y,z,c)=>({g:new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),c});
const cone=(r,h,y,seg,c)=>({g:new THREE.ConeGeometry(r,h,seg,1,true).translate(0,y+h/2,0),c});
const cyl=(r0,r1,h,y,seg,c)=>({g:new THREE.CylinderGeometry(r1,r0,h,seg,1,true).translate(0,y+h/2,0),c});
export const blob=(r,x,y,z,det,c,sx=1,sy=1,sz=1)=>({g:new THREE.IcosahedronGeometry(r,det).scale(sx,sy,sz).translate(x,y,z),c});
export const ball=(r,x,y,z,c,sx=1,sy=1,sz=1,seg=12)=>({g:new THREE.SphereGeometry(r,seg,Math.max(6,seg*0.6|0)).scale(sx,sy,sz).translate(x,y,z),c});
// sylinteri z-akselin suuntaan (r1 = etupää +z)
export const tubeZ=(r0,r1,len,x,y,z,c,seg=12)=>({g:new THREE.CylinderGeometry(r1,r0,len,seg).rotateX(Math.PI/2).translate(x,y,z),c});
export const tubeY=(r,h,x,y,z,c,seg=12)=>({g:new THREE.CylinderGeometry(r,r,h,seg).translate(x,y+h/2,z),c});

/* ================= PUUT ================= */
export const TREE_TYPES=['kuusi','manty','koivu','lehti','pensas'];
export function buildTreeGeos(){
  const TRUNK=[0.36,0.25,0.16],PINE=[0.58,0.36,0.22],BIRCH=[0.90,0.88,0.84];
  const SP=[[0.12,0.29,0.14],[0.14,0.32,0.15],[0.16,0.35,0.16],[0.19,0.39,0.18]];
  const hi={},lo={};
  hi.kuusi=mergeGeos([cyl(0.45,0.3,4,0,6,TRUNK),cone(4.2,7,2.2,8,SP[0]),cone(3.4,6.4,5.6,8,SP[1]),cone(2.5,5.6,9,7,SP[2]),cone(1.4,4.4,12.2,6,SP[3])]);
  lo.kuusi=mergeGeos([cone(3.9,15,1.2,5,SP[1])]);
  hi.manty=mergeGeos([cyl(0.42,0.28,13.5,0,6,PINE),blob(2.6,0,14.4,0,0,[0.20,0.36,0.17],1.45,0.6,1.3),blob(2.1,1.7,12.8,0.8,0,[0.23,0.40,0.18],1.3,0.6,1.2),blob(1.9,-1.5,13.3,-0.9,0,[0.18,0.33,0.15],1.25,0.55,1.25)]);
  lo.manty=mergeGeos([cyl(0.5,0.3,12.5,0,4,PINE),blob(3.4,0,14,0,0,[0.20,0.37,0.17],1.25,0.6,1.25)]);
  hi.koivu=mergeGeos([cyl(0.3,0.2,10,0,6,BIRCH),blob(2.9,0,10.6,0,1,[0.42,0.66,0.27]),blob(2.2,1.5,9.0,0.6,0,[0.47,0.71,0.30]),blob(2.0,-1.3,12.2,-0.5,0,[0.37,0.61,0.24])]);
  lo.koivu=mergeGeos([cyl(0.35,0.2,9,0,4,BIRCH),blob(3.2,0,10.6,0,0,[0.42,0.66,0.28],1,1.2,1)]);
  hi.lehti=mergeGeos([cyl(0.62,0.42,6,0,6,TRUNK),blob(3.9,0,8.6,0,1,[0.24,0.46,0.18]),blob(3.0,2.5,7.6,1,0,[0.28,0.50,0.20]),blob(3.0,-2.3,8,-1.2,0,[0.21,0.42,0.16]),blob(2.6,0.4,10.8,-0.6,0,[0.30,0.54,0.22])]);
  lo.lehti=mergeGeos([cyl(0.6,0.4,5,0,4,TRUNK),blob(4.8,0,8.6,0,0,[0.26,0.48,0.19],1.1,0.85,1.1)]);
  hi.pensas=mergeGeos([blob(1.7,0,1.1,0,0,[0.30,0.50,0.22],1.25,0.8,1.2),blob(1.25,1.1,0.9,0.5,0,[0.35,0.56,0.24])]);
  lo.pensas=hi.pensas;
  return {hi,lo};
}

/* ================= TALOT ================= */
function gableRoof(w,d,h,y,over){
  const W=w/2+over,D=d/2+over,y1=y+h,yo=y-over*h/(d/2);
  return tris([-W,yo,D, W,yo,D, W,y1,0,  -W,yo,D, W,y1,0, -W,y1,0,
               W,yo,-D, -W,yo,-D, -W,y1,0,  W,yo,-D, -W,y1,0, W,y1,0]);
}
function gableEnds(w,d,h,y){const X=w/2,D=d/2;return tris([X,y,D, X,y,-D, X,y+h,0,  -X,y,-D, -X,y,D, -X,y+h,0])}
const WIN=[0.15,0.21,0.29],WHITE=[0.93,0.92,0.88],DOOR=[0.36,0.22,0.14],BRICK=[0.55,0.25,0.20],STONE=[0.46,0.45,0.43];
function winFB(L,xs,y,zf,w=1.2,h=1.1,frame=true){
  for(const z of [zf,-zf])for(const x of xs){
    const s=Math.sign(z);
    if(frame)L.push(box(w+0.32,h+0.32,0.12,x,y-0.16,z+s*0.04,WHITE));
    L.push(box(w,h,0.16,x,y,z+s*0.07,WIN));
  }
}
function winSide(L,zs,y,xf,w=1.2,h=1.1){
  for(const x of [xf,-xf])for(const z of zs){
    const s=Math.sign(x);
    L.push(box(0.12,h+0.32,w+0.32,x+s*0.04,y-0.16,z,WHITE));
    L.push(box(0.16,h,w,x+s*0.07,y,z,WIN));
  }
}
export function buildHouseTypes(){
  const types=[];
  { // omakotitalo
    const f=[box(10.4,1.2,7.4,0,-1,0,STONE)];
    for(const sx of [-1,1])for(const sz of [-1,1])f.push(box(0.36,4.2,0.36,sx*5,0,sz*3.5,WHITE));
    winFB(f,[-3,3],1.4,3.5);winSide(f,[0],1.4,5);
    f.push(box(1.2,2.3,0.14,0,0,3.57,DOOR),box(1.8,0.25,1,0,0,4.1,STONE),box(0.8,2.4,0.8,2.6,5.0,-0.9,BRICK));
    types.push({name:'talo',
      body:mergeGeos([box(10,4.2,7,0,0,0,null),{g:gableEnds(10,7,2.8,4.2),c:null}]),
      roof:mergeGeos([{g:gableRoof(10,7,2.8,4.2,0.6),c:null}]),
      fixed:mergeGeos(f),
      bodyColors:[[0.62,0.17,0.13],[0.86,0.72,0.36],[0.92,0.90,0.85],[0.55,0.70,0.80],[0.50,0.60,0.44],[0.62,0.17,0.13],[0.80,0.56,0.40]],
      roofColors:[[0.22,0.23,0.26],[0.13,0.13,0.14],[0.45,0.16,0.12],[0.30,0.36,0.42]]});
  }
  { // lato
    const f=[box(16.4,1,10.4,0,-0.8,0,STONE),box(5,5,0.12,0,0,5.03,WHITE),box(4.4,4.6,0.16,0,0,5.07,[0.40,0.12,0.10])];
    for(const a of [0.83,-0.83])f.push({g:new THREE.BoxGeometry(0.28,6,0.1).rotateZ(a).translate(0,2.3,5.16),c:WHITE});
    f.push(box(1.6,1.2,0.14,0,7.2,5.04,WHITE));
    types.push({name:'lato',
      body:mergeGeos([box(16,6,10,0,0,0,null),{g:gableEnds(16,10,4.6,6),c:null}]),
      roof:mergeGeos([{g:gableRoof(16,10,4.6,6,0.5),c:null}]),
      fixed:mergeGeos(f),
      bodyColors:[[0.56,0.16,0.12],[0.44,0.37,0.30],[0.50,0.20,0.14]],
      roofColors:[[0.30,0.31,0.33],[0.18,0.18,0.19],[0.42,0.40,0.36]]});
  }
  { // kerrostalo
    const f=[box(16.4,1,11.4,0,-0.8,0,STONE)];
    for(let fl=0;fl<3;fl++){
      const y=1.5+fl*3.9;
      for(const x of [-6,-3,0,3,6]){
        if(fl===0&&x===0)continue;
        for(const z of [5.5,-5.5]){const s=Math.sign(z);f.push(box(1.8,1.6,0.16,x,y,z+s*0.07,WIN),box(2.1,0.16,0.4,x,y-0.18,z+s*0.18,WHITE));
          if(fl>0&&(x===-3||x===3))f.push(box(2.8,0.2,1.3,x,y-0.6,z+s*0.7,WHITE),box(2.8,0.9,0.1,x,y-0.4,z+s*1.32,[0.75,0.76,0.78]))}
      }
      winSide(f,[-2.5,2.5],y,8,1.4,1.5);
    }
    f.push(box(1.8,2.5,0.16,0,0,5.57,[0.25,0.22,0.2]),box(3,0.25,1.4,0,2.8,6.2,[0.32,0.32,0.34]));
    types.push({name:'kerrostalo',
      body:mergeGeos([box(16,12.5,11,0,0,0,null)]),
      roof:mergeGeos([box(16.6,0.6,11.6,0,12.5,0,null),box(4,2.2,3,3,13.1,-2,null)]),
      fixed:mergeGeos(f),
      bodyColors:[[0.90,0.88,0.82],[0.86,0.78,0.62],[0.72,0.74,0.74],[0.90,0.82,0.64],[0.80,0.66,0.56]],
      roofColors:[[0.24,0.24,0.26],[0.32,0.30,0.30]]});
  }
  { // sauna
    const f=[box(4.8,0.8,4.2,0,-0.6,0,STONE),box(0.8,0.6,0.16,-1.1,1.4,2.06,WIN),box(0.8,1.9,0.14,1,0,2.06,[0.24,0.15,0.10]),
      {g:new THREE.CylinderGeometry(0.18,0.18,1.8,8).translate(1.2,3.6,-0.8),c:[0.1,0.1,0.1]},box(4.6,0.2,2.2,0,0.1,3.1,[0.50,0.38,0.26])];
    types.push({name:'sauna',
      body:mergeGeos([box(4.6,2.6,4,0,0,0,null),{g:gableEnds(4.6,4,1.5,2.6),c:null}]),
      roof:mergeGeos([{g:gableRoof(4.6,4,1.5,2.6,0.4),c:null}]),
      fixed:mergeGeos(f),
      bodyColors:[[0.34,0.22,0.15],[0.42,0.27,0.17],[0.55,0.18,0.13]],
      roofColors:[[0.15,0.15,0.16],[0.25,0.25,0.27]]});
  }
  { // kirkko
    const f=[box(20.4,1,10.4,0,-0.8,0,STONE)];
    for(const x of [-7,-3.5,0,3.5,7])for(const z of [5,-5])f.push(box(1.2,3.4,0.16,x,3,z+Math.sign(z)*0.08,WIN));
    f.push(box(0.16,3.4,1.8,15.37,0,0,DOOR),box(0.16,1.6,1.6,15.37,12.2,0,WHITE));
    f.push(box(0.26,2.6,0.26,12.6,26.8,0,[0.85,0.70,0.30]),box(0.26,0.26,1.3,12.6,28.4,0,[0.85,0.70,0.30]));
    types.push({name:'kirkko',
      body:mergeGeos([box(20,9,10,0,0,0,null),{g:gableEnds(20,10,7,9),c:null},box(5.4,17,5.4,12.6,0,0,null)]),
      roof:mergeGeos([{g:gableRoof(20,10,7,9,0.6),c:null},{g:new THREE.ConeGeometry(3.9,10,4).rotateY(Math.PI/4).translate(12.6,22,0),c:null}]),
      fixed:mergeGeos(f),
      bodyColors:[[0.94,0.93,0.89],[0.90,0.80,0.55]],
      roofColors:[[0.20,0.22,0.24],[0.45,0.15,0.12]]});
  }
  return types;
}

/* ================= DROONI ================= */
export function makeDroneTemplate(){
  const g=new THREE.Group();
  const dark=new THREE.MeshLambertMaterial({color:0x26292e});
  const mid=new THREE.MeshLambertMaterial({color:0x4a5058});
  const bodyMat=new THREE.MeshPhongMaterial({color:0xffffff,shininess:80,specular:0x555555});
  const discMat=new THREE.MeshBasicMaterial({color:0xdce4ec,transparent:true,opacity:0.22,side:THREE.DoubleSide,depthWrite:false});
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),bodyMat);body.scale.set(1.9,0.75,2.3);body.name='body';g.add(body);
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2),dark);canopy.scale.set(1.25,0.75,1.6);canopy.position.set(0,0.25,0.25);g.add(canopy);
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2,ax=Math.cos(a)*4.6,az=Math.sin(a)*4.6;
    const arm=new THREE.Mesh(new THREE.BoxGeometry(4.6,0.34,0.5),mid);arm.position.set(ax/2,0,az/2);arm.rotation.y=-a;g.add(arm);
    const motor=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.62,0.9,12),dark);motor.position.set(ax,0.3,az);g.add(motor);
    const disc=new THREE.Mesh(new THREE.CircleGeometry(2.3,24),discMat);disc.rotation.x=-Math.PI/2;disc.position.set(ax,0.82,az);g.add(disc);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.45,0.11,4,28),mid);ring.rotation.x=Math.PI/2;ring.position.set(ax,0.82,az);g.add(ring);
    const blade=new THREE.Mesh(new THREE.BoxGeometry(4.5,0.07,0.34),dark);blade.position.set(ax,0.86,az);blade.name='rotor';blade.rotation.y=i;g.add(blade);
  }
  for(const sx of [-1,1]){
    for(const sz of [-0.9,0.9]){const leg=new THREE.Mesh(new THREE.BoxGeometry(0.16,1.5,0.16),dark);leg.position.set(sx*1.25,-1.25,sz);leg.rotation.z=sx*0.25;g.add(leg)}
    const skid=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.2,3.4),dark);skid.position.set(sx*1.5,-1.95,0);g.add(skid);
  }
  const gim=new THREE.Mesh(new THREE.SphereGeometry(0.62,12,8),dark);gim.position.set(0,-0.75,-1.55);g.add(gim);
  const lens=new THREE.Mesh(new THREE.CircleGeometry(0.34,14),new THREE.MeshBasicMaterial({color:0x58b8ff}));lens.position.set(0,-0.8,-2.18);lens.rotation.y=Math.PI;g.add(lens);
  const led=(c,x,y,z,name)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.32,8,6),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);m.name=name;g.add(m)};
  const t=4.6*Math.SQRT1_2;
  led(0xff2a2a,-t,0.1,-t,'ledR');led(0x2aff5a,t,0.1,-t,'ledG');led(0xffffff,0,-1.0,0.6,'strobe');
  return g;
}

/* ================= KORJAAMO ================= */
// Helikopterikenttä: alusta ja H-merkki, halli, tankkiauto, öljytynnyrit, ammuslaatikot ja tuulipussi.
export function buildPadGeo(){
  const CONC=[0.66,0.66,0.64],CONC2=[0.52,0.52,0.51],YEL=[0.98,0.80,0.16],WH=[0.96,0.96,0.94],OLIVE=[0.40,0.46,0.36],ROOF=[0.56,0.60,0.57],
    DARK=[0.17,0.18,0.19],RED=[0.80,0.16,0.12],WIN2=[0.15,0.21,0.29],WOOD=[0.55,0.42,0.28],CRATE=[0.30,0.38,0.22],BLUE=[0.14,0.32,0.62];
  const L=[];
  // laskeutumisalusta, H-merkki ja reunavalot
  L.push({g:new THREE.CylinderGeometry(15,15.6,1.2,40).translate(0,-0.1,0),c:CONC});
  L.push(box(34,1.2,16,0,-0.7,-23,CONC2));
  L.push({g:new THREE.RingGeometry(12.2,13.3,48).rotateX(-Math.PI/2).translate(0,0.53,0),c:YEL});
  L.push(box(1.8,0.06,9,-2.7,0.5,0,WH),box(1.8,0.06,9,2.7,0.5,0,WH),box(3.6,0.06,1.7,0,0.5,0,WH));
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2;L.push(box(0.55,0.35,0.55,Math.cos(a)*14.5,0.5,Math.sin(a)*14.5,k%2?WH:YEL))}
  // halli: etuseinä on auki, ovet on liu'utettu sivuille
  L.push(box(27,5.5,19,0,-5,-38,CONC2),box(25.2,0.04,17.6,0,0.5,-38,[0.60,0.60,0.58]));
  L.push(box(26,6,0.4,0,0,-46.8,OLIVE),box(0.4,6,18,-12.8,0,-38,OLIVE),box(0.4,6,18,12.8,0,-38,OLIVE));
  L.push(box(4,6,0.4,-11,0,-29.2,OLIVE),box(4,6,0.4,11,0,-29.2,OLIVE));
  for(const s of [-1,1]){
    L.push(box(4.6,5.8,0.25,s*15.4,0.5,-28.75,DARK));
    for(const x of [-1.5,0,1.5])L.push(box(0.12,5.6,0.3,s*15.4+x,0.55,-28.68,[0.30,0.31,0.31]));
  }
  for(const z of [-43,-38,-33])for(const s of [-1,1])L.push(box(0.14,1.2,2.4,s*13.05,3.2,z,WIN2));
  for(const x of [-6,0,6])L.push(box(0.25,0.03,15,x,0.54,-38.5,YEL));          // lattiaviivat
  // huoltopisteet hallin perällä: työkalut, öljy, polttoaine ja ammukset
  L.push(box(3.2,0.95,1.4,STATIONS.hp.x,0.5,-45.6,WOOD),box(1.1,0.55,0.55,STATIONS.hp.x,1.45,-45.6,RED),box(1.14,0.12,0.59,STATIONS.hp.x,1.75,-45.6,[0.25,0.25,0.27]));
  L.push(box(3.4,2,0.08,STATIONS.hp.x,2.1,-46.55,[0.78,0.66,0.48]));
  for(const [dx,dy,w,h] of [[-1.1,2.5,0.2,1],[-0.5,2.4,0.14,1.2],[0.2,2.6,0.6,0.16],[0.9,2.4,0.18,1.1],[1.3,2.9,0.5,0.5]])L.push(box(w,h,0.06,STATIONS.hp.x+dx,dy,-46.48,[0.25,0.27,0.30]));
  L.push(box(3,2.6,0.9,STATIONS.oil.x,0.5,-46,[0.35,0.36,0.38]));
  for(const y of [0.55,1.35,2.15])for(const dx of [-1,-0.35,0.3,0.95])L.push(tubeY(0.24,0.62,STATIONS.oil.x+dx,y,-45.9,y>2?YEL:BLUE,10));
  L.push(tubeY(0.6,1.5,STATIONS.oil.x+2,0.5,-45.3,BLUE,14));
  L.push(box(3,0.18,1.6,STATIONS.fuel.x,0.5,-45.6,WOOD));
  for(const [dx,dz] of [[-1,-0.35],[-0.35,-0.35],[0.3,-0.35],[0.95,-0.35],[-0.7,0.35],[0,0.35],[0.65,0.35]])L.push(box(0.5,0.8,0.36,STATIONS.fuel.x+dx,0.68,-45.6+dz,RED),box(0.2,0.14,0.08,STATIONS.fuel.x+dx,1.48,-45.6+dz,DARK));
  L.push(tubeY(0.75,2.4,STATIONS.fuel.x+2.1,0.5,-45.6,[0.85,0.85,0.82],14),box(0.5,0.25,0.5,STATIONS.fuel.x+2.1,2.9,-45.6,RED));
  for(const [dx,y,dz] of [[-0.9,0.5,0],[0.9,0.5,0],[0,0.5,-0.2],[-0.9,1.4,0],[0.9,1.4,0],[0,1.4,-0.2],[0,2.3,-0.1]])L.push(box(1.7,0.9,1.15,STATIONS.ammo.x+dx,y,-45.4+dz,CRATE),box(1.74,0.14,1.19,STATIONS.ammo.x+dx,y+0.38,-45.4+dz,YEL));
  // tankkiauto
  L.push(box(2.4,0.6,8,19,0.7,-6,DARK),box(2.4,2.2,2.2,19,1.3,-3.1,RED),box(2.0,0.8,0.1,19,2.4,-1.96,WIN2));
  L.push({g:new THREE.CylinderGeometry(1.15,1.15,5.4,14).rotateX(Math.PI/2).translate(19,2.5,-7.6),c:WH});
  L.push({g:new THREE.CylinderGeometry(1.18,1.18,0.6,14).rotateX(Math.PI/2).translate(19,2.5,-7.6),c:RED});
  for(const z of [-9,-7.4,-3.2])for(const s of [-1,1])L.push({g:new THREE.CylinderGeometry(0.6,0.6,0.45,12).rotateZ(Math.PI/2).translate(19+s*1.2,0.6,z),c:DARK});
  // polttoainepumppu
  L.push(box(1.1,1.9,0.8,15,0,7,RED),box(1.2,0.3,0.9,15,1.9,7,WH),box(0.6,0.5,0.1,15,1.1,7.42,[0.9,0.9,0.85]));
  // öljytynnyrit lavalla
  L.push(box(3.8,0.18,2.8,-18,0,-5,WOOD));
  const BAR=[BLUE,RED,YEL];let bi=0;
  for(const [x,z] of [[-19.2,-5.7],[-18,-5.7],[-16.8,-5.7],[-19.2,-4.3],[-18,-4.3],[-16.8,-4.3]])L.push({g:new THREE.CylinderGeometry(0.5,0.5,1.35,12).translate(x,0.855,z),c:BAR[bi++%3]});
  L.push({g:new THREE.CylinderGeometry(0.5,0.5,1.35,12).rotateX(Math.PI/2).translate(-14.6,0.5,-5),c:BLUE});
  // ammuslaatikot
  for(const [x,y,z] of [[-19,0,5],[-17,0,5],[-19,0,6.4],[-17,0,6.4],[-18,0.9,5.7]])L.push(box(1.8,0.9,1.2,x,y,z,CRATE),box(1.84,0.14,1.24,x,y+0.38,z,YEL));
  // tuulipussi
  L.push({g:new THREE.CylinderGeometry(0.12,0.16,7,6).translate(23,3.5,13),c:[0.75,0.75,0.75]});
  L.push({g:new THREE.ConeGeometry(0.75,3.6,10,1,true).rotateZ(Math.PI/2).translate(21.2,6.6,13),c:[1,0.45,0.1]});
  const roof=new THREE.CylinderGeometry(13,13,18,20,1,false,Math.PI/2,Math.PI).rotateX(Math.PI/2).scale(1,0.55,1).translate(0,6,-38);
  return {base:mergeGeos(L),roof};
}
// huoltopisteiden paikat hallissa (kentän omat koordinaatit, three.js-akselit)
export const STATIONS={hp:{x:-8.5,z:-45.6},oil:{x:-3,z:-45.6},fuel:{x:3,z:-45.6},ammo:{x:8.5,z:-45.4}};

/* ================= HELIKOPTERI ULKOA ================= */
// Taisteluhelikopteri korjaamoa varten. Nokka osoittaa +z-suuntaan.
export function makeHeliModel(){
  const OL=[0.33,0.38,0.24],OL2=[0.26,0.30,0.19],DK=[0.12,0.13,0.14],GR=[0.45,0.47,0.48],YEL=[0.98,0.80,0.16],WH=[0.92,0.92,0.9];
  const g=new THREE.Group(),L=[];
  L.push(ball(1,0,2.2,0.3,OL,0.95,1.0,3.3,20),ball(1,0,1.95,3.3,OL,0.62,0.62,1.05,14));
  L.push(ball(0.42,0,1.5,4.05,DK),box(0.5,0.32,0.5,0,0.95,3.0,DK),tubeZ(0.07,0.07,1.6,0,1.05,3.9,DK,6));
  L.push(tubeZ(0.28,0.5,7.2,0,2.55,-5.4,OL,12),tubeZ(0.42,0.44,0.4,0,2.55,-6.2,YEL,12));
  L.push(box(0.16,2.5,1.3,0,2.5,-9.25,OL),box(3.0,0.1,0.8,0,2.45,-8.4,OL2));
  for(const s of [-1,1]){
    L.push(tubeZ(0.42,0.42,2.4,s*1.0,3.15,-0.7,OL2,12),tubeZ(0.3,0.3,0.3,s*1.0,3.15,-2.05,DK,10));
    L.push(tubeZ(0.28,0.28,1.7,s*1.8,1.6,-0.2,DK,10),tubeZ(0.29,0.29,0.08,s*1.8,1.6,0.66,GR,10));
    L.push(tubeZ(0.1,0.1,1.6,s*1.15,1.6,-0.1,WH,6),ball(0.1,s*1.15,1.6,0.72,[1,0.4,0.1],1,1,1.6,6));
    L.push({g:new THREE.CylinderGeometry(0.42,0.42,0.28,14).rotateZ(Math.PI/2).translate(s*1.2,0.42,1.6),c:DK},box(0.12,1.3,0.12,s*1.05,0.42,1.6,GR));
  }
  L.push(box(4.2,0.16,1.1,0,1.98,-0.3,OL2));
  L.push({g:new THREE.CylinderGeometry(0.25,0.25,0.18,10).rotateZ(Math.PI/2).translate(0,0.25,-8.3),c:DK},box(0.1,1.6,0.1,0,0.25,-8.3,GR));
  L.push(tubeY(0.17,1.0,0,3.1,-0.2,GR,8));
  const hull=new THREE.Mesh(mergeGeos(L),new THREE.MeshLambertMaterial({vertexColors:true}));g.add(hull);
  const glass=new THREE.Mesh(mergeGeos([ball(1,0,2.95,2.15,null,0.62,0.55,0.95,16),ball(1,0,3.12,0.7,null,0.66,0.62,1.0,16)]),
    new THREE.MeshPhongMaterial({color:0x1d3550,shininess:90,specular:0x99bbdd}));g.add(glass);
  const bl=[tubeY(0.36,0.32,0,-0.16,0,DK,12)];
  for(let i=0;i<4;i++)bl.push({g:new THREE.BoxGeometry(6.8,0.07,0.42).translate(3.7,0,0).rotateY(i*Math.PI/2),c:DK});
  const rotor=new THREE.Mesh(mergeGeos(bl),new THREE.MeshLambertMaterial({vertexColors:true}));rotor.position.set(0,4.2,-0.2);rotor.name='rotor';g.add(rotor);
  const tail=new THREE.Mesh(mergeGeos([box(0.06,2.3,0.22,0,-1.15,0,DK),box(0.06,0.22,2.3,0,-0.11,0,DK)]),new THREE.MeshLambertMaterial({vertexColors:true}));
  tail.position.set(0.2,3.05,-9.5);tail.name='tail';g.add(tail);
  return g;
}
export function makePadSignTex(){
  const c=document.createElement('canvas');c.width=512;c.height=112;const x=c.getContext('2d');
  x.fillStyle='#14396e';x.fillRect(0,0,512,112);x.strokeStyle='#ffd23f';x.lineWidth=8;x.strokeRect(5,5,502,102);
  x.fillStyle='#fff';x.font='900 62px system-ui,"Segoe UI",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('🔧 KORJAAMO',256,60);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
