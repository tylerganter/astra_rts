// From the game directory, run node design/advantage-study.mjs.
// These are controlled examples and shadow scores. Production rules stay intact.
import {Battle, ROSTER, UPGRADES} from '../src/battle.js';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const out='test-output/strategy-review';
await mkdir(out,{recursive:true});
const hz=30;
const pair=fn=>[fn(0),fn(1)];
const round=n=>Math.round(n*100)/100;

// Starting at 2m15 with four existing squads per side and no spare gold,
// compare a sustained late lead and a lead broken by recapture.
function purchases(live, recapture=Infinity, base=6) {
  const b=new Battle(0,1,true);
  b.time=135;
  b.started=true;
  b.gold=[0,0];
  const order=['sword','pike','horse','sword','pike','horse'];
  for (const side of [0,1]){
    for(const z of [-6,-3,4]) b.spawn(side,'sword',side?16:-16,z);
  }
  // Control stays fixed until the specified second. No other costs or combat.
  const slots=live?2:4;
  if(!live) b.income=side=>base+2*b.towers.filter(s=>s.side===side&&!s.contested).length;
  while(b.towers.length<slots) b.towers.push({...b.towers[0]});
  b.capture=()=>{};
  const schedule=pair(()=>({spent:0,built:0,paidAt:null,researchAt:null,readyAt:null}));
  for(let t=0;t<180*hz;t++){
    b.towers.forEach((s,i)=>s.side=+(i>=slots/2+(t/hz<recapture?1:0)));
    for(const side of [0,1]){
      const p=schedule[side],type=order[p.built];
      if(type){
        if(b.recruit(side,type)){
          p.built++;
          p.spent+=ROSTER[type].cost;
          if(p.built===order.length)p.paidAt=t/hz;
        }
      }else if(p.researchAt==null && b.upgrade(side,'armor')){
        p.researchAt=t/hz;
        p.spent+=UPGRADES.armor.costs[0];
      }
    }
    b.step(1/hz);
    for(const side of [0,1]){
      if(b.upgrades[side].armor)schedule[side].readyAt??=(t+1)/hz;
    }
    if(schedule.every(p=>p.readyAt!=null))break;
  }
  assert.deepEqual(b.kills,[0,0]);
  for(const side of [0,1]){
    assert.equal(b.army(side).length,10);
    assert.equal(schedule[side].spent,900);
    assert.ok(schedule[side].readyAt);
  }
  const ready=schedule.map(p=>round(p.readyAt));
  return {rules:live?'Live':base===9?'Same total income':'Four sites',recapture:recapture===Infinity?'Never':recapture,
    leader:ready[0],opponent:ready[1],window:round(schedule[1].readyAt-schedule[0].readyAt)};
}

// Base 9 isolates the site reward at the live late-game total of 26 gold/s.
const economy=[[true,0],[false,9],[false,6]].flatMap(([live,base])=>
  [0,15,30,45,60,75,90,105,120,Infinity].map(t=>purchases(live,t,base)));
console.table(economy);
assert.equal(economy.at(-1).window,37.5);
assert.equal(economy.find(e=>e.rules==='Four sites'&&e.recapture===30).window,12);
if(process.argv.includes('--economy'))process.exit(0);

// Count two possible forms of points in parallel with the unchanged match.
// All damage updates the low-water mark. Only attacks by squads and their
// projectiles earn credit. No magic, keep, tower or passive acid damage.
const bands=[200,500,1000];
class Traced extends Battle {
  lowest=new Map();
  eligible=false;
  log=pair(()=>({kills:0,firstTwo:null,earned:0,shared:0,earnedAt:[],sharedAt:[]}));
  attack(...args){
    this.eligible=true;
    try{return super.attack(...args)}finally{this.eligible=false}
  }
  impact(s){
    this.eligible=!['meteor','bolt','tower'].includes(s.kind);
    try{return super.impact(s)}finally{this.eligible=false}
  }
  hurt(unit,damage,flash){
    const before=unit.hp;
    super.hurt(unit,damage,flash);
    if(before<=0||unit.type==='keep')return;
    const winner=this.log[1-unit.side],loser=this.log[unit.side];
    const low=this.lowest.get(unit.id)??1;
    const next=Math.min(low,unit.hp/unit.max);
    this.lowest.set(unit.id,next);
    if(!unit.hp && ++winner.kills===2)winner.firstTwo=this.time;
    if(!this.eligible)return;
    const value=ROSTER[unit.type].cost*(low-next+Number(unit.hp===0))/2;
    winner.earned+=value;
    winner.shared+=value;
    loser.shared+=value*.25;
    for(let i=0;i<bands.length;i++){
      if(winner.earned>=bands[i]-1e-7)winner.earnedAt[i]??=this.time;
      if(winner.shared>=bands[i]-1e-7)winner.sharedAt[i]??=this.time;
      if(loser.shared>=bands[i]-1e-7)loser.sharedAt[i]??=this.time;
    }
  }
}

// Guard against farming healed targets or having a spell pay for itself.
{
  const b=new Traced(0,1,true);
  const u=b.army(1)[0];
  const hit=d=>{b.eligible=true;b.hurt(u,d);b.eligible=false};
  hit(120);u.hp=240;hit(120);assert.equal(b.log[0].earned,17.5);
  hit(200);assert.equal(b.log[0].earned,70);
  b.hurt(b.spawn(1,'horse',10,0),500);
  assert.equal(b.log[0].earned,70);
}
const driver=await readFile('tests/balance-solo.mjs','utf8');
const head=driver.indexOf('const pct=');
assert(head>0);
let code=driver.slice(0,head)
  .replace('pathToFileURL(resolve(path))',JSON.stringify(new URL('../src/battle.js',import.meta.url).href))
  .replace('function play(policy,level,side,seed) {','export function play(policy,level,side,seed,Traced) {')
  .replace('const b=new Battle(side,level)','const b=new Traced(side,level)')
  .replace('return {policy,side,level,seed,result','return {log:b.log,policy,side,level,seed,result');
const {play}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const rows=[];
for(const policy of ['learner','casual','assault','veteran','towers','beast','patient']){
  for(let seed=0;seed<24;seed++)for(const side of [0,1]){
    const r=play(policy,1,side,seed,Traced);
    const {log,result,time,player,bot}=r;
    assert.equal(log[side].kills,player.kills);
    assert.equal(log[1-side].kills,bot.kills);
    rows.push({policy,seed,side,log,result,time});
  }
}
const baseline=await readFile(out+'/normal.json','utf8').catch(()=>null);
if(baseline){
  const data=JSON.parse(baseline);
  if(data.rows.length===rows.length){
    rows.forEach((r,i)=>{
      const ref=data.rows[i];
      for(const k of ['policy','side','seed','result','time'])assert.equal(r[k],ref[k]);
    });
  }
}
function med(values){
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!a.length)return null;
  return round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2);
}
function timing(rule,get){
  const pairs=rows.map(r=>r.log.map(get).filter(Number.isFinite).sort((a,b)=>a-b));
  const both=pairs.filter(a=>a.length===2);
  return {rule,one:pairs.filter(a=>a.length).length,both:both.length,
    first:med(pairs.map(a=>a[0])),gap:med(both.map(([a,b])=>b-a)),
    atLeast30:pairs.filter(([a,b],i)=>a!=null && (b??rows[i].time)-a>=30-1e-7).length};
}
const scores=[timing('Any two kills',p=>p.firstTwo)];
for(const key of ['earned','shared'])bands.forEach((t,i)=>scores.push(timing(key+' '+t,p=>p[key+'At'][i])));
console.table(scores);
await writeFile(out+'/advantage-study.json',JSON.stringify({economy,scores,rows},null,1)+'\n');
