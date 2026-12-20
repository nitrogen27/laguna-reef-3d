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
  // Glancing tail strikes slip more often than a broad flank grip.
  const tail=along<0;
  // Keep at least five reef fish even during three simultaneous hunts.
  const slips=h.restock>now || roll()<(Math.abs(along)>.32?.58:.32);
  Object.assign(b,{bitten:h,grab:now,tail,slips,hideAt:now+(slips?.32:2.65),
    woundAt:along,contact:along,food:null,bleedUntil:now+(slips?3.6:2.65),nextDrop:now});
  Object.assign(h,{prey:null,held:b,vel:.15,basePitch:h.pitch,turn:0,curve:0});
}

export function hunting(tank){
  const now=tank.time;
  for(const f of tank.fish.slice()){
    if(!f.bitten || now<f.hideAt)continue;
    const h=f.bitten;
    h.held=null;h.next=now+.25;h.ready=now+(f.slips?.52:4);
    f.bitten=null;f.eatenPart=0;
    if(f.slips){
      Object.assign(f,{safe:now+2.6,panic:now+1.55,threat:h,burst:now+.48,vel:4*tank.scale});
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
    if(!f.hunter && !f.bitten && !(f.cover && f.cover+2>now) && f.z< -1.94 && f.x>tank.aspect*(tank.aspect<.84?3.2:2.7) && f.y<.1 && f.y> -3.7){
      f.safe=max(f.safe||0,now+1.2);
      f.panic=0;f.flee=null;f.cover=now+.65;
    }
  }
  for(const h of hunters){
    if(h.held)continue;
    if(h.prey && (h.prey.safe>now || now>h.deadline)){
      h.prey=null;h.ready=now+.22;
    }
    if(!h.prey && now>=h.ready){
      const available=tank.fish.filter(f=>!f.hunter&&!f.bitten&&!(f.safe>now)&&
        !hunters.some(other=>other.prey===f));
      h.prey=available.sort((a,b)=>distance(a,h)-distance(b,h))[0]||null;
      h.deadline=now+5;
    }
    const b=h.prey;
    if(!b)continue;
    for(const f of tank.fish){
      if(f.hunter||f.bitten||f.cover>now)continue;
      if(distance(h,f)<tank.scale*(b===f?5:3.1) &&
        (!f.flee || distance(h,f)<=distance(f.flee,f))){
        if(!f.flee)f.burst=now+.33;
        f.flee=f.threat=h;f.panic=now+.78;f.food=null;
      }
    }
    bite(h,b,now,tank.roll||Math.random);
  }
}

// Lock the contact point to the moving jaw. Advance the cut in four pulls.
export function struggle(f,now,dt){
  const h=f.bitten,t=now-f.grab;
  const beat=max(0,(t-.52)/.53);
  const pull=min(1,(Math.floor(beat)+min(1,(beat%1)*3.7))/4);
  const power=1-.78*pull;
  const end=f.tail?.44:-.56;
  const edge=f.tail?-.54:.42;
  const initial=f.contact+(edge-f.contact)*min(1,t*5);
  const drawIn=min(1,max(0,(t-.32)*6));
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
  f.eatenPart=f.slips?0:min(1,max(0,(f.tail?.56+f.woundAt:.44-f.woundAt))*drawIn);
}
