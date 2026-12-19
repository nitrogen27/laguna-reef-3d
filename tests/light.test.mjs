import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY,FADE,NIGHT,PERIOD,darkness} from '../dist/light.js';
import {Current} from '../dist/water.js';

test('day, sunset, night and sunrise repeat without a jump',()=>{
  assert.equal(PERIOD,50);
  for(const start of [0,PERIOD,PERIOD*3]){
    for(const [t,value] of [[0,0],[DAY,0],[DAY+FADE/2,.5],[DAY+FADE,1],
        [DAY+FADE+NIGHT,1],[PERIOD-FADE/2,.5],[PERIOD,0]]){
      assert.equal(darkness(t+start),value);
    }
  }
  for(let i=1;i<=600;i++){
    const dusk=DAY+i/60, dawn=PERIOD-FADE+i/60;
    const dim=darkness(dusk)-darkness(dusk-1/60);
    const brighten=darkness(dawn-1/60)-darkness(dawn);
    assert.ok(dim>=0 && dim<.003);
    assert.ok(brighten>=0 && brighten<.003);
  }
  for(const t of [DAY,DAY+FADE,PERIOD-FADE,PERIOD])
    assert.ok(Math.abs(darkness(t+.01)-darkness(t-.01))<.000004);
});

test('night dims the stream without changing bubble positions or the food',()=>{
  const stream=new Current();
  function sample(night){
    const dots=[];
    stream.sample({time:8,night,aspect:16/9,
      food:[{x:1,y:2,z:3,size:.02,age:2}],ripples:[]},(...props)=>dots.push(props));
    return dots;
  }
  const day=sample(0),night=sample(1);
  assert.deepEqual(day.at(-1),night.at(-1));
  assert.equal(day.length,night.length);
  for(let i=0;i<stream.bubbles.length;i++){
    assert.deepEqual(day[i].slice(0,4),night[i].slice(0,4));
    assert.ok(night[i][4]>0 && night[i][4]<day[i][4]);
  }
});
