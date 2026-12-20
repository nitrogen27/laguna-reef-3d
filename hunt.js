import {mark} from './contact.js';
import {shelter} from './refuge.js';
import {alarm,scatter} from './panic.js';
// Timers are measured in simulation seconds, so pause also freezes the hunt.
export const RETURN_DELAY=12, MAX_HUNTERS=3;
const {sin,cos,hypot,min,max,PI}=Math;
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const approach=t=>min(1,max(.08,t));

export function spawn(tank,u,v){
  const n=tank.fish.filter(f=>f.hunter).length;
  if(n>=MAX_HUNTERS)return false;
  const dir=u>.5?-1:1;
  const h={hunter:true,type:8,id:8+n,x:(u-.5)*10*tank.aspect,y:(.5-v)*10,z:0,
    dir,yaw:dir>0?PI:0,pitch:0,turn:0,curve:0,bank:0,vel:.5,speed:.86,
    size:2.28,length:.2*tank.scale,phase:0,thrust:.7,cadence:1,
    drift:2.2*n,targetY:.5,lane:.31+n*.19,targetZ:0,next:tank.time+3,
    cooldown:0,food:null,prey:null,ready:tank.time+.82,born:tank.time};
  tank.mount(h);
  tank.fish.push(h);
  alarm(tank,h);
  tank.ripples.push({x:h.x,y:h.y,age:0});
  tank.update(0);
  return true;
}

function returnFish(tank,f){
  // Choose an open entry near a side, away from the current hunters.
  let score=-Infinity;
  for(const dir of [-1,1])for(let row=-3;row<=3;row++){
    const point={x:-dir*tank.aspect*4.3,y:row*1.15,z:-.85};
    const room=min(...tank.fish.map(b=>distance(point,b)/(b.hunter?1.7:1)));
    if(room<=score)continue;
    score=room;
    Object.assign(f,point,{dir,yaw:dir>0?PI:0});
  }
  Object.assign(f,{born:tank.time,wounds:[],dirtySkin:true,injury:0,hidden:false,signal:null,panic:0,safe:tank.time+6,bitten:null,food:null,
    turn:0,curve:0,pitch:0,bank:0,vel:.5,next:tank.time+1.6,targetY:f.lane,targetZ:0});
  f.mesh.visible=true;
  tank.fish.push(f);
}

// Axis points from tail to snout. Use the same pitch and yaw as pose().
function axis(f){
  return {x:-cos(f.yaw)*cos(f.pitch),y:sin(f.pitch),z:sin(f.yaw)*cos(f.pitch)};
}
export function wound(f){
  const a=axis(f),d=f.length*f.woundAt;
  return {x:f.x+a.x*d,y:f.y+a.y*d,z:f.z+a.z*d};
}
function bite(h,b,now,roll){
  const a=axis(h),v=axis(b);
  const x=h.x+.44*h.length*a.x-b.x,y=h.y+.44*h.length*a.y-b.y,z=h.z+.44*h.length*a.z-b.z;
  const along=max(-.46,min(.36,(x*v.x+y*v.y+z*v.z)/b.length));
  const d=along*b.length;
  if(hypot(x-v.x*d,y-v.y*d,z-v.z*d)>.19*b.length+.045*h.length)return;
  const tail=along<0;
  const depth=1-hypot(x-v.x*d,y-v.y*d,z-v.z*d)/(.19*b.length+.045*h.length);
  const alignment=Math.abs(v.x*a.x+v.y*a.y+v.z*a.z);
  const strength=.9*roll()+.21*depth+.10*(1-alignment)+.055*min(1,h.vel/6)
    -.23*Math.abs(along)+.1*(h.size/b.size-1);
  // A hunter with an outstanding catch can nip but cannot remove a second fish.
  const grip=h.restock>now ? .08 : strength;
  mark(b,along,y-v.y*d>0?1:-1,now);
  Object.assign(b,{bitten:h,grab:now,tail,grip,tug:0,progress:0,assists:0,stamina:1,
    injury:min(.42,(b.injury||0)+(along<-.25?.19:.09)),
    woundAt:along,contact:along,food:null,bleedUntil:now+3.6,nextDrop:now});
  Object.assign(h,{prey:null,held:b,vel:.15,basePitch:h.pitch,turn:0,curve:0});
}

// Evaluate escape on every tail beat, before advancing any feeding pull.
function contest(f,t,dt){
  const h=f.bitten,age=t-f.grab;
  const effort=f.stamina*(.5+.5*sin(age*23+f.id));
  f.stamina=max(.12,f.stamina-dt*(.3+.24*effort));
  f.grip+=dt*(.09-.36*effort-.08*f.size/h.size);
  f.tug=effort;
  if(age<.24)return false;
  const leverage=.31+.23*effort+.09*f.size/h.size-.12*f.injury;
  if(h.restock>t || (f.progress<.16 && f.grip<leverage)){
    f.slips=true;return true;
  }
  const rate=min(.52,max(.33,.385+.065*f.grip+.045*f.assists-.05*effort));
  if(age>.36)f.progress=min(1,f.progress+dt*rate);
  f.slips=false;
  return f.progress>=1;
}

export function hunting(tank,dt){
  const now=tank.time;
  for(const f of tank.fish.slice()){
    if(!f.bitten || !contest(f,now,dt))continue;
    f.hideAt=now;
    const h=f.bitten;
    h.held=null;h.soloUntil=now+2;h.next=now+.25;h.ready=now+(f.slips?.52:4);
    f.bitten=null;f.eatenPart=0;
    if(f.slips){
      Object.assign(f,{woundAt:f.contact,exposed:now+1.5,safe:now+2.6,panic:now+5.5,threat:h,burst:now+.48,vel:4*tank.scale});
    }else{
      tank.fish.splice(tank.fish.indexOf(f),1);
      f.mesh.visible=false;
      tank.absent.push(f);
      h.restock=now+RETURN_DELAY;
    }
  }
  for(const f of tank.absent.slice())if(now>=f.hideAt+RETURN_DELAY){
    tank.absent.splice(tank.absent.indexOf(f),1);
    returnFish(tank,f);
  }
  const hunters=tank.fish.filter(f=>f.hunter);
  for(const f of tank.fish){
    f.flee=f.panic>now?f.threat:null;
    if(f.born!==undefined)f.length=f.size*tank.scale*approach((now-f.born)/.8);
    shelter(tank,f,hunters);
    if(!f.hidden && !f.hunter && !f.bitten && !(f.cover && f.cover+2>now) && f.z< -1.94 && f.x>tank.aspect*(tank.aspect<.84?3.2:2.7) && f.y<.1 && f.y> -3.7){
      f.safe=max(f.safe||0,now+1.2);
      f.panic=0;f.flee=null;f.cover=now+.65;
    }
  }
  // Only one helper per fish. A helper can take over if it reaches prey first.
  for(const h of hunters){
    if(h.held)continue;
    if(h.prey && (h.prey.hidden || h.prey.safe>now || now>h.deadline ||
        (h.flank && !hunters.some(a=>a!==h && !a.flank && (a.held===h.prey || a.prey===h.prey))))){
      h.prey=null;h.flank=false;h.ready=now+.22;h.lockUntil=0;
    }
    h.search=false;
    if(!h.prey && now>=h.ready){
      const team=hunters.find(a=>a!==h && !a.flank && (a.held||a.prey) &&
        !(a.held||a.prey).hidden && !((a.held||a.prey).safe>now) &&
        !hunters.some(c=>c.flank && c.prey===(a.held||a.prey)) &&
        distance(h,a.held||a.prey)<tank.scale*9);
      const available=tank.fish.filter(f=>!f.hunter&&!f.hidden&&!f.bitten&&!(f.safe>now)&&
        !hunters.some(other=>other.prey===f));
      h.flank=Boolean(team && (team.held || !(h.soloUntil>now) || !available.length));
      h.prey=h.flank?(team.held||team.prey):
        available.sort((a,b)=>distance(a,h)-distance(b,h))[0]||null;
      h.search=!h.prey && tank.fish.some(f=>f.hidden);
      h.deadline=now+3.9;
      h.lockUntil=0;
      if(h.prey)alarm(tank,h);
    }
    const b=h.prey;
    if(!b)continue;
    if(b.bitten){
      const a=axis(h),v=axis(b),offset=(b.tail?.32:-.4)*b.length;
      const gap=hypot(...['x','y','z'].map(k=>h[k]+a[k]*.44*h.length-b[k]-v[k]*offset));
      if(gap<.33*b.length && !(h.snap>now) && b.eatenPart<.52){
        h.snap=now+.38;h.soloUntil=now+4;
        b.assists++;b.grip+=.19;b.stamina*=.65;
        mark(b,offset/b.length,h.y>b.y?1:-1,now);
        h.prey=null;h.flank=false;h.ready=now+.7;
      }
    }else{
      bite(h,b,now,tank.roll||Math.random);
      if(h.held){
        h.flank=false;
        for(const other of hunters)if(other.prey===b)other.flank=true;
      }
    }
  }
  for(const h of hunters){
    const target=h.held||h.prey;
    let open=0;
    if(h.held)open=.12+.51*max(0,sin(h.held.progress*8*PI-1.6));
    else if(h.snap>now)open=.45*max(0,(h.snap-now)/.38);
    else if(target)open=min(1,max(0,2.4-distance(h,target)/tank.scale));
    h.jaw=(h.jaw||0)+(open-(h.jaw||0))*(1-Math.exp(-dt*(open>.2?18:32)));
    if(h.jaw<.003)h.jaw=0;
  }
  scatter(tank,hunters);
}

// Lock the contact point to the moving jaw. Advance the cut in four pulls.
export function struggle(f,now,dt){
  const h=f.bitten,t=now-f.grab;
  const beat=f.progress*4;
  const pull=min(1,(Math.floor(beat)+min(1,(beat%1)*3.7))/4);
  const power=(1-.78*pull)*(.64+.6*f.tug);
  h.yaw+=dt*.78*sin(22*t)*power;
  h.x+=dt*.25*sin(23*t)*power;
  h.y+=dt*.32*cos(19*t)*power;
  const end=f.tail?.44:-.56;
  const edge=f.tail?-.54:.42;
  const initial=f.contact+(edge-f.contact)*min(1,t*5);
  const drawIn=min(1,max(0,(f.progress-.16)*14));
  const grip=initial+(f.contact-initial)*drawIn;
  f.woundAt=grip+(end-grip)*pull;
  const k=1-Math.exp(-dt*15);
  const yaw=h.yaw+(f.tail?0:PI)+.29*sin(18*t)*power;
  f.yaw+=Math.atan2(sin(yaw-f.yaw),cos(yaw-f.yaw))*k;
  f.pitch+=((f.tail?1:-1)*h.pitch+.42*sin(t*24)*power-f.pitch)*k;
  f.bank=.46*sin(28*t)*power;f.curve=.75*cos(22*t)*power;
  f.phase+=dt*31;f.thrust=1.6*power;
  const a=axis(h),v=axis(f);
  for(const key of ['x','y','z']){
    const goal=h[key]+a[key]*.425*h.length-v[key]*f.length*f.woundAt;
    f[key]+=(goal-f[key])*min(1,.32+14*t);
  }
  f.eatenPart=min(1,max(0,(f.tail?.56+f.woundAt:.44-f.woundAt))*drawIn);
}
