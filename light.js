// The cycle is measured in active viewing seconds. Both ends of the fade
// have zero slope so a steady light never starts or stops with a jump.
export const DAY=15, FADE=10, NIGHT=15;
export const PERIOD=DAY+2*FADE+NIGHT;

function smooth(t) {
  return t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
}
export function darkness(seconds) {
  const phase=seconds%PERIOD;
  return smooth(Math.min(phase-DAY,PERIOD-phase)/FADE);
}
