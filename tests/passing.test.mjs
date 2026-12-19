import test from 'node:test';
import assert from 'node:assert/strict';
import {Aquarium,CAMERA_Z} from '../dist/swim.js';
import {makeFish} from '../dist/anatomy.js';
import {Current} from '../dist/water.js';

function setup(aspect,ids){
  const sim=new Aquarium();
  new Current(); // Match the random sequence of the running aquarium.
  if(ids)sim.fish=ids.map(i=>sim.fish[i]);
  for(const f of sim.fish)makeFish(f,null);
  sim.resize(aspect,true);
  sim.update(0);
  return sim;
}
const axes=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
function projected(f){
  const {x,y,z}=f.mesh.position,k=CAMERA_Z/(CAMERA_Z-z);
  return {x:x*k,y:y*k,edges:f.screen.edge,id:f.id};
}
function verify(sim){
  const visible=sim.fish.map(projected);
  for(const a of visible)for(const b of visible){
    if(a.id>=b.id)continue;
    const separated=axes.some(([nx,ny],i)=>
      (a.x-b.x)*nx+(a.y-b.y)*ny>a.edges[(i+8)%16]+b.edges[i]);
    assert.ok(separated,`Overlap of ${a.id} and ${b.id} at ${sim.time.toFixed(3)}s`);
  }
}

// The original 60 Hz trajectory crossed the blue tang and the royal gramma
// at 16.6 s. Also cover both butterflies and a full 50-second cycle.
test('normal swimming keeps all eight projected silhouettes apart',()=>{
  const sim=setup(16/9);
  verify(sim);
  for(let i=1;i<=60*51;i++){
    sim.update(1/60);
    verify(sim);
  }
});
test('opposing fish on the same line pass smoothly and continue past each other',()=>{
  const sim=setup(16/9,[0,5]);
  const [a,b]=sim.fish;
  for(const f of sim.fish){
    const sign=f===a?1:-1;
    Object.assign(f,{x:2.9*sign,y:1,z:.07*sign,yaw:f===a?0:Math.PI,
      dir:-sign,pitch:0,next:25,targetY:.40,targetZ:0});
  }
  sim.update(0);
  for(let i=0;i<60*11;i++){
    const prev=sim.fish.map(projected);
    sim.update(1/60);
    verify(sim);
    sim.fish.forEach((f,j)=>{
      const now=projected(f);
      assert.ok(Math.hypot(now.x-prev[j].x,now.y-prev[j].y)<.04);
    });
  }
  assert.ok(a.x< -1 && b.x>1);
});
test('feeding, repeated taps along the glass, turns and orientation changes',()=>{
  const sim=setup(393/852);
  let eaten=0;
  for(let i=0;i<1500;i++){
    if(i===550||i===1050){
      sim.resize(i===550?16/9:393/852);sim.update(0);
    }
    if(i%75===0){
      sim.feed(i<300?.51:i%150?.94:.06,i<300?.32:.5+.36*Math.sin(i));
      const targets=sim.fish.filter(f=>f.food).map(f=>f.food);
      assert.equal(targets.length,2);
      assert.notEqual(targets[0],targets[1]);
      assert.ok(Math.abs(targets[0].x-targets[1].x)>.40);
    }
    const before=sim.food.slice();
    sim.update(i%49===0?.18:1/30);
    verify(sim);
    eaten+=before.filter(p=>p.eaten&&p.age<10&&p.y>=-4.25).length;
  }
  assert.ok(eaten>0);
});
