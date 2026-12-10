// Pelin logiikka: ohjaus, dronet, ampuminen, törmäykset, tasot, korjaamo, äänet ja puhe.
import {G,SPEED,TAU,AMMO_MAX,rand,clamp,pick,angDiff,toCam,toWorld} from './state.js';
import {terrainH,smooth,nearestPad} from './terrain.js';
import * as World from './world.js';
import * as Cockpit from './cockpit.js';
import * as Animals from './animals.js';
import * as Garage from './garage.js';
window.__heliOK=true;

const glCanvas=document.getElementById('gl'),hud=document.getElementById('hud');
World.init(glCanvas);
Cockpit.init(hud);
Animals.init(World.scene);
Garage.init(World.scene,{sfx:new Proxy({},{get:(_,k)=>SFX[k]}),speak:(t,f)=>speak(t,f)});

function resize(){
  const V=G.view;V.DPR=Math.min(window.devicePixelRatio||1,2);V.W=innerWidth;V.H=innerHeight;
  V.D=Math.max(150,Math.min(V.H*0.3,270));V.T=Math.max(40,V.H*0.065);
  V.cx=V.W/2;V.cy=V.T+(V.H-V.D-V.T)*0.5;V.F=Math.max(V.W,V.H*1.3)*0.62;
  World.resize();Cockpit.layout();
}
addEventListener('resize',resize);resize();

/* ================= ÄÄNET ================= */
let soundOn=true,AC=null,master=null,noiseBuf=null,rainGain=null,rotorGain=null;
function initAudio(){
  if(AC){if(AC.state==='suspended')AC.resume();return}
  try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  master=AC.createGain();master.gain.value=soundOn?0.7:0;master.connect(AC.destination);
  const len=AC.sampleRate*2;noiseBuf=AC.createBuffer(1,len,AC.sampleRate);
  const nd=noiseBuf.getChannelData(0);for(let i=0;i<len;i++)nd[i]=Math.random()*2-1;
  rotorGain=AC.createGain();rotorGain.gain.value=0.32;rotorGain.connect(master);
  const src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;
  const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=360;
  const am=AC.createGain();am.gain.value=0.55;
  const lfo=AC.createOscillator();lfo.type='sawtooth';lfo.frequency.value=8.5;
  const lg=AC.createGain();lg.gain.value=-0.5;lfo.connect(lg);lg.connect(am.gain);
  src.connect(lp);lp.connect(am);am.connect(rotorGain);src.start();lfo.start();
  const hum=AC.createOscillator();hum.type='sine';hum.frequency.value=52;
  const hg=AC.createGain();hg.gain.value=0.12;hum.connect(hg);hg.connect(rotorGain);hum.start();
  // sateen kohina
  const rs=AC.createBufferSource();rs.buffer=noiseBuf;rs.loop=true;
  const rf=AC.createBiquadFilter();rf.type='bandpass';rf.frequency.value=2600;rf.Q.value=0.6;
  rainGain=AC.createGain();rainGain.gain.value=0;rs.connect(rf);rf.connect(rainGain);rainGain.connect(master);rs.start();
}
function noise(dur,type,f0,f1,g0,delay){
  if(!AC||!soundOn)return;const t=AC.currentTime+(delay||0);
  const s=AC.createBufferSource();s.buffer=noiseBuf;
  const f=AC.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(g0,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  s.connect(f);f.connect(g);g.connect(master);s.start(t,Math.random()*1.5);s.stop(t+dur+0.05);
}
function tone(type,f0,f1,dur,g0,delay){
  if(!AC||!soundOn)return;const t=AC.currentTime+(delay||0);
  const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(g0,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.05);
}
const SFX={
  shot(){noise(0.07,'bandpass',2200,900,0.35);tone('square',260,90,0.06,0.05)},
  hit(){tone('triangle',1100,520,0.09,0.18)},
  boom(){noise(1.1,'lowpass',1500,90,0.8);tone('sine',95,30,0.7,0.6)},
  level(){[523,659,784,1047].forEach((f,i)=>tone('triangle',f,f,0.22,0.2,i*0.13))},
  warn(){tone('square',880,880,0.12,0.07);tone('square',660,660,0.14,0.07,0.16)},
  beep(){tone('square',1320,1320,0.07,0.05)},
  crash(){noise(1.1,'lowpass',2600,90,0.9);tone('sine',85,30,0.7,0.7);noise(0.45,'bandpass',3200,700,0.55);tone('triangle',380,200,0.4,0.25,0.05)},
  click(){tone('square',1600,1500,0.03,0.07)},
  wrench(){tone('triangle',1200+Math.random()*500,800,0.07,0.16);noise(0.05,'highpass',5000,3500,0.18)},
  glug(){tone('sine',240+Math.random()*80,120,0.14,0.3)},
  bubble(){tone('sine',380+Math.random()*320,900,0.06,0.13)},
  crate(){noise(0.16,'lowpass',800,120,0.55);tone('sine',150,70,0.14,0.3)},
  ding(){tone('triangle',1046,1046,0.25,0.18);tone('triangle',1568,1568,0.4,0.15,0.12)},
  land(){noise(0.5,'lowpass',420,80,0.5)},
  pop(){tone('sine',520,1150,0.09,0.2)},
  step(){noise(0.04,'lowpass',700,300,0.1)},
  bark(){tone('square',560,300,0.09,0.1);noise(0.08,'bandpass',1000,600,0.25);tone('square',600,320,0.09,0.1,0.2);noise(0.08,'bandpass',1000,600,0.25,0.2)},
  meow(){tone('triangle',650,1150,0.2,0.12);tone('triangle',1150,560,0.4,0.12,0.2)},
  moo(){tone('sawtooth',150,112,1.0,0.07);tone('sine',150,115,1.0,0.16)},
  baa(){[0,0.07,0.14,0.21,0.28,0.35].forEach((d,i)=>tone('triangle',480-i*12,465-i*12,0.08,0.13,d))},
  neigh(){[0,0.07,0.14,0.21,0.28,0.35,0.42].forEach((d,i)=>tone('sawtooth',950-i*80+(i%2)*140,860-i*80,0.08,0.04,d))},
  grunt(){tone('sawtooth',110,80,0.35,0.08);noise(0.3,'lowpass',400,150,0.25)},
  growl(){noise(0.9,'lowpass',320,110,0.5);tone('sawtooth',72,55,0.9,0.08)},
};
let fiVoice=null;
function pickVoice(){try{const v=speechSynthesis.getVoices();fiVoice=v.find(x=>/^fi/i.test(x.lang))||null}catch(e){}}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
let lastSpeak=0;
function speak(text,force){
  if(!soundOn||!('speechSynthesis' in window))return;
  const now=performance.now();if(!force&&now-lastSpeak<2200)return;lastSpeak=now;
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='fi-FI';if(fiVoice)u.voice=fiVoice;u.rate=1;u.pitch=1.1;speechSynthesis.speak(u)}catch(e){}
}
Animals.setSoundHandler((snd,d)=>{if(d<220&&SFX[snd])SFX[snd]()});
const sndBtn=document.getElementById('snd');
sndBtn.addEventListener('click',e=>{
  e.stopPropagation();soundOn=!soundOn;sndBtn.textContent=soundOn?'🔈':'🔇';
  if(master)master.gain.value=soundOn?0.7:0;
  if(!soundOn){try{speechSynthesis.cancel()}catch(e){}}
});
sndBtn.addEventListener('pointerdown',e=>e.stopPropagation());
document.addEventListener('visibilitychange',()=>{if(!AC)return;if(document.hidden)AC.suspend();else AC.resume()});

/* ================= TASOT JA DRONET ================= */
const MAX_ALT=320,MAX_PITCH=0.34,CLIMB=65;
const DRONE_COLORS=['#eceff1','#ff8a3d','#ffd23f','#7ec4ff','#c792ff','#7be495'];
const HIT_WORDS=['Osui!','Hienoa!','Drooni alas!','Mahtavaa!','Hyvä laukaus!','Pum!'];
let spawnCd=0,betweenT=0,fireCd=0,levelSpawned=0;
const hex=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};

function cfg(){const l=G.level;return {maxAlive:Math.min(1+l,5),spd:4+l*5,big:l>=3?0.25:0}}
function startLevel(n){
  G.level=n;G.levelTotal=Math.min(3+2*n,15);G.levelKilled=0;levelSpawned=0;spawnCd=0.6;
  G.drones=[];G.state='play';
  G.banner={text:'Taso '+n,sub:'Ammu '+G.levelTotal+' dronea',t:3.2};
  speak('Taso '+n+'. Ammu '+G.levelTotal+' dronea.',true);
}
function placeAhead(d){
  const c=G.cam,a=c.yaw+rand(-0.5,0.5),dist=rand(260,420);
  d.x=c.x+Math.sin(a)*dist;d.z=c.z+Math.cos(a)*dist;
  const g=terrainH(d.x,d.z);
  d.y=clamp(c.y+rand(-35,35),g+22,Math.max(300,g+200));d.ty=d.y;d.behind=0;
  d.h=Math.atan2(c.x-d.x,c.z-d.z)+rand(-1.2,1.2);d.th=d.h;
}
function spawnDrone(){
  const c=cfg(),big=Math.random()<c.big;
  const d={x:0,y:0,z:0,h:0,th:0,ty:0,behind:0,spd:c.spd*(big?0.6:1)*rand(0.8,1.2),
    timer:rand(1.5,3),t:rand(0,10),big,hp:big?3:1,flash:0,r:big?17:11,s:big?2.6:1.6,
    col:big?'#e05252':pick(DRONE_COLORS)};
  placeAhead(d);G.drones.push(d);levelSpawned++;
}
function updateDrones(dt){
  const c=cfg(),cam=G.cam;
  for(const d of G.drones){
    d.t+=dt;d.timer-=dt;d.flash=Math.max(0,d.flash-dt*4);
    if(d.timer<0){
      d.timer=rand(2,5);
      if(Math.random()<0.65){
        const fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw),off=rand(-140,140);
        d.th=Math.atan2(cam.x+fx*300+fz*off-d.x,cam.z+fz*300-fx*off-d.z);
      }else d.th=rand(0,TAU);
      d.ty=clamp(cam.y+rand(-60,60),25,Math.max(300,cam.y+60));
    }
    d.h+=clamp(angDiff(d.th,d.h),-dt*1.2,dt*1.2);
    d.x+=Math.sin(d.h)*d.spd*dt;d.z+=Math.cos(d.h)*d.spd*dt;
    d.y+=(d.ty-d.y)*Math.min(1,dt*0.6);
    const gmin=terrainH(d.x,d.z)+18;if(d.y<gmin){d.y=gmin;if(d.ty<gmin)d.ty=gmin+10}
    const v=toCam(d.x,d.y,d.z);
    d.behind=v.z<0?d.behind+dt:0;
    const dx=d.x-cam.x,dz=d.z-cam.z,dist=Math.hypot(dx,dz);
    if(d.behind>3.5||dist>950)placeAhead(d);
    else if(dist<30&&Math.abs(d.y-cam.y)<20){d.x+=dx/dist*40*dt;d.z+=dz/dist*40*dt;d.ty=cam.y+(d.y>cam.y?30:-30)}
  }
  if(G.state==='play'){
    spawnCd-=dt;
    if(spawnCd<=0&&G.drones.length<c.maxAlive&&levelSpawned<G.levelTotal){spawnDrone();spawnCd=1.2}
    if(G.levelKilled>=G.levelTotal&&G.drones.length===0){
      G.state='between';betweenT=3.8;
      G.banner={text:'Hienoa!',sub:'Taso '+G.level+' läpi',t:3.6};
      SFX.level();speak('Mahtavaa! Kaikki dronet ammuttu.',true);
    }
  }
}

/* ================= AMPUMINEN ================= */
function findLock(){
  const V=G.view;let best=1e9,tgt=null;
  for(const d of G.drones){
    const v=toCam(d.x,d.y,d.z);if(v.z<6||v.z>700)continue;
    // lukitusalue on soikio: tykit kääntyvät myös sivuille ja alas
    const k=V.F/v.z,pad=d.r*d.s*k,ex=Math.max(70,V.W*0.2)+pad,ey=Math.max(60,(V.H-V.D-V.T)*0.24)+pad;
    const qx=v.x*k/ex,qy=v.y*k/ey,dd=qx*qx+qy*qy;
    if(dd<1&&dd<best){best=dd;tgt=d}
  }
  return tgt;
}
let emptyT=-99;
function tryFire(){
  const H=G.heli;
  if(H.ammo<1){
    SFX.click();
    if(G.time-emptyT>6){emptyT=G.time;G.toast={text:'AMMUKSET LOPPU',t:3};speak('Ammukset loppu! Lennä korjaamolle.',true)}
    return;
  }
  H.ammo=Math.max(0,H.ammo-1);fire();
}
function fire(){
  const t=G.lockTarget,C=t?{x:t.x,y:t.y,z:t.z}:toWorld(0,0,240);
  const fx=Math.sin(G.cam.yaw)*G.speed,fz=Math.cos(G.cam.yaw)*G.speed;
  for(const gx of [-3.2,3.2]){
    const g=toWorld(gx,-2.6,2);let dx=C.x-g.x,dy=C.y-g.y,dz=C.z-g.z;const L=Math.hypot(dx,dy,dz),sp=480;
    G.bullets.push({x:g.x,y:g.y,z:g.z,px:g.x,py:g.y,pz:g.z,vx:dx/L*sp+fx,vy:dy/L*sp+G.climbVel,vz:dz/L*sp+fz,life:1.4});
  }
  SFX.shot();G.shake=Math.min(G.shake+0.6,2.5);
}
function segDist(b,d){
  const ax=b.px,ay=b.py,az=b.pz,ux=b.x-ax,uy=b.y-ay,uz=b.z-az;
  const L2=ux*ux+uy*uy+uz*uz||1;let t=((d.x-ax)*ux+(d.y-ay)*uy+(d.z-az)*uz)/L2;t=clamp(t,0,1);
  return Math.hypot(ax+ux*t-d.x,ay+uy*t-d.y,az+uz*t-d.z);
}
const P=(o)=>G.parts.push(o);
function updateBullets(dt){
  for(const b of G.bullets){
    b.px=b.x;b.py=b.y;b.pz=b.z;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.life-=dt;
    if(G.state!=='shop')for(const d of G.drones){if(d.hp>0&&segDist(b,d)<d.r){b.life=0;hitDrone(d);break}}
    if(b.life>0&&b.y<terrainH(b.x,b.z)){
      b.life=0;Animals.scare(b.x,b.z);
      for(let i=0;i<5;i++)P({type:'smoke',x:b.x,y:b.y+1,z:b.z,vx:rand(-3,3),vy:rand(4,9),vz:rand(-3,3),life:0.9,max:0.9,size:1.8,grow:3,c:[0.55,0.5,0.4]});
      P({type:'spark',x:b.x,y:b.y+0.5,z:b.z,vx:0,vy:3,vz:0,life:0.12,max:0.12,size:1.2,c:[1,0.85,0.5]});
    }
  }
  G.bullets=G.bullets.filter(b=>b.life>0);
}
function hitDrone(d){
  d.hp--;d.flash=1;SFX.hit();
  for(let i=0;i<8;i++)P({type:'spark',x:d.x,y:d.y,z:d.z,vx:rand(-25,25),vy:rand(-10,25),vz:rand(-25,25),life:0.35,max:0.35,size:0.5,c:[1,0.95,0.6]});
  if(d.hp<=0)explode(d);
}
function explode(d){
  G.drones=G.drones.filter(x=>x!==d);G.score++;G.levelKilled++;
  if(G.lockTarget===d)G.lockTarget=null;
  SFX.boom();G.shake+=4;
  const s=d.s,col=hex(d.col);
  P({type:'flash',x:d.x,y:d.y,z:d.z,vx:0,vy:0,vz:0,life:0.35,max:0.35,size:9*s});
  for(let i=0;i<12;i++)P({type:'fire',x:d.x+rand(-2,2)*s,y:d.y+rand(-2,2)*s,z:d.z+rand(-2,2)*s,vx:rand(-9,9)*s,vy:rand(-4,10)*s,vz:rand(-9,9)*s,life:rand(0.45,0.9),max:0.9,size:rand(2.2,3.6)*s,grow:rand(3,6)*s,rot:rand(0,TAU)});
  for(let i=0;i<30;i++)P({type:'spark',x:d.x,y:d.y,z:d.z,vx:rand(-50,50),vy:rand(-20,55),vz:rand(-50,50),life:rand(0.5,1.1),max:1.1,size:rand(0.4,0.8)*s,c:pick([[1,0.88,0.4],[1,0.69,0.18],[1,0.48,0.1],[1,1,1]])});
  for(let i=0;i<12;i++)P({type:'debris',x:d.x,y:d.y,z:d.z,vx:rand(-24,24),vy:rand(5,32),vz:rand(-24,24),life:rand(2,3.2),max:3.2,size:rand(0.6,1.4)*s,rot:rand(0,TAU),vr:rand(-12,12),trail:Math.random()<0.4,c:Math.random()<0.45?col:[0.16,0.18,0.2]});
  for(let i=0;i<10;i++)P({type:'smoke',x:d.x+rand(-3,3),y:d.y+rand(-2,3),z:d.z+rand(-3,3),vx:rand(-4,4),vy:rand(2,8),vz:rand(-4,4),life:rand(1.6,2.8),max:2.8,size:2.8*s,grow:4,rot:rand(0,TAU),c:[0.24,0.24,0.26]});
  if(Math.random()<0.7)speak(pick(HIT_WORDS));
}
function updateParts(dt){
  const add=[];
  for(const p of G.parts){
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.life-=dt;
    if(p.type==='spark')p.vy-=35*dt;
    else if(p.type==='debris'){
      p.vy-=60*dt;p.rot+=p.vr*dt;const g=terrainH(p.x,p.z);
      if(p.y<g){p.y=g;p.vy=0;p.vx*=0.5;p.vz*=0.5;p.vr=0;p.trail=false}
      if(p.trail&&Math.random()<dt*30)add.push({type:'smoke',x:p.x,y:p.y,z:p.z,vx:0,vy:1,vz:0,life:0.9,max:0.9,size:1.2,grow:2.5,rot:rand(0,TAU),c:[0.3,0.3,0.32]});
    }
    else if(p.type==='smoke'){p.size+=dt*(p.grow||3);p.vx*=0.98;p.vz*=0.98}
    else if(p.type==='fire'){p.size+=dt*(p.grow||4);p.vx*=0.94;p.vy=p.vy*0.94+3*dt;p.vz*=0.94}
  }
  G.parts=G.parts.filter(p=>p.life>0);
  if(add.length&&G.parts.length<900)G.parts.push(...add);
}

/* ================= KULUMINEN JA VAROITUKSET ================= */
const MIN_R=0.1;   // kunto, öljy ja polttoaine eivät laske tätä alemmas
function consume(dt){
  const H=G.heli;
  H.fuel=Math.max(MIN_R,H.fuel-dt/270);    // täysi tankki riittää noin 4,5 minuuttia
  H.oil=Math.max(MIN_R,H.oil-dt/400);
  // kun jokin on vähissä, helikopteri hidastuu
  const f=Math.min(smooth(0.1,0.25,H.fuel),smooth(0.1,0.25,H.oil),smooth(0.1,0.3,H.hp));
  G.speedF+=((0.6+0.4*f)-G.speedF)*Math.min(1,dt*0.8);
}
const WARN=[
  {k:'fuel',lim:0.25,txt:'POLTTOAINE VÄHISSÄ',say:'Polttoaine vähissä! Lennä korjaamolle.'},
  {k:'oil',lim:0.25,txt:'ÖLJY VÄHISSÄ',say:'Öljy vähissä! Lennä korjaamolle.'},
  {k:'hp',lim:0.4,txt:'KUNTO HEIKKO',say:'Helikopteri on kolhiintunut! Lennä korjaamolle.'},
  {k:'ammo',lim:100,txt:'AMMUKSET VÄHISSÄ',say:'Ammukset vähissä! Lennä korjaamolle.'},
];
let warned={},remindT=0;
function checkWarnings(dt){
  const H=G.heli;let need=false,txt='';
  for(const w of WARN){
    const v=H[w.k];
    if(v<w.lim){
      need=true;if(!txt)txt=w.txt;
      if(!warned[w.k]){warned[w.k]=true;G.toast={text:w.txt,t:4};SFX.warn();speak(w.say,true);remindT=25}
    }else if(v>w.lim*1.2)warned[w.k]=false;
  }
  G.need=need;G.warnText=txt;
  if(need){remindT-=dt;if(remindT<=0){remindT=25;SFX.warn();G.toast={text:'Lennä korjaamolle',t:4};speak('Lennä korjaamolle! Sininen nuoli näyttää suunnan.',true)}}
}

/* ================= TÖRMÄYKSET ================= */
// Puut, talot, kalliot ja jyrkät rinteet rikkovat helikopteria. Edessä olevasta esteestä varoitetaan.
let invulnT=0,dangerT=0,beepT=0,dangerSayT=0;
const CRASH_SAY={puu:'Pum! Törmäsit puuhun. Lennä korkeammalla!',kallio:'Auts! Törmäsit kallioon. Nouse ylemmäs!',talo:'Auts! Törmäsit taloon.',halli:'Auts! Törmäsit halliin.'};
const DANGER_SAY={puu:'Varo puita! Nouse ylös!',kallio:'Varo kalliota! Nouse ylös!',talo:'Varo taloa! Nouse ylös!',halli:'Varo hallia! Nouse ylös!'};
const CRASH_COL={puu:[[0.2,0.42,0.16],[0.36,0.25,0.15],[0.28,0.5,0.2]],kallio:[[0.5,0.48,0.45],[0.36,0.35,0.34]],talo:[[0.62,0.17,0.13],[0.9,0.9,0.86]],halli:[[0.4,0.46,0.36],[0.55,0.58,0.56]]};
function lookAhead(){
  const cam=G.cam,fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw),g0=terrainH(cam.x,cam.z);let found=null;
  for(const d of [14,28,42,58]){
    const px=cam.x+fx*d,pz=cam.z+fz*d,py=cam.y+G.climbVel*0.5*d/Math.max(G.speed,5);
    const o=World.obstacleAt(px,py-1.5,pz,3);if(o){found=o.kind;break}
    const g=terrainH(px,pz);if(py<g+9&&(g-g0)/d>0.85){found='kallio';break}
  }
  G.danger=found;
}
function crash(kind){
  const cam=G.cam,H=G.heli,fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw);
  invulnT=2.6;
  const ex=cam.x+fx*6,ey=cam.y-1.5,ez=cam.z+fz*6,cols=CRASH_COL[kind]||CRASH_COL.kallio;
  P({type:'flash',x:ex,y:ey,z:ez,vx:0,vy:0,vz:0,life:0.3,max:0.3,size:6});
  for(let i=0;i<16;i++)P({type:'debris',x:ex,y:ey,z:ez,vx:rand(-14,14),vy:rand(4,20),vz:rand(-14,14),life:rand(1.5,2.5),max:2.5,size:rand(0.4,1.1),rot:rand(0,TAU),vr:rand(-10,10),trail:false,c:pick(cols)});
  for(let i=0;i<22;i++)P({type:'spark',x:ex,y:ey,z:ez,vx:rand(-30,30),vy:rand(-5,30),vz:rand(-30,30),life:rand(0.3,0.7),max:0.7,size:rand(0.3,0.6),c:[1,0.85,0.4]});
  for(let i=0;i<8;i++)P({type:'smoke',x:ex+rand(-2,2),y:ey,z:ez+rand(-2,2),vx:rand(-3,3),vy:rand(2,6),vz:rand(-3,3),life:rand(1.2,2),max:2,size:2.2,grow:3.5,rot:rand(0,TAU),c:kind==='puu'?[0.45,0.5,0.4]:[0.35,0.34,0.33]});
  SFX.crash();G.shake=12;G.hitFlash=1;
  if(H.hp<=MIN_R+0.02){breakDown();return}
  H.hp=Math.max(MIN_R,H.hp-0.34);
  cam.x-=fx*9;cam.z-=fz*9;G.climbVel=42;cam.pitch=0.28;G.speedF=Math.min(G.speedF,0.45);
  G.toast={text:'TÖRMÄYS!',t:2.5};
  speak(CRASH_SAY[kind]||'Auts!',true);
}
function checkCollisions(dt){
  dangerT-=dt;if(dangerT<=0){dangerT=0.12;lookAhead()}
  if(G.danger){
    beepT-=dt;if(beepT<=0){beepT=0.55;SFX.beep()}
    dangerSayT-=dt;if(dangerSayT<=0){dangerSayT=9;speak(DANGER_SAY[G.danger]||'Nouse ylös!')}
  }else beepT=0;
  if(invulnT>0)return;
  const o=World.obstacleAt(G.cam.x,G.cam.y-1.5,G.cam.z,2.2);
  if(o)crash(o.kind);
}

/* ================= KORJAAMO ================= */
let padLock=false;   // nousun jälkeen kentältä pitää lentää ensin pois
function checkPad(){
  const p=nearestPad(G.cam.x,G.cam.z);G.padHint='';
  if(!p){G.pad=null;return}
  const d=Math.hypot(p.x-G.cam.x,p.z-G.cam.z),hh=G.cam.y-p.y;
  G.pad={x:p.x,y:p.y,z:p.z,dist:d};
  if(padLock){if(d>90)padLock=false;return}
  if(d<500){
    if(d<38&&hh<55){startLanding(G.pad);return}
    G.padHint=d<70&&hh>=55?'Lennä alemmas!':'Lennä matalalla H:n päälle';
  }
}
function enterShopState(){
  levelSpawned=Math.max(0,levelSpawned-G.drones.length);   // pakenevat dronet tulevat myöhemmin takaisin
  for(const d of G.drones)d.leaving=true;
  G.lockTarget=null;G.danger=null;G.padHint='';G.need=false;G.warnText='';
}
function startLanding(p){
  const S=G.shop,cam=G.cam;
  S.prev=G.state;S.phase='landing';S.t=0;S.pad=p;S.ext=false;
  S.from={x:cam.x,y:cam.y,z:cam.z,yaw:cam.yaw,pitch:cam.pitch};
  G.state='shop';enterShopState();G.speed=0;
  G.toast={text:'Laskeudutaan korjaamolle',t:2.5};
  speak('Laskeudutaan korjaamolle.',true);
}
// helikopteri meni rikki: se hinataan lähimpään korjaamoon
function breakDown(){
  const S=G.shop;
  S.prev=G.state;S.phase='tow';S.t=0;S.pad=null;S.ext=false;
  G.state='shop';enterShopState();G.speed=SPEED*0.5;
  G.toast={text:'HELIKOPTERI MENI RIKKI',t:3.5};
  speak('Voi ei! Helikopteri meni rikki. Se hinataan korjaamolle.',true);
}
function startService(){
  const S=G.shop;
  S.phase='service';S.t=0;S.ext=true;G.fade=1;G.fadeText='';
  G.drones=G.drones.filter(d=>!d.leaving);G.pointers.clear();
  Garage.enter(S.pad);SFX.land();
  speak('Tervetuloa korjaamolle! Ohjaa mekaanikkoa ja hae tavarat hallista.',true);
}
function takeoff(){
  const S=G.shop;if(S.phase!=='service'||S.t<0.6)return;
  S.phase='depart';S.t=0;G.pointers.clear();
  speak('Lähdetään lentoon!',true);
}
function garageInput(){
  let mx=0,mz=0;
  if(keys.ArrowLeft)mx-=1;if(keys.ArrowRight)mx+=1;if(keys.ArrowUp)mz-=1;if(keys.ArrowDown)mz+=1;
  G.stickR=Math.max(50,Math.min(G.view.W,G.view.H)*0.11);
  for(const p of G.pointers.values())if(p.kind==='stick'){let dx=(p.x-p.ox)/G.stickR,dy=(p.y-p.oy)/G.stickR;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}mx+=dx;mz+=dy}
  return {mx,mz};
}
function updateShop(dt){
  const S=G.shop,cam=G.cam;S.t+=dt;
  G.inp={turn:0,climb:0,fire:false};G.turnVel*=0.9;G.bank=G.turnVel*0.38;G.climbVel=0;G.lockTarget=null;
  // dronet pakenevat kentältä
  if(S.pad)for(const d of G.drones){d.t+=dt;const ax=d.x-S.pad.x,az=d.z-S.pad.z,l=Math.hypot(ax,az)||1;d.h=Math.atan2(ax,az);d.x+=ax/l*30*dt;d.z+=az/l*30*dt;d.y+=14*dt}
  if(S.t>5&&S.phase!=='landing')G.drones=G.drones.filter(d=>!d.leaving);
  if(S.phase==='landing'){
    const f=S.from,p=S.pad,k=smooth(0,1,S.t/2.8),ky=smooth(0.15,1,S.t/2.8);
    cam.x=f.x+(p.x-f.x)*k;cam.z=f.z+(p.z+6-f.z)*k;cam.y=f.y+(p.y+4.5-f.y)*ky;
    cam.yaw=f.yaw+angDiff(Math.PI,f.yaw)*k;cam.pitch=f.pitch+(-0.06-f.pitch)*k;   // käännytään hallia kohti
    G.fade=smooth(2.3,2.8,S.t);
    if(S.t>=2.8)startService();
  }else if(S.phase==='service'){
    G.fade=Math.max(0,1-S.t/0.6);
    Garage.update(dt,garageInput());
  }else if(S.phase==='depart'){
    Garage.spinUp(dt);Garage.update(dt,{mx:0,mz:0});G.fade=Math.min(1,S.t/0.45);
    if(S.t>=0.5){
      Garage.exit();S.ext=false;const p=S.pad;
      cam.x=p.x;cam.z=p.z;cam.y=p.y+4.5;cam.yaw=Math.PI;cam.pitch=-0.04;
      S.phase='takeoff';S.t=0;S.fromY=cam.y;
    }
  }else if(S.phase==='takeoff'){
    const t=S.t;G.fade=Math.max(0,1-t/0.45);
    cam.y=S.fromY+60*smooth(0,1,t/2.6);cam.pitch+=(0-cam.pitch)*Math.min(1,dt*3);
    G.speed=SPEED*G.speedF*smooth(1.4,2.6,t);
    cam.x+=Math.sin(cam.yaw)*G.speed*dt;cam.z+=Math.cos(cam.yaw)*G.speed*dt;
    if(t>=2.6){G.state=S.prev;S.phase='';padLock=true;spawnCd=2.5;G.drones=G.drones.filter(d=>!d.leaving);G.fade=0;invulnT=1.5}
  }else if(S.phase==='tow'){
    if(!S.pad){
      // helikopteri liukuu savuten ja ruutu pimenee
      G.speed=Math.max(0,G.speed-dt*8);cam.x+=Math.sin(cam.yaw)*G.speed*dt;cam.z+=Math.cos(cam.yaw)*G.speed*dt;
      cam.pitch+=(-0.18-cam.pitch)*Math.min(1,dt*2);cam.y=Math.max(terrainH(cam.x,cam.z)+10,cam.y-dt*6);
      if(Math.random()<dt*25)P({type:'smoke',x:cam.x+rand(-3,3),y:cam.y-1,z:cam.z+rand(-3,3),vx:0,vy:4,vz:0,life:1.6,max:1.6,size:2,grow:3,rot:rand(0,TAU),c:[0.2,0.2,0.22]});
      G.fade=smooth(0.6,1.8,S.t);
      if(S.t>=1.9){
        const p=nearestPad(cam.x,cam.z);
        if(!p){G.heli.hp=0.35;G.state=S.prev;S.phase='';G.fade=0;G.drones=G.drones.filter(d=>!d.leaving);invulnT=2;return}
        S.pad={x:p.x,y:p.y,z:p.z,dist:0};G.drones=[];G.parts=[];
        cam.x=p.x;cam.z=p.z;cam.y=p.y+4.5;cam.yaw=Math.PI;cam.pitch=0;G.speed=0;S.loadT=0;G.fadeText='🚛 Hinataan korjaamolle…';
      }
    }else{
      S.loadT+=dt;G.fade=1;World.loadStep(25);
      if((World.pending()<30&&S.loadT>0.8)||S.loadT>4)startService();
    }
  }
  G.agl=cam.y-terrainH(cam.x,cam.z);
}

/* ================= OHJAUS ================= */
const keys={};
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(G.state==='menu'&&(e.code==='Enter'||e.code==='Space'))startGame();
  if(G.state==='shop'&&G.shop.phase==='service'&&!e.repeat&&e.code==='Enter')takeoff();
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;G.pointers.clear()});
hud.addEventListener('pointerdown',e=>{
  if(G.state==='menu'||G.state==='loading')return;
  initAudio();
  if(G.state==='shop'){
    // korjaamossa sormi ohjaa mekaanikkoa missä tahansa ruudulla
    if(G.shop.phase==='service'){
      if(Cockpit.garageHit(e.clientX,e.clientY)==='go')takeoff();
      else{G.pointers.set(e.pointerId,{kind:'stick',ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY});try{hud.setPointerCapture(e.pointerId)}catch(_){}}
    }
    e.preventDefault();return;
  }
  const V=G.view,kind=(e.clientX<V.W*0.32&&e.clientY>V.T)?'stick':'fire';
  G.pointers.set(e.pointerId,{kind,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY});
  try{hud.setPointerCapture(e.pointerId)}catch(_){}
  e.preventDefault();
});
hud.addEventListener('pointermove',e=>{const p=G.pointers.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY}});
const endPtr=e=>{G.pointers.delete(e.pointerId)};
hud.addEventListener('pointerup',endPtr);hud.addEventListener('pointercancel',endPtr);
hud.addEventListener('contextmenu',e=>e.preventDefault());
function readInput(){
  let turn=0,climb=0,fireOn=false;
  if(keys.ArrowLeft)turn-=1;if(keys.ArrowRight)turn+=1;
  if(keys.ArrowUp)climb+=1;if(keys.ArrowDown)climb-=1;
  if(keys.Space)fireOn=true;
  G.stickR=Math.max(50,Math.min(G.view.W,G.view.H)*0.11);
  for(const p of G.pointers.values()){
    if(p.kind==='fire')fireOn=true;
    else if(p.kind==='stick'){let dx=(p.x-p.ox)/G.stickR,dy=(p.y-p.oy)/G.stickR;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}turn+=dx;climb-=dy}
  }
  return {turn:clamp(turn,-1,1),climb:clamp(climb,-1,1),fire:fireOn};
}

/* ================= PÄIVITYS ================= */
function update(dt){
  const cam=G.cam;invulnT-=dt;
  if(G.state==='shop')updateShop(dt);
  else{
    if(G.state==='menu'||G.state==='loading')G.inp={turn:Math.sin(G.time*0.21)*0.3,climb:Math.sin(G.time*0.37)*0.25,fire:false};
    else G.inp=readInput();
    const inp=G.inp,active=G.state==='play'||G.state==='between';
    G.turnVel+=(inp.turn*0.9-G.turnVel)*Math.min(1,dt*3);
    cam.yaw+=G.turnVel*dt;G.bank=G.turnVel*0.38;
    cam.pitch+=(inp.climb*MAX_PITCH-cam.pitch)*Math.min(1,dt*3.5);
    G.climbVel+=(inp.climb*CLIMB-G.climbVel)*Math.min(1,dt*3.5);
    cam.y+=G.climbVel*dt;
    G.speed=SPEED*G.speedF;
    cam.x+=Math.sin(cam.yaw)*G.speed*dt;cam.z+=Math.cos(cam.yaw)*G.speed*dt;
    let ground=terrainH(cam.x,cam.z);
    if(cam.y<ground+10){
      // loiva mäki: helikopteri nousee itsestään; jyrkkä kallio: törmäys
      if(active&&invulnT<=0){const fx=Math.sin(cam.yaw),fz=Math.cos(cam.yaw),ga=terrainH(cam.x+fx*4,cam.z+fz*4);if((ga-ground)/4>1.0)crash('kallio')}
      ground=terrainH(cam.x,cam.z);
      if(G.state!=='shop'&&cam.y<ground+10){cam.y=ground+10;G.climbVel=Math.max(0,G.climbVel)}
    }
    const top=Math.max(MAX_ALT,ground+160);
    if(cam.y>top){cam.y=top;G.climbVel=Math.min(0,G.climbVel)}
    G.agl=cam.y-ground;
    updateDrones(dt);
    G.lockTarget=active&&G.state!=='shop'?findLock():null;
    fireCd-=dt;
    if(inp.fire&&active&&G.state!=='shop'&&fireCd<=0){tryFire();fireCd=0.13}
    if(active&&G.state!=='shop'){consume(dt);checkWarnings(dt);checkPad();if(G.state!=='shop')checkCollisions(dt)}
    if(!active)G.danger=null;
  }
  G.shake=Math.max(0,G.shake-dt*6);G.hitFlash=Math.max(0,G.hitFlash-dt*1.6);
  updateBullets(dt);updateParts(dt);Animals.update(dt);
  G.banner.t-=dt;G.toast.t-=dt;
  if(G.state==='between'){betweenT-=dt;if(betweenT<=0)startLevel(G.level+1)}
  // sään tapahtumat
  while(G.events.length){
    const e=G.events.shift();
    if(e.type==='weather'){G.toast={text:'SÄÄ: '+e.w.name,t:4};speak(e.w.say)}
    if(e.type==='rainbow'){G.toast={text:'Sateenkaari!',t:4};speak('Katso, sateenkaari!',true)}
  }
  if(rainGain)rainGain.gain.value=(G.weather.rain*0.22)*(soundOn?1:0);
  if(rotorGain)rotorGain.gain.value=0.32*(G.shop.ext?0.08+0.92*Garage.GS.rotor:1);
}

/* ================= KÄYNNISTYS ================= */
const startEl=document.getElementById('start'),goBtn=document.getElementById('go');
function startGame(){
  if(G.state!=='menu')return;
  initAudio();startEl.style.display='none';
  G.heli={hp:1,oil:1,fuel:1,ammo:AMMO_MAX};G.speedF=1;warned={};invulnT=0;
  startLevel(1);
  speak('Tervetuloa lentäjä! Ammu '+G.levelTotal+' dronea alas.',true);
}
goBtn.addEventListener('click',startGame);
// testausta varten: ?saa=sade jne.
const q=new URLSearchParams(location.search);if(q.get('saa'))World.setWeather(q.get('saa'));
G.cam.y=terrainH(0,0)+90;

let last=0,perfT=0,perfN=0;
function loop(ts){
  requestAnimationFrame(loop);
  const now=ts/1000,dt=Math.min(0.05,last?now-last:0);last=now;G.time+=dt;
  if(G.state==='loading'){
    const p=World.loadStep(40);G.loadProgress=p;
    goBtn.textContent='Ladataan… '+Math.round(p*100)+' %';
    if(p>=1){G.state='menu';goBtn.disabled=false;goBtn.textContent='Lennä!'}
  }
  // laadunsäätö: jos ruudunpäivitys jää hitaaksi, piirretään pienemmällä tarkkuudella
  if(G.state==='play'&&dt>0){perfT+=dt;perfN++;if(perfT>4){if(perfN/perfT<38)World.lowerQuality();perfT=0;perfN=0}}
  update(dt);
  World.update(dt);
  World.render();
  Cockpit.draw(dt);
}
requestAnimationFrame(loop);
