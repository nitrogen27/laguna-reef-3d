export const UHD = 3840 * 2160;

// CSS size and backing store are independent. Retain the screen aspect ratio
// even when zooming or using a portrait, Retina or ultrawide display.
export function renderSize(w, h, dpr=1, gpuLimit=3840){
  const k=Math.min(dpr>0 ? dpr : 1, Math.min(3840,gpuLimit)/Math.max(w,h),
    Math.sqrt(UHD/(w*h)));
  const width=Math.max(1,Math.round(w*k)), height=Math.max(1,Math.round(h*k));
  if(width*height<=UHD)return {width,height};
  return width>=height ? {width:Math.floor(UHD/height),height}
                       : {width,height:Math.floor(UHD/width)};
}
