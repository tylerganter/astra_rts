// Production AI, normal fog and economy, all ordered distinct lineups on both
// layouts. COMPARE=1 replays each match once per seat, changing only that
// commander's hero purchase timer. The same bot still buys its usual army.
//   MAPS=0 LEVELS=1 node tests/balance-heroes.mjs
//   COMPARE=1 REPORT=heroes.json node tests/balance-heroes.mjs [src/battle.js]
//   COMPARE=early enables the same timer immediately upon capture or combat.
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const source=pathToFileURL(resolve(process.argv[2]??"src/battle.js"));
const {Battle,REALMS,DRAW,ROSTER}=await import(source);
const {MAPS,mapLayouts}=await import(new URL("./maps.js",source));
const list=(name,defaults)=>process.env[name]?.split(",").map(Number)??defaults;
const maps=list("MAPS",MAPS.map(m=>m.id)),levels=list("LEVELS",[1,2]);
const early=process.env.COMPARE==="early";
const compare=early||process.env.COMPARE==="1",limit=Number(process.env.LIMIT??1800);
assert.ok(Number.isFinite(limit) && limit>0,"Invalid LIMIT");
assert.ok(maps.every(id=>MAPS[id]),"Invalid MAPS");
assert.ok(levels.every(n=>[0,1,2].includes(n)),"Invalid LEVELS");
const at=b=>Math.round(b.time*10)/10;

class Trial extends Battle {
  constructor(map,layout,level,factions,omit) {
    super(0,level,true,{map,layout,factions,bots:factions.map((_,i)=>i)});
    if (!this.multi) this.plans=this.seats.map(i=>this.botPlan(i));
    if (omit!==null) this.plans[omit].nextHero=early?0:Infinity;
    this.stats=this.seats.map(i=>({type:this.heroType(i),unlock:null,orders:[],lives:[],levels:[],sites:0,fortified:[],research:[]}));
    this.leaders=[];
    this.started=true;
  }
  think(side) {
    if (this.multi) return super.think(side);
    // A duel normally has one bot facing the human player. Give each bot
    // its own plan and point it at the other seat just during its decision.
    const {player,enemy}=this;
    this.player=1-side;
    this.enemy=side;
    try { super.think(side,this.plans[side]); }
    finally { this.player=player; this.enemy=enemy; }
  }
  recruit(side,type) {
    const stat=this.stats[side];
    if (type!==stat.type) return super.recruit(side,type);
    const gold=this.gold[side],cost=this.price(side,type);
    const item=super.recruit(side,type);
    if (item) {
      assert.ok(this.heroes[side].unlocked);
      assert.ok(Math.abs(gold-this.gold[side]-cost)<1e-6,"Hero charged a different price than quoted");
      stat.orders.push({time:at(this),cost,army:this.army(side).length});
    }
    return item;
  }
  spawn(side,type,x,z) {
    const u=super.spawn(side,type,x,z);
    const stat=this.stats?.[side];
    if (stat && ROSTER[type].elite) stat.champion??=at(this);
    if (stat && ROSTER[type].castle===1) stat.specialist??=at(this);
    if (stat?.type===type) {
      assert.ok(!this.leaders[side]?.hp,"Duplicate hero");
      this.leaders[side]=u;
      stat.lives.push({start:at(this),level:u.level});
    }
    return u;
  }
  observe() {
    for (const e of this.events) {
      if (e.kind==="capture") this.stats[e.side].sites++;
      if (e.kind==="upgrade") {
        const stat=this.stats[e.side];
        stat.research.push([e.upgrade,at(this)]);
        if(e.upgrade==="castle") stat.fortified.push(at(this));
      }
    }
    for (const i of this.seats) {
      const stat=this.stats[i],state=this.heroes[i];
      if (stat.unlock===null && state.unlocked) {
        stat.unlock=at(this);
        stat.by=this.events.some(e=>e.kind==="capture" && e.side===i)?"capture":"combat";
      }
      const u=this.leaders[i];
      if (!u) continue;
      stat.levels[u.level-1]??=at(this);
      if (u.hp<=0) {
        stat.lives.at(-1).end=at(this);
        this.leaders[i]=null;
      }
    }
    this.events.length=0;
  }
}

function* lineups(seats,left=REALMS.map((_,i)=>i),line=[]) {
  if (line.length===seats) yield line;
  else for (const i of left) yield* lineups(seats,left.filter(j=>j!==i),[...line,i]);
}

function match(map,layout,level,factions,omit=null) {
  const b=new Trial(map,layout,level,factions,omit);
  for (let i=0;i<30*limit && b.winner===null;i++) {
    b.step(1/30);
    b.observe();
  }
  if (!early && omit!==null) assert.equal(b.stats[omit].orders.length,0,"Omitted commander bought a hero");
  for (const i of b.seats) Object.assign(b.stats[i],{xp:b.heroes[i].xp,kills:b.kills[i],castle:b.upgrades[i].castle});
  return {map,layout,level,factions,omit,winner:b.winner,seconds:at(b),stats:b.stats};
}

function summarize(batch) {
  const stock=batch.filter(r=>r.omit===null);
  const median=ns=>ns.length ? ns.sort((a,b)=>a-b)[Math.floor(ns.length/2)] : null;
  const valid=r=>r.winner!==null && r.winner!==DRAW;
  const factions=REALMS.map((name,f)=>{
    const games=stock.filter(r=>r.factions.includes(f));
    const stats=games.map(r=>r.stats[r.factions.indexOf(f)]);
    const pairs=batch.filter(r=>r.omit!==null && r.factions[r.omit]===f && valid(r) && r.control!==null && r.control!==DRAW);
    const count=fn=>stats.filter(fn).length;
    return {name,seats:stats.length,wins:games.filter(r=>r.factions[r.winner]===f).length,
      unlocked:count(s=>s.unlock!==null),captured:count(s=>s.by==="capture"),
      bought:count(s=>s.orders.length),firstBuy:median(stats.filter(s=>s.orders.length).map(s=>s.orders[0].time)),
      fielded:count(s=>s.lives.length),level2:count(s=>s.levels.length>=2),level3:count(s=>s.levels.length>=3),
      level5:count(s=>s.levels.length>=5),champions:count(s=>s.champion),
      lost:count(s=>s.lives[0]?.end),rebought:count(s=>s.orders.length>=2),revived:count(s=>s.lives.length>=2),
      ...(compare?{paired:pairs.length,withHero:pairs.filter(r=>r.omit===r.control).length,
        [early?"earlyHero":"withoutHero"]:pairs.filter(r=>r.omit===r.winner).length}:{})};
  });
  return {games:batch.length,timeouts:batch.filter(r=>r.winner===null).length,
    draws:batch.filter(r=>r.winner===DRAW).length,median:median(stock.map(r=>r.seconds)),factions};
}

const results=[];
for (const level of levels) for (const map of maps) {
  const batch=[];
  for (let layout=0;layout<mapLayouts(map);layout++) for (const factions of lineups(MAPS[map].players)) {
    const original=match(map,layout,level,factions);
    batch.push(original);
    if (compare) for (const seat of factions.keys()) {
      batch.push({...match(map,layout,level,factions,seat),control:original.winner});
    }
  }
  console.log(MAPS[map].name,level,JSON.stringify(summarize(batch)));
  results.push(...batch);
  if (process.env.REPORT) await writeFile(process.env.REPORT,JSON.stringify(results));
}
console.log("All",JSON.stringify(summarize(results)));
