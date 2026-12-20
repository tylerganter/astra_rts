import {MAGIC,distance} from "./battle.js";

export const showKeep=(battle,keep)=>battle.keepVisible(battle.player,keep);

// A warning can still reach your troops when its center lies in the fog.
// Scouting is private, even if the enemy stands on the revealed ground.
export function showZone(b,zone,side=b.player) {
  if (zone.side===side) return true;
  if (zone.name==="scout" || zone.name==="watch") return false;
  return b.visible(side,{x:zone.x,z:zone.z}) ||
    b.units.some(u=>u.side===side && u.hp>0 && distance(u,zone)<=MAGIC[zone.name]?.radius);
}

// A network projectile or effect carries only coordinates. A castle enters
// sight at its nearest wall, so a point check at its center isn't sufficient.
function visibleImpact(b,side,point) {
  const keep=b.keeps.find(k=>k.x===point.x && k.z===point.z);
  return keep ? b.keepVisible(side,keep) : b.visible(side,{x:point.x,z:point.z});
}

export function showShot(b,s,side=b.player) {
  if(s.kind==="meteor") return showZone(b,{name:"meteor",side:s.side,x:s.to.x,z:s.to.z},side);
  if(s.kind==="bolt" || s.kind==="stone") return b.keepVisible(side,b.keeps[s.side]) && b.visible(side,s.to);
  if(s.kind==="tower") return visibleSite(b,side,s.from) && b.visible(side,s.to);
  return (s.side===side || b.visible(side,s.from)) && visibleImpact(b,side,s.to);
}

function visibleSite(b,side,point) {
  const site=b.towers.find(s=>s.x===point.x && s.z===point.z);
  return !!site && b.siteVisible(side,site);
}

// Gate sounds and visual effects together. Check again while drawing an
// effect in case a squad retreats, or the last scout falls mid-animation.
export function showEvent(b,e,side=b.player) {
  if(e.kind==="order") return e.side===undefined || e.side===side;
  if(["upgrade","rally","cancel","unlock","learn","discover"].includes(e.kind)) return e.side===side;
  if(e.kind==="hero") return e.side===side || b.visible(side,{x:e.x,z:e.z});
  if(e.kind==="power") return showZone(b,e,side);
  if(e.kind==="incoming" || e.kind==="meteor") return showZone(b,{...e,name:"meteor"},side);
  if(["capture","lost","build","built"].includes(e.kind)) return e.side===side || visibleSite(b,side,e);
  if((e.source==="bolt" || e.source==="stone") && !b.keepVisible(side,b.keeps[e.side])) return false;
  // A hit carries the attacker's side, but its location belongs to the target.
  if(e.kind==="hit") return visibleImpact(b,side,e);
  if(e.kind==="bow" || e.kind==="fall") return e.side===side || visibleImpact(b,side,e);
  return b.visible(side,e);
}
