import test from 'node:test';
import assert from 'node:assert/strict';
import {Aquarium} from '../dist/swim.js';
import {makeFish} from '../dist/anatomy.js';

function setup(aspect){
  const sim=new Aquarium();
  sim.mount=f=>makeFish(f,null);
  sim.fish.forEach(sim.mount);
  sim.resize(aspect,true);
  sim.update(0);
  return sim;
}

for(const aspect of [16/9,393/852]){
  test('alarm reaches all fish and fades after pursuit at '+aspect,()=>{
    const sim=setup(aspect);
    const school=sim.fish.slice();
    sim.addPiranha(.12,.22);
    sim.fish.at(-1).ready=Infinity;
    sim.update(.12);
    assert.ok(school.some(f=>!f.flee));
    sim.update(1);
    assert.ok(school.every(f=>f.flee || f.cover>sim.time));
    assert.ok(school.filter(f=>f.vel>2*sim.scale).length>=6);
    const before=school.map(f=>f.phase);
    sim.update(0);
    assert.deepEqual(school.map(f=>f.phase),before);
    sim.update(12);
    assert.equal(sim.panicLevel,0);
    assert.ok(school.every(f=>!f.flee));
  });
  test('repeated strikes sustain school-wide escape at '+aspect,()=>{
    const sim=setup(aspect);
    sim.roll=()=>.95;
    sim.addPiranha(.5,.4);
    let sprint=0,frames=0,lunges=0;
    for(let i=0;i<800;i++){
      sim.update(.025);
      const h=sim.fish.find(f=>f.hunter);
      if(h.lockUntil>sim.time)lunges++;
      if(i<45||!h.prey)continue;
      for(const f of sim.fish){
        if(f.hidden){assert.ok(!f.flee);continue}
        if(f.hunter||f.bitten||f.cover>sim.time)continue;
        assert.ok(f.flee);
        assert.ok(Math.abs(f.screen.x)<=5*aspect+.001 && Math.abs(f.screen.y)<=5);
        frames++;
        if(f.vel>3*sim.scale)sprint++;
      }
    }
    assert.ok(lunges && frames && sprint/frames>.6);
  });
}
test('without hunters no alarm is raised, including while feeding',()=>{
  const sim=setup(16/9);
  sim.feed(.5,.2);
  sim.update(5);
  assert.equal(sim.panicLevel,0);
  assert.ok(sim.fish.every(f=>!f.flee&&!f.signal&&!f.burst));
});
