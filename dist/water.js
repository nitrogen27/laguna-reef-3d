import * as T from './lib/three.module.min.js';
import {random,windowWidth,halfH,clamp} from './swim.js';
const {sin,cos,min,max}=Math;

export const lip=[[916,413],[931,388],[948,366],[967,357],[974,351],[986,336],
  [998,328],[1014,323],[1036,327],[1047,326],[1059,318],[1074,319],
  [1094,329],[1113,342],[1132,319],[1151,306],[1174,305],[1207,312],[1229,305],
  [1250,314],[1282,326],[1297,346],[1334,353],[1354,379],[1418,378],[1467,379]];

// A depth-writing lip along the foreground of the large right-hand coral.
export function coralMask(aspect){
  const z=-1.795,h=halfH(z),pts=[],tris=[];
  for(const [x,y] of lip){
    const u=(2*x/1536-1)/windowWidth(aspect)*h*aspect;
    pts.push(u,(1-2*y/864)*h,z,u,-.74*h,z);
    const k=pts.length/3-2;
    if(k>0)tris.push(k-2,k-1,k,k-1,k+1,k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(tris);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}));
  mesh.renderOrder=-10;
  return mesh;
}
export function reefLayer(surface,aspect){
  const w=windowWidth(aspect);
  surface.style.width=(100/w)+'%';
  surface.style.left=(50-50/w)+'%';
}

// One air stone. A staggered phase and a different ascent rate per bubble
// keep the current continuous through the upper boundary.
export class Current {
  constructor(){
    this.bubbles=Array.from({length:2310},(_,i)=>({
      age:random(),z:-1.6+random()*2.38,
      spread:(random()+random()+random()-1.5),
      speed:.148+random()*.182,salt:random()*6.28,wiggle:1.5+random()*3.2,
      radius:1.06+random()**2*2.96+(i%26===0?2.16:0),
      brightness:.51+random()*.48
    }));
    this.dust=Array.from({length:82},()=>({u:random(),v:random(),z:random()*4-2,speed:.016+random()*.04}));
  }
  sample(a,draw){
    const t=a.time,span=windowWidth(a.aspect),mob=a.aspect<1;
    const night=a.night || 0;
    const gain=mob ? .63 : .89;
    for(const b of this.bubbles){
      const f=(t*b.speed+b.age)%1;
      const x=.395+(b.spread*(.020+.031*f)+
        .005*sin(t*b.wiggle+b.salt+f*10)+.003*sin(24*f-t*1.35))*gain;
      const v=.655-.67*f;
      const u=.5+(x-.5)/span;
      const h=halfH(b.z);
      const alpha=(1-.49*night)*min(1,f*12)*b.brightness*(.83+.17*sin(t*5+b.salt));
      draw((2*u-1)*h*a.aspect,(1-2*v)*h,b.z,b.radius*(.88+.39*f)*(mob ? .79 : 1),alpha,0);
    }
    for(const d of this.dust){
      const v=(d.v+t*d.speed*.13)%1;
      draw((((d.u+t*d.speed*.058)%1)*2-1)*halfH(d.z)*a.aspect,(1-2*v)*halfH(d.z),d.z,
        1.65+sin(11*d.u),(1-night)*(.26+.1*sin(t*1.63+d.v*31)),1);
    }
    for(const p of a.food)draw(p.x,p.y,p.z,p.size*89,clamp(10-p.age,0,1),2);
    for(const r of a.ripples)draw(r.x,r.y,.05,12+r.age*125,.56*(1-r.age/.84),3);
  }
}
export function particles(){
  const geo=new T.BufferGeometry(),cap=2490;
  const position=new T.BufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
  const attr=new T.BufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',position);geo.setAttribute('props',attr);
  const mat=new T.ShaderMaterial({
    uniforms:{pixel:{value:1}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 props;
      uniform float pixel;
      varying vec2 info;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(1.,pixel*props.x);
        info=props.yz;
      }`,
    fragmentShader:`
      varying vec2 info;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        if(r>1.) discard;
        float a=info.x, k=info.y;
        vec3 c=vec3(.85,.96,1.);
        if(k<.5){
          float rim=smoothstep(.15,.83,r)*(1.-smoothstep(.85,1.,r));
          float glint=1.-smoothstep(.09,.54,length((p+vec2(.31,.44))*vec2(.72,1.21)));
          c=mix(vec3(.21,.57,.72),vec3(.98,1.,1.),clamp(.6-p.y*.5+glint,0.,1.));
          a*=clamp(.30+.8*rim+glint,0.,1.);
        }else if(k<1.5){
          a*=1.-smoothstep(0.,1.,r);
        }else if(k<2.5){
          c=mix(vec3(1.,.83,.45),vec3(.57,.21,.03),clamp(.62*p.y+.4*r+.3,0.,1.));
          a*=1.-smoothstep(.76,1.,r);
        }else{
          a*=smoothstep(.87,.94,r)*(1.-smoothstep(.94,.99,r));
        }
        gl_FragColor=vec4(c,a);
      }`
  });
  const points=new T.Points(geo,mat);
  points.frustumCulled=false;points.renderOrder=10;
  const field=new Current();
  let n=0;
  function set(x,y,z,d,a,t){position.setXYZ(n,x,y,z);attr.setXYZ(n++,d,a,t)}
  return {points,update(a,height){
    n=0;field.sample(a,set);geo.setDrawRange(0,n);
    mat.uniforms.pixel.value=height/864;
    position.needsUpdate=attr.needsUpdate=true;
  }};
}
