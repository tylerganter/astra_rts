// A controlled siege. Each army approaches the same keep via each lane,
// mirrored on both banks. Stop when the attack ends, or after 210 seconds.
// Use SIM=path/to/battle.js to compare against a release or trial.
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const {Battle,LANES,ROSTER,UPGRADES,direction,BUFF}=await import(
  process.env.SIM?pathToFileURL(resolve(process.env.SIM)):"../src/battle.js");
const waves={
  "1 bow":"B","1 sword":"S","2 bows":"BB","2 swords":"SS",
  "3 bows":"BBB","3 swords":"SSS","2 swords + bow":"SSB","riders + bow":"HB",
  "3 pikes":"PPP","2 riders":"HH","mixed 4":"SPHB","3 swords + bow":"SSSB",
  "2 swords + bows":"SSBB","2 swords + ally":"SSU","sword + bow + ally":"SBU",
  "swords + flier":"SSF","mixed 5":"SSPBH","ranged 5":"SBBBB",
};
const types={S:"sword",P:"pike",H:"horse",B:"bow"};
const results=[];
function siege(attacker,tier,lane,wave,defenders="") {
  const battle=new Battle(attacker,1,true);
  const sign=direction(attacker),target=battle.keeps[1-attacker];
  battle.units.length=0;
  target.hp=target.max+=tier*BUFF.castle;
  battle.upgrades[target.side].castle=tier;
  const squad=(letter,side)=>types[letter]||({U:side?"spore":"sage",F:side?"moth":"dragon"})[letter];
  const cost=[...wave].reduce((n,c)=>n+ROSTER[squad(c,attacker)].cost,0);
  for(const [index,letter] of [...wave].entries()) {
    let z=lane*sign;
    if(wave.length>1) z+=(index%2-.5)*3.12;
    battle.spawn(attacker,squad(letter,attacker),-sign*(11.5+3.14*Math.floor(index/2)),z);
  }
  for(const [index,letter] of [...defenders].entries()) {
    battle.spawn(target.side,squad(letter,target.side),sign*(14+3*index),-sign*.2);
  }
  battle.command(battle.army(attacker),null,target);
  let firstHit,bolts=0,freeVolleys=0,lossTime=null;
  while(battle.winner===null && battle.time<210) {
    const hp=target.hp;
    battle.step(1/30);
    if(target.hp<hp) firstHit??=battle.time;
    for(const e of battle.events) {
      if(e.kind==="bow" && e.side===target.side && e.x===target.x) bolts++;
      if(e.kind==="hit" && e.x===target.x && e.source==="arrows" && !bolts) freeVolleys++;
    }
    battle.events.length=0;
    if(!battle.army(attacker).length) {
      lossTime??=battle.time;
      if(battle.time-lossTime>1.2) break;
    }
  }
  assert.ok(Number.isFinite(target.hp) && target.hp>=0);
  return {attacker,tier,lane,wave,defenders,cost,bolts,freeVolleys,
    breach:target.hp===0,loss:(target.max-target.hp)/target.max,remaining:target.hp,
    firstHit,end:battle.time};
}

function summarize(label,rows) {
  let report={label};
  for(let i=0;i<3;i++) {
    const filtered=rows.filter(r=>r.tier===i),win=filtered.filter(r=>r.breach);
    const mean=(xs,key)=>xs.reduce((a,r)=>a+r[key],0)/xs.length;
    report["tier"+i]=Math.round(mean(filtered,"loss")*100)+"% HP  "+win.length+"/"+filtered.length
      +(win.length?"  "+Math.round(mean(win,"end"))+"s":"");
  }
  return report;
}
for(const defenders of ["","S","SB"]) {
  const review=[];
  for(const [label,wave] of Object.entries(waves)) {
    const rows=[];
    for(const side of [0,1]) for(const tier of [0,1,2]) for(const lane of LANES) {
      const r=siege(side,tier,lane,wave,defenders);
      rows.push(r);results.push(r);
    }
    review.push(summarize(label,rows));
  }
  console.log("Defenders",defenders||"none","· average HP lost, falls, time to fall");
  console.table(review);
}
const ranged=results.filter(r=>!r.defenders && r.wave==="B");
console.log(results.length,"scenarios,",ranged.filter(r=>r.breach&&!r.bolts).length,"of",ranged.length,"solo bow attacks killed a castle without return fire.");
if(process.env.RESULT) await writeFile(process.env.RESULT,JSON.stringify(results,null,2));
