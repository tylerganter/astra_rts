import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER,KEEP_HP,UPGRADES,BUFF,ROSTER,distance,direction} from "../src/battle.js";

const hz=30;
function field(factions=[0,1],map=0) {
  const b=new Battle(0,1,true,{factions,map});
  b.units.length=0;
  b.started=true;
  return b;
}
function advance(b,seconds) {
  for(let i=0;i<Math.round(hz*seconds);i++) b.step(1/hz);
}
function until(b,done,seconds) {
  for(let i=0;i<seconds*hz && !done();i++) b.step(1/hz);
  assert.ok(done(),"goal not reached by "+b.time.toFixed(2)+" seconds");
}
function claim(b,s,side,built=false) {
  const troop=b.spawn(side,"sword",s.x,s.z);
  b.capture(TOWER.capture);
  b.units=b.units.filter(u=>u!==troop);
  assert.equal(s.side,side);
  assert.equal(s.hp,TOWER.wardHP);
  assert.equal(s.max,TOWER.wardHP);
  if (built) {
    b.gold[side]=TOWER.cost;
    assert.ok(b.buildTower(side,b.towers.indexOf(s)));
    b.capture(TOWER.build);
    assert.equal(s.built,true);
    assert.equal(s.hp,TOWER.hp);
    assert.equal(s.max,TOWER.hp);
  }
  b.events.length=0;
}

for(const [label,index,built] of [["grove",2,false],["flag",0,false],["watchtower",0,true]]) {
  test(label+" requires actual damage and a fresh uncontested claim",()=>{
    const b=field(),s=b.towers[index];
    claim(b,s,1,built);
    const attacker=b.spawn(0,"sword",s.x,s.z);
    b.capture(60);
    assert.equal(s.side,1);
    assert.equal(s.contested,true);
    assert.equal(s.hp,s.max);
    assert.equal(s.progress,direction(1));
    attacker.stun=1;
    advance(b,.5);
    assert.equal(s.hp,s.max);
    b.hurt(s,s.hp-1,true,true,0);
    b.capture(60);
    assert.equal(s.side,1);
    assert.equal(s.hp,1);
    b.hurt(s,1,true,true,0);
    assert.equal(s.side,null);
    assert.equal(s.progress,0);
    assert.equal(s.hp,0);
    assert.equal(s.max,0);
    assert.equal(s.built,false);
    assert.equal(s.remaining,0);
    assert.deepEqual(b.kills,[0,0]);
    assert.deepEqual(b.points,[0,0]);
    assert.equal(b.events.filter(e=>e.kind==="lost" && e.side===1).length,1);
    b.capture(TOWER.capture-.01);
    assert.equal(s.side,null);
    b.capture(.01);
    assert.equal(s.side,0);
    assert.equal(s.hp,TOWER.wardHP);
    assert.equal(s.built,false);
  });
}

test("a focused archer breaks a tower from range then closes to claim it",()=>{
  const b=field(),s=b.towers[1];
  claim(b,s,1,true);
  const archer=b.spawn(0,"bow",-8.5,s.z);
  b.command([archer],null,s);
  assert.equal(archer.order.target,s);
  advance(b,.2);
  assert.ok(b.shots.some(v=>v.to===s && v.kind==="arrows"));
  assert.equal(s.hp,s.max,"damage starts on impact");
  advance(b,.5);
  assert.ok(s.hp<s.max && s.hit>0);
  advance(b,60);
  assert.equal(s.side,1,"a lone archer needs over a minute to break a full tower");
  until(b,()=>s.side===null,12);
  assert.ok(distance(archer,s)>TOWER.range);
  assert.equal(archer.hp,archer.max);
  assert.equal(s.progress,0);
  until(b,()=>s.side===0,10);
  assert.ok(distance(archer,s)<TOWER.radius);
  assert.equal(archer.order,null);
});

test("focused site orders beat nearby distractions and accept fixed map coordinates",()=>{
  const b=field(),s=b.towers[0];
  claim(b,s,1);
  const enemy=b.spawn(1,"sword",1,s.z),u=b.spawn(0,"sword",-1,s.z);
  for(const key of ["x","z"]) Object.defineProperty(s,key,{writable:false});
  b.command([u],null,s);
  b.step(1/hz);
  assert.ok(s.hp<s.max);
  assert.equal(u.target,s);
  assert.equal(enemy.hp,enemy.max);
  b.hurt(s,s.hp,true,false,0);
  b.capture(10);
  assert.equal(s.side,null,"defenders prevent a new claim");
  assert.equal(s.contested,true);
});

test("holding archers fire automatically but never walk into the site",()=>{
  const b=field(),s=b.towers[1];
  claim(b,s,1);
  const a=b.spawn(0,"bow",-8,s.z);
  b.command([a],null,null,true);
  advance(b,15);
  assert.equal(s.side,1,"an unfortified flag withstands the first ten volleys");
  until(b,()=>s.side===null,5);
  assert.equal(a.x,-8);
  assert.equal(a.hold,true);
  assert.equal(s.progress,0);
});

test("a passing company can withdraw without being redirected into a tower",()=>{
  const b=field(),s=b.towers[0];
  claim(b,s,1,true);
  const u=b.spawn(0,"horse",-3,s.z);
  b.command([u],{x:-13,z:s.z});
  advance(b,2);
  assert.equal(s.hp,s.max);
  assert.ok(distance(u,s)>TOWER.range);
});

test("unfinished garrisons pause under fire, keep damage, then repair out of combat",()=>{
  const b=field(),s=b.towers[0];
  claim(b,s,1);
  b.gold[1]=TOWER.cost;
  assert.ok(b.buildTower(1,0));
  advance(b,TOWER.build-1);
  b.hurt(s,42,true,false,0);
  const left=s.remaining;
  advance(b,1);
  assert.equal(s.remaining,left);
  advance(b,4);
  assert.equal(s.built,true);
  assert.equal(s.hp,TOWER.hp-42);
  advance(b,TOWER.repairDelay);
  assert.ok(s.hp>TOWER.hp-42 && s.hp<TOWER.hp);
  advance(b,30);
  assert.equal(s.hp,TOWER.hp);
});

test("Mesa Titan lands double siege damage without triggering an infantry stun",()=>{
  const b=field([3,0]),s=b.towers[1];
  claim(b,s,1,true);
  const smith=b.spawn(0,"smith",-1.5,s.z),victim=b.spawn(1,"pike",1,s.z);
  b.attack(smith,s);
  assert.equal(s.max-s.hp,2*ROSTER.smith.damage);
  assert.equal(victim.hp,victim.max);
  assert.equal(victim.stun,0);
  assert.equal(smith.brace,0);
});

test("a stale volley cannot damage the next garrison, even of the original owner",()=>{
  const b=field(),s=b.towers[1];
  claim(b,s,1);
  const bow=b.spawn(0,"bow",-8,s.z);
  b.attack(bow,s);
  const shot=b.shots.shift();
  b.hurt(s,s.hp,true,false,0);
  claim(b,s,1);
  b.impact(shot);
  assert.equal(s.hp,s.max);
  assert.equal(b.events.length,0);
});

test("site HP needs vision, and losing a hidden grove strips the live attack target",()=>{
  const b=field(),known=b.towers[1],s=b.towers.find(t=>t.hidden);
  claim(b,known,1);
  claim(b,s,1);
  const u=b.spawn(0,"bow",b.keeps[0].x,0);
  assert.equal(b.siteVisible(0,known),true);
  assert.equal(b.siteInSight(0,known),false);
  assert.equal(b.siteInSight(1,s),true);
  assert.equal(b.siteVisible(0,s),false);
  b.command([u],null,s);
  assert.equal(u.order,null);
  u.x=s.x+5;u.z=s.z;
  b.command([u],null,s);
  assert.equal(u.order.target,s);
  assert.equal(b.siteInSight(0,s),true);
  u.x=b.keeps[0].x;u.z=0;
  b.trackTarget(u);
  assert.deepEqual(u.order,{x:s.x,z:s.z});
  assert.equal(u.target,null);
  assert.equal(b.siteInSight(0,s),false);
});

test("a Tide scout raids an occupied public grove, breaches it and claims it",()=>{
  const b=field([0,2]),s=b.towers[3];
  claim(b,s,0);
  const scout=b.spawn(1,"leviathan",17,s.z);
  b.spawn(1,"bow",17,0);
  b.raid(b.army(1),[],1,b.botPlan(1),b.keeps[0]);
  assert.equal(scout.order.target,s);
  until(b,()=>s.side===1,18);
  assert.ok(b.events.find(e=>e.kind==="lost" && e.side===0));
  assert.ok(b.events.find(e=>e.kind==="capture" && e.side===1));
});

test("an eliminated faction's towers fall and its attackers can still contest the site",()=>{
  const b=field([0,1,2],6),s=b.towers[1];
  claim(b,s,1,true);
  const attacker=b.spawn(2,"pike",s.x-4,s.z);
  b.command([attacker],null,s);
  b.hurt(b.keeps[1],KEEP_HP,true,false,0);
  b.resolveDefeats();
  assert.equal(s.side,null);
  assert.equal(s.hp,0);
  assert.equal(s.built,false);
  until(b,()=>s.side===2,8);
  assert.equal(s.hp,TOWER.wardHP);
});

test("higher starting castle health also carries through research",()=>{
  const b=field();
  assert.ok(KEEP_HP>=2100);
  b.gold[0]=1000;
  assert.ok(b.upgrade(0,"castle"));
  advance(b,UPGRADES.castle.times[0]);
  assert.equal(b.keeps[0].max,KEEP_HP+BUFF.castle);
});
