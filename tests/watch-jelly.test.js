import test from "node:test";
import assert from "node:assert/strict";
import {Battle,MAGIC,POWER_TIERS,BASE_INCOME,MAX_SQUADS,direction} from "../src/battle.js";
import {CommanderView,frame,applyFrame,startView,validState,perform} from "../src/network.js";

const advance=(b,s)=>{for(let i=0;i<s*30;i++) b.step(1/30)};
function tide(side=0,map=0) {
  const b=new Battle(side,1,true,{map,factions:[2,2]});
  b.started=true;
  b.units.length=0;
  b.earn(side,POWER_TIERS[0]);
  assert.ok(b.learn(side,"watch"));
  b.events.length=0;
  return b;
}
function place(b,side,p) {
  assert.ok(perform(b,side,{kind:"cast",name:"watch",point:p}));
  return b.jellies.find(j=>j.side===side);
}

test("Watch Jelly is exclusive to Tide and shares its first choice with Slipstream",()=>{
  for (const faction of [0,1,2,3]) {
    const b=new Battle(0,1,true,{factions:[faction,0]});
    b.earn(0,POWER_TIERS[0]);
    assert.equal(b.learn(0,"watch"),faction===2);
    if (faction===2) assert.ok(!b.learn(0,"current") && !b.learn(0,"scout"));
    else assert.ok(b.learn(0,"scout"));
  }
});

for (const side of [0,1]) {
  const enemy=1-side,sign=direction(side);
  test("seat "+side+" reveals a hidden grove indefinitely without claiming, earning or counting as a squad",()=>{
    const b=tide(side,3),grove=b.towers.find(s=>s.hidden && s.x*sign>0);
    const j=place(b,side,grove);
    assert.ok(!b.cast("watch",b.keeps[enemy],side));
    b.command([j],{x:1,z:2});
    advance(b,50);
    assert.ok(!j.order && !j.target && j.hp===120);
    assert.equal(b.army(side).length,0);
    assert.equal(grove.side,null);
    assert.equal(grove.progress,0);
    assert.equal(b.income(side),BASE_INCOME);
    assert.ok(b.knownSite(grove,side) && b.siteVisible(side,grove));
    for(let i=0;i<MAX_SQUADS-1;i++) b.spawn(side,"sword",b.keeps[side].x,3.8);
    assert.ok(b.recruit(side,"sword"));
    b.hurt(j,120,true,true);
    assert.deepEqual(b.jellies,[]);
    assert.ok(!b.siteVisible(side,grove) && b.knownSite(grove,side));
    assert.equal(b.points[side],POWER_TIERS[0]);
    assert.equal(b.points[enemy],0);
    assert.deepEqual(b.kills,[0,0]);
  });

  test("seat "+side+" can replace a jelly without redirecting volleys, vision or stale attack orders",()=>{
    const b=tide(side,3),p={x:16*sign,z:0};
    const j=place(b,side,p);
    const foe=b.spawn(enemy,"bow",23*sign,0);
    assert.ok(b.visible(side,foe));
    b.command([foe],null,j);
    b.shoot(foe,j,100);
    b.cooldownsBySide[side].watch=0;
    const next=place(b,side,{x:-21*sign,z:6});
    assert.ok(j.hp===0 && j.id!==next.id && !b.visible(side,foe));
    advance(b,1.2);
    assert.equal(foe.order,null);
    assert.equal(next.hp,MAGIC.watch.hp);
    assert.deepEqual(b.jellies,[next]);
  });

  test("seat "+side+" watch posts can be cleared by soldiers and defensive fire without pulling a march",()=>{
    for(const type of ["sword","pike","horse","bow","castle","tower"]) {
      const b=tide(side);
      const tower=b.towers[enemy];
      if(type==="tower") Object.assign(tower,{side:enemy,built:true,progress:-sign});
      const p=type==="castle"?b.keeps[enemy]:type==="tower"?tower:{x:9*sign,z:0};
      const j=place(b,side,p);
      if(type!=="tower" && type!=="castle") {
        const guard=b.spawn(enemy,type,6*sign,0);
        guard.order={x:14*sign,z:0};
        assert.equal(b.acquire(guard),null);
        guard.order=null;
        assert.equal(b.acquire(guard),j);
      }
      advance(b,18);
      assert.equal(j.hp,0,type);
      assert.deepEqual(b.kills,[0,0]);
      assert.equal(b.points[enemy],0);
    }
    const b=tide(side);
    const j=place(b,side,{x:0,z:-6});
    const soldier=b.spawn(enemy,"sword",5.5*sign,-6);
    assert.ok(!b.canHit(soldier,j));
    const archer=b.spawn(enemy,"bow",5.5*sign,-6);
    b.command([archer],null,j);
    advance(b,12);
    assert.equal(j.hp,0);
  });

  test("seat "+side+" receives only visible jellies, with validated target aliases and no control of their owner",()=>{
    const b=tide(side,5),view=new CommanderView(enemy),self=new CommanderView(side);
    const wire=v=>JSON.parse(JSON.stringify(frame(b,0,v)));
    const foe=b.spawn(enemy,"bow",30*sign,0);
    const initial=wire(view),j=place(b,side,{x:15*sign,z:10});
    assert.deepEqual(wire(view),initial);
    const own=wire(self),[row]=own.jellies;
    assert.ok(validState(own,side));
    assert.equal(startView(side,own).jellies[0].hp,120);
    perform(b,side,{kind:"order",ids:[row[0]],point:{x:3,z:4}},self);
    assert.ok(!j.order);
    perform(b,enemy,{kind:"order",ids:[view.id(foe)],target:j.id},view);
    assert.ok(!foe.order);
    foe.x=20*sign;foe.z=10;
    const seen=wire(view),client=startView(enemy,seen),seenJelly=client.jellies[0];
    assert.ok(validState(seen,enemy));
    perform(b,enemy,{kind:"order",ids:[view.id(foe)],target:view.id(j)},view);
    assert.equal(foe.order.target,j);
    b.hurt(j,20);
    applyFrame(client,wire(view));
    assert.equal(seenJelly.hp,100);
    assert.equal(client.units.find(u=>u.id===view.id(foe)).order.target,seenJelly);
    foe.x=35*sign;
    applyFrame(client,wire(view));
    assert.equal(client.jellies.length,0);
    assert.equal(seenJelly.hp,0);
    for (const copy of [undefined,{},[null],[row,row],[[0,...row.slice(1)]],[[row[0],side,1,1,999,.1]],
      [[row[0],side,Infinity,0,120,0]],[[row[0],side,0,0,120,9]]])
      assert.equal(validState({...own,jellies:copy},side),false);
    assert.equal(validState({...own,zones:[["watch",side,0,0,0,120]]},side),false);
    const overlap=[...seen.jellies[0]];
    overlap[0]=seen.units[0][0];
    assert.ok(!validState({...seen,jellies:[overlap]},enemy));
  });

  test("the bot plays a legal watch on seat "+side+" and preserves it during cooldown",()=>{
    const b=new Battle(enemy,2,false,{map:3,factions:[2,2]});
    b.earn(side,POWER_TIERS[0]);
    b.castForBot(b.army(side),[]);
    const j=b.jellies[0];
    assert.ok(j && j.side===side && b.cooldownsBySide[side].watch>0);
    b.cooldownsBySide[side].watch=0;
    b.castForBot(b.army(side),[]);
    assert.equal(b.jellies[0],j);
    b.hurt(j,j.hp);
    b.castForBot(b.army(side),[]);
    assert.ok(b.jellies[0] && b.jellies[0].id!==j.id);
  });
}
