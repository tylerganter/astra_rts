// Reproducible solo stress test. No renderer, debugging API, hidden targets,
// accelerated economy, custom spawns or skipped simulation ticks.
//
//   node tests/balance-solo.mjs
//   RUNS=12 REPORT=test-output/solo.json node tests/balance-solo.mjs test-output/baseline/battle.js
//   POLICIES=casual LEVELS=1 SIDES=0 OFFSET=4 RUNS=1 TRACE=15 node tests/balance-solo.mjs
//
// Difficulty numbers are 0 = Easy, 1 = Normal, 2 = Hard. The same seed
// replays the same input cadence on either side and across candidate builds.
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const env=process.env;
const path=process.argv[2] || "src/battle.js";
const {Battle,ROSTER,REALMS,DRAW,MAGIC,MAX_SQUADS,direction,distance,rosterFor}=await import(pathToFileURL(resolve(path)));
const hz=30,dt=1/hz;
const runs=Number(env.RUNS||6),offset=Number(env.OFFSET||0),limit=Number(env.LIMIT||480),trace=Number(env.TRACE||0);
const levels=(env.LEVELS||"0,1,2").split(",").map(Number);
const sides=(env.SIDES||"0,1").split(",").map(Number);
const difficulty=["Easy","Normal","Hard"];
const variants={
  // Opening delay, seconds between purchases/orders/spell decisions, plus
  // conservative jitter. No research in the first three plans.
  learner: {start:4,buy:10,march:15,spell:0},
  casual:  {start:20,buy:5,march:11,spell:4.8},
  assault: {start:22,buy:2.8,march:7,spell:1.8},
  // Scouts and spells, then coordinated waves with different savings plans.
  towers:  {start:41,buy:3,march:6,spell:2.4,smart:true},
  beast:   {start:80,buy:3.6,march:6,spell:2.3,smart:true},
  veteran: {start:33,buy:2,march:4,spell:1.35,smart:true},
  patient: {start:105,buy:2.5,march:5,spell:1.6,smart:true},
  // Optional controls expose single-type dominant strategies and idle pacing.
  swords:  {start:10,buy:2.8,march:7,spell:1.8,only:"sword"},
  archers: {start:10,buy:2.8,march:7,spell:1.8,only:"bow"},
  riders:  {start:10,buy:2.8,march:7,spell:1.8,only:"horse"},
  pikes:   {start:10,buy:2.8,march:7,spell:1.8,only:"pike"},
  idle:    {start:Infinity,buy:0,march:0,spell:0}
};
const policies=(env.POLICIES||"learner,casual,assault,towers,beast,veteran,patient,swords,archers").split(",");
if(!policies.every(p=>Object.hasOwn(variants,p)) || !levels.every(n=>difficulty[n]) || !sides.every(n=>REALMS[n]) ||
  !Number.isInteger(runs) || runs<1 || !Number.isInteger(offset) || offset<0 || !Number.isInteger(limit) || limit<1 ||
  !Number.isInteger(trace) || trace<0) throw Error("Check POLICIES, LEVELS, SIDES, RUNS, OFFSET, LIMIT and TRACE.");

// Separate streams prevent a skipped recruit or spell from shifting later
// orders. Delays wobble by up to a quarter of their nominal interval.
function timer(seed,salt) {
  let value=(Math.imul(seed+1,2654435761)+salt)>>>0;
  return seconds=>{
    value=(Math.imul(value,1664525)+1013904223)>>>0;
    return Math.max(1,Math.round(hz*seconds*(.75+.5*value/4294967296)));
  };
}

function player(b,policy,seed) {
  const side=b.player,other=b.enemy,sign=direction(side),home=b.keeps[side],goal=b.keeps[other];
  const spec=variants[policy],{smart}=spec,patient=policy==="patient";
  const [support,beast]=rosterFor(side).slice(-2);
  const mixes=[
    ["sword","bow","sword","pike",support,"horse"],
    ["bow","sword","pike","horse","bow",support],
    ["sword","pike","bow",support,"sword","bow"],
    ["horse","bow","sword","pike","bow","sword"]
  ];
  const plan=spec.only?[spec.only]:mixes[seed%mixes.length];
  const shopDelay=timer(seed,11),orderDelay=timer(seed,101),spellDelay=timer(seed,301);
  const flank=(seed>>1)%2;
  const bank={x:-sign*(patient?14:9),z:seed%2?1.5:-1.5};
  let nextBuy=spec.buy?0:Infinity,nextMarch=orderDelay(spec.start),nextSpell=spec.spell?spellDelay(9):Infinity;
  let trained=0,firstBeast=policy==="beast",committed=false;
  const seen=()=>b.army(other).filter(u=>b.visible(side,u));
  const nearHome=u=>distance(home,u)<13;
  const counter={horse:"pike",sword:"horse",pike:"sword",bow:"horse"};
  function buy() {
    const units=b.army(side),queue=b.queues[side],total=units.length+queue.length;
    const foes=smart?seen():[],defend=foes.some(nearHome);
    const ranks=b.upgrades[side],count=type=>units.filter(u=>u.type===type).length+queue.filter(q=>q.type===type).length;
    if(firstBeast) {
      if(!ranks.castle) {b.upgrade(side,"castle");return}
      if(b.recruit(side,beast)) firstBeast=false;
      return;
    }
    if(policy==="towers" && total>=2 && !defend && b.buildTower(side,flank)) return;
    if(smart && !b.research[side] && !defend && total>=(policy==="towers" || patient?4:6)) {
      const order=count("bow")>=3?["arrow","armor","weapon","castle"]:["armor","weapon","castle","arrow"];
      const pick=order.find(k=>!ranks[k]) || order.find(k=>ranks[k]<2);
      if(pick && (b.upgrade(side,pick) || total>=7 || policy==="towers" || (patient && !ranks.armor))) return;
    }
    if(total>=MAX_SQUADS || queue.length>=2) return;
    if(smart && ranks.castle && !count(beast) && total>=3 && !defend && b.recruit(side,beast)) return;
    let pick=plan[trained%plan.length];
    if(smart) {
      const common=type=>foes.filter(u=>u.type===type).length;
      const threat=Object.keys(counter).find(t=>common(t)>=2 && count(counter[t])<2);
      if(foes.some(u=>ROSTER[u.type].flying) && count("bow")<2) pick="bow";
      else if(threat) pick=counter[threat];
      else if(!count("bow") && total>=3) pick="bow";
    }
    if(b.recruit(side,pick)) trained++;
  }
  function magic() {
    // A casual player aims at a visible squad. Experienced players pick the
    // center of a group and heal only when the spell replaces real casualties.
    const allies=b.army(side),foes=seen();
    for(const name of ["meteor","heal"]) {
      if(b.cooldowns[name]>0) continue;
      const heal=name==="heal",targets=heal?allies:foes,range=MAGIC[name].radius;
      const value=u=>heal?Math.min(160,u.max-u.hp):Math.min(155,u.hp);
      const score=p=>targets.reduce((n,u)=>n+(distance(p,u)<=range?value(u):0),0);
      const useful=targets.filter(u=>!heal || value(u)>=(smart?60:95));
      if(!useful.length || (!smart && !heal && foes.length<2)) continue;
      const aim=smart?useful.sort((a,b)=>score(b)-score(a))[0]:useful[0];
      if(smart && score(aim)<(heal?120:150)) continue;
      if(b.cast(name,{x:aim.x,z:aim.z})) return;
    }
  }
  function march() {
    const army=b.army(side);
    if(!army.length) return;
    if(!smart) {b.command(army,null,goal);return}
    const foes=seen(),danger=foes.filter(nearHome).sort((a,b)=>distance(a,home)-distance(b,home))[0];
    if(danger && !army.some(u=>distance(u,goal)<10)) {
      b.command(army,null,danger);
      return;
    }
    if(army.length<=(patient?4:2) && !army.some(u=>distance(u,goal)<12)) committed=false;
    if(!committed && army.length<(policy==="beast"?3:patient?7+seed%2:4+seed%2)) return;
    committed=true;
    b.command(army,null,goal);
    const flier=foes.find(u=>ROSTER[u.type].flying);
    if(flier) b.command(army.filter(u=>u.type==="bow" && distance(u,flier)<11),null,flier);
  }
  return tick=>{
    if(!tick) {
      if(smart) b.setRally(side,bank);
      if(policy==="towers") b.command(b.army(side),b.towers[flank]);
      else if(firstBeast || policy==="idle") b.command(b.army(side),null,null,true);
    }
    if(tick>=nextBuy) {buy();nextBuy+=shopDelay(spec.buy)}
    if(tick>=nextSpell) {magic();nextSpell+=spellDelay(spec.spell)}
    if(tick>=nextMarch) {march();nextMarch+=orderDelay(spec.march)}
  };
}

const round=n=>Math.round(n*10)/10;
function play(policy,level,side,seed) {
  const b=new Battle(side,level),act=player(b,policy,seed);
  // Observations are collected after each step and never passed to the policy.
  const flags=()=>({firstDamage:null,damage:0,spawns:{},casts:0,flags:0,towers:0,beast:null,
    firstUpgrade:null,upgrades:0,worstStuck:0,spare:0,banked:0});
  const stats=[flags(),flags()],prev=[0,0];
  let lastDamage=0,lastCombat=0,firstFight=null,peakQuiet=0;
  if(trace) console.log(policy,difficulty[level],REALMS[side],"seed",seed);
  for(let tick=0;tick<hz*limit && b.winner===null;tick++) {
    act(tick);
    b.step(dt);
    if(!b.started) throw Error("A policy failed to issue an opening command");
    const time=b.time;
    for(const e of b.events) {
      const s=stats[e.side];
      switch(e.kind) {
        case "incoming": case "heal": s.casts++;break;
        case "capture": s.flags++;break;
        case "built": s.towers++;break;
        case "upgrade": s.upgrades++;s.firstUpgrade??=round(time);break;
        case "spawn": {
          const u=b.units.findLast(u=>u.side===e.side);
          if(!u) break;
          s.spawns[u.type]=(s.spawns[u.type]||0)+1;
          if(ROSTER[u.type].flying) s.beast??=round(time);
          break;
        }
        case "clash": case "hit": case "fall": case "impale": case "trample":
          lastCombat=time;firstFight??=round(time);break;
      }
    }
    b.events.length=0;
    for(const k of b.keeps) {
      const damage=k.max-k.hp;
      if(damage>prev[k.side]+.0001) {
        lastDamage=time;
        stats[k.side].firstDamage??=round(time);
        stats[k.side].damage=round(damage);
      }
      prev[k.side]=damage;
    }
    if(tick%hz===hz-1) {
      peakQuiet=Math.max(peakQuiet,time-lastCombat);
      for(const u of b.units) if(u.order && u.stalled>stats[u.side].worstStuck) stats[u.side].worstStuck=round(u.stalled);
      for(const i of [0,1]) {
        const s=stats[i];
        s.banked=Math.max(s.banked,Math.floor(b.gold[i]));
        if(b.gold[i]>=300 && b.army(i).length<MAX_SQUADS && !b.queues[i].length && !b.research[i]) s.spare++;
      }
      if(trace && ((tick+1)/hz)%trace===0) {
        console.log(Math.round(time),...[side,b.enemy].map(i=>{
          const units=b.army(i),group=units.map(u=>u.type[0]+Math.round(u.x)+"/"+Math.round(u.z)).join(",");
          return [Math.ceil(b.keeps[i].hp)+"hp",Math.floor(b.gold[i])+"g",b.kills[i]+"k",Object.values(b.upgrades[i]).join(""),group].join(" ");
        }),"waves",b.wave);
      }
    }
  }
  const result=b.winner===null?"T":b.winner===DRAW?"D":b.winner===side?"W":"L";
  return {policy,side,level,seed,result,time:round(b.time),waves:b.wave,firstFight,
    sinceSiege:round(b.time-lastDamage),sinceCombat:round(b.time-lastCombat),peakQuiet:round(peakQuiet),
    player:{...stats[side],kills:b.kills[side],ranks:b.upgrades[side]},
    bot:{...stats[b.enemy],kills:b.kills[b.enemy],ranks:b.upgrades[b.enemy]}};
}

const pct=(n,total)=>total?Math.round(100*n/total)+"%":"-";
const median=values=>{
  const a=values.filter(v=>v!=null).sort((a,b)=>a-b);
  return a.length?Math.round((a[(a.length-1)>>1]+a[a.length>>1])/2):"-";
};
const rows=[];
function summary(label,sample) {
  const ended=sample.filter(r=>r.result!=="T"),wins=sample.filter(r=>r.result==="W").length;
  const draws=sample.filter(r=>r.result==="D").length,timeouts=sample.filter(r=>r.result==="T");
  const values=[
    label.padEnd(12),[wins,ended.length-wins-draws,draws,timeouts.length].join("/").padStart(13),
    pct(wins,sample.length).padStart(5),String(median(ended.map(r=>r.time))).padStart(5),
    ...sides.map(i=>pct(sample.filter(r=>r.side===i && r.result==="W").length,sample.filter(r=>r.side===i).length).padStart(6)),
    String(timeouts.filter(r=>r.sinceSiege>=90).length).padStart(5),
    pct(sample.filter(r=>r.bot.beast!==null).length,sample.length).padStart(7),
    String(median(sample.map(r=>r.bot.spare))).padStart(5)
  ];
  console.log(values.join(" "));
}
console.log("Solo 30 Hz",path,"·",runs,"seed(s) from",offset,"·",limit+"s cap");
console.log("Player W/L/D/T = wins, losses, draws, timeouts. Med = completed seconds. Dry = timeouts with 90s since either keep took damage.");
console.log("Beast = bot fielded a flier. Idle = median seconds bot had 300 gold, a free slot and neither training nor research.");
for(const level of levels) {
  console.log("\n"+difficulty[level].padEnd(12)+"       W/L/D/T   Win   Med "+
    sides.map(i=>REALMS[i].padStart(6)).join(" ")+"   Dry   Beast  Idle");
  for(const policy of policies) {
    const group=[];
    for(let run=0;run<(policy==="idle"?1:runs);run++) for(const side of sides) {
      const result=play(policy,level,side,run+offset);
      rows.push(result);group.push(result);
    }
    summary(policy,group);
  }
  if(policies.length>1) summary("All",rows.filter(r=>r.level===level));
}
const timed=rows.filter(r=>r.result==="T");
console.log("\n"+rows.length+" games,",timed.length+" capped,",timed.filter(r=>r.sinceCombat>=60).length+
  " capped without combat for 60s,",rows.filter(r=>Math.max(r.player.worstStuck,r.bot.worstStuck)>=10).length+
  " with a squad stalled on orders for ≥10s.");
if(env.REPORT) {
  const report=resolve(env.REPORT);
  if(!report.startsWith(resolve("test-output")+"/")) throw Error("Place reports under test-output/");
  await writeFile(report,JSON.stringify({path,hz,runs,offset,limit,rows},null,2)+"\n");
}
