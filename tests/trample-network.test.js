import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,KNOCKDOWN,POWER_TIERS} from "../src/battle.js";
import {CommanderView,frame,applyFrame,startView,validState} from "../src/network.js";

function snapshot(b,view) {
  const f=JSON.parse(JSON.stringify(frame(b,0,view)));
  assert.ok(validState(f,view.side),"Invalid frame for seat "+view.side);
  return f;
}
const tick=(b,n)=>{for(let i=0;i<n;i++) b.step(1/30)};
const find=(local,id)=>local.units.find(u=>u.id===id);

test("both duel seats can join mid-charge and see the same fall, recovery and original order",()=>{
  for (const side of [0,1]) for (const type of ["sword","bow"]) {
    const b=new Battle(0,1,true),dir=side?-1:1;
    b.units=[];
    const rider=b.spawn(side,"horse",-dir*14,0),target=b.spawn(1-side,type,dir*14,0);
    // Each commander discovers their own squad first.
    const views=b.seats.map(i=>new CommanderView(i));
    const clients=views.map(v=>startView(v.side,snapshot(b,v)));
    target.x=0;
    b.command([target],null,null,true);
    b.command([rider],{x:dir*10,z:0});
    for (let i=0;i<120 && !target.knockdown;i++) b.step(1/30);
    assert.equal(target.knockdown,KNOCKDOWN);
    assert.ok(rider.through);
    const fallen=views.map(v=>{
      const f=snapshot(b,v),local=clients[v.side],id=v.id(target);
      assert.notEqual(id,target.id);
      assert.deepEqual(f.knockdowns,[[id,KNOCKDOWN,dir*1.571]]);
      assert.equal(f.events.filter(e=>e.kind==="trample").length,1);
      applyFrame(local,f);
      for (const scene of [local,startView(v.side,f)]) {
        const victim=find(scene,id),horse=find(scene,v.id(rider));
        assert.equal(victim.type,type);
        assert.equal(victim.knockdown,KNOCKDOWN);
        assert.equal(victim.knockAngle,dir*1.571);
        assert.equal(victim.stun,KNOCKDOWN);
        assert.ok(!horse.through,"movement bookkeeping stays on the host");
        assert.deepEqual(horse.order,v.side===side?{x:dir*10,z:0}:null);
      }
      // Older senders have only the stun timer, even during a trample.
      const {knockdowns,...legacy}=f,unit=find(local,id);
      assert.ok(validState(legacy,v.side,local));
      applyFrame(local,legacy);
      assert.equal(unit.knockdown,0);
      assert.equal(unit.stun,KNOCKDOWN);
      assert.equal(find(startView(v.side,legacy),id).knockdown,0);
      applyFrame(local,f);
      return unit;
    });
    assert.notEqual(views[0].id(target),views[1].id(target));
    b.events.length=0;
    tick(b,10);
    for (const v of views) {
      const f=snapshot(b,v);
      assert.ok(!f.events.some(e=>e.kind==="trample"));
      applyFrame(clients[v.side],f);
      assert.equal(fallen[v.side].knockdown,Math.round(target.knockdown*1000)/1000);
    }
    tick(b,27);
    for (const v of views) {
      const f=snapshot(b,v),local=clients[v.side];
      assert.ok(!("knockdowns" in f));
      applyFrame(local,f);
      const unit=find(local,v.id(target));
      assert.equal(unit,fallen[v.side]);
      assert.equal(unit.knockdown,0);
      assert.equal(unit.stun,0);
    }
  }
});

test("three and four seat observers see only discovered knockdowns, including on retreat and death",()=>{
  for (const map of [6,7]) {
    const b=new Battle(0,1,true,{map});
    b.units=[];
    const sword=b.spawn(1,"sword",6,-3),bow=b.spawn(1,"bow",6,3);
    const north=b.spawn(0,"horse",6,-1),south=b.spawn(0,"horse",6,1);
    const scout=b.spawn(2,"sword",6,17),view=new CommanderView(2);
    const local=startView(2,snapshot(b,view));
    assert.ok(view.id(bow));
    assert.equal(view.id(sword),undefined);
    scout.z=24;
    const before=snapshot(b,view);
    north.run=south.run=4;
    b.attack(north,sword);
    b.attack(south,bow);
    assert.deepEqual(snapshot(b,view),before,"hidden falls must leave no wire trace");
    assert.equal(view.id(sword),undefined);
    scout.z=17;
    const partial=snapshot(b,view);
    assert.deepEqual(partial.knockdowns,[[view.id(bow),KNOCKDOWN,0]]);
    assert.deepEqual(partial.events.filter(e=>e.kind==="trample").map(e=>e.z),[3]);
    applyFrame(local,partial);
    const old=find(local,view.id(bow));
    scout.z=24;
    const hidden=snapshot(b,view);
    assert.ok(!validState({...hidden,knockdowns:partial.knockdowns},2));
    applyFrame(local,hidden);
    assert.equal(old.hp,0);
    assert.equal(old.knockdown,0,"leaving sight should not animate a kill");
    assert.ok(!find(local,view.id(bow)));
    scout.z=10;
    const both=snapshot(b,view);
    // Discovery order is the reverse of the simulation's spawn order.
    assert.ok(view.id(bow)<view.id(sword));
    assert.deepEqual(both.knockdowns,[[view.id(bow),KNOCKDOWN,0],[view.id(sword),KNOCKDOWN,3.142]]);
    applyFrame(local,both);
    const restored=find(local,view.id(bow));
    assert.notEqual(restored,old);
    assert.equal(restored.knockdown,KNOCKDOWN);
    assert.equal(find(local,view.id(sword)).knockAngle,3.142);
    b.hurt(bow,bow.hp,true,true,0);
    const dead=snapshot(b,view);
    assert.deepEqual(dead.knockdowns,[[view.id(sword),KNOCKDOWN,3.142]]);
    assert.ok(!validState({...dead,knockdowns:both.knockdowns},2));
    applyFrame(local,dead);
    assert.equal(restored.hp,0);
    assert.ok(!find(local,view.id(bow)));
    b.hurt(b.keeps[2],b.keeps[2].hp);
    b.resolveDefeats();
    applyFrame(local,snapshot(b,view));
    assert.ok(local.spectating);
    assert.equal(find(local,view.id(sword)).knockdown,KNOCKDOWN);
  }
});

test("a fatal trample identifies only the last visible formation and leaves no combat target",()=>{
  const b=new Battle(0,1,true);
  b.units=[];
  b.upgrades[0].weapon=2;
  const horse=b.spawn(0,"horse",-2.5,0),sword=b.spawn(1,"sword",0,0);
  const views=b.seats.map(side=>new CommanderView(side));
  const local=views.map(v=>startView(v.side,snapshot(b,v)));
  horse.run=5;
  b.attack(horse,sword);
  assert.equal(sword.hp,0);
  for(const v of views) {
    const f=snapshot(b,v),id=v.id(sword),victim=find(local[v.side],id);
    const fall=f.events.find(e=>e.kind==="fall");
    assert.notEqual(id,sword.id);
    assert.equal(fall.trampled,id);
    assert.equal(fall.angle,1.571);
    for(const patch of [{trampled:0},{trampled:"2"},{angle:7},{angle:null},{x:500}]) {
      assert.ok(!validState({...f,events:[{...fall,...patch}]},v.side));
    }
    // The victim's seat just lost its only scout and can no longer see
    // the rider. Only an alias still in this frame can be ruled out here.
    if(v.side===0) assert.ok(!validState({...f,events:[{...fall,trampled:v.id(horse)}]},v.side));
    else assert.equal(f.units.length,0);
    applyFrame(local[v.side],f);
    assert.equal(find(local[v.side],id),undefined);
    assert.equal(victim.hp,0);
    assert.equal(victim.knockAngle,1.571);
    assert.equal(victim.knockdown,KNOCKDOWN);
  }
  const late=snapshot(b,new CommanderView(0));
  assert.ok(late.events.every(e=>e.trampled===undefined),"no new alias for unseen casualties");
});

test("a stampede projects falls for swords and bows while a struck pike keeps its ordinary stun",()=>{
  const b=new Battle(0,1,true);
  b.units=[];
  b.spawn(0,"sword",0,0);
  const line=["sword","pike","bow"].map((type,i)=>b.spawn(1,type,7,(i-1)*3.2));
  b.command(line,null,null,true);
  b.earn(0,POWER_TIERS[2]);
  for (const spell of ["heal","roots","stampede"]) assert.ok(b.learn(0,spell));
  assert.ok(b.cast("stampede",{x:7,z:0}));
  tick(b,37);
  for (const side of b.seats) {
    const v=new CommanderView(side),f=snapshot(b,v),local=startView(side,f);
    assert.deepEqual(f.knockdowns.map(row=>row[0]),[v.id(line[0]),v.id(line[2])]);
    for (const u of line) {
      const unit=find(local,v.id(u));
      assert.ok(unit.stun>0);
      assert.equal(unit.knockdown>0,u.type!=="pike");
    }
  }
});

test("malformed, duplicate and ineligible knockdown rows fail validation",()=>{
  const b=new Battle(0,1,true),v=new CommanderView(0);
  const rider=b.spawn(0,"horse",-2,0),target=b.spawn(1,"sword",0,0);
  rider.run=4;
  b.attack(rider,target);
  const f=snapshot(b,v),[row]=f.knockdowns,[id,left,angle]=row;
  for (const knockdowns of [
    null,{},false,"",row,[null],[{}],[[]],[[id,left]],[[...row,1]],[row,row],
    [[v.id(rider),left,angle]],[[b.keeps[0].id,left,angle]],[[12345,left,angle]],
    [[String(id),left,angle]],...Array.from([null,"1",-1,KNOCKDOWN+.001,NaN,Infinity],n=>[[id,n,angle]]),
    ...Array.from([null,"0",-3.143,3.143,NaN,Infinity],n=>[[id,left,n]])
  ]) assert.ok(!validState({...f,knockdowns},v.side),JSON.stringify(knockdowns));
});
