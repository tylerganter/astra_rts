// Deterministic 30 Hz probes against the real combat and training simulation.
//   node tests/balance-elite.mjs [path/to/battle.js]
//   REPORT=test-output/elite/rows.json node tests/balance-elite.mjs
//   ONLY=phoenix TUNE='{"phoenix":{"hp":180}}' node tests/balance-elite.mjs
//   WAVES=1 npm run balance:elite   # include sustained early Sunbird pressure
// TUNE changes numeric stats in this process only. No rendered frames or workers.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {pathToFileURL} from "node:url";

const source=pathToFileURL(resolve(process.argv[2]||"src/battle.js"));
const {Battle,ROSTER,TOWER,TYPES,REALMS,POWER_TIERS,rosterFor,direction,distance}=await import(source);
const {MAPS:allMaps}=await import(new URL("./maps.js",source));
const MAPS=allMaps.filter(m=>m.players===2);
const tune=JSON.parse(process.env.TUNE||"{}");
for(const [type,stats] of Object.entries(tune)) for(const [key,value] of Object.entries(stats)) {
  assert.ok(typeof ROSTER[type]?.[key]==="number" && Number.isFinite(value) && value>0,`Bad override ${type}.${key}`);
  ROSTER[type][key]=value;
}

const hz=30,dt=1/hz, seats=[0,1], levels=[0,1,2];
const factions=REALMS.map((_,i)=>i);
const only=process.env.ONLY?.split(",");
const roles=factions.flatMap(f=>rosterFor(f).slice(TYPES.length).map((type,i)=>({f,type,slot:TYPES.length+i+1})))
  .filter(r=>!only || only.includes(r.type));
assert.ok(roles.length && (!only || roles.length===only.length),"ONLY expects comma-separated faction unit IDs");
const field=[],pairs=[],sieges=[],rushes=[],waves=[],traits=[];
const sum=xs=>xs.reduce((a,x)=>a+x,0);
const mean=(rows,key)=>sum(rows.map(r=>r[key]))/rows.length;
const round=n=>Math.round(n*10)/10;
const pct=(rows,key)=>Math.round(mean(rows,key)*100);
const price=line=>sum(line.map(type=>ROSTER[type].cost));
const atCost=(gold,type)=>Array(Math.max(1,Math.round(gold/ROSTER[type].cost))).fill(type);
const testBattle=(map,side,f,other)=>
  new Battle(side,1,true,{map,factions:side?[other,f]:[f,other]});
const fen=MAPS.find(m=>m.slug==="fen");
const done=b=>!b.shots.length && !b.units.some(u=>u.burn>0 || u.acid>0);
const tick=b=>{b.step(dt);b.events.length=0};
function fortify(b,side,tier) {
  b.gold[side]=9999;
  while(b.upgrades[side].castle<tier) {
    assert.ok(b.upgrade(side,"castle"));
    b.advanceResearch(side,b.research[side].duration);
  }
}

// Start inside a neutral flag or an enemy tower's capture radius. Isolate
// the seconds spent claiming the site from the time spent reaching it.
function capture({type,f},built) {
  const b=testBattle(fen,0,f,0),flag=b.towers[0];
  b.units=[];
  if(built) Object.assign(flag,{side:1,progress:-1,built,hp:TOWER.hp,max:TOWER.hp});
  const u=b.spawn(0,type,flag.x,flag.z);
  b.command([u],null,built?flag:null,!built);
  for(let i=0;i<hz*45 && u.hp>0 && (built?flag.built:flag.side!==0);i++) tick(b);
  // A solo raider can now lose to a functioning tower.
  if(built && flag.built) return u.hp>0 ? "45s+" : "repelled";
  if(!built) assert.equal(flag.side,0,`${type} failed to take a site`);
  return round(b.time);
}

// Probe the actual first hit on two adjacent units. Also check whether a
// melee opponent on the bank may target this unit over open water.
function identity({f,type,slot}) {
  const b=testBattle(fen,0,f,0), spec=ROSTER[type];
  b.units=[];
  b.gold[0]=9999;
  const locked=!!b.recruitError(0,type);
  assert.ok(locked,`${type} should require a castle upgrade`);
  assert.equal(spec.castle,slot-TYPES.length);
  fortify(b,0,spec.castle);
  assert.equal(b.recruitError(0,type),null);
  const u=b.spawn(0,type,-20,0);
  const unique=!!b.recruitError(0,type);
  assert.equal(unique,slot===TYPES.length+2,`${type} should be limited to one in the champion slot`);
  const foes=[0,2.3].map(z=>b.spawn(1,"sword",u.x+Math.min(2.4,spec.reach),z));
  const onLand=b.canHit(foes[0],u);
  b.attack(u,foes[0]);
  for(const shot of b.shots) b.impact(shot);
  const x=-fen.channels[0].edge;
  const offDeck={...u,x:x+1,z:6};
  const bankTargets=TYPES.filter(type=>b.canHit({...foes[0],type,x:x-.5,z:6},offDeck));
  return {type,f,slot,cost:spec.cost,build:spec.build,locked,unique,onLand,bankTargets,
    claim:capture({type,f},false),dismantle:capture({type,f},true),
    effects:foes.map(v=>({damage:round(v.max-v.hp),slow:v.slow,burn:v.burn,stun:v.stun}))};
}

// Fight perpendicular to the river on open land or head-on at the central
// crossing. Each formation belongs to its own faction. Mirror the physical
// sides and initial positions together. No spells, towers or castle fire.
function fight({f,type},other,side,line,bridge,gap,rank,paired=false) {
  const b=testBattle(fen,side,f,other),sign=direction(side);
  b.units=[];
  b.started=true;
  const teams=[[],[]];
  for(const owner of seats) {
    const group=owner===side?0:1, types=group?line:paired?["sword",type,"bow"]:[type];
    Object.assign(b.upgrades[owner],{arrow:rank,armor:rank,weapon:rank,castle:1});
    const cols=bridge?2:4;
    for(const [i,t] of types.entries()) {
      const row=Math.floor(i/cols);
      const file=i%cols-(Math.min(cols,types.length-row*cols)-1)/2;
      const depth=-direction(owner)*(gap/2+row*(bridge?2:3.15));
      const offset=file*sign*(bridge?2.1:3.15);
      const u=b.spawn(owner,t,bridge?depth:sign*22+offset,bridge?offset:depth);
      teams[group].push(u);
    }
  }
  for(let i=0;i<hz*75;i++) {
    const eliminated=teams.some(team=>team.every(u=>!u.hp));
    if(eliminated && done(b)) break;
    if(!eliminated && i%15===0) for(const group of seats) {
      for(const u of teams[group]) {
        if(!u.hp) continue;
        const seen=teams[1-group].filter(v=>v.hp && b.visible(u.side,v));
        const foe=seen.filter(v=>b.canHit(u,v)).sort((a,c)=>distance(u,a)-distance(u,c))[0];
        if(foe) b.command([u],null,foe);
        else if(!seen.length) b.command([u],{x:bridge?0:sign*22,z:0});
      }
    }
    tick(b);
  }
  const [a,c]=teams.map(team=>sum(team.map(u=>u.hp/u.max*ROSTER[u.type].cost)));
  (paired?pairs:field).push({type,other,side,bridge,gap,rank,line:line.join("+"),cost:price(line),
    outcome:a&&c?"pending":a?"win":c?"loss":"trade",seconds:round(b.time),edge:round(a-c)});
}

// A march from the starting sword position to the enemy gate. The solo
// wave isolates castle damage. The escorted wave meets a pike and bow.
// Additional solo sieges pair gear I/II with the corresponding power rank.
function assault({type,f},map,side,tier,escorted,rank=0) {
  const b=testBattle(map,side,f,0),goal=b.keeps[1-side],sign=direction(side);
  const spawn=b.army(side)[0].x;
  b.units=[];
  fortify(b,side,1);
  fortify(b,1-side,tier);
  if(rank) {
    Object.assign(b.upgrades[side],{armor:rank,weapon:rank,arrow:rank});
    b.earn(side,POWER_TIERS[rank-1]);
  }
  const u=b.spawn(side,type,spawn,0);
  if(escorted) {
    b.spawn(side,"sword",spawn,-3.15*sign);
    b.spawn(side,"bow",spawn,3.15*sign);
    b.spawn(1-side,"pike",goal.x-sign*7,0);
    b.spawn(1-side,"bow",goal.x-sign*3.85,0);
  }
  b.command(b.army(side),null,goal);
  let firstHit=null,water=false;
  const crossed=new Set();
  for(let i=0;i<120*hz && b.winner===null;i++) {
    tick(b);
    const lane=b.nav.laneAt(u);
    if(lane) {
      crossed.add(map.channels.find(c=>c.lanes.includes(lane)));
      if(Math.abs(u.z-lane.z)>lane.half+1e-6) water=true;
    }
    if(goal.hp<goal.max) firstHit??=round(b.time);
    if(!b.units.some(v=>v.side===side) && done(b)) break;
  }
  if(!escorted) {
    assert.ok(firstHit!==null,`${type} failed to reach ${map.name} in seat ${side}`);
    assert.equal(crossed.size,map.channels.length);
    if(!ROSTER[type].flying && !ROSTER[type].amphibious) assert.ok(!water,`${type} stepped off a bridge`);
  }
  sieges.push({type,map:map.id,side,tier,escorted,rank,firstHit,water,seconds:round(b.time),
    loss:1-goal.hp/goal.max,breach:!goal.hp,kills:b.kills[side]});
}

// Fastest legal Sunbird purchase at base income, including any castle gate.
// The opening sword accompanies it. Each defense keeps its starting sword,
// recruits the named response as soon as affordable and guards the courtyard.
function rush(map,side,other,line) {
  const f=roles.find(r=>r.type==="phoenix").f;
  const b=testBattle(map,side,f,other), goal=b.keeps[1-side];
  b.started=true;
  let bought=false,launch=null,firstHit=null,index=0;
  const gated=traits.find(r=>r.type==="phoenix").locked;
  for(let i=0;i<hz*145 && b.winner===null;i++) {
    if(index<line.length && b.recruit(1-side,line[index])) index++;
    if(!bought) {
      if(gated && !b.upgrades[side].castle) {
        if(!b.research[side]) b.upgrade(side,"castle");
      } else bought=!!b.recruit(side,"phoenix");
    }
    if(!launch && bought && !b.queues[side].length) {
      launch=round(b.time);
      b.command(b.army(side),null,goal);
    }
    tick(b);
    if(goal.hp<goal.max) firstHit??=round(b.time);
    if(launch && !b.units.some(v=>v.side===side) && done(b)) break;
  }
  assert.ok(launch);
  rushes.push({map:map.id,side,other,line:line.join("+")||"starter",launch,firstHit,
    loss:1-goal.hp/goal.max,breach:!goal.hp,kills:b.kills[side],seconds:round(b.time)});
}

// At base income the first Sunbird now deploys near 110s. Allow time for
// a second flight and the longer march to the far castle.
const pressureSeconds=160;
function pressure(map,side,other,response) {
  const attacker=traits.find(r=>r.type==="phoenix");
  const b=testBattle(map,side,attacker.f,other), foe=1-side, goal=b.keeps[foe];
  b.started=true;
  const committed=new Set();
  for(let tickNo=0;tickNo<hz*pressureSeconds && b.winner===null;tickNo++) {
    if(tickNo%15===0) {
      if(attacker.locked && !b.upgrades[side].castle) {
        if(!b.research[side]) b.upgrade(side,"castle");
      } else if(!b.queues[side].length) b.recruit(side,"phoenix");
      if(!b.queues[foe].length) b.recruit(foe,response);
      if(b.recruited[side]) for(const u of b.army(side)) {
        if(committed.has(u.id)) continue;
        committed.add(u.id);
        b.command([u],null,goal);
      }
      const danger=b.army(side).find(u=>u.type==="phoenix" && distance(goal,u)<12 && b.visible(foe,u));
      if(danger) for(const v of b.army(foe)) if(b.canHit(v,danger)) b.command([v],null,danger);
    }
    tick(b);
  }
  assert.ok(b.recruited[side]>0,"Pressure trial ended before the first Sunbird deployed");
  waves.push({map:map.id,side,other,line:response,loss:1-goal.hp/goal.max,
    breach:!goal.hp,kills:b.kills[side],trained:b.recruited[side],seconds:round(b.time)});
}

for(const role of roles) {
  traits.push(identity(role));
  const lines=[["bow"],["bow","bow"],["pike"],["pike","pike"],["pike","bow"],
    ...TYPES.map(t=>atCost(ROSTER[role.type].cost,t))];
  const unique=Array.from(new Map(lines.map(line=>[line.join("+"),line])).values());
  for(const other of factions) for(const side of seats)
    for(const [bridge,gap] of [[false,3],[false,11],[true,8]]) for(const rank of [0,2]) {
      for(const line of unique) fight(role,other,side,line,bridge,gap,rank);
      // Matched escorts let support units use their group effects.
      if(other!==role.f) fight(role,other,side,["sword",rosterFor(other)[role.slot-1],"bow"],bridge,gap,rank,true);
    }
  for(const map of MAPS) for(const side of seats) for(const tier of levels)
    for(const escort of [false,true]) assault(role,map,side,tier,escort);
  for(const side of seats) for(const tier of levels) for(const rank of [1,2])
    assault(role,MAPS[0],side,tier,false,rank);
}
if(roles.some(r=>r.type==="phoenix")) {
  for(const map of MAPS) for(const side of seats) for(const other of factions)
    for(const line of [[],["sword"],["bow"],["pike"],["bow","bow"],["pike","bow"]]) rush(map,side,other,line);
  if(process.env.WAVES==="1") for(const map of [MAPS[0],MAPS.at(-1)]) for(const side of seats)
    for(const other of factions) for(const response of TYPES) pressure(map,side,other,response);
}

function table(rows) {
  const headers=Object.keys(rows[0]);
  const lines=[headers,...rows.map(row=>Object.values(row).map(String))];
  const width=headers.map((_,i)=>Math.max(...lines.map(line=>line[i].length)));
  for(const line of lines) console.log(line.map((value,i)=>i?value.padStart(width[i]):value.padEnd(width[i])).join("  "));
}

console.log("30 Hz, both seats. Field wins % with base/max gear. B bows, P pikes, S swords, C cavalry, ~ nearest gold.");
console.log("Hit = direct/splash damage. Team = fight other factions' same slot, both escorted by a sword and a bow.");
table(traits.map(t=>{
  const fights=field.filter(r=>r.type===t.type);
  const row={unit:t.type,slot:t.slot,gold:t.cost,train:t.build,sword:t.onLand?"hits":"immune",
    hit:t.effects.map(v=>v.damage).join("/"),
    effect:["slow","stun","burn"].filter(k=>t.effects.some(v=>v[k])).join("+")||"-"};
  const match=line=>[0,2].map(rank=>{
    const group=line?fights.filter(r=>r.rank===rank && r.line===line.join("+"))
      :pairs.filter(r=>r.rank===rank && r.type===t.type);
    return Math.round(100*group.filter(r=>r.outcome==="win").length/group.length);
  }).join("/");
  for(const [type,key] of [["bow","B"],["pike","P"],["sword","S"],["horse","C"]]) {
    if(type==="bow" || type==="pike") {
      row["1"+key]=match([type]);
      row["2"+key]=match([type,type]);
    }
    row["~"+key]=match(atCost(t.cost,type));
  }
  row.PB=match(["pike","bow"]);
  row.Team=match();
  return row;
}));
console.log("Timing in seconds. Fort HP lost % at base/I/II. Escort = sword + bow versus pike + bow.");
console.log("Rank I/II = solo assault on Prism Crossing with matching gear and power rank.");
table(traits.map(t=>{
  const all=sieges.filter(r=>r.type===t.type);
  const solo=all.filter(r=>!r.escorted && !r.tier && !r.rank);
  const losses=(escort,rank=0)=>levels.map(l=>pct(all.filter(r=>r.tier===l && r.escorted===escort && r.rank===rank),"loss")).join("/");
  const first=scale=>round(mean(solo.filter(r=>MAPS[r.map].scale===scale),"firstHit"));
  return {unit:t.type,claim:t.claim,tearDown:t.dismantle,water:solo.filter(r=>r.water).length+"/"+solo.length,
    hitSmall:first(1),hitLarge:first(2),solo:losses(false),escorted:losses(true),
    rankI:losses(false,1),rankII:losses(false,2)};
}));
function responseTable(rows) {
  table([...new Set(rows.map(r=>r.line))].map(line=>{
    const rs=rows.filter(r=>r.line===line);
    return {response:line,meanLossPct:pct(rs,"loss"),maxLossPct:Math.round(Math.max(...rs.map(r=>r.loss))*100),
      falls:rs.filter(r=>r.breach).length+"/"+rs.length,meanKills:round(mean(rs,"kills"))};
  }));
}
if(rushes.length) {
  console.log("Starter + Sunbird at "+rushes[0].launch+"s against each response. Base economy, no later reinforcements.");
  responseTable(rushes);
}
if(waves.length) {
  console.log("Continuous Sunbird pressure for "+pressureSeconds+"s on",MAPS[0].name,"and",MAPS.at(-1).name);
  responseTable(waves);
}
console.log(field.length,"field trials,",pairs.length,"teams,",[...field,...pairs].filter(r=>r.outcome==="pending").length,
  "ongoing at 75s,",sieges.length,"sieges (120s),",rushes.length,"openings (145s),",waves.length,"waves ("+pressureSeconds+"s).");
if(process.env.REPORT) {
  await mkdir(dirname(process.env.REPORT),{recursive:true});
  await writeFile(process.env.REPORT,JSON.stringify({tune,traits,field,pairs,sieges,rushes,waves})+"\n");
}
