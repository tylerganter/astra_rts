// Run from the game folder. Single-process deterministic comparisons at 30 Hz.
//   node tests/balance-duels.mjs test-output/baseline/battle.js --tag=baseline
//   node tests/balance-duels.mjs src/battle.js --tag=candidate
//   node tests/balance-duels.mjs --full --seconds=300 --tag=stress
//   node tests/balance-duels.mjs --cases=waves,magic --plans=sword,bow,mixed
//   node tests/balance-duels.mjs --probes
//   node tests/balance-duels.mjs --full --cases=rush,waves,magic --seconds=900 --tag=long
// All full matches use legal commands and unmodified initial resources.
// Separate one-unit range and tie probes deliberately construct isolated states.
// Outcomes are deterministic scenarios, not probability estimates. "Timeout"
// means a match is still live at the cutoff, possibly with ongoing combat.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {parseArgs} from "node:util";

const {positionals,values:opts}=parseArgs({allowPositionals:true,options:{
  full:{type:"boolean"},probes:{type:"boolean"},seconds:{type:"string",default:"300"},
  tag:{type:"string"},plans:{type:"string"},cases:{type:"string"}
}});
const engine=positionals[0]||"src/battle.js";
const {Battle,ROSTER,MAX_SQUADS,MAGIC,distance,rosterFor,DRAW=-1}=await import(pathToFileURL(resolve(engine)));
const hz=30,dt=1/hz,seconds=Number(opts.seconds);
const tag=opts.tag||((engine.includes("/baseline/")?"baseline":"candidate")+(opts.probes?"-probes":""));
assert.ok(Number.isInteger(seconds)&&seconds>0&&seconds<=3600);
assert.match(tag,/^[A-Za-z0-9_-]+$/);
const round=n=>Math.round(n*1000)/1000;
const pair=f=>[f(0),f(1)];
const sig=side=>side?-1:1;
const smooth=[ "bow","sword","pike","horse" ];
const strategies={
  sword:{cycle:["sword"]},pike:{cycle:["pike"]},horse:{cycle:["horse"]},bow:{cycle:["bow"]},
  mixed:{cycle:smooth},
  screen:{cycle:["bow","sword","bow","pike"]},
  support:{cycle:["support"],unique:true},
  court:{cycle:["support","sword","bow","pike"],unique:true},
  beast:{cycle:smooth,unique:true,tech:[[2,"castle"]],beast:true},
  flag:{cycle:smooth,flag:true},
  tower:{cycle:smooth,flag:true,tower:true},
  steel:{cycle:["sword"],tech:[[4,"weapon"],[7,"armor"],[10,"weapon"]]},
  acid:{cycle:["bow"],tech:[[3,"arrow"],[5,"arrow"]]},
  flying:{cycle:["sword","pike","bow"],unique:true,tech:[[0,"castle"]],beast:true},
  castle:{cycle:smooth,tech:[[4,"castle"],[6,"castle"]]}
};
// Both economies act on exactly the same seconds. Offset only attack orders,
// not unit production, income or casting. Paired signs isolate first-mover effects.
const profiles={
  rush:{first:0,every:4},
  waves:{first:15,every:18},
  magic:{first:15,every:18,magic:true},
  mass:{first:35,every:26,magic:true},
  tick0:{first:15,every:18,lag:[0,1]},
  tick1:{first:15,every:18,lag:[1,0]},
  lead0:{first:15,every:18,lag:[0,90],magic:true},
  lead1:{first:15,every:18,lag:[90,0],magic:true},
  direct:{first:0,every:4,magic:true},
  pulse:{first:23,every:12,magic:true},
  wait:{first:45,every:36},
};
const choose=(value,dict,defaults)=>{
  const list=value?value.split(","):defaults;
  for(const name of list) assert.ok(Object.hasOwn(dict,name),"Unknown case or strategy "+name);
  return list;
};
const plans=choose(opts.plans,strategies,opts.full?Object.keys(strategies):Object.keys(strategies).slice(0,11));
const cases=choose(opts.cases,profiles,opts.full?Object.keys(profiles):["rush","waves","magic"]);
const unique=p=>!!strategies[p].unique;
function controller(b,side,name) {
  const plan=strategies[name],other=1-side,[support,beast]=rosterFor(side).slice(4);
  const scout=plan.flag?b.army(side)[0]:null;
  const site=b.towers[side];
  let purchases=0,nextTech=0,waves=0,flagActive=!!scout,built=false;
  const trained={};
  if (scout) b.command([scout],{x:site.x,z:site.z});
  return {
    shop() {
      if(site.side===side || b.time>=30) flagActive=false;
      if(plan.tower && !built && site.side===side && !site.contested && !site.built && !site.remaining) {
        if(!b.buildTower(side,side)) return;
        built=true;
      }
      const queue=b.queues[side],army=b.army(side);
      // Queue at most two squads. Bank gold for milestones instead of spending
      // the last coin on every new arrival before the desired tech is affordable.
      while(queue.length<2) {
        const tech=plan.tech?.[nextTech];
        if(tech && purchases>=tech[0]) {
          if(!b.upgrade(side,tech[1])) return;
          nextTech++;
          continue;
        }
        if(army.length+queue.length>=MAX_SQUADS) return;
        const monster=plan.beast && nextTech>0 && !army.some(u=>u.type===beast) && !queue.some(q=>q.type===beast);
        const role=plan.cycle[purchases%plan.cycle.length];
        const type=monster?beast:role==="support"?support:role;
        if(!b.recruit(side,type)) return;
        trained[type]=(trained[type]||0)+1;
        if(!monster) purchases++;
      }
    },
    launch() {
      const group=b.army(side).filter(u=>!flagActive || u!==scout);
      if(group.length) { b.command(group,null,b.keeps[other]); waves++; }
    },
    magic(casts) {
      // Spells use only currently visible enemies. Aim at the largest amount
      // of recoverable health or clustered damage. No motion prediction.
      const cd=b.cooldownsBySide[side];
      for(const spell of ["meteor","heal"]) {
        if(cd[spell]>0)continue;
        const healing=spell==="heal";
        const units=healing?b.army(side):b.army(other).filter(u=>b.visible(side,u));
        let best=null,score=0;
        for(const p of units) {
          let value=0;
          for(const u of units)if(distance(p,u)<=MAGIC[spell].radius) {
            value+=healing?Math.min(160,u.max-u.hp):Math.min(155,u.hp);
          }
          if(value>score) {best=p;score=value;}
        }
        if(score>=(healing?110:230)) casts.push({spell,point:{x:best.x,z:best.z},side});
      }
    },
    summary() {return {trained,waves,built};}
  };
}
function rotated(b) {
  const a=b.army(0),c=b.army(1);
  if(a.length!==c.length) return "squads";
  for(let i=0;i<a.length;i++) {
    const l=a[i],r=c[i];
    if(l.type!==r.type) return "production";
    if(Math.abs(l.hp-r.hp)>.01)return "health";
    if(Math.hypot(l.x+r.x,l.z+r.z)>.05)return "position";
  }
  if(Math.abs(b.keeps[0].hp-b.keeps[1].hp)>.01)return "keep";
  return null;
}
function play(names,profile,flipSeparation=false) {
  const b=new Battle(0,1,true);
  if(flipSeparation) {
    // Diagnostic only. Reverse the order of opponents within each same-age
    // pair for collision resolution, without touching targeting or attack order.
    const separate=b.separate.bind(b);
    b.separate=(dt)=>{
      const units=b.units;
      b.units=units.slice().sort((a,c)=>Math.floor((a.id-1)/2)-Math.floor((c.id-1)/2)||c.side-a.side);
      try { separate(dt); } finally { b.units=units; }
    };
  }
  b.started=true;
  const spec=profiles[profile],players=pair(i=>controller(b,i,names[i]));
  const first=pair(i=>spec.first*hz+(spec.lag?.[i]||0));
  const mirrored=names[0]===names[1]&&!unique(names[0])&&!spec.lag;
  const firstSiege=[null,null],captures=[0,0],beasts=[0,0];
  let lastFight=0,lastSiege=0,drift=null,siege=[0,0],tick=0;
  for(;tick<seconds*hz&&b.winner===null;tick++) {
    if(tick%hz===0) {
      for(const c of players)c.shop();
      if(spec.magic) {
        // Both commanders choose spells before either heal changes the target scores.
        const casts=[];
        for(const c of players)c.magic(casts);
        for(const {spell,point,side} of casts)b.cast(spell,point,side);
      }
    }
    for(let i=0;i<2;i++)if(tick>=first[i] && (tick-first[i])%(spec.every*hz)===0) players[i].launch();
    b.step(dt);
    for(const e of b.events) {
      if(e.kind==="clash"||e.kind==="hit"||e.kind==="fall"||e.kind==="meteor")lastFight=tick+1;
      if(e.kind==="capture") captures[e.side]++;
    }
    b.events.length=0;
    for(let i=0;i<2;i++) {
      const k=b.keeps[1-i],damage=k.max-k.hp;
      if(damage>siege[i]+.0001) {
        firstSiege[i]??=round(b.time);
        lastSiege=tick+1;siege[i]=damage;
      }
    }
    if(tick%hz===0) {
      for(const u of b.units) {
        assert.ok(Number.isFinite(u.x+u.z+u.hp) && u.hp>0 && u.hp<=u.max+.001,"Invalid unit");
        if(ROSTER[u.type].flying)beasts[u.side]++;
      }
      for(let i=0;i<2;i++) {
        assert.ok(b.army(i).length+b.queues[i].length<=MAX_SQUADS,"Over capacity");
        assert.ok(Number.isFinite(b.gold[i])&&b.gold[i]>=-.001,"Invalid gold");
      }
    }
    if(mirrored&&!drift) {
      const reason=rotated(b);
      if(reason)drift={time:round(b.time),reason};
    }
  }
  return {
    names,profile,winner:b.winner,seconds:round(tick/hz),firstSiege,
    damage:siege.map(round),hp:b.keeps.map(k=>round(k.hp)),kills:b.kills,recruited:b.recruited,
    quiet:round((tick-lastFight)/hz),noSiege:round((tick-lastSiege)/hz),drift,captures,
    upgrades:b.upgrades,beastSeconds:beasts,controllers:players.map(c=>c.summary()),
    survivors:pair(i=>b.army(i).length)
  };
}
function focused() {
  const ties=[],sieges=[];
  for(const type of ["sword","bow"])for(const reverse of [false,true]) {
    const b=new Battle(0,1,true);
    b.units.length=0;
    for(const side of [0,1]) {
      const k=b.keeps[1-side];
      k.hp=1;
      const u=b.spawn(side,type,k.x-sig(side)*(type==="bow"?10.8:4),0);
      b.command([u],null,k);
    }
    if(reverse)b.units.reverse();
    for(let tick=0;tick<hz*3 && b.winner===null;tick++) b.step(dt);
    ties.push({type,reverse,seconds:round(b.time),winner:b.winner,hp:b.keeps.map(k=>k.hp)});
  }
  for(const side of [0,1]) for(const type of ["bow",rosterFor(side)[5]]) for(const level of [0,1,2]) {
    const b=new Battle(0,1,true);
    b.units.length=0;
    const k=b.keeps[1-side];
    b.gold[k.side]=9999;
    for(let i=0;i<level;i++){
      assert.ok(b.upgrade(k.side,"castle"));
      b.advanceResearch(k.side,b.research[k.side].duration);
    }
    b.deploy(side,type);
    const u=b.army(side)[0];
    b.command([u],null,k);
    let bolts=0,firstRange=null;
    for(let tick=0;tick<hz*300 && u.hp>0 && b.winner===null;tick++) {
      b.step(dt);
      if(u.attack>0 && firstRange===null) firstRange=round(distance(u,k));
      bolts+=b.events.filter(e=>e.kind==="bow" && e.side===k.side).length;
      b.events.length=0;
    }
    sieges.push({side,type,level,firstRange,bolts,seconds:round(b.time),winner:b.winner,hp:round(k.hp),attacker:round(u.hp)});
  }
  const collisions=[false,true].map(flip=>{
    const {seconds,winner,hp,drift}=play(["steel","steel"],"mass",flip);
    return {flip,seconds,winner,hp,drift};
  });
  return {ties,sieges,collisions};
}
const outcome=matches=>({
  matches:matches.length,
  Bloom:matches.filter(m=>m.winner===0).length,
  Gloam:matches.filter(m=>m.winner===1).length,
  draw:matches.filter(m=>m.winner===DRAW).length,
  timeout:matches.filter(m=>m.winner===null).length
});
const rows=[],diagnostics=focused(),path="test-output/duels-"+tag+".json";
console.table(diagnostics.ties);
console.table(diagnostics.sieges);
console.table(diagnostics.collisions);
await mkdir("test-output",{recursive:true});
const save=()=>writeFile(path, JSON.stringify({engine,seconds,plans,cases,rows,diagnostics}));
let wallMs=0;
if(!opts.probes) for(const profile of cases) {
  const start=performance.now(),offset=rows.length;
  for(const l of plans)for(const r of plans)rows.push(play([l,r],profile));
  const elapsed=performance.now()-start;
  wallMs+=elapsed;
  console.log(profile,outcome(rows.slice(offset)),"in",round(elapsed/1000),"s");
  await save();
}
if(!rows.length)await save();
console.log(path);
function summarize(rows) {
  const same=m=>m.names[0]===m.names[1],common=m=>!m.names.some(unique);
  const exactMirror=m=>same(m)&&common(m)&&!profiles[m.profile].lag;
  const reverse={tick0:"tick1",tick1:"tick0",lead0:"lead1",lead1:"lead0"};
  const byKey=new Map(rows.map(m=>[[m.profile,...m.names].join(" "),m]));
  const pairs=rows.filter(m=>common(m)&&m.names[0]<m.names[1]).map(m=>{
    const profile=reverse[m.profile]||m.profile;
    return [m,byKey.get([profile,m.names[1],m.names[0]].join(" "))];
  }).filter(([,m])=>m);
  const finished=rows.filter(m=>m.winner!==null);
  const times=finished.map(m=>m.seconds).sort((a,b)=>a-b);
  const tails=rows.filter(m=>m.winner===null);
  const quantile=q=>times.length ? times[Math.floor((times.length-1)*q)] : null;
  console.table({
    all:outcome(rows),common:outcome(rows.filter(common)),
    factionSpecific:outcome(rows.filter(m=>!common(m))),
    synchronizedMirrors:outcome(rows.filter(exactMirror))
  });
  console.log("Completed durations (s)",{min:quantile(0),median:quantile(.5),p90:quantile(.90),max:quantile(1)});
  console.log("Wall time per tick (µs)",round(wallMs*1000/rows.reduce((sum,m)=>sum+Math.round(m.seconds*hz),0)));
  console.log("Unfinished",{
    noDamageToEitherKeep:tails.filter(m=>m.damage.every(x=>x===0)).length,
    noRecentCombat60s:tails.filter(m=>m.quiet>=60).length,
    noRecentSiege120s:tails.filter(m=>m.noSiege>=120).length
  });
  console.log("Exact mirrors with positional, HP or production drift",rows.filter(m=>exactMirror(m)&&m.drift).length);
  console.log("Common-plan pairs swapped across factions with matching launch times",{
    total:pairs.length,
    changedResult:pairs.filter(([a,b])=>b.winner!==(a.winner===null||a.winner===DRAW?a.winner:1-a.winner)).length,
    changedTimeOrHP:pairs.filter(([a,b])=>a.hp[0]!==b.hp[1]||a.hp[1]!==b.hp[0]||a.seconds!==b.seconds).length
  });
  const competitors=Object.fromEntries(plans.map(p=>{
    const vs=rows.filter(m=>!same(m)&&m.names.includes(p));
    const wins=matches=>matches.filter(m=>m.names[m.winner]===p).length;
    return [p,{
      wins:wins(vs),losses:vs.filter(m=>m.winner!==DRAW&&m.winner!==null&&m.names[m.winner]!==p).length,
      draw:vs.filter(m=>m.winner===DRAW).length,timeout:vs.filter(m=>m.winner===null).length,
      BloomWins:wins(vs.filter(m=>m.names[0]===p)),GloamWins:wins(vs.filter(m=>m.names[1]===p))
    }];
  }));
  console.log("Head to head, excluding same-plan matches");
  console.table(competitors);
  for(const prefix of ["tick","lead"]) {
    const matches=rows.filter(m=>common(m)&&m.profile.startsWith(prefix));
    if(!matches.length)continue;
    const earlier=matches.filter(m=>m.winner===Number(m.profile.slice(-1))).length;
    const later=matches.filter(m=>m.winner===1-Number(m.profile.slice(-1))).length;
    console.log(prefix,"common units only",{earlier,later,timeout:matches.filter(m=>m.winner===null).length});
  }
}
if(rows.length)summarize(rows);
