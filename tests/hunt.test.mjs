import test from 'node:test';
import assert from 'node:assert/strict';
import {Aquarium} from '../dist/swim.js';
import {makeFish} from '../dist/anatomy.js';
import {bindWater,HOLD_MS} from '../dist/gestures.js';
import {RETURN_DELAY} from '../dist/hunt.js';

test('mouse buttons, short tap, hold, drag and interruption are exclusive',()=>{
  let fire;
  const actions=[],handlers={};
  const tank={addEventListener:(name,cb)=>handlers[name]=cb,setPointerCapture(){},
    getBoundingClientRect:()=>({left:0,top:0,width:400,height:800})};
  tank.ownerDocument=tank;
  bindWater(tank,()=>actions.push('feed'),()=>actions.push('spawn'),{
    setTimeout(cb,ms){assert.equal(ms,HOLD_MS);fire=cb;return 1},
    clearTimeout(){fire=null}
  });
  const e={pointerId:1,isPrimary:true,clientX:200,clientY:100,button:0,pointerType:'touch'};
  handlers.pointerdown({...e,pointerType:'mouse',button:2});
  handlers.pointerdown({...e,pointerType:'mouse'});
  handlers.pointerdown(e);handlers.pointerup(e);assert.equal(fire,null);
  handlers.pointerdown(e);fire();handlers.pointerup(e);
  handlers.pointerdown(e);handlers.pointermove({...e,clientX:240});handlers.pointerup(e);
  handlers.pointerdown(e);handlers.pointercancel(e);assert.equal(fire,null);
  assert.deepEqual(actions,['spawn','feed','feed','spawn']);
});

for(const count of [1,3])test('hunt and restore with '+count+' predators',()=>{
  const sim=new Aquarium();let bites=0;sim.roll=()=>++bites%2?.91:.12;
  sim.mount=f=>makeFish(f,null);
  sim.fish.forEach(sim.mount);
  sim.resize(count===1?16/9:393/852,true);sim.update(0);
  for(let i=0;i<count;i++)assert.ok(sim.addPiranha(.5,.4));
  if(count===3)assert.equal(sim.addPiranha(.1,.2),false);
  let chased=false,fled=false,caught=0,returned=0;
  const missing=new Map();
  for(let i=0;i<60*48;i++){
    if(i===540)sim.resize(16/9);
    if(i===720)sim.feed(.4,.25);
    sim.update(1/60);
    chased ||= sim.fish.some(f=>f.prey);
    fled ||= sim.fish.some(f=>f.flee);
    assert.equal(sim.fish.length+sim.absent.length,8+count);
    assert.ok(sim.absent.length<=count);
    for(const f of sim.absent){
      assert.ok(!f.hunter&&!f.mesh.visible);
      if(!missing.has(f)){missing.set(f,sim.time);caught++}
    }
    for(const f of sim.fish)if(missing.has(f)){
      assert.ok(Math.abs(sim.time-missing.get(f)-RETURN_DELAY)<.04);
      assert.ok(f.mesh.visible && f.safe>sim.time);
      missing.delete(f);returned++;
    }
  }
  assert.ok(chased&&fled&&caught>=count&&returned>=1);
});

function scene(roll){
  const sim=new Aquarium();
  sim.roll=()=>roll;
  sim.mount=f=>makeFish(f,null);
  sim.fish.forEach(sim.mount);
  sim.resize(16/9,true);sim.update(0);sim.addPiranha(.5,.4);
  const h=sim.fish.at(-1);
  for(let i=0;i<900&&!h.held;i++)sim.update(1/60);
  assert.ok(h.held);
  return {sim,h,b:h.held};
}

test('a glancing strike leaves a drifting trail after release, then clears',()=>{
  const {sim,h,b}=scene(0);
  const p=sim.dye[0],x=p.x,y=p.y;
  sim.update(.39);
  assert.ok(!b.bitten && b.safe>sim.time && b.flee===h && b.vel>2);
  assert.ok(sim.dye.includes(p) && (p.x!==x || p.y!==y));
  h.ready=Infinity;
  sim.update(7);
  assert.equal(sim.dye.length,0);
  assert.equal(sim.absent.length,0);
});

test('a firm grip holds and advances the cut without shrinking the whole fish',()=>{
  const {sim,h,b}=scene(.99),length=b.length;
  sim.update(.3);
  assert.equal(b.eatenPart,0);
  const phase=b.phase;
  sim.update(.54);
  const part=b.eatenPart;
  assert.ok(part>0 && part<1 && phase!==b.phase);
  sim.update(.65);
  assert.ok(b.eatenPart>part && h.held===b && b.length===length);
  sim.update(1.3);
  assert.ok(!h.held && sim.absent.includes(b));
  assert.ok(h.ready-sim.time<4.01);
});

test('reef cover breaks pursuit and gives temporary protection',()=>{
  const {sim,h,b}=scene(0);
  sim.update(.5);
  Object.assign(b,{x:6,y:-1,z:-2.2,safe:0,cover:0});
  Object.assign(h,{prey:b,deadline:sim.time+5});
  sim.update(.02);
  assert.ok(!h.prey && b.safe>sim.time && !b.flee);
});
