// Deterministic skirmishes, not an estimate of win rates in real matches.
//   node tests/balance-units.mjs [src/battle.js]
//   REPORT=test-output/micro.json node tests/balance-units.mjs test-output/baseline/battle.js
//   TUNE='{"sage":{"damage":26},"spore":{"reach":7.4}}' node tests/balance-units.mjs
//   WAVES=1 node tests/balance-units.mjs   # include cost, training and free starter
// Roster overrides live in this Node process only. No rendering or workers.
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const path=process.argv[2]||"src/battle.js";
const {Battle,ROSTER,rosterFor,distance,REALMS=["Bloom","Gloam"]}=await import(pathToFileURL(resolve(path)));
const tune=JSON.parse(process.env.TUNE||"{}");
for(const [type,props] of Object.entries(tune)) for(const [key,value] of Object.entries(props)) {
  assert.ok(typeof ROSTER[type]?.[key]==="number" && Number.isFinite(value) && value>0,`Bad override ${type}.${key}`);
  ROSTER[type][key]=value;
}
const code={S:"sword",P:"pike",C:"horse",A:"bow",H:"sage",F:"spore",D:"dragon",M:"moth",
  J:"jelly",L:"leviathan",K:"smith",X:"phoenix"};
const courts=REALMS.map((_,id)=>id);
const cost=line=>[...line].reduce((sum,c)=>sum+ROSTER[code[c]].cost,0);
const legal=(faction,line)=>[...line].every(c=>rosterFor(faction).includes(code[c]));
const sum=x=>x.reduce((a,b)=>a+b,0);
const mean=x=>sum(x)/x.length;
const hz=30,limit=50;
const report=[];

function skirmish(left,right,rank,gap,arena,flip,order,matchup) {
  // A specified pair swaps sides along with its units. Preserve the old
  // Bloom/Gloam seat assignment in the historical two-court comparison.
  const factions=matchup?(flip?[...matchup].reverse():matchup):[0,1];
  const b=new Battle(0,1,true,{factions});
  b.units.length=0;
  b.started=true;
  // Remove keep fire, castle healing, vision and accidental siege targeting.
  // Individual faction traits (including Bloom's field healing) stay active.
  for(const k of b.keeps) k.x*=8;
  const lines=[left,right],teams=[[],[]];
  const canPlay=s=>legal(factions[s],left)&&legal(factions[1-s],right);
  const owner=!matchup && !canPlay(+flip)?1-Number(flip):Number(flip);
  assert.ok(canPlay(owner),left+" vs "+right+" is not a legal matchup");
  const sign=flip?-1:1, bridge=arena==="bridge";
  // Rotate opening positions and reverse spawn order for every trial. Core
  // armies also exchange factions. Specials stay with their correct owner.
  for(const i of flip?[1,0]:[0,1]) {
    const side=i?1-owner:owner,dir=sign*(i?1:-1);
    Object.assign(b.upgrades[side],{weapon:rank,arrow:rank,armor:rank,castle:Math.max(...[...lines[i]].map(c=>ROSTER[code[c]].castle||0))});
    const rows=[false,true].reduce((n,missile)=>n+Math.ceil([...lines[i]].filter(c=>!!ROSTER[code[c]].shot===missile).length/(bridge?2:4)),0);
    // Full armies fill an extra row when ranged and melee totals are both odd.
    const spacing=Math.min(3.15,((bridge?17.8:14.9)-gap/2)/Math.max(1,rows-1));
    let depth=gap/2;
    // Front line then missile screen, respecting the wider formation on land.
    for(const ranged of [false,true]) {
      const group=[...lines[i]].map(c=>code[c]).filter(t=>!!ROSTER[t].shot===ranged);
      const cols=bridge?2:4;
      for(let j=0;j<group.length;j+=cols) {
        const row=group.slice(j,j+cols);
        for(const [file,type] of row.entries()) {
          const dx=(file-(row.length-1)/2)*(bridge && depth<5?2.12:3.15)*sign;
          const x=bridge?dir*depth:sign*11.8+dx+(arena==="offset"?dir*1.23:0);
          const z=bridge?dx:dir*depth;
          assert.ok(Math.abs(x)<17.9 && Math.abs(z)<15,"Formation out of bounds");
          const u=b.spawn(side,type,x,z);
          u.angle=bridge?-dir*Math.PI/2:dir>0?Math.PI:0;
          teams[i].push(u);
        }
        depth+=spacing;
      }
    }
  }
  const power=army=>sum(army.map(u=>u.hp/u.max*ROSTER[u.type].cost));
  let tramples=0,impales=0,settled=false,eliminated=false;
  for(let tick=0;tick<hz*limit;tick++) {
    // Reissue nearest visible focus orders twice a second. Before contact,
    // march towards the meeting point. Never command through the shroud.
    if(!eliminated && tick%(order==="kite"?6:15)===0) {
      for(const i of [0,1]) {
        const side=i?1-owner:owner;
        const seen=teams[1-i].filter(t=>t.hp>0 && b.visible(side,t));
        for(const u of teams[i]) {
          if(!u.hp) continue;
          if(!i && order==="hold") {b.command([u],null,null,true);continue}
          const spec=ROSTER[u.type];
          const target=seen.filter(t=>b.canHit?b.canHit(u,t):!ROSTER[t.type].flying || spec.shot || u.type==="pike")
            .sort((a,c)=>distance(a,u)-distance(c,u))[0];
          if(!target) {
            if(!seen.length) b.command([u],{x:bridge?0:sign*11.8,z:0});
            continue;
          }
          if(!i && order==="kite" && u.cooldown>.24 && distance(u,target)<spec.reach+.9)
            b.command([u],{x:u.x,z:-sign*14.9});
          else b.command([u],target,target);
        }
      }
    }
    b.step(1/hz);
    for(const e of b.events) {
      if(e.kind==="trample") tramples++;
      if(e.kind==="impale") impales++;
    }
    b.events.length=0;
    eliminated ||= teams.some(team=>team.every(u=>!u.hp));
    // A last volley, acid or lingering phoenix fire can still win a trade.
    if(eliminated && !b.shots.length && !b.units.some(u=>u.acid>0 || u.burn>0)) {settled=true;break}
  }
  const a=power(teams[0]),c=power(teams[1]);
  const result={left,right,rank,gap,arena,flip,order,owner,settled,
    leftFaction:factions[owner],rightFaction:factions[1-owner],fixedPair:!!matchup,
    winner:settled?Math.sign(a-c):null,edge:100*(a/cost(left)-c/cost(right)),
    seconds:b.time,tramples,impales};
  report.push(result);
  return result;
}

// Positive edge means the left side retained more of its own deployed value.
// Each survivor counts its recruitment price times its remaining HP fraction.
const duel=[["field",2.3],["field",5.6],["field",8.5],["field",11.5],["field",15.5]];
const formations=[["field",4.8],["field",11.5],["offset",13.4],["bridge",5.8],["bridge",13.7]];
const cache=new Map();
function group(l,r,rank,layouts,order="press",matchup) {
  return layouts.flatMap(([arena,gap])=>[false,true].map(flip=>{
    const args=[l,r,rank,gap,arena,flip,order,matchup],key=args.join("/");
    if(!cache.has(key)) cache.set(key,skirmish(...args));
    return cache.get(key);
  }));
}
function stat(samples) {
  const wins=samples.filter(m=>m.winner===1).length;
  const draws=samples.filter(m=>m.winner===0).length;
  const edge=Math.round(mean(samples.map(m=>m.edge)));
  return ((edge>0?"+":"")+edge+" "+wins+"W"+(draws?" "+draws+"D":"")).padStart(13);
}
const label=(l,r)=>(l+" vs "+r+" ("+cost(l)+"/"+cost(r)+")").padEnd(27);
console.log(path,JSON.stringify(tune),"· 30 Hz · left survivor edge in points, wins, draws");
console.log("S sword, P pike, C cavalry, A archer, H sage, F spore, D dragon, M moth");
if(courts.length===4) console.log("J jelly, L Leviathan, K Mesa Titan, X sunbird");
function fixed() {
  console.log("\nDuel gaps (edge at rank 0)     2.3  5.6  8.5 11.5 15.5   Rank 1 /10   Rank 2 /10");
  for(const pair of ["SP","PC","CS","CA","AS","AP","AH","AF","AD","AM","PD","PM","HF","DM"]) {
    const [l,r]=pair,plain=group(l,r,0,duel);
    const edges=duel.map(([,gap])=>String(Math.round(mean(plain.filter(m=>m.gap===gap).map(m=>m.edge)))).padStart(5));
    console.log(label(l,r)+edges.join("")+stat(group(l,r,1,duel))+stat(group(l,r,2,duel)));
  }
  console.log("\nRanged orders /10                  Press         Hold         Kite");
  for(const r of ["S","P","C"]) console.log(label("A",r)+["press","hold","kite"].map(o=>stat(group("A",r,0,duel,o))).join(""));
  for(const l of ["D","M"]) console.log(label(l,"PPP")+["press","hold","kite"].map(o=>stat(group(l,"PPP",0,duel,o))).join(""));
  console.log("\nGroups /10                      Rank 0       Rank 1       Rank 2");
  for(const [l,r] of [["C","SS"],["CC","SSS"],["PP","CC"],["SS","PP"],["AAAA","SSSSS"],["AAAA","PPPP"],
    ["SSAA","SSSS"],["PPA","CCA"],["AA","D"],["AA","M"],["PP","D"],["PP","M"],["PPP","D"],["PPP","M"],
    ["SSD","SSM"],["AAD","AAM"],["F","AA"],["HH","FF"],["SPAH","SPAF"],["SPAD","SPAM"]]) {
    console.log(label(l,r)+[0,1,2].map(k=>stat(group(l,r,k,formations))).join(""));
  }
  console.log("\nSupport stacks, rank 0             Field /6    Bridge /4");
  for(const l of ["SHHH","SFFF"]) for(const r of ["SSSSSS","SAAAA","SCCC","SSPAA","SSSAA"]) {
    const trials=group(l,r,0,formations);
    console.log(label(l,r)+stat(trials.slice(0,6))+stat(trials.slice(6)));
  }
  const lines=["SSSSS","PPAA","SPAA","SCPA","CCP","SSAAA"];
  console.log("\nFourth slot against "+lines.join(", ")+". Rank 0 field /36, bridge /24, overall /60 by rank");
  console.log("                           Field /36   Bridge /24      Rank 0       Rank 1       Rank 2");
  for(const extra of "SPCAHF") {
    const line="SPA"+extra;
    const trials=[0,1,2].map(k=>lines.flatMap(r=>group(line,r,k,formations)));
    console.log((line+" ("+cost(line)+")").padEnd(23)+stat(trials[0].filter(m=>m.arena!=="bridge"))+
      stat(trials[0].filter(m=>m.arena==="bridge"))+trials.map(stat).join(""));
  }
}

// Isolate army differences by reversing the two physical seats for every
// matchup, including mirrors. Keep the opening sword for the stack tests.
function factions() {
  const oppose=(l,r,f,layouts)=>[0,1,2].map(k=>
    courts.flatMap(g=>group(l,r,k,layouts,"press",[f,g])));
  const row=(title,samples)=>{
    const results=samples.map(stat).join("");
    console.log(title.padEnd(25)+results);
  };
  console.log("\nAll opponents, both seats. 40 trials per rank. Rank 0 / 1 / 2");
  for(const f of courts) {
    const support="HFJX"[f],beast="DMLK"[f];
    for(const [l,r] of ["SP","PC","CS","CA","AS","AP",support+"A"])
      row(REALMS[f]+" "+l+" vs "+r,oppose(l,r,f,duel));
    for(const r of ["AA","PPP"]) row(REALMS[f]+" "+beast+" vs "+r,oppose(beast,r,f,formations));
    // Compare the opportunity cost of adding a single specialist in
    // place of cavalry in an otherwise identical front and back line.
    row(label("SPA"+support,"SPAC"),oppose("SPA"+support,"SPAC",f,formations));
    const stack="S"+support.repeat(3);
    for(const r of ["SSSSSSS","SPPAA","SAAAA","SCCC","SSCAA"])
      row(label(stack,r),oppose(stack,r,f,formations));
    row(REALMS[f]+" stacks vs stacks",[0,1,2].map(k=>courts.flatMap(g=>
      group(stack,"S"+"HFJX"[g].repeat(3),k,formations,"press",[f,g]))));
  }
}

// Run the real production queue with the free sword and no engagement. For
// each possible launch second, pit *deployed* squads against the opponent's
// simultaneous roster. Repeated matchups are cached but keep their time weight.
const starts=6,end=160,openings={};
function recruit(pattern) {
  const faction=courts.find(id=>legal(id,pattern));
  assert.notEqual(faction,undefined,"No faction can train "+pattern);
  assert.ok([...pattern].every(c=>!ROSTER[code[c]].elite),"Opening excludes champions: "+pattern);
  const side=faction%2;
  const b=new Battle(side,1,true,{factions:side?[0,faction]:[faction,1]});
  // The starter is guarding its gate while we bank for the first castle.
  b.command(b.army(side),null,null,true);
  const history=[],times=[];
  let purchased=0,army="S";
  for(let k=1;k<=hz*end;k++) {
    const next=code[pattern[purchased%pattern.length]];
    if(b.upgrades[side].castle<ROSTER[next].castle) b.upgrade(side,"castle");
    while(b.recruit(side,code[pattern[purchased%pattern.length]])) purchased++;
    b.step(1/hz);
    b.events.length=0;
    if(b.recruited[side]===army.length) {
      army+=pattern[(army.length-1)%pattern.length];
      times.push(+(k/hz).toFixed(2));
    }
    assert.equal(b.recruited[side]+1,army.length);
    if(k%hz===0 && k/hz>=starts)history.push(army);
  }
  assert.ok(times.length>=pattern.length,"Opening never trained its full cycle: "+pattern);
  return {history,times,faction};
}
function waves() {
  const opponents=["S","A","C","PA","SPA"];
  const tactics=["H","F","HASP","FASP","SPAH","SPAF","SA"];
  if(courts.length===4) tactics.push("J","X","JASP","XASP","SPAJ","SPAX");
  for(const pattern of [...opponents,...tactics]) openings[pattern]=recruit(pattern);
  const pct=rows=>[
    Math.round(mean(rows.map(t=>t.edge))),
    Math.round(100*mean(rows.map(t=>Number(t.winner===1)))),
    Math.round(100*mean(rows.map(t=>Number(t.winner===0))))
  ].join("/").padStart(12);
  console.log("Free S, repeating purchases, simultaneous launches each second from",starts,"to",end,"s");
  console.log("Edge / win% / draw% (weighted by launch time, not independent samples)");
  console.log("Left "+[...opponents,"field","bridge","overall"].map(c=>c.padStart(12)).join("")+"    Deployments in seconds");
  for(const l of tactics) {
    const pairs=courts.length===4?courts.map(g=>[openings[l].faction,g]):[undefined];
    const buckets=opponents.map(r=>openings[l].history.flatMap((line,i)=>pairs.flatMap(pair=>
      group(line,openings[r].history[i],0,[["field",11.5],["bridge",8.8]],"press",pair))));
    const samples=buckets.flat();
    const byArena=["field","bridge"].map(a=>samples.filter(m=>m.arena===a));
    console.log(l.padEnd(5)+[...buckets,...byArena,samples].map(pct).join("")+"   "+openings[l].times.join(", "));
  }
}
if(process.env.WAVES==="1") waves();
else {
  fixed();
  if(courts.length===4) factions();
}
const timedOut=report.filter(m=>!m.settled).length;
console.log(report.length,"unique trials,",timedOut,"timeouts at",limit+"s. No spells, keeps or research costs.");
if(process.env.REPORT) await writeFile(process.env.REPORT,JSON.stringify({path,tune,openings,report})+"\n");
