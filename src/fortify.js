// The foundation never changes size. The wall and the observatory are two
// independent constructions with their own lift, governed by research time.
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const clamp=t=>Math.min(1,Math.max(0,t));
export function ease(t) {
  t=clamp(t);
  return t*t*(3-2*t);
}

export function buildPose(rank,work=0) {
  const p=rank+(reduced.matches?0:clamp(work));
  // The new wall supports the pair of arrow towers as they rise.
  const walls=ease(p/.66);
  const engines=ease((p-.56)/.41);
  const vault=clamp(p-1);
  // Both the wall and the upper lantern move on their own guides.
  const lift=ease(vault);
  return {walls,engines,lift,wallY:-4.3*(1-walls),spireY:-8.8*(1-lift)};
}

export function growKeep(core,outer,crown) {
  core.scale.setScalar(.94);
  return (_time,rank,_portrait,work=0)=>{
    const pose=buildPose(rank,work);
    outer.visible=pose.walls>0;
    outer.position.y=pose.wallY;
    crown.visible=pose.lift>0;
    crown.position.y=pose.spireY;
  };
}
