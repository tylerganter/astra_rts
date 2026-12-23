import test from "node:test";
import assert from "node:assert/strict";
import {Battle,POWER_TIERS,direction,distance} from "../src/battle.js";

function field(map=4,teams=false) {
  const b=new Battle(0,1,true,{map,layout:0,teams});
  b.units=[];
  b.started=true;
  return b;
}
function advance(b,seconds) {
  for(let i=0;i<Math.round(seconds*30);i++) b.step(1/30);
}
function volley(type="sword",side=0) {
  const b=field(),sign=direction(side);
  const front=b.spawn(side,"sword",-4*sign,0);
  const helper=b.spawn(side,type,-7.15*sign,0);
  const shooter=b.spawn(1-side,"bow",4.75*sign,0);
  b.command([shooter],null,null,true);
  return {b,front,helper,shooter};
}

for(const side of [0,1]) for(const type of ["pike","bow"]) {
  test(`side ${side}: a back-row ${type} closes only after the front row takes a hit`,()=>{
    const {b,front,helper,shooter}=volley(type,side);
    // One formation row behind, 11.9 from the shooter. The front sees it.
    const start=helper.x;
    advance(b,.5);
    assert.equal(front.hp,front.max);
    assert.equal(helper.x,start);
    advance(b,.8);
    assert.ok(front.hp<front.max);
    assert.ok(distance(helper,shooter)<11,"the rear rank joins the fight");
  });
}

test("an idle sword helps a held front rank against a pikeman just outside normal pursuit range",()=>{
  for(const side of [0,1]) {
    const b=field(),sign=direction(side);
    const front=b.spawn(side,"sword",-4*sign,0),helper=b.spawn(side,"sword",-7.15*sign,0);
    const attacker=b.spawn(1-side,"pike",-.9*sign,0);
    b.command([front],null,null,true);
    b.command([attacker],null,null,true);
    advance(b,.5);
    assert.ok(front.hp<front.max);
    assert.equal(front.x,-4*sign);
    assert.ok(distance(helper,attacker)<6);
  }
});

test("a lethal first volley still brings the nearest squad, without relaying down the column",()=>{
  const {b,front,helper,shooter}=volley();
  const rear=b.spawn(0,"sword",-10.3,0);
  front.hp=1;
  advance(b,1.5);
  assert.equal(front.hp,0);
  assert.ok(helper.x>-6);
  assert.equal(rear.x,-10.3);
  advance(b,3);
  assert.ok(shooter.hp<shooter.max);
});

test("a neighboring commander helps a teammate on Echo Basin only in teams mode",()=>{
  for(const teams of [false,true]) {
    // Isolate the volley. In a free-for-all the sword cannot hit a flier,
    // and the dragon must be recharging or it will fire on the sword.
    const b=field(7,teams),front=b.spawn(0,"dragon",-4,0),helper=b.spawn(2,"sword",-7.15,0);
    const shooter=b.spawn(1,"bow",4.75,0);
    front.cooldown=2;
    b.command([front],null,null,true);
    b.command([shooter],null,null,true);
    advance(b,1.5);
    assert.ok(front.hp<front.max);
    assert.equal(helper.hp,helper.max);
    if(teams) assert.ok(helper.x>-6);
    else assert.equal(helper.x,-7.15);
  }
});

for(const type of ["bow","briar","sword"]) {
  test(type+" responds to a moth attacking a held squad only if it can hit fliers",()=>{
    const b=field(),front=b.spawn(0,"sword",-4,0),helper=b.spawn(0,type,-6.5,2.5);
    const moth=b.spawn(1,"moth",3.4,0);
    b.command([front],null,null,true);
    b.command([moth],null,null,true);
    advance(b,3.3);
    if(type==="sword") {
      assert.ok(front.hp<front.max);
      assert.equal(helper.x,-6.5);
      assert.equal(helper.z,2.5);
    } else assert.ok(moth.hp<moth.max,type);
  });
}

test("help never overrides hold, focus, march, retreat or rally orders",()=>{
  for(const order of ["hold","focus","march","retreat","rally"]) {
    const {b,front,helper}=volley();
    // Retreat after the alarm. Give the other orders while the shot is airborne.
    advance(b,order==="retreat"?.9:.5);
    const goal={x:-7.15,z:9};
    if(order==="hold") b.command([helper],null,null,true);
    if(order==="focus") b.command([helper],null,b.spawn(1,"sword",goal.x,goal.z));
    if(order==="march") b.command([helper],goal);
    if(order==="retreat") b.command([helper],{x:-10,z:-7});
    if(order==="rally") helper.order={...goal,rally:true};
    advance(b,1);
    assert.ok(front.hp<front.max);
    if(order==="hold") assert.equal(helper.x,-7.15);
    else if(order==="retreat") assert.ok(helper.z<-2);
    else assert.ok(helper.z>2,order);
  }
});

test("a new enemy within striking distance takes priority over helping",()=>{
  const {b,helper}=volley();
  advance(b,.9);
  assert.ok(helper.x>-7);
  const enemy=b.spawn(1,"pike",helper.x,2.35);
  advance(b,.2);
  assert.ok(enemy.hp<enemy.max);
});

test("a volley from a vanished attacker causes damage without drawing support",()=>{
  const {b,front,helper,shooter}=volley();
  advance(b,.3);
  Object.assign(shooter,{x:22,z:15});
  assert.equal(b.visible(0,shooter),false);
  advance(b,1);
  assert.ok(front.hp<front.max);
  assert.equal(helper.x,-7.15);
});

test("a retreating shooter cannot lead a helper on an endless chase",()=>{
  const {b,front,helper,shooter}=volley();
  b.command([front],null,null,true);
  advance(b,1);
  assert.ok(helper.x>-7);
  b.command([shooter],{x:9,z:-20});
  advance(b,8);
  const stop={x:helper.x,z:helper.z};
  assert.ok(distance(stop,{x:-7.15,z:0})<12);
  advance(b,2);
  assert.equal(distance(helper,stop),0);
});

test("Khepri returns after a late retreat and can help again even if the old post is occupied",()=>{
  for(const side of [0,1]) for(const occupied of [false,true]) {
    const b=field(3),sign=direction(side),start={x:-27.15*sign,z:3.1*sign};
    b.factions[side]=3;
    const front=b.spawn(side,"sword",-24*sign,0),shooter=b.spawn(1-side,"bow",-15.3*sign,0);
    const helper=b.spawn(side,"khepri",start.x,start.z);
    const guard=occupied && b.spawn(side,"sword",-32*sign,start.z);
    b.command([front],null,null,true);
    b.command([shooter],null,null,true);
    advance(b,3.2);
    assert.ok(distance(helper,start)>6);
    // Keep the archer visible so losing sight cannot end the chase.
    b.command([shooter],{x:-11.2*sign,z:8.5*sign});
    if(guard) b.command([guard],start);
    advance(b,2);
    if(guard) b.command([guard],null,null,true);
    advance(b,5);
    assert.ok(b.visible(side,shooter));
    assert.ok(distance(helper,start)<(occupied?3.2:.4));
    if(guard) {
      assert.ok(distance(guard,start)<.4);
      const second=b.spawn(1-side,"bow",-16.1*sign,-3.5*sign);
      b.command([second],null,null,true);
      advance(b,6);
      assert.ok(second.hp<second.max,"the blocked return must not prevent a second rescue");
    }
  }
});

test("archers step to the bank while infantry decline a long detour to the bridge",()=>{
  for(const side of [0,1]) for (const type of ["sword","bow"]) {
    const b=field(5),sign=direction(side);
    // The Starfall Rift bridges are ten tiles away. The opposite bank
    // is still close enough for archers to return fire across the river.
    const front=b.spawn(side,"sword",-28.2*sign,-10*sign);
    const helper=b.spawn(side,type,-31.35*sign,-10*sign);
    const archer=b.spawn(1-side,"bow",-19.9*sign,-10*sign);
    const start={x:helper.x,z:helper.z};
    b.command([front],null,null,true);
    b.command([archer],null,null,true);
    advance(b,4);
    assert.ok(front.hp<front.max);
    if(type==="sword") assert.equal(distance(helper,start),0);
    else {
      assert.ok(distance(helper,start)<4);
      assert.ok(archer.hp<archer.max);
    }
  }
});

test("a tower, castle or meteor hitting the front rank cannot lure the next squad",()=>{
  for(const threat of ["tower","castle","meteor"]) {
    const b=field(0),site=b.towers[0];
    const [x,z]=threat==="tower"?[site.x-7,site.z]:threat==="castle"?[b.keeps[1].x-9,0]:[-4,0];
    const front=b.spawn(0,"sword",x,z),helper=b.spawn(0,"sword",x-3.15,z);
    b.command([front],null,null,true);
    if(threat==="tower") Object.assign(site,{side:1,built:true});
    if(threat==="meteor") {
      b.earn(1,POWER_TIERS[1]);
      assert.ok(b.learn(1,"mirage") && b.learn(1,"meteor"));
      assert.ok(b.cast("meteor",{x:x+2,z},1));
    }
    advance(b,3.5);
    assert.ok(front.hp<front.max,threat);
    assert.equal(helper.hp,helper.max);
    assert.equal(helper.x,x-3.15,threat);
  }
});
