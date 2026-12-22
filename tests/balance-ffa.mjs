// Fixed 30 Hz, no enemy omniscience, one game for every possible assignment
// of distinct factions to the seats. An unresolved battle is never a draw.
// LEVELS=1,2 MAPS=6,7 LAYOUTS=0,1 LIMIT=900 REPORT=results.json node tests/balance-ffa.mjs
// Add --teams to include paired armies and mirrors and score by riverbank.
import {writeFile} from "node:fs/promises";
import {Battle,REALMS,DRAW} from "../src/battle.js";
import {MAPS,mapLayouts} from "../src/maps.js";

const range=n=>Array.from({length:n},(_,i)=>i);
const values=(key,defaults)=>process.env[key]?.split(",").map(Number)??defaults;
const teams=process.argv.includes("--teams");
const maps=values("MAPS",MAPS.filter(m=>teams?m.players===4:m.players>2).map(m=>m.id));
const levels=values("LEVELS",teams?[0,1,2]:[1,2]);
const limit=Number(process.env.LIMIT??(teams?3600:900));
if (!Number.isFinite(limit) || limit<=0) throw Error("Invalid LIMIT");
if (!levels.every(i=>[0,1,2].includes(i))) throw Error("Invalid LEVELS");
const results=[];
function* permutations(n,pool=range(REALMS.length),chosen=[]) {
  if (!n) {yield chosen; return;}
  for (const f of pool) yield* permutations(n-1,pool.filter(id=>id!==f),[...chosen,f]);
}
function* lineups(n) {
  yield* permutations(n);
  if(!teams) return;
  for(const a of REALMS.keys()) for(const b of REALMS.keys()) {
    yield [a,a,b,b];
    if(a!==b) {
      yield [a,b,b,a];
      yield [a,b,a,b];
    }
  }
}

function play(map,layout,level,factions) {
  const bots=range(factions.length);
  const game=new Battle(0,level,true,{map,layout,factions,bots,teams});
  game.started=true;
  const bySeat=bots.map(()=>({taken:0,damageAt:null,outAt:null,gold120:0}));
  let firstFight=null,firstOut=null;
  for (let tick=0;tick<30*limit && game.winner===null;tick++) {
    if (tick<3600) for (const side of bots) bySeat[side].gold120+=game.income(side)/30;
    game.step(1/30);
    const now=Math.round(game.time);
    for (const e of game.events) {
      if (e.kind==="capture") bySeat[e.side].taken++;
      if (e.kind==="clash" || e.kind==="hit") firstFight??=now;
    }
    game.events.length=0;
    for (const keep of game.keeps) {
      const row=bySeat[keep.side];
      if (keep.hp<keep.max) row.damageAt??=now;
      if (game.eliminated[keep.side]) {
        row.outAt??=now;
        firstOut??=now;
      }
    }
  }
  for (const side of bots) Object.assign(bySeat[side],{
    gold120:Math.round(bySeat[side].gold120),kills:game.kills[side],hp:Math.round(game.keeps[side].hp),upgrades:game.upgrades[side]
  });
  return {map,layout,level,teams,factions,firstFight,firstOut,winner:game.winner,duration:Math.round(game.time),bySeat};
}

function report(rows) {
  const ended=rows.filter(r=>r.winner!==null);
  const count=fn=>rows.filter(fn).length;
  const median=key=>{
    const ns=rows.map(r=>r[key]).filter(n=>n!==null).sort((a,b)=>a-b);
    return ns[Math.floor(ns.length/2)]??"-";
  };
  const seats=range(rows[0].factions.length);
  const winsBySeat=seats.map(i=>count(r=>r.winner===i));
  const winsByFaction=REALMS.map((_,i)=>count(r=>r.factions[r.winner]===i));
  const winsByBank=[winsBySeat[0]+winsBySeat[2],winsBySeat[1]+winsBySeat[3]];
  const gold=seats.map(i=>Math.round(rows.reduce((n,r)=>n+r.bySeat[i].gold120,0)/rows.length));
  console.log(JSON.stringify({
    games:rows.length,timeouts:rows.length-ended.length,draws:count(r=>r.winner===DRAW),
    ...(teams?{winsByBank}:{winsBySeat,winsByFaction}),gold120BySeat:gold,medianFight:median("firstFight"),
    medianFirstOut:median("firstOut"),medianDuration:median("duration")
  }));
}

for (const level of levels) for (const map of maps) {
  if (!(MAPS[map]?.players>2) || teams && MAPS[map].players!==4) throw Error("Invalid map for this mode");
  const {players,name}=MAPS[map];
  const layouts=values("LAYOUTS",range(mapLayouts(map)));
  if (!layouts.every(n=>range(mapLayouts(map)).includes(n))) throw Error("Invalid LAYOUTS");
  for (const layout of layouts) for (const factions of lineups(players)) {
    results.push(play(map,layout,level,factions));
  }
  console.log(name,["Easy","Normal","Hard"][level],REALMS.join("/"));
  report(results.filter(r=>r.map===map && r.level===level));
}
if (process.env.REPORT) await writeFile(process.env.REPORT,JSON.stringify(results));
