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
  await atlas.decode();
  return atlas;
}
