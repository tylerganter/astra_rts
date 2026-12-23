import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,distance} from "../src/battle.js";
import {MAPS} from "../src/maps.js";

const dt=1/30, close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+" vs "+b);
const events=(b,kind)=>b.events.filter(e=>e.kind===kind);
function field(map=0) {
  const b=new Battle(0,1,true,{map,factions:[1,1]});
  b.units=[];
  for (const k of b.keeps) k.x*=8;
  return b;
}
function advance(b,seconds,check) {
  for (let i=0;i<Math.round(seconds/dt);i++) { b.step(dt);check?.(); }
}
function pair({side=0,weapon=0,armor=0,health=1,direct=false,foe="sword",start=8}={}) {
  const b=field(),dir=side?-1:1;
  b.upgrades[side].weapon=weapon;
  b.upgrades[1-side].armor=armor;
  const h=b.spawn(side,"horse",-dir*start,0),t=b.spawn(1-side,foe,0,0);
  h.hp=h.max*health;
  b.command([t],null,null,true);
  b.command([h],direct?null:{x:dir*10,z:0},direct?t:null);
  return {b,h,t,dir};
}
function impact(options) {
  const {b,h,t}=pair(options);
  for (let i=0;i<90&&!events(b,"trample").length;i++) b.step(dt);
  assert.equal(events(b,"trample").length,1);
  return {b,h,t,damage:t.max-t.hp};
}

test("a shorter spell stun cannot wake a squad during a knockdown",()=>{
  const {b,t,h}=impact({armor:2,health:.25});
  const remaining=t.knockdown;
  b.impact({kind:"meteor",side:h.side,to:{x:t.x,z:t.z}});
  assert.ok(t.hp>0 && remaining>.65);
  assert.ok(t.stun>=remaining);
  b.command([t],{x:10,z:t.z});
  advance(b,.8);
  assert.ok(t.knockdown>0 && !t.moving);
});

test("trample depends on rider health, weapons and opposing armor while preserving melee",()=>{
  for (const direct of [true,false]) {
    const hit=o=>impact({direct,...o});
    const base=hit({}),first=hit({weapon:1}),strong=hit({weapon:2});
    assert.ok(base.t.hp>0 && first.t.hp>0);
    close(first.damage,base.damage*1.35);
    assert.equal(strong.t.hp,0);
    const armor=hit({armor:2}),wounded=hit({armor:2,health:.25});
    assert.ok(armor.damage/armor.t.max>.18 && armor.damage/armor.t.max<.27);
    assert.ok(wounded.damage>0 && wounded.damage/wounded.t.max<.1);
    assert.ok(wounded.t.knockdown>1 && wounded.t.stun>=wounded.t.knockdown);
    const {b,t}=pair({direct,armor:2,start:2.25});
    b.step(dt);
    close(t.max-t.hp,ROSTER.horse.damage*ROSTER.horse.bonus);
    assert.equal(t.knockdown,0);
  }
});

test("riders cross the fallen line, retain orders and only strike once on a march",()=>{
  for (const side of [0,1]) for (const direct of [false,true]) {
    const {b,h,t}=impact({side,direct}),dir=side?-1:1,order=h.order;
    const hp=t.hp;
    advance(b,.95,()=>{
      assert.equal(h.order,order);
      assert.ok(t.knockdown>0 && t.stun>0);
      assert.equal(t.hp,hp);
      assert.ok(h.moving);
    });
    assert.ok(h.x*dir>1.6);
    advance(b,4);
    assert.equal(t.knockdown,0);
    assert.equal(events(b,"trample").length,1);
    if (direct) assert.equal(t.hp,0);
    else {
      assert.equal(t.hp,hp);
      assert.ok(h.x*dir>9.6 && !h.order);
    }
  }
});

test("a column falls rank by rank without hitting infantry off the line",()=>{
  const b=field(),h=b.spawn(0,"horse",9,-11);
  const line=[b.spawn(1,"sword",9,-4),b.spawn(1,"sword",9,0),b.spawn(1,"bow",9,4)];
  const flank=b.spawn(1,"sword",12.5,0);
  b.command([...line,flank],null,null,true);
  b.command([h],{x:9,z:12});
  advance(b,5.5);
  assert.ok(h.z>11.6);
  assert.deepEqual(events(b,"trample").map(e=>e.z),[-4,0,4]);
  assert.ok(line.every(t=>t.hp>0 && t.hp<t.max && t.knockdown===0));
  assert.equal(flank.hp,flank.max);
});

test("riders pass a clear flank and spend their attack on a mirage in the second rank",()=>{
  for (const trick of [false,true]) {
    const b=field(),h=b.spawn(0,"horse",10,-10);
    const guard=b.spawn(1,"sword",trick?10:12.5,.5);
    b.command([guard],null,null,true);
    if (trick) {
      b.command([b.spawn(1,"sword",10,-3)],null,null,true);
      h.effects={mirage:5};
      h.lastDecoy=5; // The previous swing hit an illusion. The first rank takes the next hit.
    }
    b.command([h],{x:10,z:10});
    advance(b,2.5);
    assert.equal(guard.hp,guard.max);
    assert.equal(events(b,"trample").length,+trick);
    assert.equal(events(b,"float").length,+trick);
  }
});

test("a braced pike stops both an incoming charge and a breakthrough",()=>{
  for (const side of [0,1]) for (const rear of [false,true]) {
    const {b,h,dir}=pair({side,foe:rear?"sword":"pike"});
    if (rear) b.command([b.spawn(1-side,"pike",dir*3.5,0)],null,null,true);
    advance(b,2.1);
    assert.equal(events(b,"impale").length,1);
    assert.equal(events(b,"trample").length,+rear);
    assert.ok(h.hp<h.max && h.stun>0 && !h.through);
    assert.equal(h.run,0);
  }
});

test("stopping, being stunned or doubling back can't bank a charge",()=>{
  for (const stop of ["hold","stun","reverse","slow"]) {
    const {b,h,t}=pair();
    advance(b,.9);
    assert.ok(h.run>3.3);
    if (stop==="hold") b.command([h],null,null,true);
    else if (stop==="reverse") b.command([h],{x:-10,z:0});
    else h[stop]=.16;
    advance(b,.2);
    b.command([h],null,t);
    advance(b,1.3);
    assert.ok(t.hp<t.max);
    assert.equal(events(b,"trample").length,0);
  }
  const {b,h}=impact({});
  b.command([h],null,null,true);
  const x=h.x;
  advance(b,.4);
  close(h.x,x);
  assert.ok(!h.through);
});

test("charges on every bridge use ordinary movement and reach the far bank in both directions",()=>{
  for (const map of MAPS) for (const c of map.channels) for (const {z} of c.lanes) for (const dir of [-1,1]) {
    const b=field(map.id),h=b.spawn(0,"horse",c.x-7*dir,z),t=b.spawn(1,"sword",c.x,z);
    b.command([t],null,null,true);
    b.command([h],{x:c.x+7*dir,z});
    let last={x:h.x,z:h.z};
    advance(b,4,()=>{
      assert.ok(!b.nav.inWater(h) && !b.nav.inWater(t));
      assert.ok(distance(last,h)<=ROSTER.horse.speed*dt+1e-6);
      last={x:h.x,z:h.z};
    });
    assert.equal(events(b,"trample").length,1,map.slug);
    assert.ok((h.x-c.x)*dir>6.6 && !h.order,map.slug);
  }
});
