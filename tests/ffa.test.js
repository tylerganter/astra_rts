import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,BASE_INCOME,SITE_INCOME,KEEP_HP,DRAW,TOWER,ROSTER,POWER_TIERS,distance} from "../src/battle.js";
import {Walk} from "../src/luce.js";
import {randomStream} from "../src/geometry.js";
import {MAPS,mapLayouts} from "../src/maps.js";
import {CommanderView,applyFrame,frame,perform,startView,validState} from "../src/network.js";

function start(map=7,options={},side=0) {
  const b=new Battle(side,1,true,{map,...options});
  b.started=true;
  return b;
}
const tick=(b,count=1)=>{for(let i=0;i<count;i++) b.step(1/30)};
const at=(u,{x,z})=>Object.assign(u,{x,z});
function snapshot(b,view) {
  const f=JSON.parse(JSON.stringify(frame(b,0,view)));
  assert.ok(validState(f,view.side),"Invalid snapshot for seat "+view.side);
  return f;
}

for (const {players,name,id} of MAPS.filter(m=>m.players>2)) {
  test(name+" gives each seat a private opening, a sword and no free territory",()=>{
    for(let layout=0;layout<mapLayouts(id);layout++) {
      const b=start(id,{layout});
      assert.equal(b.seats.length,players);
      tick(b,30*12);
      assert.ok(b.towers.every(s=>s.side===null && s.claimant===null && !s.progress));
      for (const side of b.seats) {
        assert.equal(b.income(side),BASE_INCOME);
        const f=snapshot(b,new CommanderView(side));
        assert.deepEqual(f.units.map(row=>row[2]),["sword"]);
        assert.equal(f.units[0][1],side);
        assert.ok(distance(b.keeps[side],b.army(side)[0])<8);
        assert.deepEqual(f.keeps.map(Boolean),b.seats.map(i=>i===side));
        assert.equal(f.scores,undefined);
        const local=startView(side,f);
        assert.deepEqual(local.gold,b.seats.map(i=>i===side?b.gold[side]:null));
      }
    }
  });
  test(name+" starts Luce in sight of every gate and keeps her on dry land",()=>{
    const b=start(id);
    for (const side of b.seats) {
      const visitor=new Walk(side,randomStream(42),b.map);
      assert.ok(b.visible(side,visitor));
      let leftSight=false;
      for(let i=0;i<30*150;i++) {
        visitor.advance(1/30);
        if(!b.visible(side,visitor)) leftSight=true;
        assert.ok(!b.nav.inWater(visitor));
      }
      assert.ok(leftSight);
    }
  });
  test(name+" drops defeated seats from orders and shows a shared final scoreboard",()=>{
    const b=start(id,{},2),view=new CommanderView(2);
    const replica=startView(2,snapshot(b,view));
    b.gold[2]=1000;
    assert.ok(b.recruit(2,"bow"));
    assert.equal(b.upgrade(2,"castle"),true);
    assert.equal(b.setRally(2,{x:0,z:0}),true);
    b.earn(2,POWER_TIERS[0]);
    assert.equal(b.learn(2,"watch"),true);
    assert.equal(b.cast("watch",{x:0,z:0},2),true);
    const s=b.towers.find(s=>!s.grove);
    Object.assign(s,{side:2,progress:1,built:true});
    const u=b.army(0)[0];
    b.command([u],null,b.keeps[2]);
    assert.equal(u.order.target,b.keeps[2]);
    b.hurt(b.keeps[2],KEEP_HP);
    tick(b);
    assert.equal(b.winner,null);
    assert.equal(b.spectating,true);
    assert.equal(b.jellies.length,0);
    assert.equal(b.income(2),0);
    assert.equal(b.research[2],null);
    assert.deepEqual(b.queues[2],[]);
    assert.equal(b.rallies[2],null);
    assert.equal(b.army(2).length,0);
    assert.equal(u.order,null);
    assert.equal(s.side,null);
    assert.equal(s.built,false);
    const seen=snapshot(b,view);
    assert.equal(seen.scores,undefined);
    assert.equal(seen.units.length,players-1);
    applyFrame(replica,seen);
    assert.equal(replica.spectating,true);
    assert.deepEqual(replica.eliminated,b.eliminated);
    const bank=b.gold[2];
    perform(b,2,{kind:"recruit",type:"sword"},view);
    perform(b,2,{kind:"upgrade",type:"armor"},view);
    tick(b);
    assert.equal(b.gold[2],bank);
    assert.equal(b.recruit(2,"sword"),null);
    for (const i of b.seats) {
      b.kills[i]=2+i;
      if(i!==1) b.hurt(b.keeps[i],KEEP_HP);
    }
    tick(b);
    const result=snapshot(b,view);
    applyFrame(replica,result);
    assert.equal(replica.spectating,false);
    assert.equal(replica.winner,1);
    assert.deepEqual(replica.kills,b.kills);
    assert.equal(validState({...result,winner:2},2),false);
    assert.equal(validState({...result,scores:result.scores.slice(1)},2),false);
  });
  test(name+" resolves mutual destruction once, after all lethal projectiles",()=>{
    for(const reverse of [false,true]) {
      const b=start(id);
      for (const i of b.seats) b.shots.push({kind:"arrows",side:i,from:b.keeps[i],
        to:b.keeps[(i+1)%players],damage:KEEP_HP,start:0,end:.02});
      if(reverse) b.shots.reverse();
      tick(b);
      assert.equal(b.winner,DRAW);
      assert.ok(b.eliminated.every(Boolean));
      assert.equal(b.units.length,0);
      snapshot(b,new CommanderView(0));
    }
  });
}

test("a third army must restart a partial claim even when both progress signs match",()=>{
  const b=start(),index=b.towers.findIndex(s=>!s.grove),s=b.towers[index];
  const visit=i=>at(b.army(i)[0],s),leave=i=>at(b.army(i)[0],b.keeps[i]);
  visit(0);
  b.capture(TOWER.capture/2);
  assert.equal(s.claimant,0);
  visit(1);visit(2);
  b.capture(TOWER.capture*3);
  assert.equal(Math.abs(s.progress),.5);
  assert.equal(s.contested,true);
  leave(0);leave(1);
  b.capture(TOWER.capture/2);
  assert.equal(s.side,null);
  assert.equal(s.claimant,2);
  const f=snapshot(b,new CommanderView(2));
  assert.equal(f.shrines[index][5],2);
  assert.equal(startView(2,f).towers[index].claimant,2);
  b.capture(TOWER.capture/2);
  assert.equal(s.side,2);
  assert.equal(s.claimant,null);
  assert.equal(b.income(2),BASE_INCOME+SITE_INCOME);
  b.gold[0]=b.gold[2]=TOWER.cost;
  assert.equal(b.buildTower(0,index),false);
  assert.equal(b.buildTower(2,index),true);
  leave(2);visit(3);visit(0);
  b.capture(TOWER.build);
  assert.equal(b.income(2),BASE_INCOME);
  assert.equal(s.remaining,TOWER.build);
  leave(0);leave(3);
  b.capture(TOWER.build);
  assert.equal(s.built,true);
  visit(3);
  b.capture(TOWER.capture*2);
  assert.equal(s.side,2);
  b.hurt(s,TOWER.hp,true,false,3);
  assert.equal(s.built,false);
  assert.equal(s.side,null);
  b.capture(TOWER.capture);
  assert.equal(s.side,3);
});

test("a Sunbird burns two enemy factions, never its ally, and kills accrue to the caster",()=>{
  const b=start();
  const [one,two,three,ally]=b.units;
  for(const u of [one,two,ally]) at(u,three);
  for (const u of b.units) u.cooldown=1; // isolate burn ticks from melee hits
  one.hp=two.hp=1;
  b.impact({kind:"flare",side:3,to:three,damage:1,from:ally});
  assert.equal(ally.burn,0);
  assert.equal(one.burn,3);
  assert.equal(two.burn,3);
  tick(b,6);
  assert.deepEqual(b.kills,[0,0,0,2]);
  assert.equal(b.points[3]>0,true);
  assert.equal(b.points[1],0);
});

test("archer venom and direct blows credit the firing commander, including a fourth seat",()=>{
  const b=start(7,{factions:[3,1,2,0]});
  const [a,victim,,archer]=b.units;
  victim.hp=2;
  b.impact({kind:"arrows",side:3,to:victim,damage:1,arrow:2,from:archer});
  assert.equal(victim.acidSide,3);
  b.hurt(a,a.hp,true,true,2);
  assert.equal(b.points[2],ROSTER.sword.cost);
  tick(b,8);
  assert.deepEqual(b.kills,[0,0,1,1]);
});

test("four Tide watch placements, sight and replacement are independent even for mirrors",()=>{
  const b=start(7,{factions:[2,2,2,2]});
  for (const side of b.seats) {
    b.earn(side,POWER_TIERS[0]);
    assert.ok(b.learn(side,"watch"));
    assert.ok(b.cast("watch",b.keeps[(side+1)%4],side));
  }
  for (const side of b.seats) {
    const f=snapshot(b,new CommanderView(side));
    assert.equal(f.jellies.length,2);
    assert.deepEqual(f.keeps.map(Boolean),b.seats.map(i=>i===side || i===(side+1)%4));
    assert.equal(f.events.filter(e=>e.kind==="power").length,1);
  }
  b.hurt(b.jellies[2],999);
  assert.equal(b.keepVisible(2,b.keeps[3]),false);
  assert.equal(b.keepVisible(3,b.keeps[0]),true);
  assert.deepEqual(b.kills,[0,0,0,0]);
});

test("seat-local ids, visibility and objective commands are validated for four players",()=>{
  const b=start(),view=new CommanderView(3);
  const initial=snapshot(b,view);
  const u=b.army(3)[0],enemy=b.army(2)[0],foreign=b.army(0)[0];
  assert.equal(view.id(enemy),undefined);
  const order={kind:"order",ids:[view.id(u)],target:b.keeps[1].id};
  perform(b,3,order,view);
  assert.equal(u.order.target,b.keeps[1]);
  at(enemy,u);at(foreign,u);
  snapshot(b,view);
  perform(b,3,{...order,ids:[view.id(foreign)]},view);
  assert.equal(foreign.order,null);
  at(enemy,b.keeps[2]);
  perform(b,3,{...order,target:view.id(enemy)},view);
  assert.equal(u.order.target,b.keeps[1]);
  assert.equal(validState({...initial,scores:[1,2,3,4]},3),false);
  assert.equal(validState({...initial,eliminated:[true,true,true,false]},3),false);
  assert.equal(validState({...initial,factions:[1,2]},3),false);
  assert.equal(validState(initial,4),false);
  const invalid=structuredClone(initial);
  invalid.shrines.find(row=>row?.length)[5]=4;
  assert.equal(validState(invalid,3),false);
});
