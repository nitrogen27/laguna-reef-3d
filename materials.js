export function surface(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}

// Load the high-resolution atlas directly to the GPU. Only the fallback
// renderer requests a readable copy. The static reef has its own alpha map.
export async function materials(){
  const atlas=new Image();
  atlas.src='./art/specimens.webp';
  const predator=new Image();
  predator.src='./art/piranha.webp';
  await Promise.all([atlas.decode(),predator.decode()]);
  const sheet=surface(1536,3328);
  sheet.drawImage(atlas,0,0);
  sheet.drawImage(predator,0,2304);
  return sheet.canvas;
}
