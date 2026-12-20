import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle} from "../src/battle.js";

const seats=[0,1,2,3];
function basin(factions,bots=seats) {
  const b=new Battle(0,1,true,{map:7,layout:0,factions,bots});
  b.started=true;
  return b;
}

test("opposing identical Basin bots alternate initiative without a lasting speed bonus",()=>{
  function intervals(b,i) {
    const plan=b.plans[i];
    plan.nextBuy=plan.nextScout=plan.nextUpgrade=Infinity;
    return [0,1].map(()=>{
      // Force a ready wave, keeping the same army and no enemy contact.
      b.army(i)[0].order=null;
      plan.nextWave=b.time;
      b.think(i);
      return plan.nextWave-b.time;
    });
  }
  for (const f of seats) {
    const match=basin([f,f,f,f]);
    const control=basin(seats);
    const humanOpponent=basin([f,f,f,f],[0,1]);
    for (const i of [0,1]) {
      const base=intervals(control,i);
      const a=intervals(match,i),b=intervals(match,3-i);
      assert.deepEqual(intervals(humanOpponent,i),base);
      assert.notEqual(a[0],b[0]);
      assert.deepEqual(a,b.reverse());
      assert.equal(a[0]+a[1],base[0]+base[1]);
    }
  }
});

test("the mirrored Bloom battle on Basin ends instead of replaying identical attacks",()=>{
  const b=basin([0,0,0,0]);
  for(let tick=0;tick<30*1200 && b.winner===null;tick++) {
    b.step(1/30);
    b.events.length=0;
  }
  assert.ok(seats.includes(b.winner));
});
