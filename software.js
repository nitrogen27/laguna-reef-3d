// Small software rasterizer for devices where WebGL 2 was disabled.
// It uses the SAME indexed Three.js meshes, skinning frames and camera.
// Only the tight bounding rectangle of each model is rasterized.
import * as T from './lib/three.module.min.js';
import {makeFish} from './anatomy.js';
import {renderSize} from './resolution.js';
import {surface} from './materials.js';
import {CAMERA_Z,clamp} from './swim.js';
import {windowWidth} from './swim.js';
import {Current,lip} from './water.js';
const {sin,cos,min,max,sqrt,floor,ceil,abs}=Math;
const dotStride=7;
function prepare(fish,source){
  const g=fish.mesh.geometry,a=g.attributes,p=a.position.array,uv=a.uv.array,
    norm=a.normal.array,part=a.detail.array,count=a.position.count;
  const verts=new Float32Array(count*dotStride);
  const xmap=new Float32Array(count);
  const fade=new Float32Array(count);
  for(let i=0;i<count;i++){
    const u=p[i*3]+.44,q=part[i*4+1],r=part[i*4+2],kind=part[i*4];
    xmap[i]=clamp(u*64,0,63.99999);
    verts[i*dotStride+3]=uv[i*2]*source.width-.5;
    verts[i*dotStride+4]=(1-uv[i*2+1])*source.height-.5;
    fade[i]=kind===2 ? .72*Math.exp(-((q+.21)**2*.6+(r+.37)**2*1.7)*37):0;
  }
  fish.raster={verts,part,p,norm,index:g.index.array,xmap,count,fade};
}
function project(f,w,h){
  f.mesh.updateMatrixWorld();
  const M=f.mesh.matrixWorld.elements,rig=f.rig,phase=f.phase;
  const {verts:v,part,p,norm,xmap,count,fade}=f.raster;
  const focus=CAMERA_Z*h*.1;
  let left=w,right=0,top=h,bottom=0;
  for(let i=0;i<count;i++){
    const l=i*3,r=i*4,t=i*dotStride,xi=xmap[i],j=floor(xi)*4,k=xi-j*.25;
    const c=rig[j+2]*(1-k)+rig[j+6]*k, s=rig[j+3]*(1-k)+rig[j+7]*k;
    let y=p[l+1],z=p[l+2],dX=0;
    const kind=part[r],u=part[r+1],edge=part[r+2];
    if(kind===3){
      const pulse=sin(phase*1.35+part[r+3]*.38-1.6*u);
      z+=part[r+3]*u*(.082+.052*pulse);y+=u*.031*cos(phase*1.35-1.2*u);
      dX=-u*(.027+.025*pulse);
    }else if(kind===1){
      z+=.027*u*u*sin(phase*.78-7*xi/64+edge)*clamp((xi/64-.15)*2.5,0,1);
      y+=.004*u*sin(phase*.87-9*xi/64);
    }
    const x=rig[j]*(1-k)+rig[j+4]*k-s*z+dX;
    z=rig[j+1]*(1-k)+rig[j+5]*k+c*z;
    const tx=M[0]*x+M[4]*y+M[8]*z+M[12], ty=M[1]*x+M[5]*y+M[9]*z+M[13];
    const tz=M[2]*x+M[6]*y+M[10]*z+M[14],sc=focus/(CAMERA_Z-tz);
    const sx=w*.5+tx*sc,sy=h*.5-ty*sc;
    left=min(sx,left);right=max(sx,right);top=min(sy,top);bottom=max(sy,bottom);
    v[t]=sx;v[t+1]=sy;v[t+2]=tz;
    const a=norm[l]*c-norm[l+2]*s,b=norm[l+1],d=norm[l]*s+norm[l+2]*c;
    const nx=(M[0]*a+M[4]*b+M[8]*d)/f.length;
    const ny=(M[1]*a+M[5]*b+M[9]*d)/f.length;
    const nz=(M[2]*a+M[6]*b+M[10]*d)/f.length;
    const spec=max(0,-nx*.18+ny*.48+nz*.854);
    v[t+5]=kind===2?1:.965+(.105*ny+.046*nz-.024*nx)*(kind===1 ? .4 : 1);
    v[t+6]=255*(fade[i]+.059*spec**16+.042*(1-abs(nz))**3);
  }
  return [max(0,floor(left)),max(0,floor(top)),min(w,ceil(right)),min(h,ceil(bottom))];
}
function drawModel(f,g,buffer,depth,pixels,source){
  const w=g.canvas.width,h=g.canvas.height;
  const [ox,oy,endX,endY]=project(f,w,h);
  const W=endX-ox,H=endY-oy,stride=buffer.canvas.width;
  if(W<=0 || H<=0 || W>stride || H>stride)return;
  const {verts:v,part,index}=f.raster;
  const tissue=f.mesh.geometry.attributes.tissue.array;
  const out=pixels.data,tex=source.data,tw=source.width;
  depth.fill(-20,0,stride*H);out.fill(0,0,stride*H*4);
  const mist=f.mesh.material.uniforms.distanceMist.value;
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*7,b=index[i+1]*7,c=index[i+2]*7;
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const dx1=bx-ax,dy1=by-ay,dx2=cx-ax,dy2=cy-ay;
    const det=dx1*dy2-dx2*dy1;
    if(det>=-.00001)continue;
    const x0=max(ox,floor(min(ax,bx,cx))),x1=min(endX,ceil(max(ax,bx,cx)));
    const y0=max(oy,floor(min(ay,by,cy))),y1=min(endY,ceil(max(ay,by,cy)));
    const ab=dy2/det,ac=-dy1/det,ba=-dx2/det,ca=dx1/det;
    const wing=part[index[i]*4]===3;
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
      const dx=x+.5-ax,dy=y+.5-ay;
      const B=ab*dx+ba*dy,C=ac*dx+ca*dy,A=1-B-C;
      if(B<-.00001||C<-.00001||A<-.00001)continue;
      const idx=(y-oy)*stride+(x-ox),z=v[a+2]*A+v[b+2]*B+v[c+2]*C;
      if(z<=depth[idx])continue;
      if(f.eatenPart){
        const m=f.raster.xmap,u=(m[index[i]]*A+m[index[i+1]]*B+m[index[i+2]]*C)/64;
        const pos=f.raster.p;
        const height=pos[index[i]*3+1]*A+pos[index[i+1]*3+1]*B+pos[index[i+2]*3+1]*C;
        if((f.tail?1-u:u)+.055*sin(18*abs(height))+.014*sin(y*.28)<f.eatenPart)continue;
      }
      const mark=(f.hunter||f.wounds?.length)?tissue[index[i]]*A+tissue[index[i+1]]*B+tissue[index[i+2]]*C:0;
      if(mark< -1.32)continue;
      const U=v[a+3]*A+v[b+3]*B+v[c+3]*C,V=v[a+4]*A+v[b+4]*B+v[c+4]*C;
      const ix=floor(U),iy=floor(V),fx=U-ix,fy=V-iy;
      const src=(iy*tw+ix)*4,below=src+tw*4;
      const w00=(1-fx)*(1-fy),w01=fx*(1-fy),w10=(1-fx)*fy,w11=fx*fy;
      const alpha=w00*tex[src+3]+w01*tex[src+7]+w10*tex[below+3]+w11*tex[below+7];
      if(alpha<60)continue;
      const red=w00*tex[src]+w01*tex[src+4]+w10*tex[below]+w11*tex[below+4];
      const green=w00*tex[src+1]+w01*tex[src+5]+w10*tex[below+1]+w11*tex[below+5];
      const blue=w00*tex[src+2]+w01*tex[src+6]+w10*tex[below+2]+w11*tex[below+6];
      const light=(v[a+5]*A+v[b+5]*B+v[c+5]*C)*(1-mist);
      const shine=v[a+6]*A+v[b+6]*B+v[c+6]*C;
      const dst=idx*4;
      if(wing&&out[dst+3]){
        const stripe=sin((B*part[index[i+1]*4+2]+A*part[index[i]*4+2]+C*part[index[i+2]*4+2])*67);
        for(let l=0;l<3;l++)out[dst+l]=out[dst+l]*.7+(l===0?red:l===1?green:blue)*.26+13+7*stripe;
      }else{
        out[dst]=red*light+.78*shine+mist*6;
        out[dst+1]=green*light+.93*shine+mist*130;
        out[dst+2]=blue*light+shine+mist*185;
        out[dst+3]=min(255,(alpha-60)*2.1);
      }
      if(mark){
        const mix=clamp(mark<0?-mark:(mark-.05)/.41,0,1);
        out[dst]+=( (mark<0?122:27)-out[dst])*mix;
        out[dst+1]+=((mark<0?11:6)-out[dst+1])*mix;
        out[dst+2]+=((mark<0?14:8)-out[dst+2])*mix;
      }
      depth[idx]=z;
    }
  }
  buffer.putImageData(pixels,0,0,0,0,W,H);
  g.drawImage(buffer.canvas,0,0,W,H,ox,oy,W,H);
}
export function software(canvas,atlas,aquarium){
  const g=canvas.getContext('2d',{alpha:true});
  const current=new Current(),paint=new T.CanvasTexture(atlas);
  for(const f of aquarium.fish)makeFish(f,paint);
  let buffer,depth,pixels,source;
  aquarium.mount=f=>{makeFish(f,paint);prepare(f,source)};
  // Filter the atlas once for a range of viewport sizes. This limits both
  // memory use and shimmer on small fins as the animals turn.
  function prepareTexture(height){
    const sw=min(atlas.width,max(384,ceil(height*.59/128)*128));
    if(source?.width===sw)return;
    const sh=Math.round(sw*atlas.height/atlas.width),sheet=surface(sw,sh);
    sheet.imageSmoothingQuality='high';
    sheet.drawImage(atlas,0,0,sw,sh);
    source=sheet.getImageData(0,0,sw,sh);
    sheet.canvas.width=sheet.canvas.height=1;
    for(const f of [...aquarium.fish,...aquarium.absent])prepare(f,source);
  }
  const bead=surface(32,32),grad=bead.createRadialGradient(16,16,1,16,16,16);
  grad.addColorStop(0,'#defafa61');grad.addColorStop(.58,'#b3e3ed9c');
  grad.addColorStop(.82,'#e1faffff');grad.addColorStop(1,'#c7e9fd00');
  bead.fillStyle=grad;bead.fillRect(0,0,32,32);bead.fillStyle='#fff';
  bead.beginPath();bead.ellipse(12,9,7,3,-.56,0,6.284);bead.fill();
  function point(x,y,z,d,alpha,type){
    const s=canvas.height*1.6/(16-z),u=canvas.width/2+x*s,v=canvas.height/2-y*s;
    const r=max(.8,d*canvas.height/1728);
    g.globalAlpha=alpha;
    if(type<2)g.drawImage(bead.canvas,u-r,v-r,r*2,r*2);
    else{
      g.beginPath();g.arc(u,v,r,0,6.284);
      if(type===2){g.fillStyle='#efad4b';g.fill();g.strokeStyle='#90502a';g.stroke()}
      else {g.strokeStyle='#e7ffff';g.stroke()}
    }
  }
  return {resize(w,h,dpr=1){
    const {width,height}=renderSize(w,h,dpr);
    if(buffer && canvas.width===width && canvas.height===height)return;
    canvas.width=width;canvas.height=height;
    prepareTexture(height);
    const n=ceil(canvas.height*.36)+8;
    buffer=surface(n,n);pixels=buffer.createImageData(n,n);
    depth=new Float32Array(n*n);
  },draw(){
    const w=canvas.width,h=canvas.height;
    g.clearRect(0,0,w,h);
    const fish=aquarium.fish.slice().sort((a,b)=>a.z-b.z);
    const split=fish.findIndex(f=>f.z>-.28);
    function draw(f){
      if(f.z<-1.795){
        const mapX=x=>((x/1536-.5)/windowWidth(aquarium.aspect)+.5)*w;
        g.save();g.beginPath();g.rect(0,0,w,h);g.moveTo(mapX(lip[0][0]),lip[0][1]/864*h);
        for(const [x,y] of lip)g.lineTo(mapX(x),y/864*h);
        g.lineTo(mapX(lip.at(-1)[0]),h);g.lineTo(mapX(lip[0][0]),h);g.closePath();g.clip('evenodd');
        drawModel(f,g,buffer,depth,pixels,source);g.restore();
      }else drawModel(f,g,buffer,depth,pixels,source);
    }
    const limit=split===-1?fish.length:split;
    for(let i=0;i<limit;i++)draw(fish[i]);
    current.sample(aquarium,point);g.globalAlpha=1;
    for(let i=limit;i<fish.length;i++)draw(fish[i]);
  }};
}
