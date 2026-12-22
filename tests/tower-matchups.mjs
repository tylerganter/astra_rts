// Isolate one public bridge on Firefly Fen. Launch the same attack from
// ten units out against a ward, a half-built tower and a finished tower.
// Hero rank defaults to one. RANK=3 or 5 starts stronger hero variants.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const source=pathToFileURL(resolve(process.argv[2]??"src/battle.js"));
const {Battle,REALMS,ROSTER,TYPES,TOWER,rosterFor}=await import(source);
const {HERO_TYPES,HERO_XP}=await import(new URL("./heroes.js",source));
const round=n=>Math.round(n*10)/10;
const rank=Number(process.env.RANK??1);
assert.ok(HERO_XP[rank-1]!==undefined);
const offsets=(process.env.OFFSET??"10").split(",").map(Number);
const gear=(process.env.GEAR??"0").split(",").map(Number);
const filter=process.env.FILTER?.split(",");
assert.ok(offsets.every(n=>n>0&&n<30));
assert.ok(gear.every(n=>[0,1,2].includes(n)));
const map=3,side=0;
function run(faction,types,post,offset,level) {
  const b=new Battle(side,1,true,{map,layout:0,factions:[faction,(faction+1)%4]});
  b.started=true;
  b.units=[];
  const s=b.towers.find(t=>!t.grove);
  Object.assign(s,{side:1,hp:TOWER.wardHP,max:TOWER.wardHP});
  if(post!=="ward") {
    b.gold[1]=TOWER.cost;
    assert.ok(b.buildTower(1,b.towers.indexOf(s)));
    b.capture(post==="ready"?TOWER.build:TOWER.build/2);
    assert.equal(s.built,post==="ready");
  }
  b.heroes[0].xp=HERO_XP[rank-1];
  Object.assign(b.upgrades[0],{armor:level,weapon:level,arrow:level});
  const units=types.map((type,i)=>b.spawn(side,type,s.x-offset,s.z+(i-(types.length-1)/2)*3.2));
  b.command(units,s,s);
  let first=null,breached=null,claim=null,shots=0,damage=0;
  const impact=b.impact.bind(b);
  b.impact=shot=>{
    const hp=shot.to.hp;
    impact(shot);
    if(shot.kind==="tower") {
      shots++;
      damage+=Math.max(0,hp-shot.to.hp);
    }
  };
  const start=units.reduce((n,u)=>n+u.max,0);
  for (let i=0;i<30*90;i++) {
    b.step(1/30);
    if(s.lastHurt>=0||s.side===null) first??=b.time;
    if(s.side===null) breached??=b.time;
    if(s.side===side) {claim=b.time; break;}
    if(!b.units.length&&!b.shots.length) break;
  }
  return {hit:first===null?null:round(first),breach:breached===null?null:round(breached),claim:claim===null?null:round(claim),shots,damage:round(damage),hp:Math.round(100*units.reduce((n,u)=>n+u.hp,0)/start),status:claim?"taken":breached?"neutral":s.built?"held":"ward",postHp:Math.round(s.hp)};
}
const rows=[];
for(const f of REALMS.keys()) {
  const groups=[...rosterFor(f),HERO_TYPES[f]].map(t=>[t]);
  groups.push(["sword","sword"],["sword","bow"],["pike","bow"],["horse","bow"],["sword","pike","bow"]);
  for(const units of groups) for(const offset of offsets) for(const level of gear) {
    if(filter && !filter.includes(units.join("+"))) continue;
    const runs=["ward","building","ready"].map(p=>run(f,units,p,offset,level));
    const [ward,building,ready]=runs;
    rows.push({faction:REALMS[f],offset,level,units:units.join("+"),ward:ward.claim,building:building.claim,...ready});
  }
}
if(process.env.JSON) console.log(JSON.stringify(rows));
else console.table(rows);
