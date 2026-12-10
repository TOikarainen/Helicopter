// Pelin yhteinen tila ja apufunktiot. Pelin koordinaatit: x oikealle, z eteenpäin, y ylös (metreinä).
export const SPEED=22;          // lentonopeus eteenpäin, m/s
export const TAU=Math.PI*2;
export const AMMO_MAX=900;      // ammuksia täynnä

export const G={
  cam:{x:0,y:90,z:0,yaw:0,pitch:0},
  bank:0,turnVel:0,climbVel:0,shake:0,time:0,
  drones:[],bullets:[],parts:[],
  level:1,levelTotal:0,levelKilled:0,score:0,
  state:'loading',              // loading | menu | play | between
  banner:{text:'',sub:'',t:0},
  toast:{text:'',t:0},
  lockTarget:null,
  inp:{turn:0,climb:0,fire:false},
  weather:null,weatherName:'',rainbow:0,events:[],
  view:{W:1,H:1,D:1,T:1,cx:0,cy:0,F:1,DPR:1},
  pointers:new Map(),stickR:60,
  loadProgress:0,
  // huolto: kunto, öljy ja polttoaine 0..1, ammukset kappaleina
  heli:{hp:1,oil:1,fuel:1,ammo:AMMO_MAX},
  shop:{phase:'',t:0,prev:'play',pad:null,ext:false},   // korjaamo: landing | service | depart | takeoff | tow
  pad:null,                     // lähin helikopterikenttä {x,y,z,dist}
  need:false,warnText:'',padHint:'',hitFlash:0,
  danger:null,                  // este edessä: 'puu' | 'kallio' | 'talo' | 'kivi' | 'halli'
  fade:0,fadeText:'',           // ruudun pimennys siirtymissä
  extCam:null,                  // korjaamossa kamera on ulkona: {px,py,pz,tx,ty,tz} three.js-koordinaateissa
  speed:SPEED,speedF:1,
};

export const rand=(a,b)=>a+Math.random()*(b-a);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const pick=a=>a[Math.floor(Math.random()*a.length)];
export function angDiff(a,b){let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d}

// kameran avaruus: käännös (yaw) ja nokan kallistus (pitch, + = nokka ylös)
export function toCam(x,y,z){
  const c=G.cam,dx=x-c.x,dy=y-c.y,dz=z-c.z,co=Math.cos(c.yaw),si=Math.sin(c.yaw);
  const rz=dx*si+dz*co,cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
  return {x:dx*co-dz*si,y:dy*cp-rz*sp,z:dy*sp+rz*cp};
}
export function toWorld(gx,gy,gz){
  const c=G.cam,cp=Math.cos(c.pitch),sp=Math.sin(c.pitch),y=gy*cp+gz*sp,z=-gy*sp+gz*cp;
  const co=Math.cos(c.yaw),si=Math.sin(c.yaw);
  return {x:c.x+gx*co+z*si,y:c.y+y,z:c.z-gx*si+z*co};
}
// vain käännös: tutkaa varten
export function flatCam(x,z){const c=G.cam,dx=x-c.x,dz=z-c.z,co=Math.cos(c.yaw),si=Math.sin(c.yaw);return {x:dx*co-dz*si,z:dx*si+dz*co}}
// näytön koordinaatit (kallistus mukana)
export function screenOf(v){
  const V=G.view,k=V.F/v.z,x=v.x*k,y=-v.y*k,c=Math.cos(-G.bank),s=Math.sin(-G.bank);
  return {x:V.cx+x*c-y*s,y:V.cy+x*s+y*c,k};
}
