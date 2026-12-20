const {abs,cos,sin,hypot,min,max,sign}=Math;
const range=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z);

// One wave per spawn, pursuit or lunge. A nearer fleeing neighbour can
// relay the alarm sooner. Relays never extend the original alarm forever.
export function alarm(tank,h){
  for(const f of tank.fish){
    if(f.hunter||f.bitten||f.hidden)continue;
    const at=tank.time+min(.84,range(f,h)/21)+.012*f.id;
    if(!f.signal || at<f.signal.at)f.signal={at,h};
  }
}

export function scatter(tank,hunters){
  const t=tank.time;
  tank.panicLevel=0;
  for(const f of tank.fish){
    if(f.hunter||f.bitten||f.hidden)continue;
    const wave=f.signal;
    if(wave && wave.at<=t){
      f.signal=null;
      f.threat=wave.h;
      f.panic=t+5+f.id*.82;
      f.startled=t;
      if(!(f.burst>t))f.moveUntil=0;
    }
    if(f.cover>t)continue;
    if(!f.flee && f.signal){
      const neighbour=tank.fish.find(b=>b!==f && b.startled>t-.35 &&
        b.startled<t-.06 && b.flee && range(f,b)<3.8*tank.scale);
      if(neighbour)f.signal.at=min(f.signal.at,t+.045);
    }
    let nearest=null,d=Infinity;
    for(const h of hunters){
      if(!h.prey && !h.held)continue;
      const r=range(f,h);
      if(r<d){nearest=h;d=r}
    }
    if(nearest && (f.panic>t || f.born!==undefined || f.cover!==undefined || d<3*tank.scale || nearest.prey===f)){
      f.threat=nearest;
      f.panic=t+5+f.id*.82;
    }
    if(!(f.panic>t))continue;
    f.flee=f.threat;
    f.food=null;
    f.fear=min(1,(f.panic-t)/(5+f.id*.82)*1.6);
    tank.panicLevel=max(tank.panicLevel,f.fear*100);
  }
}

// Keep a heading through each dash, changing it at a wall or a new threat.
// Random decisions occur at manoeuvre boundaries, independent of frame rate.
export function escape(tank,f,width,height,random){
  const t=tank.time,h=f.flee,s=tank.scale;
  const near=range(f,h)<3.1*s;
  const wall=f.runX*f.x>width-.33*s;
  if(!(f.moveUntil>t) || wall || (near && !f.closeCall)){
    const choice=random(), away=sign(f.x-h.x)||f.dir;
    let dir=near||choice<.46?away:choice<.72?-f.dir:f.dir;
    if(wall)dir=-f.runX;
    if(dir*f.x>width-.33*s)dir=-dir;
    f.dir=f.runX=dir;
    f.dive=choice>.72 && f.x>0 && h.x<f.x && f.y<2;
    f.runY=(near?sign(f.y-h.y)||1:random()<.5?1:-1)*(.65+random()*1.9);
    f.runZ=(random()-.5)*2.5;
    f.burst=t+.4+random()*.5;
    f.moveUntil=f.burst+.14+random()*.48;
    f.weave=random()*6.28;
  }
  f.closeCall=near;
  if(f.dive && !wall && f.x<width)return [tank.aspect*3.88-f.x,-1.38-f.y,-2.65-f.z];
  if(abs(f.y)>height*.62)f.runY=-sign(f.y)*1.9;
  return [f.runX*2.15,f.runY+.87*sin(8*t+f.weave),f.runZ-.58*f.z];
}

// Lead the moving prey, then commit to the strike. A last-second dodge
// can make the piranha overshoot before it regains steering.
export function intercept(tank,h){
  const b=h.prey,t=tank.time,d=range(h,b)/tank.scale;
  if(h.flank && b.bitten){
    const offset=(b.tail?.32:-.4)*b.length;
    return [b.x-h.x-offset*cos(b.yaw)*cos(b.pitch),b.y-h.y+offset*sin(b.pitch),b.z-h.z+offset*sin(b.yaw)*cos(b.pitch)];
  }
  if(h.flank){
    const side=h.id%2?1:-1;
    return [b.x-h.x-.65*cos(b.yaw)*b.length,b.y-h.y+side*.65*tank.scale,b.z-h.z+.65*sin(b.yaw)*b.length];
  }
  if(h.lockUntil>t)return h.strike;
  const lead=min(.24,d*.055),step=lead*b.vel;
  const x=b.x-h.x-step*cos(b.yaw)*cos(b.pitch);
  const y=b.y-h.y+step*sin(b.pitch);
  const z=b.z-h.z+step*sin(b.yaw)*cos(b.pitch);
  const aim=[x,y,z];
  const alignment=(-x*cos(h.yaw)+z*sin(h.yaw))*cos(h.pitch)+y*sin(h.pitch);
  if(d<3.6 && alignment>.84*hypot(x,y,z) && !(h.recover>t)){
    h.strike=aim;h.lockUntil=t+.21;h.recover=t+.56;
    alarm(tank,h);
  }
  return aim;
}
