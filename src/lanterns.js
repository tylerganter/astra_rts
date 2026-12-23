import {paletteSlots} from "./team-colors.js";
import {disco} from "./disco.js";
import {watchJelly} from "./watch-glass.js";

export function lanterns(scene,map) {
  const dance=disco(scene,map);
  // Only Tide's vision ability creates a jelly. Reuse a rig by palette
  // slot so rematches on the same map can safely swap factions.
  const sentries=new Map();
  return (time,portrait,battle)=>{
    dance(time,portrait);
    if(!battle.jellies.length && !sentries.size) return;
    const slots=paletteSlots(battle.factions);
    for(const j of battle.jellies) {
      const slot=slots[j.side];
      if(!sentries.has(slot) && battle.visible(battle.player,j)) sentries.set(slot,watchJelly(scene,slot,map));
    }
    for(const [slot,draw] of sentries) {
      draw(time,portrait,battle.jellies.find(j=>slots[j.side]===slot && battle.visible(battle.player,j)));
    }
  };
}
