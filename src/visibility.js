import {MAGIC,inPowerArea} from "./battle.js";

export const showKeep=(battle,keep)=>battle.keepVisible(battle.player,keep);

// A warning can still reach your troops when its center lies in the fog.
// Scouting is shared by allies, even when the enemy stands on the revealed ground.
export function showZone(b,zone,side=b.player) {
  if (b.allied(side,zone.side)) return true;
  if (zone.name==="scout" || zone.name==="watch") return false;
  return b.visible(side,{x:zone.x,z:zone.z}) ||
    b.units.some(u=>b.allied(side,u.side) && u.hp>0 && inPowerArea(zone.name,zone,u));
}

// A network projectile or effect carries only coordinates. A castle enters
// sight at its nearest wall, so a point check at its center isn't sufficient.
function visibleImpact(b,side,point,canHitSite=false) {
  // Ordinary sight can reach past the patrol radius. A volley ending at
  // the guard must not give away a grove before discovery or after retreat.
  if(canHitSite && (!point.type || point.type==="site")) {
    const grove=b.towers.find(s=>s.hidden && s.x===point.x && s.z===point.z);
    if(grove) return b.siteInSight(side,grove);
  }
  const keep=b.keeps.find(k=>k.x===point.x && k.z===point.z);
  return keep ? b.keepVisible(side,keep) : b.visible(side,{x:point.x,z:point.z});
}

export function showShot(b,s,side=b.player) {
  if(s.kind==="meteor") return showZone(b,{name:"meteor",side:s.side,x:s.to.x,z:s.to.z},side);
  if(s.kind==="bolt" || s.kind==="stone") return b.keepVisible(side,b.keeps[s.side]) && b.visible(side,s.to);
  // The lightning originates at an enemy, who can already be back in fog.
  if(s.kind==="arc") return b.visible(side,s.from) && b.visible(side,s.to);
  if(s.kind==="tower") return visibleSite(b,side,s.from) && b.visible(side,s.to);
  return (b.allied(side,s.side) || b.visible(side,s.from)) && visibleImpact(b,side,s.to,true);
}

function visibleSite(b,side,point) {
  const site=b.towers.find(s=>s.x===point.x && s.z===point.z);
  return !!site && b.siteVisible(side,site);
}

// Gate sounds and visual effects together. Check again while drawing an
// effect in case a squad retreats, or the last scout falls mid-animation.
export function showEvent(b,e,side=b.player) {
  if(e.kind==="order") return e.side===undefined || e.side===side;
  if(["upgrade","rally","cancel","unlock","learn","discover","campReady","campSpent"].includes(e.kind)) return e.side===side;
  if(e.kind==="hero") return b.allied(side,e.side) || b.visible(side,{x:e.x,z:e.z});
  if(e.kind==="power") {
    if(!showZone(b,e,side)) return false;
    const kind=MAGIC[e.name].kind;
    if(b.allied(side,e.side) || !["instant","buff","curse"].includes(kind)) return true;
    // A visible aim point can overlap a hidden squad. Even the cast
    // sound would confirm its presence because these powers cannot miss.
    const friendly=kind!=="curse";
    return b.units.some(u=>u.hp>0 && u.effects?.[e.name]>b.time &&
      b.allied(e.side,u.side)===friendly && inPowerArea(e.name,e,u) && b.visible(side,u));
  }
  if(e.kind==="incoming" || e.kind==="meteor") return showZone(b,{...e,name:"meteor"},side);
  if(["capture","lost","build","built"].includes(e.kind)) return b.allied(side,e.side) || visibleSite(b,side,e);
  if((e.source==="bolt" || e.source==="stone") && !b.keepVisible(side,b.keeps[e.side])) return false;
  // A hit carries the attacker's side, but its location belongs to the target.
  if(e.kind==="hit") {
    // Defensive fire only targets units or watch jellies.
    const canHitSite=e.source!=="tower" && e.source!=="bolt" && e.source!=="stone";
    return visibleImpact(b,side,e,canHitSite);
  }
  if(e.kind==="bow" || e.kind==="fall") return b.allied(side,e.side) || visibleImpact(b,side,e);
  return b.visible(side,e);
}
