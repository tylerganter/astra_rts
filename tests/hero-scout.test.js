import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER} from "../src/battle.js";

test("Marina can win a shared grove for each Delta gate while archers stay home",()=>{
  for (const layout of [0,1]) for (const side of [0,1,2]) {
    const b=new Battle(0,2,true,{map:6,layout,factions:[2,2,2]});
    const home=b.towers.find(s=>s.home===side);
    Object.assign(home,{side,hp:TOWER.wardHP,max:TOWER.wardHP});
    b.units.length=0;
    const start=b.map.starts[side],gate=[start.x+5*start.dx,start.z+5*start.dz];
    const scout=b.spawn(side,b.heroType(side),...gate);
    const archers=b.spawn(side,"bow",...gate);
    b.raid(b.army(side),[],side,b.botPlan(side));
    const site=b.towers.find(s=>s.x===scout.order?.x && s.z===scout.order?.z);
    assert.ok(site?.grove && site.home===undefined);
    assert.equal(archers.order,null);
    b.started=true;
    for (let i=0;i<30*20 && site.side!==side;i++) b.step(1/30);
    assert.equal(site.side,side);
    assert.ok(b.heroes[side].xp>0);
  }
});
