import {settle,patrol} from './refuge.js';
import {escape,intercept} from './panic.js';
import {disperse} from './plume.js';
import {spawn,hunting,struggle} from './hunt.js';
import {species} from './species.js';
import {planPasses,placeSchool} from './passing.js';
const {sin,cos,PI,abs,min,max,hypot,atan2,exp}=Math;
export const CAMERA_Z=16;
export const clamp=(n,lo,hi)=>min(hi,max(lo,n));
export const halfH=z=>5*(1-z/CAMERA_Z);
const wrap=a=>atan2(sin(a),cos(a));
const follow=(a,b,k,dt)=>a+(b-a)*(1-exp(-k*dt));
let seed=314159;
export function random(){
  seed=Math.imul(seed,1664525)+1013904223>>>0;
  return seed/4294967296;
}
// At 16:9 the starting pose projects back to the original landmarks.
const depths=[.25,.78,.62,.34,.44,-.38,.08,-2.16];
const lanes=[.25,.703,.44,.33,.52,.20,.16,.38];
const speeds=[.63,.54,.52,.53,.69,.78,.66,.57];
const initial=species.slice(0,8).map((s,i)=>{
  const [x,y,d,a]=s.origin;
  const z=depths[i],L=s.length-s.body[0][0],ds=s.body[0][0]+L*28/64;
  return [i,(x+d*Math.cos(a)*ds)/1536,(y+d*Math.sin(a)*ds)/864,z,-d,L*2*halfH(z)/864,speeds[i],lanes[i]];
});
const portrait=[
  [.24,.129],[.29,.741],[.63,.472],[.70,.291],
  [.24,.558],[.74,.178],[.26,.352],[.658,.652]
];
export function windowWidth(aspect){return clamp(aspect/1.54,.414,1)}
export class Aquarium {
  constructor(){
    this.aspect=1;
    this.fish=initial.map(([type,u,v,z,dir,size,speed,lane],id)=>({
      id,type,u,v,x:0,y:0,z,dir,size,speed,lane,
      yaw:(dir===1?PI:0), pitch:-dir*species[type].origin[3],
      bank:0,turn:0,curve:0,vel:speed*.81,phase:random()*2*PI,thrust:.74,
      drift:random()*2*PI, cadence:1.04+random()*.2, next:0,targetZ:type===7?-1.28:(random()-.5)*2,
      targetY:lane, food:null,cooldown:0, retreat:0
    }));
    this.panicLevel=0;this.dye=[];this.absent=[];this.food=[]; this.ripples=[]; this.time=0;
  }
  resize(aspect,first=false) {
    const old=this.aspect; this.aspect=aspect;
    this.scale=clamp(.175+.785*aspect,.643,1);
    const mobile=aspect<1.17;
    for(const f of this.fish){
      f.length=f.size*this.scale;
      if(first) {
        const [u,v]=mobile?portrait[f.id]:[.5+(f.u-.5)/windowWidth(aspect),f.v];
        if(mobile && f.type===7)f.z=-.42;
        f.x=(u*2-1)*halfH(f.z)*aspect;
        f.y=(1-v*2)*halfH(f.z);
        f.targetY=f.type===7 ? (mobile ? .59 : .215) : v; f.next=f.type===7 ? 5.4 : 1.5+random()*3.25;
      } else f.x*=aspect/old;
    }
    for(const p of [...this.dye,...this.food,...this.ripples])p.x*=aspect/old;
  }
  addPiranha(u,v){return spawn(this,u,v)}
  feed(u,v) {
    const x=(clamp(u,.08,.92)*2-1)*this.aspect*5, y=(1-clamp(v,.08,.85)*2)*5;
    this.ripples.push({x,y,age:0});
    if(this.ripples.length>5)this.ripples.shift();
    // Two feeding spots, one pursuer each. A new tap must not recruit
    // the whole aquarium to an already crowded location.
    const spread=min(.7*this.scale,1.35*this.aspect);
    const center=clamp(x,-this.aspect*4.4+spread,this.aspect*4.4-spread);
    const group=this.fish.filter(f=>!f.hunter&&!f.bitten&&!f.hidden).sort((a,b)=>
      hypot(x-a.x,y-a.y,a.z*.7)-hypot(x-b.x,y-b.y,b.z*.7)).slice(0,2);
    group.sort((a,b)=>a.x-b.x);
    for(const f of this.fish)f.food=null;
    for(let i=0;i<11;i++){
      const side=i%2;
      const p={x:center+(side?1:-1)*spread+(random()-.5)*.51*this.scale,y:y+(random()-.5)*.47,
        z:(random()-.5)*1.1,rate:.16+random()*.21,age:0,
        wobble:random()*2*PI, size:(.049+random()*.029)*this.scale, eaten:false};
      this.food.push(p);
      if(group[i])group[i].food=p;
    }
    while(this.food.length>32)this.food.shift().eaten=true;
  }
  step(dt) {
    this.time+=dt;
    const time=this.time,aspect=this.aspect, narrow=aspect<.84;
    for(const r of this.ripples)r.age+=dt;
    this.ripples=this.ripples.filter(r=>r.age<.84);
    for(const p of this.food){
      p.age+=dt; p.x+=dt*.118*sin(p.wobble+time*2.35);
      p.y-=dt*p.rate;
      if(p.y< -4.25 || p.age>10) p.eaten=true;
    }
    this.food=this.food.filter(p=>!p.eaten);
    if(this.fish.some(f=>f.hunter)){
      hunting(this,dt);
      if(this.fish.some(f=>!f.screen || f.born===time))placeSchool(this.fish,time,this.aspect,CAMERA_Z);
    }
    planPasses(this.fish,CAMERA_Z);
    for(const f of this.fish) {
      if(f.bitten)continue;
      if(f.hidden){settle(f,this,dt);continue}
      if(f.held){
        const t=time-f.held.grab;
        f.pitch=f.basePitch+.09*sin(t*12);
        f.phase+=dt*15;f.thrust=.85;f.bank=.08*sin(t*19);
        continue;
      }
      f.cooldown-=dt;
      const t=time+f.drift;
      const H=halfH(f.z), W=H*aspect;
      const margin=min(W*.36,.54*f.length+.24);
      const boundary=W-margin;
      const mouthX=f.x-cos(f.yaw)*f.length*.43, mouthY=f.y+sin(f.pitch)*f.length*.43;
      const mouthZ=f.z+sin(f.yaw)*f.length*.43;
      if(f.food?.eaten) f.food=null;
      if(!f.hunter && !f.flee && this.food.length && f.cooldown<0){
        let near=Infinity,item;
        for(const p of this.food) {
          if(p.eaten)continue;
          const dist=hypot(mouthX-p.x,mouthY-p.y,(mouthZ-p.z)*.68);
          if(dist<near){near=dist;item=p;}
        }
        if(near<.27*this.scale+.08){
          item.eaten=true; f.food=null; f.cooldown=.53+random();
        }
      }
      if(f.food && (f.food.eaten||f.food.age>8.6)) f.food=null;
      const out=f.x*f.dir>boundary;
      // Reverse by rotating in depth, never by mirroring a frame.
      if(out || (time>f.next && random()<.17 && abs(f.x)<boundary*.77)){
        f.dir=-f.dir;
        f.targetZ=f.z>.4?-.6-random()*.93:.58+random()*.99;
        f.next=0;
      }
      if(time>=f.next) {
        f.next=time+3.1+random()*5.6;
        f.targetY=clamp(f.lane+(random()-.5)*.41,.138,.815);
        if(!out) f.targetZ=(random()-.5)*3.36;
      }
      let dx=f.dir*max(1.35,min(6,boundary-f.dir*f.x+.51));
      let dy=((1-2*f.targetY)*H+.27*sin(.66*t)+.18*cos(t*.92)-f.y);
      let dz=f.targetZ-f.z+.27*sin(.51*t);
      const lunge=f.prey && f.lockUntil>time;
      const urgent=f.flee||f.prey;
      if(f.prey){
        [dx,dy,dz]=intercept(this,f);
        if(abs(dx)>.22)f.dir=Math.sign(dx);
      }else if(f.search){
        [dx,dy,dz]=patrol(f,this);
      }else if(f.flee){
        [dx,dy,dz]=escape(this,f,boundary,H,random);
      }else if(f.cover>time){
        dx=-1;dy=.5;dz=1;
      }else if(f.food){
        dx=f.food.x-f.x;dy=f.food.y-f.y;dz=f.food.z-f.z;
        if(abs(dx)>.55)f.dir=Math.sign(dx);
      }
      const burst=f.flee && f.burst>time;
      let aim=atan2(dz,-dx);
      let climb=atan2(dy,max(.47,hypot(dx,dz)))*(f.food?1:.86);
      const closeToWall=abs(f.x)>boundary;
      const lift=f.prey?0:clamp(f.lift,-1,1)*(f.flee?.44:1);
      climb=climb*(1-abs(lift))+.68*lift;
      if(abs(f.z)>1.94 && sin(aim)*f.z>0 && !(f.flee && f.dive && f.z<0)) aim=atan2(-f.z*.55,-dx);
      if(abs(f.x)>W-.24*f.length)aim=f.x>0?0:PI;
      let error=wrap(aim-f.yaw);
      // Commit to one side during the initial half of a U-turn.
      if(abs(error)>2.38 && abs(f.turn)>.61 && f.turn*error<0)
        error+=Math.sign(f.turn)*PI*2;
      const maxTurn=lunge?2.5:f.prey?7.4:f.flee?10.4:(f.food?2.45:narrow?2.02:1.81)*(1.04+(2-f.size)*.27);
      f.turn=follow(f.turn,clamp(error*(f.flee?9:urgent?6:2.68),-maxTurn,maxTurn),urgent?19:6.9,dt);
      f.yaw=wrap(f.yaw+f.turn*dt);
      const pitchMax=f.prey?1.29:f.flee?1.12:f.food ? .79 : .46;
      if(f.y>H*.77)climb=min(climb,-.34);
      if(f.y< -H*.787)climb=max(climb,.38);
      f.pitch=follow(f.pitch,clamp(climb,-pitchMax,pitchMax)+.039*sin(t*1.49),urgent?11:2.37,dt);
      f.bank=follow(f.bank,-.13*f.turn+.035*sin(t*1.95),4.4,dt);
      f.curve=follow(f.curve,clamp(.47*f.turn,-1.45,1.45),burst?14:5.17,dt);
      const gait=.91+.19*sin(.85*t)+.105*sin(1.65*t+.63);
      let vel=f.speed*gait*(narrow?.78:1);
      if(f.food)vel=min(1.48,max(.56,hypot(dx,dy,dz)*.95))*(narrow?.86:1);
      if(f.search)vel=2.3*this.scale;
      if(f.cover>time)vel=.18;
      if(f.flee){
        const sprint=(burst?6.95:3.72)*this.scale*(.94+.12*sin(t*4.2));
        vel=f.speed+(sprint-f.speed)*f.fear;
      }
      if(f.prey)vel=(lunge?9.7:f.recover>time?4.15:6.1)*this.scale;
      else vel*=1-(f.flee?.22:.50)*f.brake;
      if(abs(error)>1.11)vel*=closeToWall?.56:.7;
      if(f.injury)vel*=1-f.injury;
      f.vel=follow(f.vel,vel,urgent?14:3.8,dt);
      f.thrust=follow(f.thrust,clamp(.37+.54*f.vel+.085*abs(f.turn),.48,1.24),3.7,dt);
      f.phase+=dt*(4.15+f.vel*4.25+abs(f.turn)*.59)*f.cadence;
      const distance=f.vel*dt;
      f.x-=cos(f.yaw)*cos(f.pitch)*distance;
      f.z+=sin(f.yaw)*cos(f.pitch)*distance;
      f.y+=sin(f.pitch)*distance+dt*.036*sin(1.82*t);
      f.x=clamp(f.x,-W*.987,W*.987);
      f.y=clamp(f.y,-H*.837,H*.856);
      f.z=clamp(f.z,f.type===7 || f.flee || f.cover>time ? -2.4 : -1.49,2.44);
    }
    for(const f of this.fish)if(f.bitten)struggle(f,time,dt);
    if(this.dye.length || this.fish.some(f=>f.bleedUntil>time))disperse(this,dt);
  }
  update(dt){
    if(dt<=0||!this.fish[0]?.screen)placeSchool(this.fish,this.time,this.aspect,CAMERA_Z);
    while(dt>1e-9){
      const d=min(.025,dt);
      this.step(d);
      placeSchool(this.fish,this.time,this.aspect,CAMERA_Z);
      dt-=d;
    }
  }
}
