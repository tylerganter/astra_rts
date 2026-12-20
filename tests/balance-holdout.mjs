// Replay two symmetric openings, keeping the one free sword.
// Both commanders then follow their production AI. No free units, modified
// income or out-of-vision orders. Full distinct lineups or mirrored FFAs.
//   OPEN=scout,mounted REPORT=holdout.json node tests/balance-holdout.mjs [src/battle.js]
//   MIRROR=1 OPEN=stock,scout,mounted REPORT=mirror.json node tests/balance-holdout.mjs
//   MIRROR=pairs MAPS=7 OPEN=stock,scout,mounted node tests/balance-holdout.mjs
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const src=pathToFileURL(resolve(process.argv[2]??"src/battle.js"));
const {Battle,REALMS}=await import(src);
const {MAPS,mapLayouts}=await import(new URL("./maps.js",src));

const env=process.env,mirror=env.MIRROR==="pairs"?"pairs":env.MIRROR==="1",seconds=Number(env.LIMIT??1800);
const policies={stock:[],scout:["sword","bow"],mounted:["horse","pike"]};
const openings=(env.OPEN??"scout,mounted").split(",");
const maps=env.MAPS?.split(",").map(Number)??MAPS.filter(m=>!mirror || m.players>2).map(m=>m.id);
const levels=env.LEVELS?.split(",").map(Number)??[1,2];
assert.ok(levels.every(v=>[0,1,2].includes(v)));
assert.ok(openings.every(k=>Object.hasOwn(policies,k)));
assert.ok(maps.every(k=>MAPS[k]));
assert.ok(Number.isFinite(seconds) && seconds>0);

class Trial extends Battle {
  constructor(options,difficulty,opening) {
    super(0,difficulty,true,options);
    this.script=policies[opening];
    this.buys=this.seats.map(()=>0);
    this.sites=this.seats.map(()=>0);
    if(!this.multi) this.plans=this.seats.map(i=>this.botPlan(i));
    this.started=true;
  }
  think(side) {
    if(this.multi) return super.think(side);
    this.player=1-side;
    this.enemy=side;
    try { super.think(side,this.plans[side]); }
    finally { this.player=0; this.enemy=1; }
  }
  recruit(side,type) {
    const ok=super.recruit(side,this.script[this.buys[side]]??type);
    if(ok) this.buys[side]++;
    return ok;
  }
}
function* assign(n,pool=REALMS.map((_,f)=>f),picked=[]) {
  if(mirror==="pairs") {
    assert.equal(n,4);
    for(const f of pool) for(const g of pool) if(f!==g) yield [f,g,g,f];
  } else if(mirror) {
    for(const f of pool) yield Array(n).fill(f);
  } else if(picked.length===n) yield picked;
  else for(const f of pool) yield* assign(n,pool.filter(g=>g!==f),[...picked,f]);
}
function run(map,layout,level,factions,opening) {
  const b=new Trial({map,layout,factions,bots:factions.map((_,i)=>i)},level,opening);
  let firstOut=null;
  for(let t=0;t<30*seconds && b.winner===null;t++) {
    b.step(1/30);
    if(!firstOut && b.eliminated.some(Boolean)) firstOut=Math.round(b.time);
    for(const e of b.events) if(e.kind==="capture") b.sites[e.side]++;
    b.events.length=0;
  }
  if(seconds>=90) assert.ok(b.buys.every(n=>n>=b.script.length));
  return {opening,mirror,map,layout,level,factions,winner:b.winner,seconds:Math.round(b.time),
    firstOut,sites:b.sites,kills:b.kills,hp:b.keeps.map(k=>Math.round(k.hp)),buys:b.buys};
}
function summarize(rows) {
  const count=fn=>rows.filter(fn).length;
  const durations=rows.map(r=>r.seconds).sort((a,b)=>a-b);
  return {games:rows.length,timeouts:count(r=>r.winner===null),draws:count(r=>r.winner===-1),
    seats:rows[0].factions.map((_,i)=>count(r=>r.winner===i)),
    factions:REALMS.map((_,f)=>count(r=>r.factions[r.winner]===f)),
    p50:durations[Math.floor(rows.length*.5)],p95:durations[Math.floor(rows.length*.95)],max:durations.at(-1)};
}
const results=[];
for(const opening of openings) for(const level of levels) for(const map of maps) {
  const group=[];
  for(let layout=0;layout<mapLayouts(map);layout++) for(const factions of assign(MAPS[map].players)) {
    group.push(run(map,layout,level,factions,opening));
  }
  console.log(opening,level,MAPS[map].slug,JSON.stringify(summarize(group)));
  results.push(...group);
  if(env.REPORT) await writeFile(env.REPORT,JSON.stringify(results));
}
