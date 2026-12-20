// The original silhouette is the keep. On the first build, a separate outer
// ward emerges from ground level. The high works come last. All the original
// structures stay in the scene as the footprint grows around them.
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const smooth=t=>t*t*(3-2*t);

export function growKeep(core,outer,crown) {
  const pieces=[outer,crown];
  return (_time,rank,portrait,work=0)=>{
    const progress=rank+(reduced.matches?0:work);
    const scale=.848+Math.min(2,progress)*.065;
    core.scale.set(scale,scale,scale);
    for (let i=0;i<pieces.length;i++) {
      const g=pieces[i], p=Math.max(0,Math.min(1,progress-i));
      g.visible=p>0;
      if(!g.visible) continue;
      const rise=smooth(p);
      g.scale.set(.82+.18*rise,.09+.91*rise,.85+.15*rise);
      g.position.y=-.27*(1-rise);
    }
  };
}
