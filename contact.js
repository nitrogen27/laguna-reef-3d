// Vertex coordinates are fractions of body length measured from the nose.
// Both renderers read the same deformed vertices and signed tissue mask.
export function mark(f,along,side,time){
  const u=.44-along;
  const tail=u>.72;
  const y=tail?.043:.105;
  const wounds=f.wounds??=[];
  if(wounds.length>=4)wounds.shift();
  wounds.push({u,y:y*side,r:tail?.081:.097,until:time+14});
  f.dirtySkin=true;
}

export function skin(f,time){
  const geo=f.mesh.geometry,attr=geo.attributes,mask=attr.tissue;
  if(f.hunter){
    const jaw=f.jaw||0;
    if(jaw===f.lastJaw)return;
    f.lastJaw=jaw;
    const pos=attr.position;
    for(const [i,y,weight,inside] of f.hinge){
      pos.setY(i,y-weight*jaw);
      mask.setX(i,inside*jaw);
    }
    pos.needsUpdate=mask.needsUpdate=true;
    return;
  }
  if(f.wounds?.length && f.wounds[0].until<=time){
    f.wounds=f.wounds.filter(w=>w.until>time);f.dirtySkin=true;
    f.injury=f.wounds.length?f.injury:0;
  }
  if(!f.dirtySkin)return;
  f.dirtySkin=false;
  mask.array.fill(0);
  for(const w of f.wounds){
    for(let i=0;i<mask.count;i++){
      const dx=attr.position.getX(i)+.44-w.u;
      if(Math.abs(dx)>w.r*1.35)continue;
      const dy=attr.position.getY(i)-w.y;
      const d=Math.hypot(dx,dy)/w.r;
      mask.setX(i,Math.min(mask.getX(i),Math.max(-2,(d-1.22)*3.2)));
    }
  }
  mask.needsUpdate=true;
}

export function hinge(f){
  const pos=f.mesh.geometry.attributes.position;
  f.hinge=[];
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)+.44,y=pos.getY(i);
    if(u>.155 || y>-.022)continue;
    const lever=Math.max(0,1-u/.155);
    const line=-.055-.055*u;
    const lower=Math.min(1,Math.max(0,(line-y)*110+.5));
    const inside=Math.max(0,1-Math.abs(y-line)*72)*Math.min(1,lever*2.7);
    f.hinge.push([i,y,.106*lever*lower,inside]);
  }
}
