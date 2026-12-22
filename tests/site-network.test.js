import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,TOWER} from "../src/battle.js";
import {CommanderView,frame,applyFrame,validState,startView,perform} from "../src/network.js";

for(const map of [0,6,7]) test("site orders and health under shroud on map "+map,()=>{
  const b=new Battle(0,1,true,{map}), view=new CommanderView(0);
  const u=b.army(0)[0],s=b.towers[0],last=b.seats.at(-1);
  b.started=true;
  Object.assign(s,{built:true,side:last,hp:TOWER.hp-44,max:TOWER.hp,hit:.17,cooldown:TOWER.period});
  b.capture(0);
  const read=()=>JSON.parse(JSON.stringify(frame(b,0,view)));
  const live=read();
  assert.equal(live.shrines[0][0],last);
  assert.equal(live.defenses[0],null,"scouting is required to read damage");
  assert.ok(validState(live,0));
  const guest=startView(0,live), landmark=guest.towers[0];
  assert.equal(landmark.hp,0);
  const order={kind:"order",ids:[view.id(u)],target:landmark.id,point:{x:u.x,z:u.z}};
  perform(b,0,order,view);
  assert.equal(u.order.target,s);
  applyFrame(guest,read());
  assert.equal(guest.army(0)[0].order.target,landmark);
  const x=u.x,z=u.z;
  u.x=s.x; u.z=s.z;
  const near=read();
  assert.ok(validState(near,0));
  assert.deepEqual(near.defenses[0],[s.hp,.17,.24]);
  applyFrame(guest,near);
  assert.equal(guest.towers[0],landmark);
  assert.equal(landmark.max,TOWER.hp);
  assert.equal(landmark.hp,s.hp);
  assert.equal(landmark.recoil,.24);
  assert.equal(landmark.cooldown,0);
  for(const invalid of [[],[0,0,0],[TOWER.hp+1,0,0],[10,.2,0],[99,0,.3],[1,0,0,3]]) {
    const bad=structuredClone(near);
    bad.defenses[0]=invalid;
    assert.ok(!validState(bad,0));
  }
  u.x=x;u.z=z;
  applyFrame(guest,read());
  assert.deepEqual([landmark.hp,landmark.max,landmark.hit,landmark.recoil],[0,0,0,0]);
  const hidden=b.towers.find(p=>p.hidden && !b.siteVisible(0,p));
  assert.ok(hidden);
  perform(b,0,{...order,target:hidden.id},view);
  assert.equal(u.order.target,s,"a hidden clearing cannot be targeted by guessing its ID");
  assert.equal(read().defenses[b.towers.indexOf(hidden)],null);
});

test("claims reveal nearby attackers until the guard falls, without sending distant activity",()=>{
  for(const kind of ["bridge","grove","hidden"]) {
    const b=new Battle(0,1,true,{map:3}), view=new CommanderView(0);
    const site=b.towers.find(s=>(s.hidden?"hidden":s.grove?"grove":"bridge")===kind);
    const scout=b.army(0)[0];
    Object.assign(scout,{x:site.x,z:site.z});
    b.capture(TOWER.capture);
    assert.equal(site.side,0);
    b.hurt(scout,scout.hp); // Only the claim can see the archer.
    const archer=b.spawn(1,"bow",site.x+ROSTER.bow.reach,site.z);
    const guest=startView(0,frame(b,0,view));
    function check(visible) {
      b.events.length=0;
      b.event("bow",archer,{side:1});
      const f=frame(b,0,view);
      assert.ok(validState(f,0,guest));
      assert.equal(b.visible(0,archer),visible);
      assert.equal(f.units.some(row=>row[1]===1),visible);
      assert.equal(f.events.some(e=>e.kind==="bow"),visible);
      assert.equal(f.keeps[1],null);
      applyFrame(guest,f);
      assert.equal(guest.visible(0,archer),visible);
      assert.equal(guest.army(1).length,visible?1:0);
    }
    check(true);
    archer.x=site.x+TOWER.siteSight+.1;
    check(false);
    archer.x=site.x+ROSTER.bow.reach;
    check(true);
    b.hurt(site,site.hp,true,false,1);
    check(false);
  }
});

test("an online archer issues one order to break a guard and take its site",()=>{
  const b=new Battle(0,1,true), v=new CommanderView(0), post=b.towers[0];
  b.units.length=0;
  b.started=true;
  const u=b.spawn(0,"bow",post.x-8,post.z);
  Object.assign(post,{side:1,progress:-1,hp:TOWER.wardHP,max:TOWER.wardHP});
  const guest=startView(0,frame(b,0,v));
  const local=guest.army(0)[0];
  perform(b,0,{kind:"order",ids:[local.id],target:post.id},v);
  let neutral=false;
  for(let i=0;i<900 && post.side!==0;i++) {
    b.step(1/30);
    if(i%3===0 || post.side===0) {
      const f=frame(b,0,v);
      assert.ok(validState(f,0,guest));
      applyFrame(guest,f);
      if(guest.towers[0].side===null) neutral=true;
      assert.equal(guest.towers[0].side,post.side);
      assert.equal(local,guest.army(0)[0]);
      b.events.length=0;
    }
  }
  assert.ok(neutral);
  assert.equal(post.side,0);
  assert.equal(guest.towers[0].hp,TOWER.wardHP);
  assert.equal(b.army(0)[0],u);
});
