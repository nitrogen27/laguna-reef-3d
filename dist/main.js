import {plumeLayer} from "./plume.js";
import {bindWater} from './gestures.js';
import * as T from './lib/three.module.min.js';
import {materials} from './materials.js';
import {renderSize} from './resolution.js';
import {darkness} from './light.js';
import {makeFish} from './anatomy.js';
import {Aquarium,CAMERA_Z} from './swim.js';
import {particles,reefLayer,coralMask} from './water.js';

const tank=document.querySelector('#tank'), poster=document.querySelector('#poster');
const waterLight=document.querySelector('#water-light'), reef=document.querySelector('#reef');
const nav=document.querySelector('nav'), pause=document.querySelector('#pause'),
      full=document.querySelector('#full'),notice=document.querySelector('#notice');
let drawPlume,paused=false,timer,raf=0,previous=0;
const aquarium=new Aquarium();
function showControls() {
  nav.classList.add('visible');
  clearTimeout(timer);
  timer=setTimeout(()=>{if(!paused)nav.classList.remove('visible')},2400);
}
function label(button,state,value){
  button.setAttribute('aria-pressed',String(state));
  button.setAttribute('aria-label',value);button.title=value;
}
function toggle(){
  paused=!paused;
  label(pause,paused,paused?'Продолжить':'Пауза');
  showControls(); previous=0;
  if(!paused)start();
}
function message(text){
  notice.textContent=text;notice.hidden=false;
  setTimeout(()=>notice.hidden=true,3200);
}
function controls(){
  pause.onclick=()=>{pause.blur();toggle()};
  if(!document.fullscreenEnabled)full.hidden=true;
  full.onclick=async()=>{
    full.blur();
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{message('Браузер заблокировал полноэкранный режим')}
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    label(full,active,active?'Выйти из полноэкранного режима':'Во весь экран');showControls();
  });
  document.addEventListener('pointermove',showControls,{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.target.closest('button'))return;
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.code==='KeyF'&&!full.hidden)full.click();
    if(e.code==='Enter'&&!paused)aquarium.feed(.5,.3);
  });
  bindWater(tank,(u,v)=>{if(!paused)aquarium.feed(u,v)},(u,v)=>{
    if(paused)return;
    if(!aquarium.addPiranha(u,v))message('В аквариуме уже три пираньи');
  });
}
function webgl(canvas,gl,atlas){
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(5/CAMERA_Z)*180/Math.PI,1,.1,55);
  camera.position.z=CAMERA_Z;
  const paint=new T.Texture(atlas);
  paint.needsUpdate=true;
  const gpuLimit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
  paint.minFilter=T.LinearMipmapLinearFilter;paint.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const water=particles();
  scene.add(water.points);
  aquarium.mount=f=>scene.add(makeFish(f,paint));
  for(const f of aquarium.fish)aquarium.mount(f);
  let mask;
  return {
    resize(w,h,dpr){
      const {width,height}=renderSize(w,h,dpr,gpuLimit);
      if(canvas.width!==width || canvas.height!==height)renderer.setSize(width,height,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
      if(mask){scene.remove(mask);mask.geometry.dispose();mask.material.dispose()}
      mask=coralMask(camera.aspect);scene.add(mask);
    },
    draw(){
      water.update(aquarium,canvas.height);
      renderer.render(scene,camera);
    }
  };
}
let view,elapsed=0;
function light(seconds){
  const night=darkness(seconds);
  if(night===aquarium.night)return;
  aquarium.night=night;
  waterLight.style.opacity=String(1-night);
  reef.style.opacity=String(1-night*10/255);
}
function start(){
  if(!raf && !document.hidden && view)raf=requestAnimationFrame(frame);
}
function frame(now){
  raf=0;
  const dt=previous ? Math.max(0,(now-previous)/1000) : 0;
  previous=now;
  if(!paused){
    elapsed+=dt;
    light(elapsed);
    aquarium.update(Math.min(.2,dt));
  }
  view.draw();drawPlume();
  if(!paused)start();
}
async function init(){
  const [atlas]=await Promise.all([materials(),reef.decode()]);
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  light(0);
  tank.append(canvas);
  drawPlume=plumeLayer(aquarium,tank);
  // A 4x MSAA backbuffer is costly on a high-density device. Large
  // viewports use alpha coverage in the material instead.
  const initial=renderSize(tank.clientWidth,tank.clientHeight,window.devicePixelRatio);
  const antialias=initial.width*initial.height<4000000;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias,powerPreference:'default'});
  view=gl ? webgl(canvas,gl,atlas) : (await import('./software.js')).software(canvas,atlas,aquarium);
  function resize(first=false) {
    const w=tank.clientWidth,h=tank.clientHeight;
    if(!w||!h)return;
    aquarium.resize(w/h,first);
    for(const layer of [reef,poster])reefLayer(layer,w/h);
    view.resize(w,h,window.devicePixelRatio||1);previous=0;
    aquarium.update(0);view.draw();drawPlume();
  }
  resize(true);
  poster.hidden=true;
  window.addEventListener('resize',()=>resize());
  // A window can move between monitors without its CSS dimensions changing.
  function watchDensity(){
    const mq=matchMedia('(resolution: '+window.devicePixelRatio+'dppx)');
    mq.addEventListener('change',()=>{resize();watchDensity()},{once:true});
  }
  watchDensity();
  controls();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(raf);raf=0}
    else {previous=0;start()}
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();poster.hidden=false;cancelAnimationFrame(raf);raf=0});
  canvas.addEventListener('webglcontextrestored',()=>{resize();poster.hidden=true;start()});
  start();
}
init().catch(error=>{console.error(error);message('Не удалось запустить аквариум · '+error.message)});
