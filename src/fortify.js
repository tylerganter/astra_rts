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
  // The wall comes up first, then the two throwing arms swing into place.
  const walls=ease(p/.66);
  const engines=ease((p-.56)/.41);
  const vault=clamp(p-1);
  // A glimpse of the roof, a pause to charge, and a rapid climb. A small
  // settle sells the weight of the lantern at the instant it locks in.
  const lift=.53*ease(vault/.48)+.47*ease((vault-.67)/.285);
  const settle=.15*Math.sin(Math.PI*clamp((vault-.92)/.08));
  return {walls,engines,lift,wallY:-4.3*(1-walls),spireY:-12.7*(1-lift)+settle};
}

export function growKeep(core,outer,crown) {
  core.scale.setScalar(.88);
  return (_time,rank,_portrait,work=0)=>{
    const pose=buildPose(rank,work);
    outer.visible=pose.walls>0;
    outer.position.y=pose.wallY;
    crown.visible=pose.lift>0;
    crown.position.y=pose.spireY;
  };
}
