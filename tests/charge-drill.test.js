import test from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER} from "../src/battle.js";
import {ChargeDrill} from "../src/charge-drill.js";

// Walk the actual route so a new tower range, spawn point or bridge path
// cannot silently let the archers or the keep kill the practice guard.
function approach() {
  const b=new Battle(0,0,false,{map:0,layout:0,factions:[0,1]});
  b.bots=[];
  b.units=b.army(0);
  const wait=seconds=>{
    for(let i=0;i<Math.round(seconds*30);i++) b.step(1/30);
  };
  const until=condition=>{
    for(let i=0;i<600;i++) {
      if(condition()) return;
      b.step(1/30);
    }
    assert.fail("Did not reach "+condition);
  };
  const grove=b.towers.find(s=>s.grove && !s.hidden && s.x<0);
  const flag=b.towers.find(s=>!s.grove && s.z<0);
  b.command(b.army(0),grove);
  until(()=>grove.side===0);
  assert.ok(b.recruit(0,"bow"));
  until(()=>b.army(0).length===2);
  b.command(b.army(0),flag);
  until(()=>flag.side===0);
  assert.ok(b.buildTower(0,b.towers.indexOf(flag)));
  until(()=>flag.built);
  const scout=b.spawn(1,"sword",7.5,-2);
  scout.hold=true;
  scout.hp=84;
  b.command(b.army(0),scout,scout);
  until(()=>!scout.hp);
  const drill=new ChargeDrill(b);
  return {b,drill,wait,until};
}

for(const delay of [0,90]) test("practice charge with "+delay+"s at each prompt",()=>{
  const {b,drill,wait,until}=approach();
  wait(delay);
  assert.equal(drill.update(),"recruit");
  assert.ok(b.recruit(0,"horse"));
  wait(ROSTER.horse.build-.2);
  assert.equal(drill.update(),"training");
  assert.equal(b.army(1).length,0);
  wait(.2);
  assert.equal(drill.update(),"ready");
  assert.equal(b.rallies[0],null);
  const {rider,guard,goal}=drill;
  wait(delay);
  assert.equal(drill.update(),"ready");
  assert.deepEqual(b.army(1),[guard]);
  assert.ok(b.visible(0,guard));
  assert.equal(guard.hp,guard.max);
  assert.equal(rider.hp,rider.max);
  b.command([rider],goal);
  assert.equal(drill.update(),"riding");
  until(()=>drill.update()==="impact");
  assert.ok(guard.hp>0 && guard.hp<guard.max && guard.stun>0);
  until(()=>rider.x>guard.x);
  assert.ok(guard.knockdown>0);
  until(()=>drill.update()==="done");
  const after=guard.hp;
  wait(delay);
  assert.equal(drill.update(),"done");
  assert.equal(guard.knockdown,0);
  assert.equal(guard.hp,after);
  assert.equal(b.events.filter(e=>e.kind==="trample").length,1);
  b.keeps[1].hp=60;
  b.command(b.army(0),b.keeps[1],b.keeps[1]);
  until(()=>b.winner===0);
});
