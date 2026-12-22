// Prism Crossing's middle road is clear after the first two squads have
// crossed the upper bridge. The practice guard is beyond the keep's arrows
// and far enough from both ends that neither squad engages while waiting.
export class ChargeDrill {
  constructor(battle) {
    this.battle=battle;
    this.goal={x:0,z:0,ground:true};
    battle.setRally(0,{x:-15,z:0});
  }

  update() {
    const b=this.battle;
    if(!this.rider) {
      this.rider=b.army(0).find(u=>u.type==="horse");
      if(!this.rider) return b.queues[0].some(q=>q.type==="horse")?"training":"recruit";
      b.setRally(0,null);
      this.guard=b.spawn(1,"sword",-8,0);
      this.guard.hold=true;
    }
    // A rally out of the gate is automatic. Only a player's ground order
    // sends the cavalry through the line. The battle writes knockAngle on
    // impact and keeps it even if a slow frame misses the entire fall.
    if(this.guard.knockdown>0) return "impact";
    if(Number.isFinite(this.guard.knockAngle) && this.rider.x>this.guard.x) return "done";
    return this.rider.order && !this.rider.order.rally?"riding":"ready";
  }
}
