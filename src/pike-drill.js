import {distance} from "./battle.js";

// On Prism Crossing this lane runs from the far bank down to the camp.
// It clears the earlier scout fight and the watchtower's firing range.
export class PikeDrill {
  constructor(battle,pikes) {
    this.battle=battle;
    this.pikes=pikes;
    this.post={x:11.7,z:2.4,ground:true};
  }
  update() {
    const {battle:b,pikes,post}=this;
    if(!this.enemy) {
      if(pikes.order && !pikes.order.rally) return "moving";
      if(distance(pikes,post)>.4) return "position";
      // Both squads can wait here indefinitely while the player reads.
      this.enemy=b.spawn(1,"horse",15,-4.5);
      this.enemy.angle=Math.atan2(pikes.x-this.enemy.x,pikes.z-this.enemy.z);
      this.enemy.hold=true;
    }
    const {enemy}=this;
    if(!pikes.hold && !this.charging) return "ready";
    if(!this.charging) {
      this.charging=true;
      // Aim beyond the pikes just like the player's earlier trample.
      const {x,z}=b.farGrove;
      b.command([enemy],{x,z});
    }
    // The real impale attack breaks the charge and sets the brace timer.
    if(pikes.brace>0) this.stopped=true;
    if(!enemy.hp) return "done";
    return this.stopped?"stopped":"charging";
  }
}
