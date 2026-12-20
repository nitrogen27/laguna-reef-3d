const {abs,max,hypot,cos,sin}=Math;
const range=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z);

// Corners are screen-relative, so a change of orientation keeps the refuge.
export function shelter(tank,f,hunters){
  const t=tank.time;
  if(f.hunter||f.bitten)return;
  if(f.hidden){
    hunters=hunters.filter(h=>!h.held && h.ready<=t);
    if(!hunters.length){
      f.fear=max(0,1-(t-f.settled)*1.6);
      f.food=null;return;
    }
  }
  const h=hunters.reduce((a,b)=>range(a,f)<range(b,f)?a:b);
  const d=range(f,h)/tank.scale;
  if(f.hidden){
    const facing=(-(f.x-h.x)*cos(h.yaw)+(f.z-h.z)*sin(h.yaw))*cos(h.pitch)+(f.y-h.y)*sin(h.pitch);
    if(d<1.98 || (d<3.45 && facing>.52*d*tank.scale)){
      Object.assign(f,{hidden:false,cover:0,threat:h,panic:t+7,flee:h,burst:t+.68,
        moveUntil:0,closeCall:false,exposed:t+3,safe:max(f.safe||0,t+.21)});
      return;
    }
    f.flee=null;f.food=null;f.signal=null;f.panic=0;
    f.fear=max(0,1-(t-f.settled)*1.6);
    return;
  }
  if(!f.flee || t<1.25 || f.exposed>t || d<3.65 || f.cover>t)return;
  const half=5*(1-f.z/16);
  if(abs(f.y)<half*.59 || abs(f.x)<half*tank.aspect*.61)return;
  if(tank.fish.some(b=>b.hidden && b.x*f.x>0 && b.y*f.y>0))return;
  Object.assign(f,{hidden:true,settled:t,panic:0,flee:null,food:null,signal:null,fear:1,
    anchorX:f.x/tank.aspect,anchorY:f.y});
}

export function settle(f,tank,dt){
  const k=1-Math.exp(-7*dt);
  f.vel*=1-k;f.turn*=1-k;f.bank*=1-k;f.curve*=1-k;
  f.pitch*=1-k;f.thrust+=(.13-f.thrust)*k;
  f.phase+=dt*(2.5+f.vel*2);
  f.x+=(f.anchorX*tank.aspect-f.x)*k;
  f.y+=(f.anchorY+.027*sin(2*tank.time+f.id)-f.y)*k;
}

// Search the perimeter only when there is no visible prey left.
export function patrol(h,tank){
  const i=h.corner??h.id%4;
  const x=(i===0||i===3?-1:1)*3.9*tank.aspect,y=i<2?3.5:-3.5;
  if(hypot(h.x-x,h.y-y)<max(1.45,tank.aspect*.9))h.corner=(i+1)%4;
  return [x-h.x,y-h.y,-h.z];
}
