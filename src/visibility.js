export const showKeep=(battle,keep)=>battle.keepVisible(battle.player,keep);

// A network projectile or effect carries only coordinates. A castle enters
// sight at its nearest wall, so a point check at its center isn't sufficient.
function visibleImpact(b,side,point) {
  const keep=b.keeps.find(k=>k.x===point.x && k.z===point.z);
  return keep ? b.keepVisible(side,keep) : b.visible(side,{x:point.x,z:point.z});
}

export function showShot(b,s,side=b.player) {
  if(s.kind==="meteor") return s.side===side || b.visible(side,s.to);
  if(s.kind==="bolt") return b.keepVisible(side,b.keeps[s.side]) && b.visible(side,s.to);
  if(s.kind==="tower") return b.visible(side,s.to);
  return (s.side===side || b.visible(side,s.from)) && visibleImpact(b,side,s.to);
}

// Gate sounds and visual effects together. Check again while drawing an
// effect in case a squad retreats, or the last scout falls mid-animation.
export function showEvent(b,e,side=b.player) {
  if(e.kind==="order") return e.side===undefined || e.side===side;
  if(e.kind==="upgrade" || e.kind==="rally" || e.kind==="cancel") return e.side===side;
  if(["capture","lost","build","built"].includes(e.kind)) return true;
  if(e.source==="bolt" && !b.keepVisible(side,b.keeps[e.side])) return false;
  // A hit carries the attacker's side, but its location belongs to the target.
  if(e.kind==="hit" || e.kind==="eclipse") return visibleImpact(b,side,e);
  if(e.kind==="bow" || e.kind==="fall") return e.side===side || visibleImpact(b,side,e);
  return b.visible(side,e);
}
