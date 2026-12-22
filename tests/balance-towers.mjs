// Stock AI with fog, income, castle research and the complete hero roster.
// Replay each tower buyer's game disabling only that commander's tower timer.
// Before the first order the two worlds are identical, so a seat that never
// buys has no counterfactual change. Reuse that result without a second run.
//   MAPS=0 LEVELS=1 node tests/balance-towers.mjs
//   REPORT=towers.json node tests/balance-towers.mjs [src/battle.js]
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const source=pathToFileURL(resolve(process.argv[2]??"src/battle.js"));
const {Battle,REALMS,TOWER,DRAW,TYPES}=await import(source);
const opening=process.env.OPENING;
if(opening) assert.ok(TYPES.includes(opening),"OPENING must be a basic troop type");
const {MAPS,mapLayouts}=await import(new URL("./maps.js",source));
const list=(k,d)=>process.env[k]?.split(",").map(Number)??d;
const maps=list("MAPS",MAPS.map(m=>m.id)),levels=list("LEVELS",[1,2]);
const limit=Number(process.env.LIMIT??1800);
assert.ok(Number.isFinite(limit)&&limit>0);
assert.ok(maps.every(id=>MAPS[id])&&levels.every(id=>[0,1,2].includes(id)));
const round=n=>Math.round(n*10)/10;
const at=b=>round(b.time);
const mean=ns=>ns.length?round(ns.reduce((a,b)=>a+b,0)/ns.length):null;
const med=ns=>ns.length?ns.sort((a,b)=>a-b)[Math.floor(ns.length/2)]:null;

class Trial extends Battle {
  constructor(map,layout,level,factions,omit) {
    super(0,level,true,{map,layout,factions,bots:factions.map((_,i)=>i)});
    if(!this.multi) this.plans=this.seats.map(i=>this.botPlan(i));
    if(omit!==null) this.plans[omit].nextTower=Infinity;
    this.posts=new Map();
    this.stats=this.seats.map(()=>({towers:[],income:0,flags:0,sites:0,army:0}));
    this.started=true;
  }
  recruit(side,type) {
    // Let each bot earn its selected first purchase before resuming its plan.
    return super.recruit(side,opening && !this.recruited[side]?opening:type);
  }
  think(side) {
    if(this.multi) return super.think(side);
    const {player,enemy}=this;
    this.player=1-side;
    this.enemy=side;
    try { super.think(side,this.plans[side]); }
    finally { this.player=player; this.enemy=enemy; }
  }
  event(kind,atPoint,detail) {
    super.event(kind,atPoint,detail);
    if(kind==="spawn") this.stats[detail.side].army++;
    if(kind==="capture") {
      this.stats[detail.side].sites++;
      if(!atPoint.grove) this.stats[detail.side].flags++;
    }
    if(kind==="build") {
      const log={start:at(this),damage:0,kills:0,shots:0,yield:0};
      this.stats[detail.side].towers.push(log);
      this.posts.set(atPoint,log);
    } else if(kind==="built") this.posts.get(atPoint).ready=at(this);

  }
  clearSite(site) {
    const post=this.posts.get(site);
    if(post) {
      post.end=at(this);
      if(!site.hp) post.lost=at(this);
      this.posts.delete(site);
    }
    super.clearSite(site);
  }
  shoot(u,t,damage) {
    super.shoot(u,t,damage);
    if(u.type!=="tower") return;
    const shot=this.shots.at(-1);
    const site=this.towers.find(s=>s.id===u.id);
    shot.post=this.posts.get(site);
    shot.post.shots++;
  }
  impact(shot) {
    if(!shot.post || shot.to.hp<=0) return super.impact(shot);
    const before=shot.to.hp;
    super.impact(shot);
    shot.post.damage+=Math.max(0,before-shot.to.hp);
    if(!shot.to.hp) shot.post.kills++;
  }
  refuge(u) {
    const post=super.refuge(u);
    if(post) {
      const log=this.posts.get(post);
      log.heals=(log.heals??0)+Math.min(u.max-u.hp,TOWER.heal/30);
      if(!log.shots) log.helped=true;
    }
    return post;
  }
  sample() {
    // Sample control once per second to keep this sweep cheap. Do not count
    // income from a contested site or after the owner's elimination.
    for (const s of this.towers) {
      if (s.side===null || s.contested) continue;
      this.stats[s.side].income++;
      if(s.built) this.posts.get(s).yield++;
    }
  }
}
function* lineups(seats,left=REALMS.map((_,i)=>i),line=[]) {
  if(line.length===seats) yield line;
  else for (const i of left) yield* lineups(seats,left.filter(j=>j!==i),[...line,i]);
}
function play(map,layout,level,factions,omit=null) {
  const b=new Trial(map,layout,level,factions,omit);
  for(let t=1;t<=limit*30 && b.winner===null;t++) {
    b.step(1/30);
    if(t%30===0)b.sample();
    b.events.length=0;
  }
  if(omit!==null) assert.equal(b.stats[omit].towers.length,0);
  for(const i of b.seats) {
    const stat=b.stats[i];
    stat.kills=b.kills[i];
    stat.castle=b.upgrades[i].castle;
    for(const p of stat.towers) {
      p.end??=at(b);
      p.damage=round(p.damage);
      if(p.heals) p.heals=round(p.heals);
    }
  }
  return {map,layout,level,factions,winner:b.winner,seconds:at(b),stats:b.stats};
}
function report(rows) {
  const seats=rows.flatMap(r=>r.stats.map((s,i)=>({...s,won:r.winner===i,valid:r.winner!==null&&r.winner!==DRAW})));
  const pairs=seats.filter(s=>s.valid&&s.noTower?.valid);
  const towers=seats.flatMap(s=>s.towers),built=towers.filter(t=>t.ready);
  const wins=pairs.filter(s=>s.won).length,skips=pairs.filter(s=>s.noTower.won).length;
  return {games:rows.length,seconds:med(rows.map(r=>r.seconds)),seats:seats.length,buyers:pairs.length,
    ordered:towers.length,built:built.length,breached:built.filter(t=>t.lost).length,
    neverFired:built.filter(t=>!t.shots).length,medianLife:med(built.map(t=>round(t.end-t.ready))),
    medianDamage:med(built.map(t=>t.damage)),meanDamage:mean(built.map(t=>t.damage)),
    towerKills:built.reduce((n,t)=>n+t.kills,0),uncontestedSeconds:mean(built.map(t=>t.yield)),
    wins,skips,addedIncomeSeconds:mean(pairs.map(s=>s.income-s.noTower.income)),
    extraSquads:mean(pairs.map(s=>s.army-s.noTower.army)),
    runs:rows.length+seats.filter(s=>s.noTower).length,
    timeouts:rows.filter(r=>r.winner===null).length+seats.filter(s=>s.noTower?.winner===null).length};
}
const results=[];
for (const level of levels) for (const map of maps) {
  const batch=[];
  for(let layout=0;layout<mapLayouts(map);layout++) for(const factions of lineups(MAPS[map].players)) {
    const row=play(map,layout,level,factions);
    for(const [i,s] of row.stats.entries()) if(s.towers.length && !process.env.STOCK_ONLY) {
      const alt=play(map,layout,level,factions,i);
      const {income,army,sites,flags,kills,castle}=alt.stats[i];
      s.noTower={winner:alt.winner,won:alt.winner===i,valid:alt.winner!==null&&alt.winner!==DRAW,seconds:alt.seconds,income,army,sites,flags,kills,castle};
    }
    batch.push(row);
  }
  results.push(...batch);
  console.log(MAPS[map].name,level,JSON.stringify(report(batch)));
  if(process.env.REPORT)await writeFile(process.env.REPORT,JSON.stringify(results));
}
console.log("All",JSON.stringify(report(results)));
