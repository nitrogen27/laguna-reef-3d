// The camera never rotates. Work in a plane at z=0 with 10 units of height.
// Equal screen distances then mean equal clearances at any depth and DPR.
import {pose} from './anatomy.js';
const {sin,cos,abs,min,max}=Math;
const axes=8, up=4, down=12;
const nx=Array.from({length:axes*2},(_,i)=>cos(i*Math.PI/axes));
const ny=Array.from({length:axes*2},(_,i)=>sin(i*Math.PI/axes));
const saturate=x=>min(1,max(0,x));
const smooth=x=>saturate(x)**2*(3-2*saturate(x));

// Visible upper and lower edges in percent of body length, from the alpha
// channel of the eight skins. Nine stations match every eighth rig tangent.
// Geometry alone would include the large transparent rectangles around fins.
const profiles=[
  [[11,-14],[26,-21],[29,-33],[30,-33],[29,-30],[27,-27],[20,-25],[13,-14],[14,-16]],
  [[ 0,-18],[22,-20],[29,-24],[30,-28],[30,-28],[27,-29],[18,-29],[15,-14],[11,-15]],
  [[ 3, -5],[22,-14],[33,-25],[39,-35],[44,-36],[47,-26],[49,-27],[50,-27],[ 9,-17]],
  [[ 3, -1],[12, -6],[26,-13],[33,-17],[35,-19],[35,-22],[35,-22],[33,-22],[10,-12]],
  [[ 2,-12],[12,-17],[18,-19],[21,-20],[22,-20],[22,-20],[21,-20],[15,-19],[15, -9]],
  [[ 3, -9],[ 8,-12],[15,-15],[19,-19],[17,-19],[13,-13],[13,-13],[ 9,-12],[10,-12]],
  [[ 4,-12],[15,-15],[19,-17],[20,-18],[20,-19],[18,-19],[12,-15],[11,-11],[12,-12]],
  [[ 7, -7],[14,-13],[19,-17],[19,-18],[19,-18],[22,-17],[21,-18],[17,-15],[17,-14]],
  [[8,-13],[17,-19],[21,-25],[23,-26],[28,-33],[34,-33],[23,-23],[14,-15],[21,-22]]
];
const radius=[.016,.079,.102,.107,.099,.085,.054,.03,.03];

function project(f,cameraZ){
  const k=cameraZ/(cameraZ-f.z),x=k*f.x,y=k*f.y;
  const p=f.screen??={edge:new Float32Array(2*axes)};
  p.x=x;p.y=y;p.k=k;p.length=k*f.length;
  const matrix=f.mesh.matrix.elements,rig=f.rig,edge=p.edge;
  edge.fill(0);
  function point(u,v,w){
    const z=matrix[2]*u+matrix[6]*v+matrix[10]*w;
    const scale=cameraZ/(cameraZ-f.z-z);
    const dx=(f.x+matrix[0]*u+matrix[4]*v+matrix[8]*w)*scale-x;
    const dy=(f.y+matrix[1]*u+matrix[5]*v+matrix[9]*w)*scale-y;
    for(let i=0;i<axes;i++){
      const d=nx[i]*dx+ny[i]*dy;
      edge[i]=max(edge[i],d);edge[i+axes]=max(edge[i+axes],-d);
    }
  }
  for(let n=0;n<9;n++){
    const j=n*32,top=profiles[f.type][n][0]*.01,base=profiles[f.type][n][1]*.01;
    const x=rig[j],z=rig[j+1],r=radius[n];
    point(x,top,z);point(x,base,z);
    for(let side=-1;side<=1;side+=2){
      const u=x-side*r*rig[j+3],w=z+side*r*rig[j+2];
      point(u,top*.6,w);point(u,base*.6,w);
      // The paired pectoral fins can extend past the flank in a turn.
      if(n===3||n===4)point(x-side*.225*rig[j+3],0,z+side*.225*rig[j+2]);
    }
  }
}

// Plan a pass before the silhouettes touch. Both fish receive opposite
// corrections based on the same snapshot, including during feeding.
export function planPasses(fish,cameraZ){
  for(const f of fish){
    const p=f.screen, horizontal=f.vel*cos(f.pitch),vz=horizontal*sin(f.yaw);
    p.vx=p.k*(-horizontal*cos(f.yaw)+p.x*vz/cameraZ);
    p.vy=p.k*(f.vel*sin(f.pitch)+p.y*vz/cameraZ);
    f.lift=0;f.brake=0;
  }
  for(let i=0;i<fish.length;i++)for(let j=i+1;j<fish.length;j++){
    const a=fish[i],b=fish[j],p=a.screen,q=b.screen;
    if(a.bitten || b.bitten || a.prey===b || b.prey===a)continue;
    const dx=p.x-q.x,dy=p.y-q.y,L=(p.length+q.length)*.5;
    if(abs(dx)>2.35*L||abs(dy)>1.35*L)continue;
    const sign=abs(dy)>.045*L?Math.sign(dy):(a.lane<b.lane?1:-1);
    const height=sign>0?p.edge[down]+q.edge[up]:p.edge[up]+q.edge[down];
    const closing=(dx>0?q.vx-p.vx:p.vx-q.vx);
    const ahead=abs(dx)-min(1.17*L,max(0,closing)*1.6);
    const predicted=abs(dy)+min(0,(p.vy-q.vy)*sign*.78);
    const risk=smooth((1.28-ahead/L)/.83)*smooth((height+.29*L-predicted)/(.55*L));
    if(!risk)continue;
    const force=sign*risk;
    a.lift+=force;b.lift-=force;
    const brake=risk*smooth((1.5-abs(dx)/L)/.8)*saturate(closing+.18);
    a.brake=max(a.brake,brake);b.brake=max(b.brake,brake);
  }
}

// A short position solve covers tight turns, changes of aspect and crowds.
// Find the smallest correction along a separating axis of the two projected
// convex envelopes. Recheck neighbours after each pass through the school.
function separate(p,q){
  const dx=p.x-q.x,dy=p.y-q.y,L=(p.length+q.length)*.5;
  if(abs(dx)>1.55*L || abs(dy)>1.55*L)return 0;
  let best=Infinity,axis=0,penetration=0;
  for(let i=0;i<2*axes;i++){
    const gap=dx*nx[i]+dy*ny[i]-p.edge[i^axes]-q.edge[i];
    const depth=.068*L-gap;
    if(depth<=0)return 0;
    const score=depth*(1+.32*abs(nx[i]));
    if(score<best){best=score;axis=i;penetration=depth}
  }
  const x=.5*penetration*nx[axis],y=.5*penetration*ny[axis];
  p.x+=x;p.y+=y;q.x-=x;q.y-=y;
  return penetration;
}

export function placeSchool(fish,time,aspect,cameraZ){
  for(const f of fish){
    pose(f,time);f.mesh.updateMatrix();
    project(f,cameraZ);
  }
  const width=aspect*5;
  for(let iteration=0;iteration<14;iteration++){
    let correction=0;
    for(let i=0;i<fish.length;i++){
      const p=fish[i].screen;
      const a=fish[i];
      if(a.bitten)continue;
      for(let j=i+1;j<fish.length;j++){
        const b=fish[j];
        if(b.bitten || a.prey===b || b.prey===a)continue;
        correction=max(correction,separate(p,b.screen));
      }
    }
    for(const f of fish){
      if(f.bitten)continue;
      const p=f.screen,e=p.edge;
      const x=max(-width+min(width*.7,e[8]),min(width-min(width*.7,e[0]),p.x));
      const y=max(-4.94+e[down],min(4.94-e[up],p.y));
      correction=max(correction,abs(p.x-x),abs(p.y-y));
      p.x=x;p.y=y;
    }
    if(correction<.0004)break;
  }
  for(const f of fish){
    f.x=f.screen.x/f.screen.k;f.y=f.screen.y/f.screen.k;
    f.mesh.position.set(f.x,f.y,f.z);
  }
}
