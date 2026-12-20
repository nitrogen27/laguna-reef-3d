import {hinge,skin} from './contact.js';
import * as T from './lib/three.module.min.js';
import {species,atlasWidth,atlasHeight} from './species.js';

export const STEPS=64;
const {sin,cos,PI,pow,abs,sqrt,max,min}=Math;
const clamp=t=>max(0,min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));

// A Hermite spline through the anatomical stations. Three independent curves
// control the dorsal contour, belly and width, including asymmetric snouts.
function section(stations, x) {
  const last=stations.length-1;
  if(x>=stations[last][0]) {
    const [,a,b,r]=stations[last], f=ease((x-stations[last][0])/22);
    return [a,b,r*(1-f)+0.13*f];
  }
  let n=0;
  while(n<last-1 && stations[n+1][0]<x) n++;
  const a=stations[max(n-1,0)],b=stations[n],c=stations[n+1],d=stations[min(last,n+2)];
  const len=c[0]-b[0], t=clamp((x-b[0])/len), k=t*t*(3-2*t);
  return [1,2,3].map(i=>{
    const p=(c[i]-a[i])*len/(c[0]-a[0]), q=(d[i]-b[i])*len/(d[0]-b[0]);
    return b[i]*(1-k)+c[i]*k+t*(1-t)*((1-t)*p-t*q);
  });
}

function geometry(sp) {
  const [x0,y0,x1,y1]=sp.box, start=sp.body[0][0], L=x1-start;
  const [u0,v0,sx,sy]=sp.atlas;
  const positions=[], uvs=[], details=[], indices=[];
  const surface=(x,y)=>{
    const [a,b,r]=section(sp.body,x);
    return r*pow(sqrt(max(0,1-((y-(a+b)*.5)/((b-a)*.5))**2)),.94);
  };
  function add(x,y,z,kind=0,p=0,q=0,aux=0) {
    positions.push((x-start)/L-.44,(sp.mid-y)/L,z/L);
    uvs.push((u0+x*sx)/atlasWidth,1-(v0+y*sy)/atlasHeight);
    details.push(kind,p,q,aux);
  }
  function quad(a,b,c,d,flip) {
    if(flip) indices.push(a,c,b,b,c,d);
    else indices.push(a,b,c,b,d,c);
  }

  for(const side of [1,-1]){
    let prev=-1;
    const rings=24, fins=5;
    for(let n=0;n<=STEPS;n++){
      const x=start+L*(.5-.5*cos(PI*n/STEPS));
      const [a,b,r]=section(sp.body,x), row=positions.length/3;
      // The outside of each ray curves gently out of the plane of the fin.
      for(let j=fins;j>=1;j--) {
        const f=j/fins; add(x,a+(y0-a)*f,side*.07*f,1,f,1,0);
      }
      for(let j=0;j<=rings;j++) {
        const t=PI*j/rings;
        const y=(a+b)*.5-cos(t)*(b-a)*.5;
        const z=side*r*pow(max(0,sin(t)),.94);
        add(x,y,z,0,0,0,0);
      }
      for(let j=1;j<=fins;j++){
        const f=j/fins; add(x,b+(y1-b)*f,side*.07*f,1,f,-1,0);
      }
      if(prev>=0) for(let j=0;j<rings+2*fins;j++)
        quad(prev+j,prev+j+1,row+j,row+j+1,side<0);
      prev=row;
    }
    // Project the iris onto a convex lens, with a separate moving specular glint.
    const [ex,ey,er]=sp.eye;
    const eyeStart=positions.length/3;
    for(let j=0;j<=5;j++) for(let i=0;i<=18;i++){
      const angle=i*PI/9,f=j/5,dx=f*cos(angle),dy=f*sin(angle);
      const x=ex+er*dx,y=ey+er*dy;
      add(x,y,side*(surface(x,y)+.62+er*.34*(1-f*f)),2,dx,dy,side);
      const id=eyeStart+j*19+i;
      if(j&&i) quad(id-20,id-19,id-1,id,side<0);
    }
    // Two rounded pectoral fans. Each row is a flexible translucent fin ray.
    const [fx,fy,topX,topY,lowX,lowY]=sp.fin;
    const base=positions.length/3;
    for(let j=0;j<=16;j++)for(let i=0;i<=9;i++) {
      const t=j/16,u=i/9;
      const x=fx+(topX*(1-t)+lowX*t+sin(t*PI)*3.5-fx)*u;
      const y=fy+(topY*(1-t)+lowY*t-fy)*u+(t-.5)*12*(1-u);
      const z=surface(x,y)+.39+u*1.6;
      add(x,y,side*z,3,u,t,side);
      const id=base+j*10+i;
      if(i&&j) quad(id-11,id-1,id-10,id,side<0);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setAttribute('detail',new T.Float32BufferAttribute(details,4));
  geo.setAttribute('tissue',new T.BufferAttribute(new Float32Array(positions.length/3),1));
  geo.setIndex(indices); geo.computeVertexNormals();
  // Collapse the texture seam at the snout into a smooth forward-facing cap.
  const norm=geo.attributes.normal,pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) if(pos.getX(i)<-.4399) norm.setXYZ(i,-1,0,0);
  return geo;
}

// Rotation-minimizing frames along an inextensible spine. Integrating the
// tangent instead of offsetting vertices preserves length on a tight turn.
export function swimFrames(fish,rig) {
  let x=0,z=0;
  const phase=fish.phase, amp=fish.thrust,curve=fish.curve;
  for(let i=0;i<=STEPS;i++){
    const u=i/STEPS;
    const angle=(.021+.63*u*u)*amp*sin(phase-5.7*u)+
       .037*amp*sin(phase+1.6)*(1-ease(u*2.7))+
       curve*(ease((u-.22)*1.24)-.09);
    const c=cos(angle),s=sin(angle),k=i*4;
    if(i>0){ x+=(rig[k-2]+c)*.5/STEPS; z+=(rig[k-1]+s)*.5/STEPS; }
    rig[k]=x; rig[k+1]=z; rig[k+2]=c; rig[k+3]=s;
  }
  const cx=rig[28*4],cz=rig[28*4+1];
  for(let k=0;k<rig.length;k+=4){rig[k]-=cx;rig[k+1]-=cz;}
}

const vs=`
  attribute vec4 detail;
  attribute float tissue;
  uniform vec4 rig[65];
  uniform float phase, root;
  varying float station, heightAtBite, surfaceMark;
  varying vec2 vUV;
  varying vec3 vNorm, vWorld, vView;
  varying vec4 vPart;
  void main(){
    float u=clamp(position.x+.44,0.,.99999);
    surfaceMark=tissue; station=u; heightAtBite=position.y;
    float h=u*64.;
    int j=int(h);
    vec4 r=mix(rig[j],rig[j+1],fract(h));
    vec3 p=position;
    vec3 n=normal;
    float fan=detail.y, edge=detail.z;
    if(detail.x>2.5) {
      float pulse=sin(phase*1.35+detail.w*.38-1.6*fan);
      p.z+=detail.w*fan*(.082+.052*pulse);
      p.y+=fan*.031*cos(phase*1.35-1.2*fan);
      r.x-=fan*(.027+.025*pulse);
      n.x-=.4*pulse;
    } else if (detail.x>.5 && detail.x<1.5) {
      p.z+=.027*fan*fan*sin(phase*.78-7.*u+edge)*smoothstep(.15,.55,u);
      p.y+=.004*fan*sin(phase*.87-9.*u);
    }
    float caudal=smoothstep(root,1.,u);
    p.y*=1.+.042*caudal*sin(phase-2.);
    p.xz=r.xy+vec2(-r.w,r.z)*p.z;
    n.xz=mat2(r.z,r.w,-r.w,r.z)*n.xz;
    vNorm=normalMatrix*n;
    vWorld=(modelMatrix*vec4(p,1.)).xyz;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vView=-mv.xyz;
    vUV=uv; vPart=detail;
    gl_Position=projectionMatrix*mv;
  }`;
const fs=`
  uniform sampler2D paint;
  uniform float clock, distanceMist, cut;
  uniform vec3 tint;
  varying float station, heightAtBite, surfaceMark;
  varying vec2 vUV;
  varying vec3 vNorm,vWorld,vView;
  varying vec4 vPart;
  void main(){
    if(cut!=0.){
      float edge=(cut>0.?1.-station:station)-abs(cut)+.014*sin(vUV.y*325.)+.055*sin(18.*abs(heightAtBite));
      if(edge<0.) discard;
    }
    vec4 tex=texture2D(paint,vUV);
    float feather=max(.10,fwidth(tex.a)*.57);
    if(tex.a<.08) discard;
    vec3 n=normalize(vNorm);
    vec3 v=normalize(vView);
    vec3 l=normalize(vec3(-.26,.84,.48));
    float spec=max(dot(n,normalize(l+v)),0.);
    float rim=1.-clamp(dot(n,v),0.,1.);
    float edge=rim*rim*rim;
    float k=vPart.x;
    float opacity=smoothstep(.48-feather,.48+feather,tex.a);
    vec3 c=tex.rgb;
    if(k>2.5) {
      float stripe=pow(.5+.5*cos(vPart.z*82.),7.);
      float trail=1.-smoothstep(.88,1.,vPart.y);
      opacity*=trail*(.32+.44*stripe)*(.9-.31*vPart.y);
      c=mix(c,tint,.28+.37*stripe);
    } else if(k>1.5) {
      float shine=pow(spec,40.)*.37;
      vec2 off=(vPart.yz-vec2(-.21,-.37))*vec2(.78,1.3);
      c+=vec3(.85,.96,1.)*(shine+.86*exp(-dot(off,off)*55.));
    } else {
      float frag=k>.5?.40:1.;
      float light=dot(n,l);
      c*=.965+(.10*light+.024*n.y)*frag;
      c+=vec3(.63,.9,1.)*(.055*pow(spec,20.)*frag+.095*edge*frag);
      if(k>.5) opacity*=.96;
    }
    float wave=.5+.5*sin(vWorld.y*4.4+sin(vWorld.x*2.5+clock*.91)*1.9+
                           vWorld.x*3.2+vWorld.z+clock*1.4);
    c+=pow(wave,6.)*vec3(.034,.056,.067)*max(n.y+.24,0.);
    c=mix(c,vec3(.024,.51,.73),distanceMist);
    if(surfaceMark< -1.32)discard;
    if(surfaceMark<0.)c=mix(c,vec3(.48,.042,.054),smoothstep(0.,1.,-surfaceMark));
    if(surfaceMark>0.)c=mix(c,vec3(.105,.022,.032),smoothstep(.05,.46,surfaceMark));
    gl_FragColor=vec4(c,opacity);
  }`;
export function makeFish(fish, paint) {
  const sp=species[fish.type];
  const rig=new Float32Array(4*(STEPS+1));
  const material=new T.ShaderMaterial({
    uniforms:{
      rig:{value:rig}, phase:{value:0}, paint:{value:paint}, clock:{value:0},
      tint:{value:new T.Color(sp.fin[6]).convertLinearToSRGB()},
      root:{value:(sp.root-sp.body[0][0])/(sp.box[2]-sp.body[0][0])},
      cut:{value:0},distanceMist:{value:0}
    },
    vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:true
  });
  const mesh=new T.Mesh(geometry(sp),material);
  mesh.name=sp.name;
  mesh.rotation.order='YXZ';
  mesh.frustumCulled=false;
  fish.mesh=mesh; fish.rig=rig;
  if(fish.hunter)hinge(fish);
  return mesh;
}
export function pose(f,time) {
  const m=f.mesh,u=m.material.uniforms;
  m.position.set(f.x,f.y,f.z);
  m.rotation.set(f.bank,f.yaw,-f.pitch,'YXZ');
  m.scale.setScalar(f.length);
  u.phase.value=f.phase;
  u.clock.value=time;
  u.cut.value=(f.tail?1:-1)*(f.eatenPart||0);
  u.distanceMist.value=.005+clamp((1.8-f.z)/4)*.045;
  skin(f,time);
  swimFrames(f,f.rig);
}
