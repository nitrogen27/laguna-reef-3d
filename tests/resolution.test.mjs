import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSize,UHD} from '../dist/resolution.js';

test('UHD is native at 100%, 150% and 200% scaling',()=>{
  for(const ratio of [1,1.5,2]){
    assert.deepEqual(renderSize(3840/ratio,2160/ratio,ratio),{width:3840,height:2160});
    assert.deepEqual(renderSize(2160/ratio,3840/ratio,ratio),{width:2160,height:3840});
  }
});
test('phones, laptops and ordinary monitors keep each physical pixel',()=>{
  assert.deepEqual(renderSize(393,852,3),{width:1179,height:2556});
  assert.deepEqual(renderSize(1440,900,2),{width:2880,height:1800});
  assert.deepEqual(renderSize(1920,1080),{width:1920,height:1080});
});
test('oversize viewports respect aspect ratio, GPU limits and the UHD budget',()=>{
  assert.deepEqual(renderSize(7680,4320,1),{width:3840,height:2160});
  assert.deepEqual(renderSize(3840,2160,1,2048),{width:2048,height:1152});
  for(const [w,h] of [[2560,1440],[5120,1440],[3500,3500],[2600,3000],[5000,3503],[1440,5120]]){
    const {width,height}=renderSize(w,h,3);
    assert.ok(width*height<=UHD && Math.max(width,height)<=3840);
    assert.ok(Math.abs((width/height)/(w/h)-1)<.001);
  }
});
