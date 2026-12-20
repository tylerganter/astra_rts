// Matched skirmishes on an open bank of Firefly Fen. Both fronts rally to
// the same clearing. No castles, towers or spells in range. Natural XP, kill,
// healing and commander effects remain. These are isolated skirmishes,
// not estimates of full-game win rates or bot decision quality.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {writeFile} from "node:fs/promises";
const source=pathToFileURL(resolve(process.argv[2]??"src/battle.js"));
const {Battle,REALMS,ROSTER,rosterFor}=await import(source);
const {HERO_TYPES,HERO_XP}=await import(new URL("./heroes.js",source));
const cores=[
  ["sword","bow"],["pike","horse"],
  ["sword","pike","bow"],["sword","horse","bow"],
  ["sword","pike","bow","horse"],["sword","pike","bow","bow"]
];
const alternatives={
  "pikes":()=>["pike","pike","pike"],
  "bows":()=>["sword","bow","bow"],
  "horse":()=>["sword","sword","horse"],
  "mixed":()=>["sword","pike","bow"],
  "hero":f=>[HERO_TYPES[f]],
  "champion":f=>[rosterFor(f).at(-1)]
};
function field(a,b,core,opponent,level,swap) {
  const challenger=Number(swap);
  const game=new Battle(0,1,true,{map:3,layout:0,factions:swap?[b,a]:[a,b]});
  game.started=true;
  game.units=[];
  for (const side of game.seats) {
    const extras=side===challenger ? [HERO_TYPES[a]] : opponent(b);
    const group=[...core,...extras].sort((u,v)=>ROSTER[u].reach-ROSTER[v].reach);
    const cols=Math.ceil(group.length/2),dir=side===0 ? 1 : -1;
    game.heroes[side].xp=HERO_XP[level-1];
    for (let i=0;i<group.length;i++) {
      const row=Math.floor(i/cols),col=i%cols;
      const x=-20+dir*(col-(Math.min(cols,group.length-row*cols)-1)/2)*3.2;
      const unit=game.spawn(side,group[i],x,dir*(-6-row*3.2));
      unit.order={x:-20,z:0,rally:true};
    }
  }
  for (let i=0;i<30*55;i++) {
    game.step(1/30);
    for(const e of game.events) assert.ok(!["capture","tower"].includes(e.kind));
    game.events.length=0;
    if (game.shots.length===0 && (!game.army(0).length || !game.army(1).length)) break;
  }
  const result=side=>game.army(side).reduce((sum,u)=>sum+u.hp,0);
  const us=result(challenger),them=result(1-challenger);
  return us>0&&them>0||us===them ? 0 : us>them ? 1 : -1;
}
const log=[];
for (const level of (process.env.RANKS??"1,3,5").split(",").map(Number)) {
  for (const [name,fn] of Object.entries(alternatives)) {
    if (level>1 && !["hero","champion","mixed"].includes(name)) continue;
    const factionStats=REALMS.map((_,a)=>{
      const batch=[];
      REALMS.forEach((_,b)=>{
        if (a===b && name==="hero") return;
        for (const core of cores) for (const swap of [false,true]) {
          const outcome=field(a,b,core,fn,level,swap);
          const result={a,b,level,name,core,swap,outcome};
          log.push(result);
          batch.push(result);
        }
      });
      return {hero:HERO_TYPES[a],games:batch.length,wins:batch.filter(r=>r.outcome===1).length,draws:batch.filter(r=>r.outcome===0).length};
    });
    console.log(level,name,JSON.stringify(factionStats));
  }
}
if (process.env.REPORT) await writeFile(process.env.REPORT,JSON.stringify(log));
