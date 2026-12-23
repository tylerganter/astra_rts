// Run against an isolated candidate with BATTLE=test-output/solo/respond.js node --test tests/response.test.js
import test from "node:test";
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

const {Battle,POWER_TIERS,ROSTER,TOWER,distance,direction,groundPoint}=await import(
  process.env.BATTLE ? pathToFileURL(resolve(process.env.BATTLE)) : new URL("../src/battle.js",import.meta.url)
);
function field() {
  const b=new Battle(0,1,true);
  b.units=[];
  b.started=true;
  return b;
}
function advance(b,seconds,check) {
  for (let i=0;i<Math.round(seconds*30);i++) {
    b.step(1/30);
    check?.();
  }
}
function ambush(type="sword",enemy="bow",side=0) {
  const b=field(),sign=direction(side);
  const guard=b.spawn(side,type,-4*sign,0);
  const shooter=b.spawn(1-side,enemy,(ROSTER[enemy].reach-4.15)*sign,0);
  b.command([shooter],null,null,true);
  return {b,guard,shooter};
}

test("both armies close on a distant archer only when hit and strike back",()=>{
  for (const side of [0,1]) for (const type of ["sword","horse","pike",side?"spore":"sage"]) {
    const {b,guard,shooter}=ambush(type,"bow",side), x=guard.x;
    advance(b,.5);
    assert.equal(b.shots.length,1);
    assert.equal(guard.x,x);
    advance(b,.2);
    assert.ok(guard.hp<guard.max);
    assert.equal(guard.target,shooter);
    assert.ok(guard.moving);
    assert.equal(guard.order,null);
    advance(b,3.5);
    assert.ok(shooter.hp<shooter.max);
    if (type==="horse") assert.ok(b.events.some(e=>e.kind==="trample"));
  }
});

test("a direct hit and a spore burst both alert out-of-range guards",()=>{
  const b=field(),archer=b.spawn(1,"spore",2,0);
  const front=b.spawn(0,"sword",-4,0),back=b.spawn(0,"pike",-6.7,0);
  b.command([archer],null,null,true);
  advance(b,.6);
  for (const u of [front,back]) {
    assert.ok(u.hp<u.max);
    assert.equal(u.target,archer);
    assert.ok(u.moving);
  }
});

test("hold, rally, focus, attack keep and retreat orders take precedence over retaliation",()=>{
  for (const cmd of ["hold","ground","rally","siege","focus"]) {
    const {b,guard,shooter}=ambush();
    advance(b,.2);
    const point={x:-13,z:0};
    if (cmd==="hold") b.command([guard],null,null,true);
    else if (cmd==="ground") b.command([guard],point);
    else if (cmd==="rally") guard.order={...point,rally:true};
    else if (cmd==="siege") b.command([guard],null,b.keeps[1]);
    else b.command([guard],null,b.spawn(1,"sword",-8,7));
    const order=guard.order;
    advance(b,1);
    assert.ok(guard.hp<guard.max,cmd);
    assert.equal(guard.order,order,cmd);
    assert.notEqual(guard.target,shooter,cmd);
    if (cmd==="hold") assert.equal(guard.x,-4);
    else if (cmd==="siege") assert.ok(guard.x>-4);
    else assert.ok(guard.x<-4);
  }
});

test("a fresh order interrupts a chase immediately and does not revive it on arrival",()=>{
  const {b,guard,shooter}=ambush();
  advance(b,.8);
  assert.equal(guard.target,shooter);
  shooter.cooldown=10;
  b.command([guard],{x:-5,z:0});
  advance(b,1);
  assert.equal(guard.order,null);
  assert.equal(guard.target,null);
  assert.ok(!guard.moving && guard.x<-4.6);
});

test("a nearby melee threat takes precedence over a distant shooter",()=>{
  const {b,guard,shooter}=ambush();
  advance(b,.8);
  assert.equal(guard.target,shooter);
  const blocker=b.spawn(1,"pike",guard.x+2.35,0);
  advance(b,.1);
  assert.equal(guard.target,blocker);
  assert.ok(blocker.hp<blocker.max);
});

test("crossfire from staggered volleys cannot keep a guard turning in place",()=>{
  const b=field(),guard=b.spawn(0,"sword",0,0);
  const first=b.spawn(1,"bow",8,0),second=b.spawn(1,"bow",-8,0);
  b.command([first,second],null,null,true);
  second.cooldown=.7;
  advance(b,4);
  assert.equal(guard.target,first);
  assert.ok(first.hp<first.max);
  assert.equal(second.hp,second.max);
});

test("a dead or unseen shooter can finish its volley without granting a new target",()=>{
  for (const outcome of ["dead","hidden","lost"]) {
    const {b,guard,shooter}=ambush("pike");
    advance(b,outcome==="lost"?.8:.2);
    if (outcome==="lost") assert.equal(guard.target,shooter);
    if (outcome==="dead") b.hurt(shooter,shooter.hp);
    else {
      Object.assign(shooter,{x:20,z:10});
      assert.equal(b.visible(guard.side,shooter),false);
    }
    const x=guard.x;
    advance(b,.8);
    assert.ok(guard.hp<guard.max);
    assert.equal(guard.target,null);
    assert.equal(guard.x,x);
    Object.assign(shooter,{x:5,z:0,cooldown:10});
    advance(b,.5);
    assert.equal(guard.target,null,"the old sighting is forgotten");
  }
});

test("an archer kiting under continuous fire cannot drag the guard down the map",()=>{
  const {b,guard,shooter}=ambush();
  const start={x:guard.x,z:guard.z};
  advance(b,1.9);
  assert.equal(guard.target,shooter);
  // The second volley is in flight while the archer backs up.
  assert.equal(b.shots.length,1);
  b.command([shooter],{x:6.4,z:0});
  advance(b,5,()=>assert.ok(distance(start,guard)<5.5));
  assert.ok(guard.max-guard.hp>ROSTER.bow.damage);
  assert.ok(distance(start,guard)<.4);
});

test("melee squads break contact with a flier they cannot hit",()=>{
  for (const flier of ["dragon","moth"]) for (const type of ["sword","horse"]) {
    const {b,guard,shooter}=ambush(type,flier,flier==="dragon"?1:0);
    advance(b,4);
    assert.ok(distance(guard,shooter)>ROSTER[flier].reach);
    assert.equal(guard.hp,guard.max-ROSTER[flier].damage);
    assert.equal(shooter.hp,shooter.max);
    assert.equal(guard.target,null);
    assert.equal(guard.moving,false);
  }
});

test("pikes close with a low flier on a bridge and evade one over unreachable water",()=>{
  const {b,guard,shooter}=ambush("pike","moth");
  advance(b,3.9);
  assert.ok(shooter.hp<shooter.max);
  const river=field(),pike=river.spawn(0,"pike",-6,6),moth=river.spawn(1,"moth",0,6);
  assert.ok(distance(moth,groundPoint(moth.x,moth.z))>ROSTER.pike.reach);
  river.command([moth],null,null,true);
  advance(river,4,()=>{
    assert.ok(distance(pike,groundPoint(pike.x,pike.z))<.001);
  });
  assert.ok(distance(pike,moth)>ROSTER.moth.reach);
  assert.equal(pike.target,null);
});

test("idle guards escape distant castle fire while a siege order still closes and attacks",()=>{
  for (const side of [0,1]) for (const castle of [0,2]) {
    const b=field(),foe=b.keeps[1-side];
    b.upgrades[foe.side].castle=castle;
    const guard=b.spawn(side,"sword",foe.x-direction(side)*(9+castle),0);
    advance(b,3);
    assert.ok(guard.hp<guard.max);
    assert.ok(distance(guard,foe)>9.7+castle);
    assert.equal(guard.moving,false);
    b.command([guard],null,foe);
    advance(b,3.5);
    assert.ok(foe.hp<foe.max);
    assert.equal(guard.order.target,foe);
  }
});

test("watchtower fire draws idle squads to attack, with reinforcements to finish the siege",()=>{
  for (const side of [0,1]) {
    const b=field();
    const site=Object.assign(b.towers[side],{side:1-side,built:true,progress:direction(1-side)});
    const guard=b.spawn(side,"sword",-direction(side)*7,site.z);
    advance(b,3);
    assert.ok(guard.hp<guard.max);
    assert.ok(distance(guard,site)<TOWER.radius);
    assert.equal(site.contested,true);
    assert.ok(site.hp<site.max,"the guard returns fire");
    for(let i=1;i<=2;i++) b.spawn(side,"pike",site.x-direction(side)*1.8,site.z+i*.5);
    advance(b,16);
    assert.equal(site.built,false);
    assert.equal(site.side,side);
    assert.ok(b.army(side).some(u=>u.hp>0));
  }
});

test("a tower shot still in flight after dismantling cannot lure guards",()=>{
  const b=field(),site=Object.assign(b.towers[0],{side:1,built:true,progress:-1});
  const guard=b.spawn(0,"sword",-7,site.z);
  advance(b,.2);
  assert.equal(b.shots.length,1);
  Object.assign(site,{side:null,built:false,progress:0});
  advance(b,1);
  assert.equal(guard.hp,guard.max-TOWER.damage);
  assert.equal(guard.x,-7);
});

test("a meteor does not manufacture a target or issue a movement order",()=>{
  const b=field(),guard=b.spawn(0,"sword",-4,0);
  b.earn(1,POWER_TIERS[1]);
  assert.ok(b.learn(1,"mirage") && b.learn(1,"meteor"));
  assert.ok(b.cast("meteor",guard,1));
  advance(b,3);
  assert.ok(guard.hp<guard.max);
  assert.equal(guard.target,null);
  assert.equal(guard.x,-4);
});
