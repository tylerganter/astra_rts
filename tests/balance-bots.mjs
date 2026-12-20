// Production AI vs production AI. Each side sees its own fog of war, uses
// regular resources and starts with its normal sword. These are deterministic
// scenarios, not predictions of human win rates.
//   node tests/balance-bots.mjs [src/battle.js]
//   LEVELS=1,2 MAPS=0,1,2,3,4,5 LIMIT=900 REPORT=duels.json node tests/balance-bots.mjs
//   ONLY=0 FIRST_SAGE=bow node tests/balance-bots.mjs  # replace Bloom's first planned sage
//   ONLY=0 FIRST_BUY=sage node tests/balance-bots.mjs  # force Bloom's opening purchase
//   TUNE='{"sage":{"cost":120}}' node tests/balance-bots.mjs
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {MAPS,mapLayouts} from "../src/maps.js";

const {Battle,REALMS,ROSTER,rosterFor,DRAW}=await import(pathToFileURL(resolve(process.argv[2]||"src/battle.js")));
const opts=process.env;
const list=(name,defs)=>opts[name]?.split(",").map(Number)??defs;
const maps=list("MAPS",MAPS.filter(m=>m.players===2).map(m=>m.id));
const levels=list("LEVELS",[1,2]);
const limit=Number(opts.LIMIT??900);
const factions=REALMS.map((_,id)=>id);
const records=[];
for(const [type,fields] of Object.entries(JSON.parse(opts.TUNE??"{}"))) for(const [key,n] of Object.entries(fields)) {
  if (!Number.isFinite(n) || n<=0 || typeof ROSTER[type]?.[key]!=="number") throw Error("Bad TUNE");
  ROSTER[type][key]=n;
}
if (!Number.isFinite(limit) || limit<=0) throw Error("Bad LIMIT");
if (!levels.every(i=>[0,1,2].includes(i))) throw Error("Bad LEVELS");
if (!maps.every(i=>MAPS[i]?.players===2)) throw Error("Expected a duel map");
if (opts.ONLY && !factions.includes(+opts.ONLY)) throw Error("Invalid faction for ONLY");
if (opts.FIRST_SAGE && opts.FIRST_BUY) throw Error("Choose only one purchase override");
for (const type of [opts.FIRST_SAGE,opts.FIRST_BUY]) {
  if (type && (!rosterFor(0).includes(type) || ROSTER[type].elite)) throw Error("Expected a starting Bloom unit");
}

class BotDuel extends Battle {
  constructor(level,map,layout,lineup) {
    super(0,level,true,{map,layout,factions:lineup,bots:[0,1]});
    this.plans=this.seats.map(i=>this.botPlan(i));
    this.log=this.seats.map(()=>({units:{},healed:0,sites:0}));
    this.started=true;
  }
  think(side) {
    // The duel AI targets the human seat. Set the opponent for just this
    // decision, and give each commander its own attack and purchase timers.
    const {player,enemy}=this;
    this.player=1-side;
    this.enemy=side;
    try { super.think(side,this.plans[side]); }
    finally { this.player=player; this.enemy=enemy; }
  }
  recruit(side,type) {
    const row=this.log[side];
    const bloom=this.factions[side]===0;
    const opener=bloom && opts.FIRST_BUY && !Object.keys(row.units).length;
    const replace=bloom && opts.FIRST_SAGE && type==="sage" && !row.replaced;
    if (opener) type=opts.FIRST_BUY;
    if (replace) type=opts.FIRST_SAGE;
    const result=super.recruit(side,type);
    if (result) {
      row.units[type]=(row.units[type]??0)+1;
      if (replace) row.replaced=true;
    }
    return result;
  }
  mend(u) {
    // Isolate the sage's contribution from passive and magic healing.
    if (this.time<u.nextPulse) return;
    const health=()=>this.units.reduce((sum,v)=>v.side===u.side?sum+v.hp:sum,0);
    const before=health();
    super.mend(u);
    this.log[u.side].healed+=health()-before;
  }
}

function match(level,map,layout,lineup) {
  const b=new BotDuel(level,map,layout,lineup);
  for(let tick=0;tick<limit*30 && b.winner===null;tick++) {
    b.step(1/30);
    for (const e of b.events) if(e.kind==="capture") b.log[e.side].sites++;
    b.events.length=0;
  }
  for(const i of b.seats) Object.assign(b.log[i],{kills:b.kills[i],hp:Math.round(b.keeps[i].hp),
    upgrades:b.upgrades[i],healed:Math.round(b.log[i].healed),powers:b.powers[i]});
  return {map,layout,level,factions:lineup,winner:b.winner,seconds:Math.round(b.time),stats:b.log};
}

function summarize(rows) {
  const median=ns=>ns.sort((a,b)=>a-b)[Math.floor(ns.length/2)];
  const count=fn=>rows.filter(fn).length;
  const matrix=factions.map(a=>factions.map(b=>count(r=>r.factions[r.winner]===a && r.factions[1-r.winner]===b)));
  const wins=matrix.map(v=>v.reduce((a,b)=>a+b,0));
  console.log(JSON.stringify({games:rows.length,median:median(rows.map(r=>r.seconds)),
    timeouts:count(r=>r.winner===null),draws:count(r=>r.winner===DRAW),wins,matrix}));
}
for (const level of levels) {
  for (const map of maps) for (let layout=0;layout<mapLayouts(map);layout++) {
    for (const left of factions) for(const right of factions) {
      if (left===right || (opts.ONLY && ![left,right].includes(+opts.ONLY))) continue;
      records.push(match(level,map,layout,[left,right]));
    }
  }
  console.log(["Easy","Normal","Hard"][level],REALMS.join("/"));
  summarize(records.filter(r=>r.level===level));
}
console.log("All");summarize(records);
if (opts.REPORT) await writeFile(opts.REPORT,JSON.stringify(records));
