export const HOLD_MS=550;

export function bindWater(tank,feed,spawn,clock=globalThis){
  let touch;
  function cancel(){
    if(touch)clock.clearTimeout(touch.timer);
    touch=null;
  }
  tank.addEventListener('contextmenu',e=>e.preventDefault());
  tank.addEventListener('pointerdown',e=>{
    cancel();
    if(!e.isPrimary)return;
    const {clientX:x,clientY:y,pointerId:id}=e;
    const r=tank.getBoundingClientRect(),u=(x-r.left)/r.width,v=(y-r.top)/r.height;
    if(e.pointerType==='mouse'){
      if(e.button===2)spawn(u,v);
      if(e.button===0)feed(u,v);
      return;
    }
    if(e.button!==0)return;
    tank.setPointerCapture(id);
    touch={id,x,y,u,v,timer:clock.setTimeout(()=>{
      touch=null;
      spawn(u,v);
    },HOLD_MS)};
  });
  tank.addEventListener('pointermove',e=>{
    if(touch?.id===e.pointerId && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>14)cancel();
  });
  tank.addEventListener('pointerup',e=>{
    if(touch?.id!==e.pointerId)return;
    const {u,v}=touch;
    cancel();feed(u,v);
  });
  for(const name of ['pointercancel','lostpointercapture'])tank.addEventListener(name,cancel);
  tank.ownerDocument.addEventListener('visibilitychange',cancel);
}
