import {wound} from './hunt.js';
// Store dye in world space so it keeps drifting after the source turns.
export function disperse(tank,dt){
  const time=tank.time;
  tank.dye=tank.dye.filter(p=>time-p.start<p.life);
  for(const p of tank.dye){
    p.x+=dt*(.09+.13*Math.sin(2*p.y+time)+p.vx);
    p.y+=dt*(.034+.092*Math.cos(3*p.x+time)+p.vy);
    p.vx*=Math.exp(-dt*1.6);p.vy*=Math.exp(-dt*1.6);
  }
  for(const f of tank.fish){
    if(!(f.bleedUntil>time && time>=f.nextDrop))continue;
    f.nextDrop=time+.033;
    const origin=wound(f),strength=f.bitten?.55+.26*Math.cos((time-f.grab)*12):Math.min(1,(f.bleedUntil-time)*.6);
    for(let i=0;i<2;i++){
      const a=time*96+i*3.14+f.id;
      tank.dye.push({...origin,start:time,life:2.7+.6*Math.sin(a),strength,
        vx:.39*Math.cos(a),vy:.41*Math.sin(a),size:.7+.27*Math.cos(a*3)});
    }
  }
}
export function plumeLayer(tank,host){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  canvas.setAttribute('aria-hidden','true');host.append(canvas);
  const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
  const brush=stamp.getContext('2d'),grad=brush.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'#940619');grad.addColorStop(.33,'#b6081bb0');
  grad.addColorStop(.68,'#b8091837');grad.addColorStop(1,'#ad001000');
  brush.fillStyle=grad;brush.fillRect(0,0,96,96);
  return ()=>{
    if(!tank.dye.length){if(canvas.width)canvas.width=0;return}
    const h=Math.min(1080,Math.round(host.clientHeight*devicePixelRatio)),w=Math.round(h*tank.aspect);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    g.clearRect(0,0,w,h);
    for(const p of tank.dye){
      const t=tank.time-p.start,s=h*1.6/(16-p.z),r=(.105+.46*Math.sqrt(t))*p.size*s*tank.scale;
      g.globalAlpha=p.strength*.55*(1-t/p.life)**2/(1+3*t);
      g.drawImage(stamp,w/2+p.x*s-r,h/2-p.y*s-r,r*2,r*2);
    }
  };
}
