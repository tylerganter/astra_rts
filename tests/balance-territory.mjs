// Optional territory report for V3. Compare identical matchups per strategy.
//   node tests/balance-territory.mjs
//   MAPS=0 LEVELS=1,2 node tests/balance-territory.mjs test-output/candidate/battle.js
//   FACTORIAL=1 REPORT=test-output/territory.json node tests/balance-territory.mjs
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {planPower} from "./strategy-powers.mjs";
import {clearings,mapFor,mapLayouts} from "../src/maps.js";

const source=process.argv[2]?pathToFileURL(resolve(process.argv[2])):"../src/battle.js";
const {Battle,BASE_INCOME,MAGIC,MAX_SQUADS,REALMS,ROSTER,TOWER,direction,distance,siegeRank}=await import(source);
const levels=(process.env.LEVELS||"2").split(",").map(Number);
const boards=(process.env.MAPS||"0,1,2").split(",").flatMap(id=>{
  const map=Number(id),count=mapLayouts(map);
  assert.ok(count,"Use MAPS=0,1,2 or a subset.");
  return Array.from({length:count},(_,layout)=>({map,layout}));
});
const difficulties=["Easy","Normal","Hard"];
const hz=30,limit=360,opening=60;
const cycle=["sword","bow","horse","pike"];
const plans={
  "Camp 150s":{wait:150},
  "No site orders":{},
  "Home grove":{home:true},
  "One flag":{flags:1},
  "Both flags":{flags:2},
  "Public raids":{home:true,raid:true},
  "Scout + raid":{home:true,raid:true,explore:true},
  "No raids + armor":{armor:true},
  "Scout + armor":{home:true,raid:true,explore:true,armor:true}
};
// The fast report rotates opponents and power paths. Full mode crosses all
// four openings with every faction matchup to isolate the value of scouting.
const full=process.env.FACTORIAL==="1";
const strategies=full?["Public raids","Scout + raid"]:Object.keys(plans);
const cases=[];
for(const {map,layout} of boards) for(const faction of REALMS.keys()) {
  const foes=full?REALMS.keys():[(faction+map+1)%REALMS.length];
  const profiles=full?[0,1,2,3]:[(faction+map)%4];
  for(const foe of foes) for(const profile of profiles) for(const side of [0,1])
    cases.push({map,layout,faction,foe,profile,side});
}

// Search the same possible clearings on every rematch, never the actual
// draw. Use only public landmarks, visible foes and local discoveries.
function commander(b,plan,profile) {
  const {player:side,enemy}=b, home=b.keeps[side],goal=b.keeps[enemy];
  const flank=direction(side)*(profile<2?1:-1);
  const flags=b.towers.filter(s=>!s.grove).sort((a,c)=>flank*(a.z-c.z));
  const groves=b.towers.filter(s=>s.grove && !s.hidden).sort((a,c)=>distance(a,home)-distance(c,home));
  const route=clearings(b.map).filter(p=>p.x?home.x*p.x>0:p.z*flank<0);
  if(profile%2) route.reverse();
  const scouts=new Map();
  const send=(u,site)=>{b.command([u],site);scouts.set(u,site)};
  const [starter]=b.army(side);
  let secondFlag=plan.flags===2,raidAt=20,nextAttack=0,attacking=false,bought=0;
  if(plan.flags) send(starter,flags[0]);
  else if(plan.home) send(starter,groves[0]);
  else b.command([starter],null,null,true);

  return second=>{
    const army=b.army(side),queue=b.queues[side];
    const visible=b.army(enemy).filter(u=>b.visible(side,u));
    const invaded=visible.some(u=>distance(home,u)<12);
    if(secondFlag) {
      const recruit=army.find(u=>u!==starter);
      if(recruit) {send(recruit,flags[1]);secondFlag=false}
    }
    const known=b.towers.filter(s=>s.hidden && b.knownSite(s,side));
    for(const [u,site] of scouts) {
      if(!u.hp || !army.includes(u)) scouts.delete(u);
      else if(site.explore) {
        const found=known.find(s=>distance(s,site)<1);
        if(found) {route.length=0;send(u,found)}
        else if(!u.order) scouts.delete(u);
      } else if(b.siteOwner(site,side)===side || (!u.order && distance(u,site)>TOWER.radius)) scouts.delete(u);
    }
    if(plan.explore && route.length && !invaded && !Array.from(scouts.values()).some(s=>s.explore)) {
      const scout=army.find(u=>u!==starter && !scouts.has(u) && !ROSTER[u.type].shot);
      if(scout) {
        const goal=route.shift();
        const found=known.find(s=>distance(s,goal)<1);
        if(found) route.length=0;
        send(scout,found||{x:goal.x,z:goal.z,explore:true});
      }
    }
    // Recapture our grove, then raid a discovered site or an exposed flag.
    if(plan.raid && second>=raidAt && !invaded && army.length>=4) {
      const free=army.filter(u=>!scouts.has(u) && !ROSTER[u.type].shot && distance(u,goal)>13);
      const scout=free.find(u=>u.type==="horse")||free[0];
      const assigned=new Set(scouts.values());
      const priorities=[groves[0],...(plan.explore?known:[]),...flags,groves[1]];
      const site=priorities.find(s=>b.siteOwner(s,side)!==side && !assigned.has(s) && !visible.some(u=>distance(u,s)<=TOWER.radius));
      if(scout && site) {send(scout,site);raidAt=second+13}
    }

    // Preserve the same recruitment cycle for every policy. The armor pair
    // banks for its first upgrade only with four squads fielded or training.
    const count=army.length+queue.length;
    if(plan.armor && !b.upgrades[side].armor && !b.research[side] && count>=4) {
      b.upgrade(side,"armor");
    } else if(count<MAX_SQUADS && queue.length<2 && b.recruit(side,cycle[bought%cycle.length])) bought++;

    const ready=army.filter(u=>!scouts.has(u));
    if(ready.length<=2 && !ready.some(u=>distance(goal,u)<15)) attacking=false;
    if(ready.length>=4 && !invaded && second>=(plan.wait||0)) attacking=true;
    if(attacking && second>=nextAttack) {
      b.command(ready,null,goal);
      nextAttack=second+3;
    }
    const cast=planPower(b,side,MAGIC,distance,profile);
    if(cast) assert.ok(b.cast(cast.spell,cast.point,side));
  };
}

function play(plan,level,{map,layout,side,faction,foe,profile}) {
  const factions=side?[foe,faction]:[faction,foe];
  const b=new Battle(side,level,false,{map,layout,factions}),enemy=b.enemy;
  assert.equal(b.income(side),BASE_INCOME);
  assert.equal(b.income(side),b.income(enemy));
  assert.ok(b.towers.every(s=>s.side===null));
  const act=commander(b,plan,profile);
  let ticks=0,early=0,late=0,lead=0,firstPower=null,discoveries=0;
  while(ticks<limit*hz && b.winner===null) {
    if(ticks%hz===0) act(ticks/hz);
    // Income is credited before capture resolves. Sample every fixed tick
    // so even a momentary contest counts and purchases don't distort gold.
    const rate=b.income(side);
    if(ticks<opening*hz) early+=rate;
    else late+=rate;
    lead+=rate-b.income(enemy);
    b.step(1/hz);
    ticks++;
    if(firstPower===null && siegeRank(b.points[side])) firstPower=b.time;
    for(const e of b.events) if(e.side===side && e.kind==="discover") discoveries++;
    b.events.length=0;
  }
  const seconds=ticks/hz;
  assert.ok(Math.abs(b.time-seconds)<1e-6 && b.gold[side]>=0);
  return {
    outcome:b.winner===side?"W":b.winner===enemy?"L":b.winner===null?"T":"D",
    seconds,early:early/Math.min(ticks,opening*hz),late:ticks>opening*hz?late/(ticks-opening*hz):null,
    lead:lead/hz,kills:b.kills[side],losses:b.kills[enemy],firstPower,discoveries,
    rank:siegeRank(b.points[side]),enemyRank:siegeRank(b.points[enemy]),armor:b.upgrades[side].armor
  };
}

function summary(rows) {
  function mean(key,places=0) {
    const values=rows.map(r=>r[key]).filter(Number.isFinite);
    return values.length?Number((values.reduce((a,c)=>a+c,0)/values.length).toFixed(places)):"–";
  }
  return {
    "W/L/D/T":["W","L","D","T"].map(k=>rows.filter(r=>r.outcome===k).length).join("/"),
    "End s":mean("seconds"),"0–60 g/s":mean("early",1),"60+ g/s":mean("late",1),
    "Gold Δ":mean("lead"),"Found/2":mean("discoveries",1),"K/L":mean("kills")+"/"+mean("losses"),
    "Tier I s":mean("firstPower"),"Tier us/bot":mean("rank",1)+"/"+mean("enemyRank",1),
    "Armor":rows.filter(r=>r.armor).length+"/"+rows.length
  };
}

console.log(cases.length+" games per strategy across "+boards.length+" layouts and both seats. All train swords, bows, cavalry, pikes.");
console.log("Raiders start at the home grove. Scouts also search amber rings.");
if(!full) console.log("Armor research starts at four squads including recruits.");
console.log("Wins/losses/draws/timeouts at "+limit+"s. Means include timeouts. Missing late windows or unlocks are excluded.");
console.log("Gold Δ = total income minus bot income. Found/2 = hidden groves discovered. K/L = squads killed/lost.");
const results=[];
for(const level of levels) {
  assert.ok(difficulties[level],"Use LEVELS=0,1,2 or a subset.");
  console.log(difficulties[level]);
  const totals={},detail={};
  for(const name of strategies) {
    const rows=cases.map(c=>({...c,...play(plans[name],level,c)}));
    totals[name]=summary(rows);
    results.push({level,name,rows});
    if(full) for(const {map,layout} of boards) {
      const key=mapFor(map).name+" "+(layout+1)+" · "+name;
      detail[key]=summary(rows.filter(r=>r.map===map && r.layout===layout));
    }
  }
  console.table(totals);
  if(full) console.table(detail);
}
if(process.env.REPORT) await writeFile(process.env.REPORT,JSON.stringify(results));
