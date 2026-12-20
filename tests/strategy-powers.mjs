// A simulated human uses only unlocked spells, visible enemy squads, public
// landmarks and the known keep objective. Also supports replay on the V1 tag.
export function planPower(b,side,magic,distance,variant=0,smart=true) {
  const home=b.keeps[side],goal=b.keeps[1-side], allies=b.army(side);
  const foes=b.army(1-side).filter(u=>b.visible(side,u));
  if(b.learn) {
    const path=[[0,1,1,1],[0,0,0,0],[1,1,0,1],[0,0,1,0]][variant%4];
    const choices=b.choices?b.choices(side).map((pair,i)=>pair[path[i]]):[
      [side?"mirage":"heal", "meteor","ward","siege"],
      [side?"mirage":"heal",side?"rain":"roots",side?"swarm":"stampede",side?"eclipse":"solar"],
      ["scout","meteor",side?"swarm":"stampede","siege"],
      [side?"mirage":"heal",side?"rain":"roots","ward",side?"eclipse":"solar"]
    ][variant%4];
    b.learn(side,choices[b.powers[side].length]);
  }
  const spells=b.powers?[...b.powers[side]].reverse():["meteor","heal"];
  for(const id of spells) {
    if(b.cooldownsBySide[side][id]>0) continue;
    const radius=magic[id].radius;
    const heal=id==="heal" || id==="tidepool",ward=["ward","kindle","current"].includes(id),offense=["solar","eclipse","tempest","volcano"].includes(id);
    const army=heal || ward || id==="siege" ? allies:foes;
    const advance=allies.filter(u=>distance(goal,u)<=10);
    if (offense && advance.length) return {spell:id,point:{x:goal.x,z:goal.z},side};
    if (offense) continue;
    if (id==="watch" && b.jellies.some(j=>j.side===side)) continue;
    if (id==="scout" || id==="watch") {
      if(!foes.length) return {spell:id,point:{x:goal.x*.7,z:0},side};
      continue;
    }
    const value=u=>heal? Math.min(u.max-u.hp,150)/115:
      id==="siege"? Number(distance(goal,u)<=10):
      ward? Number(b.time-u.lastHurt<3||distance(goal,u)<=10)*.6:
      id==="mirage" && !allies.some(a=>distance(a,u)<=9)?0:
      distance(u,home)<9||u.hp>390?1:.59;
    let best,highest=0;
    for(const c of army) {
      const score=army.reduce((n,u)=>n+(distance(c,u)<=radius?value(u):0),0);
      if(score>highest) {highest=score;best=c}
      if(!smart && score>=1) break;
    }
    if(highest>=1) return {spell:id,point:{x:best.x,z:best.z},side};
  }
}
