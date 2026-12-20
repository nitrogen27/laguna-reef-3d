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
    cooldown:0,food:null,prey:null,ready:tank.time+1.6,born:tank.time};
  tank.mount(h);
  tank.fish.push(h);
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
  Object.assign(f,{born:tank.time,safe:tank.time+6,bitten:null,food:null,
    turn:0,curve:0,pitch:0,bank:0,vel:.5,next:tank.time+1.6,targetY:f.lane,targetZ:0});
  f.mesh.visible=true;
  tank.fish.push(f);
}

export function hunting(tank){
  const now=tank.time;
  for(const f of tank.fish.slice()){
    if(f.bitten && now>=f.hideAt){
      tank.fish.splice(tank.fish.indexOf(f),1);
      f.mesh.visible=false;
      tank.absent.push(f);
    }
  }
  for(const f of tank.absent.slice())if(now>=f.hideAt+RETURN_DELAY){
    tank.absent.splice(tank.absent.indexOf(f),1);
    returnFish(tank,f);
  }
  const hunters=tank.fish.filter(f=>f.hunter);
  for(const f of tank.fish){
    f.flee=null;
    if(f.born!==undefined)f.length=f.size*tank.scale*approach((now-f.born)/.8);
    if(f.bitten)f.length=f.size*tank.scale*approach((f.hideAt-now)/.34);
  }
  for(const h of hunters){
    if(h.prey && (h.prey.bitten || now>h.deadline)){
      h.prey=null;h.ready=now+1;
    }
    if(!h.prey && now>=h.ready){
      const available=tank.fish.filter(f=>!f.hunter&&!f.bitten&&!(f.safe>now)&&
        !hunters.some(other=>other.prey===f));
      h.prey=available.sort((a,b)=>distance(a,h)-distance(b,h))[0]||null;
      h.deadline=now+10;
    }
    const b=h.prey;
    if(!b)continue;
    for(const f of tank.fish){
      if(f.hunter||f.bitten)continue;
      if(distance(h,f)<tank.scale*(b===f?3.7:2.55) &&
        (!f.flee || distance(h,f)<distance(f.flee,f)))f.flee=h;
    }
    const dx=b.x-h.x,dy=b.y-h.y,dz=b.z-h.z;
    const forward=(-cos(h.yaw)*dx+sin(h.yaw)*dz)*cos(h.pitch)+sin(h.pitch)*dy;
    const d=hypot(dx,dy,dz);
    // Only bite in front of the mouth and within reach of the near flank.
    if(forward>.79*d && d<.48*h.length+.61*b.length && Math.abs(dz)<.62*h.length){
      b.bitten=h;b.hideAt=now+.34;b.food=null;
      h.prey=null;h.ready=now+17;h.vel=.57;h.next=now+.5;
      tank.ripples.push({x:b.x,y:b.y,age:0});
    }
  }
}

export function driftToMouth(f,dt){
  const p=f.bitten,k=1-Math.exp(-dt*12);
  f.x+=(p.x-.43*p.length*cos(p.yaw)*cos(p.pitch)-f.x)*k;
  f.y+=(p.y+.43*p.length*sin(p.pitch)-f.y)*k;
  f.z+=(p.z+.43*p.length*sin(p.yaw)*cos(p.pitch)-f.z)*k;
}
