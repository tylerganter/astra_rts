// Run from the game root with node design/field-study.mjs
// Isolated match variants. The production simulation and test driver are read-only.
// For each observation, use the same two sides, plans, timing seeds and 30 Hz steps.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out="test-output/strategy-review";
await mkdir(out,{recursive:true});
const original=await readFile("src/battle.js","utf8");
const driver=await readFile("tests/balance-solo.mjs","utf8");
const hash=s=>createHash("sha256").update(s).digest("hex");
const uri=s=>"data:text/javascript;base64,"+Buffer.from(s).toString("base64");
const replace=(s,before,after)=>{
  assert.equal(s.split(before).length,2,"Check instrumentation around "+before);
  return s.replace(before,()=>after);
};
const methods={
  normal:"",
  once:"if(level===1 && this.recruited[side]<5) [plan[2],plan[4]]=[plan[4],plan[2]];",
  first:"if(level===1 && this.recruited[side]<5) [plan[0],plan[4]]=[plan[4],plan[0]];",
  repeat:"if(level===1) [plan[2],plan[4]]=[plan[4],plan[2]];",
  noMagic:"",
  noHeal:"",
  noMeteor:"",
  noEclipse:"",
  breach:"",
  lastHit:"",
  finale:"",
  rally:"",
  respite:"",
  combined:"if(level===1 && this.recruited[side]<5) [plan[2],plan[4]]=[plan[4],plan[2]];",
  easy:"",
  hard:"",
  botMagic:"",
  botOnce:"",
  botOnceSlow:"",
  hardRespite:"",
  hardRally:""
};
const plans=["learner","casual","assault","veteran","towers","beast","patient"];
const seeds=Number(process.env.SEEDS||24);
const median=arr=>{
  const vals=arr.filter(v=>Number.isFinite(v)).sort((a,b)=>a-b);
  return vals.length ? +((vals[Math.floor(vals.length/2)]+vals[Math.floor((vals.length-1)/2)])/2).toFixed(2):null;
};
function metrics(rows){
  const n=f=>rows.filter(f).length,med=f=>median(rows.map(f));
  const early=rows.filter(r=>r.riderHit<=60);
  const calls=rows.filter(r=>r.firstContact<=60);
  return {
    n:rows.length,wins:n(r=>r.result==="W"),capped:n(r=>r.result==="T"),draws:n(r=>r.result==="D"),
    medianSec:med(r=>r.time),firstFight:med(r=>r.firstFight),
    earlyCharge:calls.length,earlyEnemyHorse:early.length,shortNotice:early.filter(r=>r.lead<4).length,lead:median(early.map(r=>r.lead)),
    trample:n(r=>r.trample!=null),firstTrample:med(r=>r.trample),
    firstImpale:med(r=>r.impale),impale:n(r=>r.impale!=null),anyBeast:n(r=>Number.isFinite(r.firstBeast)),
    firstBeast:med(r=>r.firstBeast),beastMin1:n(r=>r.firstBeast<=60),playerBeast:n(r=>r.player.beast!=null),
    enemyTowers:n(r=>r.bot.towers),playerFlags:n(r=>r.player.flags),playerTowers:n(r=>r.player.towers),
    playerUpgrades:n(r=>r.player.upgrades),bothKeepsHit:n(r=>r.bot.firstDamage!=null&&r.player.firstDamage!=null),
    eclipseDmg:n(r=>r.eclipse!=null),eclipseKill:n(r=>r.eclipseKill),breachCount:n(r=>r.breach!=null),
    remoteEclipse:n(r=>r.eclipseKill&&!r.inReach),unseenEclipse:n(r=>r.eclipseKill&&!r.inSight),
    lateEclipse:n(r=>r.eclipseKill&&r.sinceStrike>=10),rescue:n(r=>r.rescued),
    deadlineKill:n(r=>r.deadlineKill),directWin:n(r=>!r.deadlineKill&&!r.eclipseKill&&["W","L"].includes(r.result)),
    finishAfterBreach:med(r=>r.result!=="T" && r.breach!=null?r.time-r.breach:null),
    firstSwordLost:n(r=>r.swordLost!=null),firstSwordTime:med(r=>r.swordLost),
    reachedMid:rows.reduce((s,r)=>s+r.mid,0),reachedOuter:rows.reduce((s,r)=>s+r.outer,0)
  };
}
async function run(key){
  assert.ok(Object.hasOwn(methods,key));
  const level=key==="easy"?0:key.startsWith("hard")?2:1;
  const ending=key==="hardRespite"?"respite":key==="hardRally"?"rally":key;
  // Only alter the bot's preferred build order, preserving all counter and defense overrides.
  const pick="let pick=plan[this.recruited[side]%plan.length];";
  let code=replace(original,pick,methods[key]+pick);
  if(key==="botMagic") code=replace(code,"this.difficulty===2 && this.time>=this.nextSpell","this.time>=this.nextSpell");
  // One committed threat on Normal. Nobody in these scripts explicitly dodges it.
  if(key==="botOnce" || key==="botOnceSlow"){
    code=replace(code,"this.difficulty===2 && this.time>=this.nextSpell","this.time>=60 && this.time>=this.nextSpell");
    code=replace(code,'for (const name of ["meteor","heal"])','for (const name of ["meteor"])');
    code=replace(code,"this.nextSpell=this.time+4;","this.nextSpell=Infinity;");
    if(key==="botOnceSlow"){
      code=replace(code,'kind:"meteor",side,start:this.time,end:this.time+.82,',
                         'kind:"meteor",side,start:this.time,end:this.time+(side===this.enemy?2.8:.82),');
    }
  }
  if(key==="noEclipse") code=replace(code,"if (eclipsed(this.time))","if (false)");
  // In these simulations Eclipse can take down automatic defenses.
  // Only a direct strike can finish a breached castle during its grace period.
  if(["breach","lastHit","finale","rally","respite","combined"].includes(ending)){
    code=replace(code,"if (t && distance(t,k)","if (!k.breached && t && distance(t,k)");
    code=replace(code,"if (lost && k.hp>0 && k.hp<k.max)","if (lost && !k.breached && k.hp>0 && k.hp<k.max)");
    code=replace(code,"const amount=ECLIPSE.loss*lost;",`
        const limit=${key==="breach"?"Math.round(k.max*.2)":"1"};
        const hit=ECLIPSE.loss*lost;
        if(!k.saved && k.hp-hit<=limit) {
          k.breached=this.time;k.killsAtBreach=this.kills[k.side];this.trace.breach??=this.time;
        }
        const amount=k.saved?hit:Math.max(0,Math.min(hit,k.hp-limit));
        if(!amount)continue;
    `);
  }
  // Temporary last stand. Survive the lethal hit with one HP and disabled
  // bolts for up to 12s, allowing either army to win through a siege first.
  if(["finale","rally","respite","combined"].includes(ending)){
    // In "rally" the defending side has one chance to save the keep by killing
    // a squad during the window. In "respite" it only has to hold for 12s.
    code=replace(code,"this.capture(dt);",`
      if(this.winner===null)for(const k of this.keeps){
        if(!k.breached)continue;
        const expired=this.time-k.breached>=12-1e-7;
        if(${ending==="rally"?"this.kills[k.side]>k.killsAtBreach":ending==="respite"?"expired":"false"}){
          k.hp=Math.min(k.max,k.hp+ECLIPSE.loss);k.saved=true;k.breached=0;this.trace.rescued=true;
        } else if(expired){
          this.hurt(k,k.hp);this.trace.deadlineKill=true;
        }
      }
      this.capture(dt);
    `);
  }
  code=replace(code,"this.hurt(k,amount);","this.inPulse=true;this.hurt(k,amount);this.inPulse=false;");
  code=replace(code,"export class Battle {","class BaseBattle {");
  code+='\n'+instrument.toString().replace("function instrument()","const instrument=()=>")+'\nexport const Battle=instrument();';
  code=code.replace("const scenario=TEST","const scenario="+JSON.stringify(key));
  // Reuse the simulation loop and existing player logic in memory. Do not run its CLI section.
  const head=driver.indexOf("const pct=");
  assert.ok(head>0);
  let mod=replace(driver.slice(0,head),"pathToFileURL(resolve(path))",JSON.stringify(uri(code)));
  mod=replace(mod,"function play(","export function play(");
  mod=replace(mod,"return {policy,side,level,seed,result","return {...b.trace,mid:b.mid.size,outer:b.outer.size,policy,side,level,seed,result");
  const {play}=await import(uri(mod));
  const rows=[];
  for(const plan of plans)for(let seed=0;seed<seeds;seed++)for(const side of [0,1]){
    const r=play(plan,level,side,seed);
    rows.push(r);
  }
  const summary=metrics(rows);
  const byPlan=Object.fromEntries(plans.map(plan=>[plan,metrics(rows.filter(r=>r.policy===plan))]));
  console.log(key,JSON.stringify(summary));
  await writeFile(out+"/"+key+".json",JSON.stringify({key,hash:hash(original),driver:hash(driver),seeds,summary,byPlan,rows},null,1)+"\n");
}
// These observations run after the relevant state changes and never influence decisions.
function instrument(){
  const scenario=TEST;
  return class Observed extends BaseBattle{
    trace={};visibleSince=new Map();mid=new Set();outer=new Set();lastStrike=[null,null];
    hurt(u,dmg,flash=true){
      if(u.type==="keep" && !this.inPulse && u.hp>0)this.lastStrike[u.side]=this.time;
      super.hurt(u,dmg,flash);
    }
    cast(name,p,side=this.player){
      if(side===this.player && (scenario==="noMagic" || scenario==="noHeal"&&name==="heal" || scenario==="noMeteor"&&name==="meteor")) return false;
      return super.cast(name,p,side);
    }
    event(kind,at,details={}){
      super.event(kind,at,details);
      const r=this.trace;
      if(kind==="fall" && at.type==="sword" && at.side===this.player && at.id<=2)r.swordLost=this.time;
      if(kind==="eclipse"){
        r.eclipse??=this.time;
        if(!at.hp){
          r.eclipseKill=true;
          r.inReach=this.army(1-at.side).some(u=>distance(at,u)<=siegeReach(ROSTER[u.type])+.025);
          r.inSight=this.keepVisible(1-at.side,at);
          r.sinceStrike=this.time-this.lastStrike[at.side];
        }
      }
      if(kind==="spawn" && ROSTER[at.type].flying)r.firstBeast??=this.time;
      if(kind==="trample" || kind==="impale"){
        r.firstContact??=this.time;r[kind]??=this.time;
      }
    }
    attack(u,t,power){
      const index=this.events.length;
      super.attack(u,t,power);
      for(let i=index;i<this.events.length;i++){
        const e=this.events[i],horse=e.kind==="trample"?u:e.kind==="impale"?t:null;
        if(horse?.side===this.enemy && this.trace.riderHit==null){
          this.trace.riderHit=this.time;
          this.trace.lead=this.time-(this.visibleSince.get(horse.id)??this.time);
        }
      }
    }
    step(dt){
      for(const u of this.units){
        if(u.side===this.enemy && u.type==="horse" && this.trace.riderHit==null){
          if(!this.visible(this.player,u))this.visibleSince.delete(u.id);
          else if(!this.visibleSince.has(u.id))this.visibleSince.set(u.id,this.time);
        }
        if(u.side===this.player && Math.abs(u.x)<.2 && !ROSTER[u.type].flying && !this.mid.has(u.id) && !this.outer.has(u.id)){
          (Math.abs(u.z)<5.8?this.mid:this.outer).add(u.id);
        }
      }
      super.step(dt);
    }
  };
}
assert.equal(process.env.LIMIT,undefined,"Unset LIMIT for the standard 480-second cap");
try{
  for(const key of process.argv.length>2?process.argv.slice(2):Object.keys(methods))await run(key);
}catch(e){console.error(e.name,e.message.slice(0,240));process.exitCode=1}
