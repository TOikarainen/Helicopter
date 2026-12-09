// Taisteluhelikopterin ohjaamo: kehykset, HUD-lasi, monitoiminäytöt, kytkimet, varoitusvalot, ohjaussauva ja ampumanappi.
import {G,TAU,AMMO_MAX,clamp,toCam,flatCam,screenOf} from './state.js';
import {SUN_GAME} from './world.js';

let cv,ctx,st,sx,L={};
const COL={metal:'#2e332b',metalHi:'#4d5547',metalLo:'#171a15',panel:'#262a24',bezel:'#1a1d19',label:'#d9dccf',screen:'#04100a',hud:'#7CFF9C',amber:'#ffb020',red:'#ff3b30'};
const F=(w,px)=>`${w} ${Math.round(px)}px system-ui,-apple-system,"Segoe UI",sans-serif`;

export function init(canvas){cv=canvas;ctx=cv.getContext('2d');st=document.createElement('canvas');sx=st.getContext('2d')}

/* ================= ASETTELU ================= */
export function layout(){
  const V=G.view,{W,H,D,T,cx,cy,DPR}=V;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);st.width=cv.width;st.height=cv.height;
  const viewB=H-D,s=Math.min(D*0.72,W*0.15),my=H-D*0.46;
  const sr=Math.min(D*0.33,W*0.075);
  const combTop=cy-(cy-T)*0.55,cw=Math.min(W*0.36,s*3.1);
  L={W,H,D,T,cx,cy,viewB,s,my,mfdX:[cx-s*1.1,cx,cx+s*1.1],
    stick:{x:W*0.085,y:H-D*0.47,r:sr},fire:{x:W*0.915,y:H-D*0.47,r:sr*0.95},
    comb:{x:cx-cw/2,y:combTop,w:cw,h:viewB-D*0.1-combTop},
    shieldTop:viewB-D*0.1};
  const zl0=L.stick.x+sr*1.45,zl1=L.mfdX[0]-s*0.6,zr0=L.mfdX[2]+s*0.6,zr1=L.fire.x-sr*1.6;
  L.zoneL=zl1-zl0>64?{x0:zl0,x1:zl1}:null;L.zoneR=zr1-zr0>64?{x0:zr0,x1:zr1}:null;
  // korjaamon napit
  {
    const gTop=T+8,gBot=viewB-8,pw=Math.min(W*0.92,680),wide=pw>=560&&W>H*1.05;
    const cols=wide?4:2,rows=wide?1:2,gap=12,titleH=54,goH=Math.min(60,Math.max(46,H*0.06));
    const bw=(pw-gap*(cols+1))/cols;let bh=Math.min(wide?150:128,bw*0.9);
    let ph=titleH+rows*(bh+gap)+goH+gap;
    if(ph>gBot-gTop){bh=Math.max(64,(gBot-gTop-titleH-goH-gap)/rows-gap);ph=titleH+rows*(bh+gap)+goH+gap}
    const px=cx-pw/2,py=Math.max(gTop,gBot-ph),gw=Math.min(300,pw*0.6);
    L.shop={x:px,y:py,w:pw,h:ph,
      btns:['hp','oil','fuel','ammo'].map((k,i)=>{const c=i%cols,r=Math.floor(i/cols);return {key:k,n:i+1,x:px+gap+c*(bw+gap),y:py+titleH+r*(bh+gap),w:bw,h:bh}}),
      go:{key:'go',x:cx-gw/2,y:py+ph-goH-gap*0.6,w:gw,h:goH}};
  }
  // säröt lasissa (näkyvät, kun kunto on heikko)
  {
    let sd=17;const r=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296};
    L.cracks=[[0.2,0.28],[0.78,0.4],[0.36,0.72]].map(([fx,fy])=>{
      const ox=W*0.14+fx*W*0.72,oy=T+fy*(viewB-T),lines=[],n=7+Math.floor(r()*4);
      for(let i=0;i<n;i++){let a=i/n*TAU+r()*0.5,x=ox,y=oy;const pts=[[x,y]],len=40+r()*Math.min(W,H)*0.16;for(let k=0;k<5;k++){a+=(r()-0.5)*0.7;x+=Math.cos(a)*len/5;y+=Math.sin(a)*len/5;pts.push([x,y])}lines.push(pts)}
      const ring=[],r0=10+r()*8;for(let i=0;i<=12;i++){const a=i/12*TAU,q=0.8+r()*0.4;ring.push([ox+Math.cos(a)*r0*q,oy+Math.sin(a)*r0*q])}
      return {x:ox,y:oy,lines,ring};
    });
  }
  sx.setTransform(DPR,0,0,DPR,0,0);drawStatic();
}

/* ================= PIIRTOAPURIT ================= */
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
let noisePat=null;
function pattern(c){
  if(noisePat)return noisePat;
  const n=document.createElement('canvas');n.width=n.height=128;const x=n.getContext('2d'),img=x.createImageData(128,128);
  for(let i=0;i<img.data.length;i+=4){const v=Math.random()*255;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=22}
  x.putImageData(img,0,0);noisePat=c.createPattern(n,'repeat');return noisePat;
}
function screw(c,x,y,r){
  const g=c.createRadialGradient(x-r*0.3,y-r*0.3,0,x,y,r);g.addColorStop(0,'#9aa096');g.addColorStop(1,'#3a3e37');
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  c.strokeStyle='#22251f';c.lineWidth=Math.max(1,r*0.35);c.beginPath();c.moveTo(x-r*0.7,y-r*0.2);c.lineTo(x+r*0.7,y+r*0.2);c.stroke();
}
function label(c,t,x,y,px,col=COL.label,align='center'){c.fillStyle=col;c.font=F(800,px);c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y)}
function toggle(c,x,y,s,txt,up=true){
  c.fillStyle='#0d0e0c';c.beginPath();c.arc(x,y,s*0.62,0,TAU);c.fill();
  const g=c.createRadialGradient(x-s*0.15,y-s*0.15,0,x,y,s*0.45);g.addColorStop(0,'#c8ccd0');g.addColorStop(1,'#5d6268');
  c.fillStyle=g;c.beginPath();c.arc(x,y,s*0.42,0,TAU);c.fill();
  const d=up?-1:1;c.strokeStyle='#e6e9ec';c.lineWidth=s*0.24;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x,y+d*s*0.95);c.stroke();
  c.fillStyle='#ffffff';c.beginPath();c.arc(x,y+d*s*0.95,s*0.2,0,TAU);c.fill();
  if(txt)label(c,txt,x,y+s*1.35,Math.max(8,s*0.55));
}
function guarded(c,x,y,s,txt){
  toggle(c,x,y,s,null,true);
  c.fillStyle='#b71c1c';c.strokeStyle='#5d0a0a';c.lineWidth=1.5;
  c.beginPath();c.moveTo(x-s*0.75,y-s*0.55);c.lineTo(x+s*0.75,y-s*0.55);c.lineTo(x+s*0.6,y-s*2.0);c.lineTo(x-s*0.6,y-s*2.0);c.closePath();c.fill();c.stroke();
  c.fillStyle='rgba(255,255,255,0.18)';c.fillRect(x-s*0.55,y-s*1.9,s*1.1,s*0.25);
  if(txt)label(c,txt,x,y+s*1.35,Math.max(8,s*0.55),'#ff8a80');
}
function knob(c,x,y,r,txt,a=-0.6){
  c.strokeStyle='#8d9388';c.lineWidth=1;
  for(let i=0;i<9;i++){const t=-2.4+i*0.6;c.beginPath();c.moveTo(x+Math.cos(t)*r*1.25,y+Math.sin(t)*r*1.25);c.lineTo(x+Math.cos(t)*r*1.45,y+Math.sin(t)*r*1.45);c.stroke()}
  const g=c.createRadialGradient(x-r*0.3,y-r*0.3,0,x,y,r);g.addColorStop(0,'#3c3f43');g.addColorStop(1,'#0c0d0e');
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  c.strokeStyle='#222';c.lineWidth=1;for(let i=0;i<16;i++){const t=i/16*TAU;c.beginPath();c.moveTo(x+Math.cos(t)*r*0.82,y+Math.sin(t)*r*0.82);c.lineTo(x+Math.cos(t)*r,y+Math.sin(t)*r);c.stroke()}
  c.strokeStyle='#f2f2f2';c.lineWidth=Math.max(1.5,r*0.16);c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a-Math.PI/2)*r*0.8,y+Math.sin(a-Math.PI/2)*r*0.8);c.stroke();
  if(txt)label(c,txt,x,y+r*2.05,Math.max(8,r*0.62));
}
function pushBtn(c,x,y,w,h,txt,cap='#3a3f45'){
  rr(c,x-w/2-2,y-h/2-2,w+4,h+4,3);c.fillStyle='#0b0c0b';c.fill();
  rr(c,x-w/2,y-h/2,w,h,3);const g=c.createLinearGradient(0,y-h/2,0,y+h/2);g.addColorStop(0,'#5a6068');g.addColorStop(1,cap);c.fillStyle=g;c.fill();
  if(txt)label(c,txt,x,y+0.5,Math.max(7,h*0.48),'#e8ecef');
}
function metalFill(c,x0,y0,x1,y1){const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,COL.metalLo);g.addColorStop(0.55,COL.metal);g.addColorStop(1,COL.metalHi);return g}

/* ================= STAATTINEN KERROS ================= */
function drawStatic(){
  const c=sx,{W,H,D,T,cx,cy,viewB,s,my}=L;
  c.clearRect(0,0,W,H);
  // lasin heijastukset
  c.save();c.globalCompositeOperation='lighter';
  for(const [x,w,a] of [[0.18,0.05,0.035],[0.27,0.02,0.03],[0.66,0.07,0.025],[0.8,0.025,0.03]]){
    c.fillStyle=`rgba(255,255,255,${a})`;c.beginPath();c.moveTo(W*x,T);c.lineTo(W*(x+w),T);c.lineTo(W*(x+w-0.12),viewB);c.lineTo(W*(x-0.12),viewB);c.closePath();c.fill();
  }
  c.restore();
  // HUD-lasi
  const cb=L.comb;
  const hg=c.createLinearGradient(cb.x,cb.y,cb.x+cb.w,cb.y+cb.h);hg.addColorStop(0,'rgba(140,255,190,0.07)');hg.addColorStop(0.5,'rgba(140,255,190,0.03)');hg.addColorStop(1,'rgba(200,255,230,0.08)');
  c.fillStyle=hg;c.fillRect(cb.x,cb.y,cb.w,cb.h);
  c.strokeStyle='rgba(220,255,235,0.35)';c.lineWidth=1.5;c.beginPath();c.moveTo(cb.x,cb.y);c.lineTo(cb.x+cb.w,cb.y);c.stroke();
  for(const x of [cb.x-6,cb.x+cb.w]){c.fillStyle=metalFill(c,x,0,x+6,0);c.fillRect(x,cb.y+cb.h-26,6,30);c.fillRect(x,cb.y-2,6,14)}
  // tuulilasin tuet
  for(const sd of [-1,1]){
    const X=x=>sd<0?x:W-x,xt=W*0.27,xb=W*0.225,w=8;
    c.fillStyle=metalFill(c,X(xt-w),0,X(xt+w),0);
    c.beginPath();c.moveTo(X(xt-w/2),T);c.lineTo(X(xt+w/2),T);c.lineTo(X(xb+w/2),viewB);c.lineTo(X(xb-w/2),viewB);c.closePath();c.fill();
    c.strokeStyle='#0b0c0a';c.lineWidth=2;c.beginPath();c.moveTo(X(xt-w/2),T);c.lineTo(X(xb-w/2),viewB);c.moveTo(X(xt+w/2),T);c.lineTo(X(xb+w/2),viewB);c.stroke();
  }
  // A-pilarit
  for(const sd of [-1,1]){
    const X=x=>sd<0?x:W-x,xt=W*0.125,xb=W*0.05;
    c.fillStyle=metalFill(c,X(0),0,X(xt+20),0);
    c.beginPath();c.moveTo(X(0),0);c.lineTo(X(xt),0);c.lineTo(X(xt),T);c.lineTo(X(xb),viewB+30);c.lineTo(X(0),viewB+30);c.closePath();c.fill();
    c.fillStyle=pattern(c);c.fill();
    c.strokeStyle='#0a0b09';c.lineWidth=4;c.beginPath();c.moveTo(X(xt),T);c.lineTo(X(xb),viewB);c.stroke();
    c.strokeStyle=COL.metalHi;c.lineWidth=1.5;c.beginPath();c.moveTo(X(xt-6),T+4);c.lineTo(X(xb-6),viewB);c.stroke();
    for(let i=1;i<9;i++){const t=i/9;screw(c,X(xt+(xb-xt)*t-14),T+(viewB-T)*t,2.6)}
    // kahva
    c.strokeStyle='#14161a';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(X(xt*0.55),T+(viewB-T)*0.25);c.lineTo(X(xt*0.4),T+(viewB-T)*0.55);c.stroke();
  }
  // yläpaneeli
  const g=c.createLinearGradient(0,0,0,T+18);g.addColorStop(0,'#141612');g.addColorStop(1,'#353b31');
  c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(W,0);c.lineTo(W,T+16);c.quadraticCurveTo(cx,T-14,0,T+16);c.closePath();c.fill();
  c.fillStyle=pattern(c);c.fill();
  c.strokeStyle='#0a0b09';c.lineWidth=4;c.beginPath();c.moveTo(W,T+16);c.quadraticCurveTo(cx,T-14,0,T+16);c.stroke();
  const tw=Math.min(330,W*0.36),bw=(W-tw)/2-W*0.14;
  if(bw>80){
    const n=Math.floor(bw/30),ys=T*0.42;
    for(const sd of [-1,1])for(let i=0;i<n;i++){
      const x=sd<0?W*0.135+15+i*30:W-W*0.135-15-i*30;
      if(i%3===2){c.fillStyle='#0c0d0b';c.beginPath();c.arc(x,ys,5.5,0,TAU);c.fill();c.fillStyle=i%2?'#d8d8d8':'#1d1d1d';c.beginPath();c.arc(x,ys,3.8,0,TAU);c.fill()}
      else toggle(c,x,ys,Math.min(9,T*0.2),null,(i*7+sd)%3!==0);
    }
  }
  // kojelauta: suojakatos
  const sy=L.shieldTop;
  c.fillStyle=metalFill(c,0,sy-30,0,H);
  c.beginPath();c.moveTo(0,H);c.lineTo(0,viewB+8);c.bezierCurveTo(W*0.28,viewB-4,W*0.3,sy,cx,sy);c.bezierCurveTo(W*0.7,sy,W*0.72,viewB-4,W,viewB+8);c.lineTo(W,H);c.closePath();
  c.fillStyle='#161814';c.fill();c.fillStyle=pattern(c);c.fill();
  c.strokeStyle='#5a6253';c.lineWidth=2;c.beginPath();c.moveTo(0,viewB+8);c.bezierCurveTo(W*0.28,viewB-4,W*0.3,sy,cx,sy);c.bezierCurveTo(W*0.7,sy,W*0.72,viewB-4,W,viewB+8);c.stroke();
  // paneelin pinta
  const py=viewB+D*0.07;
  const pg=c.createLinearGradient(0,py,0,H);pg.addColorStop(0,'#30362d');pg.addColorStop(1,'#1d201b');
  c.fillStyle=pg;c.beginPath();c.moveTo(0,H);c.lineTo(0,py+12);c.bezierCurveTo(W*0.3,py,W*0.3,py-4,cx,py-4);c.bezierCurveTo(W*0.7,py-4,W*0.7,py,W,py+12);c.lineTo(W,H);c.closePath();c.fill();
  c.fillStyle=pattern(c);c.fill();
  c.strokeStyle='#0d0f0c';c.lineWidth=1.5;
  for(const x of [L.mfdX[0]-s*0.62,L.mfdX[2]+s*0.62]){c.beginPath();c.moveTo(x,py+6);c.lineTo(x,H);c.stroke()}
  // monitoiminäyttöjen kehykset
  const titles=[['HUOLTO','KUN','ÖLJ','POL','AMM'],['TUTKA','RNG','MAP','TGT','IFF'],['TEHTÄVÄ','ASE','SÄÄ','LOG','SYS']];
  L.mfdX.forEach((x,k)=>{
    const h=s/2;
    c.fillStyle='#0a0b0a';rr(c,x-h-3,my-h-3,s+6,s+6,10);c.fill();
    const bg=c.createLinearGradient(0,my-h,0,my+h);bg.addColorStop(0,'#2b2f2a');bg.addColorStop(1,'#1a1c19');c.fillStyle=bg;rr(c,x-h,my-h,s,s,9);c.fill();
    c.fillStyle='#000';rr(c,x-s*0.38-2,my-s*0.38-2,s*0.76+4,s*0.76+4,6);c.fill();
    const bw2=s*0.075,bh=s*0.1;
    for(let i=0;i<4;i++){const yy=my-s*0.27+i*s*0.18;pushBtn(c,x-s*0.445,yy,bw2,bh,'');pushBtn(c,x+s*0.445,yy,bw2,bh,'')}
    for(let i=0;i<4;i++){const xx=x-s*0.27+i*s*0.18;pushBtn(c,xx,my+s*0.445,bh,bw2*0.95,titles[k][i+1].slice(0,1))}
    for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]])screw(c,x+dx*s*0.44,my+dy*s*0.44,Math.max(2,s*0.022));
  });
  // ohjaussauvan ja napin syvennykset
  for(const o of [L.stick,L.fire]){
    const g2=c.createRadialGradient(o.x,o.y,o.r*0.4,o.x,o.y,o.r*1.45);g2.addColorStop(0,'#0a0b09');g2.addColorStop(1,'#20241e');
    c.fillStyle=g2;c.beginPath();c.arc(o.x,o.y,o.r*1.4,0,TAU);c.fill();
    c.strokeStyle='#454c40';c.lineWidth=2;c.stroke();
    for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;screw(c,o.x+Math.cos(a)*o.r*1.25,o.y+Math.sin(a)*o.r*1.25,2.4)}
  }
  label(c,'OHJAUS',L.stick.x,H-Math.max(9,D*0.05),Math.max(9,D*0.055));
  label(c,'AMMU',L.fire.x,H-Math.max(9,D*0.05),Math.max(9,D*0.055),'#ffb3ad');
  // vasen alue: varoitusvalojen kotelo
  if(L.zoneL){
    const z=L.zoneL,w=z.x1-z.x0,cw=(w-12)/2,ch=Math.min(26,D*0.12),y0=my-ch*1.9;
    c.fillStyle='#0b0c0a';rr(c,z.x0,y0-8,w,ch*3+30,6);c.fill();
    L.ann=[];const names=['AMMUKSET','LUKITUS','VAROITUS','ÖLJY','TANKKI','KUNTO'];
    for(let i=0;i<6;i++){const col=i%2,row=Math.floor(i/2),x=z.x0+4+col*(cw+4),y=y0+row*(ch+6);L.ann.push({x,y,w:cw,h:ch,t:names[i]})}
    if(z.x1-z.x0>110){knob(c,z.x0+w*0.25,y0+ch*3+38,Math.min(13,w*0.1),'KIRKKAUS',0.5);knob(c,z.x0+w*0.75,y0+ch*3+38,Math.min(13,w*0.1),'ÄÄNI',-0.4)}
  }else L.ann=null;
  // oikea alue: aseen pääkytkin ja kytkimet
  if(L.zoneR){
    const z=L.zoneR,w=z.x1-z.x0,ss=Math.min(11,w*0.09),y0=my-D*0.12;
    guarded(c,z.x0+w*0.2,y0,ss,'ASE');
    toggle(c,z.x0+w*0.45,y0,ss,'VALOT');toggle(c,z.x0+w*0.65,y0,ss,'TUTKA');toggle(c,z.x0+w*0.85,y0,ss,'RADIO',false);
    if(D>170){
      pushBtn(c,z.x0+w*0.3,y0+D*0.24,w*0.3,ss*1.7,'SAVU','#4a4f55');pushBtn(c,z.x0+w*0.72,y0+D*0.24,w*0.3,ss*1.7,'SOIHTU','#4a4f55');
    }
  }
}

/* ================= DYNAAMISET OSAT ================= */
const drops=[];
function glassEffects(dt){
  const c=ctx,{W,T,viewB,cx}=L,w=G.weather;
  // roottorin varjo
  const ph=(G.time*3)%1;
  c.save();c.globalAlpha=0.045;c.fillStyle='#000';c.translate(cx,T-40);c.rotate(ph*TAU);
  for(let k=0;k<2;k++){c.beginPath();c.moveTo(0,0);c.lineTo(W*1.5,-W*0.07);c.lineTo(W*1.5,W*0.07);c.closePath();c.fill();c.rotate(Math.PI)}
  c.restore();
  // auringon häikäisy
  const v=toCam(G.cam.x+SUN_GAME.x*5000,G.cam.y+SUN_GAME.y*5000,G.cam.z+SUN_GAME.z*5000);
  if(v.z>0&&w.sun>0.2){
    const s=screenOf(v);
    if(s.x>-200&&s.x<W+200&&s.y>-200&&s.y<viewB+100){
      const a=0.5*w.sun;
      const g=c.createRadialGradient(s.x,s.y,0,s.x,s.y,W*0.25);g.addColorStop(0,`rgba(255,250,235,${a})`);g.addColorStop(0.15,`rgba(255,240,210,${a*0.4})`);g.addColorStop(1,'rgba(255,230,200,0)');
      c.fillStyle=g;c.fillRect(0,0,W,viewB);
      const dx=L.cx-s.x,dy=L.cy-s.y;
      for(const [t,r,col] of [[0.5,18,'255,220,160'],[0.8,34,'160,220,255'],[1.25,12,'255,190,140'],[1.6,46,'200,255,210']]){
        c.fillStyle=`rgba(${col},${0.09*w.sun})`;c.beginPath();c.arc(s.x+dx*t,s.y+dy*t,r,0,TAU);c.fill();
      }
    }
  }
  // vesipisarat lasissa
  const rate=w.rain*40;
  if(rate>0.5&&Math.random()<rate*dt*4&&drops.length<90)drops.push({x:W*0.06+Math.random()*W*0.88,y:T+Math.random()*(viewB-T),r:1.5+Math.random()*3.5,life:2+Math.random()*3});
  c.lineWidth=1;
  for(let i=drops.length-1;i>=0;i--){
    const d=drops[i];d.life-=dt;d.x+=(d.x-L.cx)*dt*0.25;d.y-=dt*(10+d.r*4);
    if(d.life<=0||d.y<T){drops.splice(i,1);continue}
    const a=Math.min(1,d.life);
    c.fillStyle=`rgba(210,225,240,${0.18*a})`;c.beginPath();c.arc(d.x,d.y,d.r,0,TAU);c.fill();
    c.strokeStyle=`rgba(40,50,60,${0.25*a})`;c.stroke();
    c.fillStyle=`rgba(255,255,255,${0.5*a})`;c.beginPath();c.arc(d.x-d.r*0.35,d.y-d.r*0.35,d.r*0.3,0,TAU);c.fill();
  }
}
function glassDamage(){
  const c=ctx,{W,T,viewB}=L,hp=G.heli.hp,nc=hp<0.3?3:hp<0.45?2:hp<0.65?1:0;
  c.lineJoin='round';c.lineCap='round';
  for(let k=0;k<nc;k++){
    const cr=L.cracks[k];
    for(const [col,w,o] of [['rgba(0,0,0,0.3)',2.4,1],['rgba(235,245,255,0.8)',1.2,0]]){
      c.strokeStyle=col;c.lineWidth=w;c.beginPath();
      for(const pts of cr.lines){c.moveTo(pts[0][0]+o,pts[0][1]+o);for(const p of pts)c.lineTo(p[0]+o,p[1]+o)}
      cr.ring.forEach((p,i)=>i?c.lineTo(p[0]+o,p[1]+o):c.moveTo(p[0]+o,p[1]+o));c.stroke();
    }
    c.fillStyle='rgba(255,255,255,0.3)';c.beginPath();c.arc(cr.x,cr.y,5,0,TAU);c.fill();
  }
  if(G.hitFlash>0){
    const g=c.createRadialGradient(L.cx,L.cy,Math.min(W,viewB)*0.15,L.cx,L.cy,W*0.7);
    g.addColorStop(0,'rgba(255,40,20,0)');g.addColorStop(1,`rgba(255,40,20,${0.55*G.hitFlash})`);c.fillStyle=g;c.fillRect(0,T,W,viewB-T);
  }
}
function hudSymbols(){
  const c=ctx,cb=L.comb,{cx,cy}=L,V=G.view,cam=G.cam;
  c.save();c.beginPath();c.rect(cb.x,cb.y,cb.w,cb.h);c.clip();
  c.strokeStyle=COL.hud;c.fillStyle=COL.hud;c.lineWidth=1.8;c.shadowColor='rgba(0,25,8,0.95)';c.shadowBlur=4;
  // keinohorisontti ja kulma-asteikko
  c.save();c.translate(cx,cy);c.rotate(-G.bank);
  c.font=F(700,11);c.textBaseline='middle';
  for(let e=-10;e<=20;e+=5){
    const y=V.F*Math.tan(cam.pitch-e*Math.PI/180);if(Math.abs(y)>cb.h)continue;
    const w=e===0?cb.w*0.42:40,g=e===0?46:26;
    c.setLineDash(e<0?[6,5]:[]);
    c.beginPath();c.moveTo(-g-w,y);c.lineTo(-g,y);c.moveTo(g,y);c.lineTo(g+w,y);
    if(e!==0){const tk=e>0?7:-7;c.moveTo(-g-w,y);c.lineTo(-g-w,y+tk);c.moveTo(g+w,y);c.lineTo(g+w,y+tk)}
    c.stroke();c.setLineDash([]);
    if(e!==0){c.textAlign='right';c.fillText(String(Math.abs(e)),-g-w-4,y);c.textAlign='left';c.fillText(String(Math.abs(e)),g+w+4,y)}
  }
  c.restore();
  // nopeus ja korkeus
  const agl=G.agl||0,spd=Math.round(Math.hypot(G.speed,G.climbVel)*3.6);
  const bx=cb.x+10,by=cy-12,bw=56,bh=24;
  c.strokeRect(bx,by,bw,bh);c.font=F(800,15);c.textAlign='center';c.fillText(String(spd),bx+bw/2,by+bh/2+1);
  c.font=F(700,10);c.fillText('KM/H',bx+bw/2,by+bh+11);
  const ax=cb.x+cb.w-66;c.strokeRect(ax,by,bw,bh);c.font=F(800,15);c.fillText(String(Math.round(agl)),ax+bw/2,by+bh/2+1);
  c.font=F(700,10);c.fillText('M',ax+bw/2,by+bh+11);
  // korkeusnauha
  for(let i=-3;i<=3;i++){const a=Math.round(agl/10)*10+i*10,y=cy-(a-agl)*2.2;if(y<by-60||y>by+bh+60||Math.abs(y-cy)<16)continue;c.beginPath();c.moveTo(ax+bw+2,y);c.lineTo(ax+bw+(a%50===0?10:6),y);c.stroke()}
  // pystynopeus
  const vs=clamp(G.climbVel/65,-1,1);c.beginPath();c.moveTo(ax-8,cy);c.lineTo(ax-8,cy-vs*50);c.stroke();
  // suunta
  const hdg=((Math.round(cam.yaw*180/Math.PI)%360)+360)%360;
  c.font=F(800,13);c.fillText(String(hdg).padStart(3,'0'),cx,cb.y+14);
  c.beginPath();c.moveTo(cx,cb.y+24);c.lineTo(cx-5,cb.y+30);c.lineTo(cx+5,cb.y+30);c.closePath();c.fill();
  // tila
  c.font=F(800,12);c.textAlign='left';{const am=Math.floor(G.heli.ammo);if(am<60&&Math.sin(G.time*8)<0)c.fillStyle='#ffb020';c.fillText('ASE '+am,cb.x+10,cb.y+cb.h-14);c.fillStyle=COL.hud}
  if(G.lockTarget&&Math.sin(G.time*10)>-0.3){c.textAlign='right';c.fillStyle='#ff5a4a';c.fillText('LUKITTU',cb.x+cb.w-10,cb.y+cb.h-14)}
  c.restore();
}
function crosshair(){
  const c=ctx,{cx,cy}=L,locked=!!G.lockTarget,col=locked?'#ff4d3d':'#7CFF7C';
  c.save();c.strokeStyle=col;c.lineWidth=3;c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=4;
  const R=24;c.beginPath();
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;c.moveTo(cx+Math.cos(a-0.5)*R,cy+Math.sin(a-0.5)*R);c.arc(cx,cy,R,a-0.5,a+0.5)}
  c.moveTo(cx-R-12,cy);c.lineTo(cx-R+6,cy);c.moveTo(cx+R-6,cy);c.lineTo(cx+R+12,cy);
  c.moveTo(cx,cy-R-12);c.lineTo(cx,cy-R+6);c.moveTo(cx,cy+R-6);c.lineTo(cx,cy+R+12);c.stroke();
  c.fillStyle=col;c.beginPath();c.arc(cx,cy,3,0,TAU);c.fill();
  if(locked){
    const t=G.lockTarget,v=toCam(t.x,t.y,t.z);
    if(v.z>2){const s=screenOf(v),b=Math.max(22,t.r*t.s*s.k*0.55),q=b*0.4;c.beginPath();
      for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){c.moveTo(s.x+a*b,s.y+d*(b-q));c.lineTo(s.x+a*b,s.y+d*b);c.lineTo(s.x+a*(b-q),s.y+d*b)}
      c.stroke()}
  }
  c.restore();
}
function edgeArrows(){
  const c=ctx,{W,T,viewB,cx,cy}=L,ex=W*0.36,ey=(viewB-T)*0.38;
  for(const d of G.drones){
    const v=toCam(d.x,d.y,d.z);
    if(v.z>2){const s=screenOf(v);if(s.x>W*0.1&&s.x<W*0.9&&s.y>T+10&&s.y<viewB-10)continue}
    let vx=v.x,vy=-v.y;if(v.z<=0){vx=v.x>=0?1:-1;vy=0}
    const co=Math.cos(-G.bank),sn=Math.sin(-G.bank),rx=vx*co-vy*sn,ry=vx*sn+vy*co,ang=Math.atan2(ry,rx);
    c.save();c.translate(cx+Math.cos(ang)*ex,cy+Math.sin(ang)*ey);c.rotate(ang);c.globalAlpha=0.75+0.25*Math.sin(G.time*8);
    c.fillStyle='#ff9f1c';c.strokeStyle='#4a2a00';c.lineWidth=2;
    c.beginPath();c.moveTo(18,0);c.lineTo(-10,-13);c.lineTo(-4,0);c.lineTo(-10,13);c.closePath();c.fill();c.stroke();c.restore();
  }
}
function compass(){
  const c=ctx,{W,T,cx}=L,tw=Math.min(330,W*0.36),th=Math.min(28,T*0.6),tx=cx-tw/2,ty=Math.max(4,(T-th)/2-2);
  c.save();rr(c,tx-3,ty-3,tw+6,th+6,9);c.fillStyle='#060706';c.fill();rr(c,tx,ty,tw,th,7);c.fillStyle='#020b05';c.fill();c.clip();
  const deg=((G.cam.yaw*180/Math.PI)%360+360)%360,pxd=tw/120;
  c.textAlign='center';c.textBaseline='middle';c.font=F(800,th*0.52);
  const names={0:'P',90:'I',180:'E',270:'L'};
  for(let a=Math.floor((deg-70)/15)*15;a<=deg+70;a+=15){
    const n=((a%360)+360)%360,x=cx+(a-deg)*pxd;
    c.strokeStyle=COL.hud;c.lineWidth=2;c.beginPath();c.moveTo(x,ty+th);c.lineTo(x,ty+th-(n%45===0?8:4));c.stroke();
    if(names[n]!==undefined){c.fillStyle='#ffe066';c.fillText(names[n],x,ty+th*0.42)}
    else if(n%30===0){c.fillStyle=COL.hud;c.fillText(String(n/10),x,ty+th*0.42)}
  }
  c.restore();
  c.fillStyle='#ff4d3d';c.beginPath();c.moveTo(cx,ty+th+1);c.lineTo(cx-6,ty+th+9);c.lineTo(cx+6,ty+th+9);c.closePath();c.fill();
}
function screenRect(x){const s=L.s,h=s*0.38;return {x:x-h,y:L.my-h,w:h*2,h:h*2}}
function mfdFrame(r,title){
  const c=ctx;c.save();rr(c,r.x,r.y,r.w,r.h,5);c.fillStyle=COL.screen;c.fill();c.clip();
  c.fillStyle='rgba(120,255,150,0.05)';for(let y=r.y;y<r.y+r.h;y+=3)c.fillRect(r.x,y,r.w,1);
  label(c,title,r.x+6,r.y+9,Math.max(8,r.w*0.075),COL.hud,'left');
}
function mfdEnd(r){
  const c=ctx,g=c.createLinearGradient(r.x,r.y,r.x+r.w,r.y+r.h);g.addColorStop(0,'rgba(255,255,255,0.08)');g.addColorStop(0.4,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(r.x,r.y,r.w,r.h);c.restore();
}
const RES=[['hp','🔧','KUNTO',1,0.4],['oil','🛢️','ÖLJY',1,0.25],['fuel','⛽','POLTTOAINE',1,0.25],['ammo','🎯','AMMUKSET',AMMO_MAX,60]];
const barCol=(f,low)=>f<=low?'#ff4d3d':f<low*1.6?'#ffb020':'#5dff8a';
function mfdHuolto(){
  const c=ctx,r=screenRect(L.mfdX[0]),H=G.heli;mfdFrame(r,'HUOLTO');
  const top=r.y+r.h*0.2,rh=r.h*0.78/4;
  RES.forEach(([k,ic,nm,mx,low],i)=>{
    const y=top+i*rh+rh*0.5,f=clamp(H[k]/mx,0,1),lf=low/mx,isLow=f<=lf,blink=isLow&&Math.sin(G.time*8)<0;
    c.font=F(400,rh*0.6);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(ic,r.x+rh*0.55,y+1);
    const bx=r.x+rh*1.1,bw=r.w-rh*1.1-r.w*0.33,bh=rh*0.42;
    c.fillStyle='#0d2a18';c.fillRect(bx,y-bh/2,bw,bh);
    c.fillStyle=blink?'#5a1410':barCol(f,lf);c.fillRect(bx,y-bh/2,bw*f,bh);
    c.strokeStyle='rgba(120,255,150,0.45)';c.lineWidth=1;c.strokeRect(bx+0.5,y-bh/2+0.5,bw-1,bh-1);
    label(c,k==='ammo'?String(Math.floor(H.ammo)):Math.round(f*100)+'%',r.x+r.w-4,y,Math.max(7,rh*0.36),isLow?'#ff8a80':COL.hud,'right');
  });
  mfdEnd(r);
}
function mfdTutka(){
  const c=ctx,r=screenRect(L.mfdX[1]),x=r.x+r.w/2,y=r.y+r.h*0.54,R=r.w*0.42;
  mfdFrame(r,'TUTKA');
  c.strokeStyle='rgba(120,255,140,0.3)';c.lineWidth=1;
  for(const f of [0.33,0.66,1]){c.beginPath();c.arc(x,y,R*f,0,TAU);c.stroke()}
  c.beginPath();c.moveTo(x-R,y);c.lineTo(x+R,y);c.moveTo(x,y-R);c.lineTo(x,y+R);c.stroke();
  const half=Math.atan((G.view.W/2)/G.view.F);
  c.fillStyle='rgba(120,255,140,0.10)';c.beginPath();c.moveTo(x,y);c.arc(x,y,R,-Math.PI/2-half,-Math.PI/2+half);c.closePath();c.fill();
  const sw=G.time*2.4;
  for(let i=0;i<14;i++){c.strokeStyle=`rgba(120,255,140,${0.55-i*0.038})`;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(sw-i*0.045)*R,y+Math.sin(sw-i*0.045)*R);c.stroke()}
  const sc=R*0.92/650;
  if(G.pad){
    const v=flatCam(G.pad.x,G.pad.z);let px=v.x*sc,py=-v.z*sc;const l=Math.hypot(px,py),m=R*0.9;if(l>m){px*=m/l;py*=m/l}
    const q=Math.max(4.5,R*0.1);c.fillStyle='#2f9bff';rr(c,x+px-q,y+py-q,q*2,q*2,2);c.fill();label(c,'H',x+px,y+py+0.5,q*1.5,'#fff');
  }
  for(const d of G.drones){
    const v=flatCam(d.x,d.z);let px=v.x*sc,py=-v.z*sc;const l=Math.hypot(px,py),m=R*0.9;if(l>m){px*=m/l;py*=m/l}
    c.fillStyle=d===G.lockTarget?'#ffffff':'#ff4d3d';c.beginPath();c.arc(x+px,y+py,Math.max(3.5,R*0.07)*(0.85+0.15*Math.sin(G.time*8)),0,TAU);c.fill();
  }
  c.fillStyle='#ffe066';c.beginPath();c.moveTo(x,y-R*0.1);c.lineTo(x-R*0.07,y+R*0.07);c.lineTo(x+R*0.07,y+R*0.07);c.closePath();c.fill();
  label(c,'650 m',r.x+r.w-6,r.y+9,Math.max(8,r.w*0.07),COL.hud,'right');
  mfdEnd(r);
}
function miniDrone(x,y,s,done){
  const c=ctx;c.strokeStyle=done?'#3d4450':'#ff9f1c';c.fillStyle=c.strokeStyle;c.lineWidth=Math.max(1.5,s*0.22);c.lineCap='round';
  c.beginPath();c.moveTo(x-s,y);c.lineTo(x+s,y);c.stroke();
  c.beginPath();c.ellipse(x,y,s*0.45,s*0.3,0,0,TAU);c.fill();
  c.beginPath();c.ellipse(x-s,y-s*0.25,s*0.45,s*0.12,0,0,TAU);c.ellipse(x+s,y-s*0.25,s*0.45,s*0.12,0,0,TAU);c.fill();
  if(done){c.strokeStyle='#7be495';c.lineWidth=Math.max(2,s*0.28);c.beginPath();c.moveTo(x-s*0.5,y);c.lineTo(x-s*0.1,y+s*0.4);c.lineTo(x+s*0.6,y-s*0.45);c.stroke()}
}
function mfdTehtava(){
  const c=ctx,r=screenRect(L.mfdX[2]);
  mfdFrame(r,'TEHTÄVÄ');
  const x=r.x+r.w/2,fs=r.w*0.13;
  label(c,G.state==='menu'||G.state==='loading'?'VALMIS':'TASO '+G.level,x,r.y+r.h*0.22,fs,'#ffe066');
  if(G.state!=='menu'&&G.state!=='loading'){
    const n=G.levelTotal,cols=n<=6?n:Math.ceil(n/2),rows=n<=6?1:2,cw=r.w*0.9/cols,ch=Math.min(cw,r.h*0.17);
    for(let i=0;i<n;i++){const cc=i%cols,rw=Math.floor(i/cols);miniDrone(r.x+r.w*0.05+cw*(cc+0.5),r.y+r.h*(rows===1?0.45:0.4)+rw*ch*1.1,Math.min(cw*0.36,ch*0.42),i<G.levelKilled)}
    label(c,G.levelKilled+' / '+n,x,r.y+r.h*0.66,fs*0.85,COL.hud);
  }
  label(c,'SÄÄ: '+G.weatherName,x,r.y+r.h*0.86,Math.max(8,r.w*0.075),'#9fd8ff');
  mfdEnd(r);
}
function annunciators(){
  if(!L.ann)return;
  const c=ctx,H=G.heli,bl=Math.sin(G.time*9)>0;
  const lvl=(v,low)=>v<=low?(bl?'#ff3b30':null):v<low*1.6?'#ffb020':'#3dff6a';
  const st=[H.ammo<1?'#ff3b30':lvl(H.ammo,60),G.lockTarget?'#ff3b30':null,G.incoming&&bl?'#ffb020':null,lvl(H.oil,0.25),lvl(H.fuel,0.25),lvl(H.hp,0.4)];
  L.ann.forEach((a,i)=>{
    const col=st[i],on=!!col;
    c.fillStyle=on?col:'#1b1f1b';rr(c,a.x,a.y,a.w,a.h,3);c.fill();
    if(on){c.save();c.shadowColor=col;c.shadowBlur=10;c.fill();c.restore()}
    label(c,a.t,a.x+a.w/2,a.y+a.h/2+0.5,Math.min(a.h*0.42,a.w/a.t.length*1.55),on?'#0b0b0b':'#4a524a');
  });
}
function stickAndFire(){
  const c=ctx,s=L.stick,r=s.r,inp=G.inp;
  // kumisuojus
  const g=c.createRadialGradient(s.x,s.y,r*0.1,s.x,s.y,r);g.addColorStop(0,'#2b2b2b');g.addColorStop(1,'#0b0b0b');
  c.fillStyle=g;c.beginPath();c.arc(s.x,s.y,r,0,TAU);c.fill();
  c.strokeStyle='rgba(255,255,255,0.06)';c.lineWidth=2;for(let i=0;i<12;i++){const a=i/12*TAU;c.beginPath();c.moveTo(s.x+Math.cos(a)*r*0.3,s.y+Math.sin(a)*r*0.3);c.lineTo(s.x+Math.cos(a)*r*0.95,s.y+Math.sin(a)*r*0.95);c.stroke()}
  const kx=s.x+inp.turn*r*0.55,ky=s.y-inp.climb*r*0.45-r*0.2;
  c.strokeStyle='#5d636a';c.lineWidth=r*0.17;c.lineCap='round';c.beginPath();c.moveTo(s.x,s.y);c.lineTo(kx,ky+r*0.3);c.stroke();
  c.save();c.translate(kx,ky);c.rotate(inp.turn*0.25);
  rr(c,-r*0.24,-r*0.48,r*0.48,r*0.84,r*0.2);const gg=c.createLinearGradient(-r*0.24,0,r*0.24,0);gg.addColorStop(0,'#4a4f55');gg.addColorStop(1,'#111316');c.fillStyle=gg;c.fill();
  c.fillStyle='#2b2e32';for(let i=0;i<4;i++)c.fillRect(-r*0.2,-r*0.05+i*r*0.08,r*0.4,r*0.03);
  c.fillStyle='#c62828';rr(c,-r*0.07,r*0.0,r*0.14,r*0.22,r*0.05);c.fill();
  c.fillStyle='#8d949c';c.beginPath();c.arc(-r*0.06,-r*0.32,r*0.08,0,TAU);c.fill();
  c.fillStyle='#e53935';c.beginPath();c.arc(r*0.11,-r*0.28,r*0.065,0,TAU);c.fill();
  c.restore();
  // ampumanappi
  const f=L.fire,fr=f.r,pressed=inp.fire&&G.state!=='menu'&&G.state!=='loading';
  c.save();c.translate(f.x,f.y);
  rr(c,-fr*1.15,-fr*1.15,fr*2.3,fr*2.3,fr*0.25);c.fillStyle='#ffd23f';c.fill();c.clip();
  c.strokeStyle='#1a1a1a';c.lineWidth=fr*0.2;for(let i=-5;i<=5;i++){c.beginPath();c.moveTo(i*fr*0.5-fr*1.5,fr*1.5);c.lineTo(i*fr*0.5+fr*1.5,-fr*1.5);c.stroke()}
  c.restore();
  c.fillStyle='#1c1c1c';c.beginPath();c.arc(f.x,f.y,fr*0.98,0,TAU);c.fill();
  const bg=c.createRadialGradient(f.x-fr*0.3,f.y-fr*0.35,fr*0.1,f.x,f.y,fr);
  bg.addColorStop(0,pressed?'#d04040':'#ff7b6e');bg.addColorStop(1,pressed?'#7a1210':'#c62828');
  c.fillStyle=bg;c.beginPath();c.arc(f.x,f.y+(pressed?2:0),fr*(pressed?0.8:0.86),0,TAU);c.fill();
  label(c,'AMMU',f.x,f.y-fr*0.1+(pressed?2:0),fr*0.32,'#fff');
  label(c,String(Math.floor(G.heli.ammo)),f.x,f.y+fr*0.3+(pressed?2:0),fr*0.22,G.heli.ammo<60?'#ffe066':'#ffd7d2');
  // avattu suojakansi
  c.fillStyle='rgba(200,30,30,0.9)';c.strokeStyle='#5d0a0a';c.lineWidth=1.5;
  c.beginPath();c.moveTo(f.x-fr*1.0,f.y-fr*1.15);c.lineTo(f.x+fr*1.0,f.y-fr*1.15);c.lineTo(f.x+fr*0.8,f.y-fr*1.65);c.lineTo(f.x-fr*0.8,f.y-fr*1.65);c.closePath();c.fill();c.stroke();
}
function banners(){
  const c=ctx,{cx,T,viewB,W}=L,b=G.banner;
  if(b.t>0){
    const a=clamp(b.t,0,1),y=T+(viewB-T)*0.24,fs=Math.min(W*0.1,(viewB-T)*0.14);
    c.save();c.globalAlpha=a;c.textAlign='center';c.textBaseline='middle';
    c.font=F(900,fs);c.lineWidth=fs*0.14;c.strokeStyle='rgba(0,0,0,.55)';c.strokeText(b.text,cx,y);c.fillStyle='#fff';c.fillText(b.text,cx,y);
    c.font=F(800,fs*0.42);c.lineWidth=fs*0.08;c.strokeText(b.sub,cx,y+fs*0.8);c.fillStyle='#ffe066';c.fillText(b.sub,cx,y+fs*0.8);c.restore();
  }
  const t=G.toast;
  if(t.t>0){
    const a=clamp(t.t,0,1),fs=Math.max(13,Math.min(20,W*0.02));
    c.save();c.globalAlpha=a;c.font=F(800,fs);const w=c.measureText(t.text).width+28;
    rr(c,cx-w/2,T+18,w,fs*1.8,fs*0.9);c.fillStyle='rgba(0,20,10,0.6)';c.fill();
    label(c,t.text,cx,T+18+fs*0.9,fs,'#bfffd0');c.restore();
  }
}
function touchRing(){
  const c=ctx;
  for(const p of G.pointers.values()){
    if(p.kind!=='stick')continue;const R=G.stickR;
    c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=3;c.beginPath();c.arc(p.ox,p.oy,R,0,TAU);c.stroke();
    let dx=p.x-p.ox,dy=p.y-p.oy;const l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l}
    c.fillStyle='rgba(255,255,255,.4)';c.beginPath();c.arc(p.ox+dx,p.oy+dy,R*0.4,0,TAU);c.fill();
  }
}

function fmtDist(d){return d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1).replace('.',',')+' km'}
function padMarker(){
  const p=G.pad;if(!p)return;
  const c=ctx,{W,T,viewB,cx,cy}=L,v=toCam(p.x,p.y+16,p.z),txt=fmtDist(p.dist);
  let on=false;
  if(v.z>5){
    const s=screenOf(v);
    if(s.x>W*0.08&&s.x<W*0.92&&s.y>T+30&&s.y<viewB-10){
      on=true;const pulse=G.need?1+0.08*Math.sin(G.time*6):1,fs=Math.max(12,Math.min(16,W*0.016))*pulse;
      c.save();c.font=F(900,fs);const t='🔧 KORJAAMO '+txt,tw=c.measureText(t).width+18,bh=fs*1.7;
      rr(c,s.x-tw/2,s.y-bh-10,tw,bh,bh/2);c.fillStyle='rgba(20,110,230,0.88)';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
      c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(t,s.x,s.y-10-bh/2+1);
      c.fillStyle='rgba(20,110,230,0.95)';c.beginPath();c.moveTo(s.x-7,s.y-11);c.lineTo(s.x+7,s.y-11);c.lineTo(s.x,s.y-1);c.closePath();c.fill();c.restore();
    }
  }
  if(!on&&G.need){   // sininen nuoli näyttää suunnan korjaamolle
    let vx=v.x,vy=-v.y;if(v.z<=0){vx=v.x>=0?1:-1;vy=0}
    const co=Math.cos(-G.bank),sn=Math.sin(-G.bank),rx=vx*co-vy*sn,ry=vx*sn+vy*co,ang=Math.atan2(ry,rx);
    const ax=cx+Math.cos(ang)*W*0.33,ay=cy+Math.sin(ang)*(viewB-T)*0.34,k=1+0.12*Math.sin(G.time*6);
    c.save();c.translate(ax,ay);c.rotate(ang);c.scale(k,k);c.fillStyle='#2f9bff';c.strokeStyle='#fff';c.lineWidth=2.5;
    c.beginPath();c.moveTo(26,0);c.lineTo(-12,-18);c.lineTo(-5,0);c.lineTo(-12,18);c.closePath();c.fill();c.stroke();c.restore();
    const lx=ax-Math.cos(ang)*38,ly=ay-Math.sin(ang)*32,t='🔧 '+txt;
    c.save();c.font=F(800,12);const tw=c.measureText(t).width+14;rr(c,lx-tw/2,ly-10,tw,20,10);c.fillStyle='rgba(0,30,70,0.7)';c.fill();
    c.fillStyle='#cfe8ff';c.textAlign='center';c.textBaseline='middle';c.fillText(t,lx,ly+1);c.restore();
  }
}
function shotMarkers(){
  const c=ctx,{W,T,viewB}=L;
  for(const s of G.enemyShots){
    const v=toCam(s.x,s.y,s.z);if(v.z<8)continue;const p=screenOf(v);if(p.x<0||p.x>W||p.y<T||p.y>viewB)continue;
    const r=clamp(1800/v.z,10,30)*(1+0.15*Math.sin(G.time*18));
    c.strokeStyle='rgba(255,140,30,0.9)';c.lineWidth=2.5;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.stroke();
    if(v.z<220)label(c,'!',p.x,p.y-r-9,15,'#ffb020');
  }
}
function pill(t,y,fs,bg,fg){const c=ctx;c.save();c.font=F(800,fs);const tw=c.measureText(t).width+26;rr(c,L.cx-tw/2,y-fs*0.9,tw,fs*1.8,fs*0.9);c.fillStyle=bg;c.fill();label(c,t,L.cx,y,fs,fg);c.restore()}
function hints(){
  const {T,viewB,W}=L,fs=Math.max(13,Math.min(18,W*0.019));
  if(G.warnText&&G.toast.t<=0&&Math.sin(G.time*6)>-0.4)pill('⚠ '+G.warnText,T+30+fs*2.6,fs,'rgba(120,10,0,0.78)','#ffd6cf');   // ylhäällä
  if(G.padHint)pill(G.padHint,viewB-fs*1.5,fs*0.9,'rgba(10,60,140,0.82)','#fff');                          // lasin alareunassa
}
const SHOP_BTN={hp:['🔧','KORJAA'],oil:['🛢️','ÖLJYÄ'],fuel:['⛽','TANKKAA'],ammo:['🎯','AMMUKSET']};
function shopPanel(){
  const S=G.shop,P=L.shop,c=ctx;
  if(S.phase!=='service')return;
  c.save();
  rr(c,P.x,P.y,P.w,P.h,18);c.fillStyle='rgba(8,16,12,0.8)';c.fill();c.strokeStyle='#6b7a62';c.lineWidth=3;c.stroke();
  label(c,'🔧 KORJAAMO',P.x+P.w/2,P.y+20,22,'#ffe066');
  label(c,'Pidä nappia pohjassa',P.x+P.w/2,P.y+41,13,'#bfe8cc');
  for(const b of P.btns){
    const [ic,nm]=SHOP_BTN[b.key],R=RES.find(q=>q[0]===b.key),mx=R[3],f=clamp(G.heli[b.key]/mx,0,1),held=S.held&&S.held.has(b.key),full=f>=0.999;
    c.save();c.translate(b.x+b.w/2,b.y+b.h/2);if(held)c.scale(0.96,0.96);c.translate(-b.w/2,-b.h/2);
    rr(c,0,0,b.w,b.h,14);const g=c.createLinearGradient(0,0,0,b.h);g.addColorStop(0,held?'#3d6b8f':'#3a4552');g.addColorStop(1,held?'#1f3f5c':'#1c232b');c.fillStyle=g;c.fill();
    c.strokeStyle=held?'#8fd3ff':full?'#5dff8a':'#7b8794';c.lineWidth=held?4:2.5;c.stroke();
    const is=Math.min(b.h*0.36,b.w*0.3);
    c.save();c.translate(b.w/2,b.h*0.32);if(held)c.rotate(Math.sin(G.time*14)*0.35);c.font=F(400,is);c.textAlign='center';c.textBaseline='middle';c.fillText(ic,0,0);c.restore();
    label(c,nm,b.w/2,b.h*0.62,Math.min(b.h*0.13,b.w*0.11),'#fff');
    const bx=b.w*0.1,bw=b.w*0.8,bh=Math.max(8,b.h*0.09),by=b.h*0.73;
    rr(c,bx,by,bw,bh,bh/2);c.fillStyle='#0b1410';c.fill();
    if(f>0){rr(c,bx,by,Math.max(bh,bw*f),bh,bh/2);c.fillStyle=barCol(f,R[4]/mx);c.fill()}
    label(c,full?'✓ TÄYNNÄ':(b.key==='ammo'?Math.floor(G.heli.ammo)+' / '+AMMO_MAX:Math.round(f*100)+' %'),b.w/2,by+bh+Math.max(9,b.h*0.08),Math.max(9,b.h*0.085),full?'#5dff8a':'#d8e2ea');
    label(c,String(b.n),13,13,11,'#8a96a3');
    c.restore();
  }
  const go=P.go;rr(c,go.x,go.y,go.w,go.h,go.h/2);const gg=c.createLinearGradient(0,go.y,0,go.y+go.h);gg.addColorStop(0,'#ff6b5e');gg.addColorStop(1,'#c62828');
  c.fillStyle=gg;c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke();
  label(c,'LENNÄ! 🚁',go.x+go.w/2,go.y+go.h/2+1,go.h*0.42,'#fff');
  c.restore();
}
export function shopHit(x,y){
  if(!L.shop)return null;
  for(const b of [...L.shop.btns,L.shop.go])if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.key;
  return null;
}

export function draw(dt){
  const V=G.view;
  ctx.setTransform(V.DPR,0,0,V.DPR,0,0);ctx.clearRect(0,0,V.W,V.H);
  glassEffects(dt);glassDamage();
  const playing=G.state==='play'||G.state==='between';
  if(playing)hudSymbols();
  ctx.drawImage(st,0,0,V.W,V.H);
  compass();mfdHuolto();mfdTutka();mfdTehtava();annunciators();stickAndFire();
  if(playing){padMarker();shotMarkers();crosshair();edgeArrows();hints()}
  if(G.state==='shop')shopPanel();
  banners();touchRing();
}
