// Optional balance report, not a win-rate assertion.
//   node tests/balance-territory.mjs
//   LEVELS=1,2 node tests/balance-territory.mjs test-output/candidate/battle.js
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {planPower} from "./strategy-powers.mjs";

const source=process.argv[2]?pathToFileURL(resolve(process.argv[2])):"../src/battle.js";
const {Battle,BASE_INCOME,SITE_INCOME,MAGIC,MAX_SQUADS,ROSTER,TOWER,direction,distance,siegeRank}=await import(source);
const levels=(process.env.LEVELS||"2").split(",").map(Number);
const difficulties=["Easy","Normal","Hard"];
const hz=30,limit=360,opening=60;
const cycle=["sword","bow","horse","pike"];
const plans={
  "Camp 150s":{wait:150},
  "No site orders":{},
  "One flag":{flags:1},
  "Both flags":{flags:2},
  "Active raids":{flags:2,raid:true},
  "No raids + armor":{armor:true},
  "Raids + armor":{flags:2,raid:true,armor:true}
};

// Rotate the opening and staging point for each faction. Only act on visible
// foes, public site ownership and the fixed location of the opposing keep.
function commander(b,plan,profile) {
  const {player:side,enemy}=b, home=b.keeps[side],goal=b.keeps[enemy];
  const flank=direction(side)*(profile<2?1:-1);
  const flags=b.towers.filter(s=>!s.grove).sort((a,c)=>flank*(a.z-c.z));
  const groves=b.towers.filter(s=>s.grove && !s.hidden).sort((a,c)=>distance(a,home)-distance(c,home));
  const priorities=[...groves,...flags];
  const scouts=new Map();
  const send=(u,site)=>{b.command([u],site);scouts.set(u,site)};
  const [starter]=b.army(side);
  let secondFlag=plan.flags===2,raidAt=20,nextAttack=0,attacking=false,bought=0;
  b.setRally(side,{x:-direction(side)*(profile%2?15.8:16.5),z:0});
  if(plan.flags) send(starter,flags[0]);

  return second=>{
    const army=b.army(side),queue=b.queues[side];
    const visible=b.army(enemy).filter(u=>b.visible(side,u));
    const invaded=visible.some(u=>distance(home,u)<12);
    if(secondFlag) {
      const recruit=army.find(u=>u!==starter);
      if(recruit) {send(recruit,flags[1]);secondFlag=false}
    }
    for(const [u,site] of scouts) {
      if(!u.hp || site.side===side || (!u.order && distance(u,site)>4.7)) scouts.delete(u);
    }
    // Recapture our grove, then raid the far grove or an exposed flag.
    if(plan.raid && second>=raidAt && !invaded && army.length>=4) {
      const free=army.filter(u=>!scouts.has(u) && !ROSTER[u.type].shot && distance(u,goal)>13);
      const scout=free.find(u=>u.type==="horse")||free[0];
      const assigned=new Set(scouts.values());
      const site=priorities.find(s=>s.side!==side && !assigned.has(s) && !visible.some(u=>distance(u,s)<=TOWER.radius));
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

function play(plan,level,side,profile) {
  const b=new Battle(side,level),enemy=b.enemy;
  assert.equal(b.income(side),BASE_INCOME+SITE_INCOME);
  assert.equal(b.income(side),b.income(enemy));
  const act=commander(b,plan,profile);
  let ticks=0,early=0,late=0,lead=0,firstPower=null;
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
    b.events.length=0;
  }
  const seconds=ticks/hz;
  assert.ok(Math.abs(b.time-seconds)<1e-6 && b.gold[side]>=0);
  return {
    outcome:b.winner===side?"W":b.winner===enemy?"L":b.winner===null?"T":"D",
    seconds,early:early/Math.min(ticks,opening*hz),late:ticks>opening*hz?late/(ticks-opening*hz):null,
    lead:lead/hz,kills:b.kills[side],losses:b.kills[enemy],firstPower,
    rank:siegeRank(b.points[side]),enemyRank:siegeRank(b.points[enemy]),armor:b.upgrades[side].armor
  };
}

function summary(plan,level) {
  const rows=[0,1,2,3].flatMap(profile=>[0,1].map(side=>play(plan,level,side,profile)));
  function mean(key,places=0) {
    const values=rows.map(r=>r[key]).filter(Number.isFinite);
    return values.length?Number((values.reduce((a,c)=>a+c,0)/values.length).toFixed(places)):"–";
  }
  return {
    "W/L/D/T":["W","L","D","T"].map(k=>rows.filter(r=>r.outcome===k).length).join("/"),
    "End s":mean("seconds"),"0–60 g/s":mean("early",1),"60+ g/s":mean("late",1),
    "Gold Δ":mean("lead"),"K/L":mean("kills")+"/"+mean("losses"),
    "Tier I s":mean("firstPower"),"Tier us/bot":mean("rank",1)+"/"+mean("enemyRank",1),
    "Armor":rows.filter(r=>r.armor).length+"/"+rows.length
  };
}

console.log("Two factions × four opening and power profiles per row. All train swords, bows, cavalry, pikes.");
console.log("Only raids revisit sites after opening. The armor pair saves for research at four squads including recruits.");
console.log("Wins/losses/draws/timeouts at "+limit+"s. Means include timeouts. Missing late windows or unlocks are excluded.");
console.log("Gold Δ = total income minus bot income. K/L = squads killed/lost. Armor = matches completing research.");
for(const level of levels) {
  assert.ok(difficulties[level],"Use LEVELS=0,1,2 or a subset.");
  console.log(difficulties[level]);
  console.table(Object.fromEntries(Object.entries(plans).map(([name,plan])=>[name,summary(plan,level)])));
}
