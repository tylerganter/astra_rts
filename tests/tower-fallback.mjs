// Compare the same defend order with and without watchtower healing.
//   node tests/tower-fallback.mjs
// No bot logic, upgrades, spells or external assets are needed.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {Battle,TOWER} from "../src/battle.js";

class NoRefuge extends Battle {
  refuge() { return null; }
}
const step=1/30;
const groups=[
  ["sword","sword"],["sword","bow"],["horse","bow"],["horse","horse"],
  ["pike","bow"],["pike","pike"],["bow","bow"],["horse"],["sword","pike"]
];

export function defendBridge({guard,health,lead,attack},healing=true) {
  // A wounded Gloam squad falls back along the bank on Firefly Fen.
  // Gloam has no passive regeneration. The castle is well out of range.
  const Model=healing?Battle:NoRefuge;
  const b=new Model(0,1,true,{map:3,layout:0,factions:[0,1]});
  b.started=true;
  b.units.length=0;
  const site=b.towers[0];
  Object.assign(site,{side:1,hp:TOWER.wardHP,max:TOWER.wardHP});
  b.gold[1]=TOWER.cost;
  assert.ok(b.buildTower(1,0));
  b.capture(TOWER.build);
  assert.ok(site.built);
  const defender=b.spawn(1,guard,site.x+12,site.z);
  b.hurt(defender,defender.max*(1-health),true,false,0);
  b.command([defender],site);
  for(let i=0;i<30*lead;i++) b.step(step);
  const beforeRaid=Math.round(defender.hp);
  const raiders=attack.map((kind,i)=>b.spawn(0,kind,site.x-10,site.z+(i-(attack.length-1)/2)*3.2));
  b.command(raiders,site,site);
  for(let i=0;i<30*55;i++) {
    b.step(step);
    if(site.side!==1 || (!b.army(0).length && !b.shots.length)) break;
  }
  return {held:site.side===1,beforeRaid,guardHP:Math.round(defender.hp),towerHP:Math.round(site.hp)};
}

export function pairedRaids() {
  const results=[];
  for(const guard of ["sword","pike","bow","horse"]) for(const health of [.25,.5,.75]) {
    for(const lead of [10,15,20]) for(const attack of groups) {
      const scenario={guard,health,lead,attack};
      results.push({...scenario,without:defendBridge(scenario,false),with:defendBridge(scenario)});
    }
  }
  return results;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const rows=pairedRaids();
  const summarize=tests=>({
    raids:tests.length,
    heldWithout:tests.filter(r=>r.without.held).length,
    heldWith:tests.filter(r=>r.with.held).length,
    saved:tests.filter(r=>!r.without.held && r.with.held).length,
    lost:tests.filter(r=>r.without.held && !r.with.held).length
  });
  for(const guard of ["sword","pike","bow","horse"])
    console.log(guard,JSON.stringify(summarize(rows.filter(r=>r.guard===guard))));
  console.log("All",JSON.stringify(summarize(rows)));
}
