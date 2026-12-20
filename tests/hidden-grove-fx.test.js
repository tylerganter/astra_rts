import test from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER} from "../src/battle.js";
import {CommanderView,frame,applyFrame,startView,validState} from "../src/network.js";
import {showShot,showEvent} from "../src/visibility.js";

function raid() {
  const b=new Battle(0,1,true,{map:7,layout:0});
  b.units.length=0;
  const grove=b.towers.find(s=>s.hidden);
  Object.assign(grove,{side:1,hp:TOWER.wardHP,max:TOWER.wardHP});
  const scout=b.spawn(0,"bow",grove.x+9,grove.z);
  const raider=b.spawn(2,"bow",grove.x+5,grove.z);
  const view=new CommanderView(0);
  const read=()=>{
    const f=JSON.parse(JSON.stringify(frame(b,0,view)));
    assert.ok(validState(f,0));
    return f;
  };
  return {b,grove,scout,raider,read};
}

test("grove volleys require a patrol, even if a third army sees the ground",()=>{
  const {b,grove,scout,raider,read}=raid(),index=b.towers.indexOf(grove);
  assert.ok(b.visible(0,{x:grove.x,z:grove.z}));
  assert.ok(!b.siteVisible(0,grove));
  b.attack(raider,grove);
  const far=read();
  assert.equal(far.shrines[index],null);
  assert.equal(far.defenses[index],null);
  assert.equal(far.shots.length,0);
  assert.ok(far.events.some(e=>e.kind==="bow"),"the archer is still visible");
  assert.ok(showShot(b,b.shots[0],1),"the owner can see a raid");
  assert.ok(showShot(b,b.shots[0],2),"attackers can see their own raid");
  b.impact(b.shots.pop());
  assert.ok(!read().events.some(e=>e.kind==="hit"));

  b.events.length=0;
  scout.x=grove.x+6;
  b.capture(0);
  b.attack(raider,grove);
  const guest=startView(0,read()),shot=guest.shots[0];
  assert.ok(showShot(guest,shot));
  b.impact(b.shots.pop());
  applyFrame(guest,read());
  const hit=guest.events.find(e=>e.kind==="hit");
  assert.ok(showEvent(guest,hit));

  scout.x=grove.x+9;
  const retreat=read();
  assert.deepEqual(retreat.shrines[index],[]);
  assert.equal(retreat.defenses[index],null);
  assert.ok(!retreat.events.some(e=>e.kind==="hit"));
  applyFrame(guest,retreat);
  assert.ok(!showShot(guest,shot));
  assert.ok(!showEvent(guest,hit));
});

test("a visible skirmish beside a hidden grove still sends its shots and hits",()=>{
  const {b,grove,raider,read}=raid();
  const defender=b.spawn(1,"sword",grove.x+.25,grove.z);
  b.attack(raider,defender);
  const guest=startView(0,read());
  assert.ok(!guest.knownSite(guest.towers[b.towers.indexOf(grove)]));
  assert.ok(showShot(guest,guest.shots[0]));
  assert.ok(showEvent(guest,{kind:"hit",source:"tower",side:2,x:grove.x,z:grove.z}),
    "defensive fire never targets the hidden guard");
  b.impact(b.shots.pop());
  applyFrame(guest,read());
  assert.ok(showEvent(guest,guest.events.find(e=>e.kind==="hit")));
});
