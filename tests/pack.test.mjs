import test from 'node:test';
import assert from 'node:assert/strict';
import {Aquarium} from '../dist/swim.js';
import {makeFish} from '../dist/anatomy.js';
import {alarm} from '../dist/panic.js';
import {mark,skin} from '../dist/contact.js';

function setup(n=1,aspect=16/9){
  const sim=new Aquarium();
  sim.mount=f=>makeFish(f,null);
  sim.fish.forEach(sim.mount);sim.resize(aspect,true);sim.update(0);
  for(let i=0;i<n;i++)sim.addPiranha(.25+.2*i,.45);
  return sim;
}
test('a corner refuge ignores alarms until a nearby hunter discovers it',()=>{
  const sim=setup(),b=sim.fish[0],h=sim.fish.at(-1);
  sim.fish=[h,b];sim.time=2;
  Object.assign(b,{x:7,y:3.6,z:0,panic:9,threat:h});
  h.ready=10;sim.update(1);
  assert.ok(b.hidden && !b.flee && b.fear===0 && b.vel<.01);
  const x=b.x,y=b.y;
  alarm(sim,h);sim.feed(.88,.12);sim.update(2);
  assert.ok(b.hidden && !b.signal && !b.food && Math.hypot(b.x-x,b.y-y)<.09);
  Object.assign(h,{ready:0,x:b.x-2.6,y:b.y,z:b.z,yaw:Math.PI,pitch:0});
  sim.update(.025);
  assert.ok(!b.hidden && b.flee===h && b.burst>sim.time);
});
test('jaw vertices return to rest and a local tail mark heals',()=>{
  const sim=setup(),b=sim.fish[0],h=sim.fish.at(-1);
  const p=h.mesh.geometry.attributes.position.array,rest=p.slice();
  h.jaw=1;skin(h,0);
  assert.ok(p.some((v,i)=>rest[i]-v>.06));
  h.jaw=0;skin(h,0);assert.deepEqual(p,rest);
  mark(b,-.39,1,1);skin(b,1);
  const {tissue,position}=b.mesh.geometry.attributes;
  assert.ok(tissue.array.some(v=>v< -1.32));
  for(let i=0;i<tissue.count;i++)if(position.getX(i)<0)assert.equal(tissue.getX(i),0);
  skin(b,16);assert.ok(tissue.array.every(v=>v===0));
});
test('a strong hold can be broken by losing grip after contact',()=>{
  const sim=setup(),h=sim.fish.at(-1);
  sim.roll=()=>.98;
  for(let i=0;i<1200&&!h.held;i++)sim.update(.025);
  const b=h.held;assert.ok(b);
  sim.update(.38);
  assert.ok(b.stamina<1 && b.grip>.5 && b.bitten===h);
  b.grip=.08;sim.update(.025);
  assert.ok(!b.bitten && b.slips && b.wounds.length && b.flee===h);
});
for(const aspect of [1.78,.46])test('pack flanks, assists on contact and retains valid poses at '+aspect,()=>{
  const sim=setup(3,aspect);
  let seed=42,flank=false,assist=false,opens=false;
  sim.roll=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<2400;i++){
    sim.update(.025);
    for(const f of sim.fish){
      assert.ok(Number.isFinite(f.x+f.y+f.z+f.yaw+f.pitch+f.bank+f.phase+f.vel));
      if(f.hidden)assert.ok(!f.flee && !sim.fish.some(h=>h.prey===f));
      if(f.hunter){
        opens ||= f.jaw>.45;
        flank ||= f.flank && sim.fish.some(h=>h!==f && (h.prey===f.prey||h.held===f.prey));
      }
      assist ||= f.assists>0;
    }
  }
  assert.ok(flank && assist && opens);
});
