import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,MAGIC,POWER_TIERS,powerChoices,GROVES,TOWER} from "../src/battle.js";
import {CommanderView,frame,startView,applyFrame,perform,validState} from "../src/network.js";
import {showZone,showEvent,showShot} from "../src/visibility.js";

const packet=(b,side)=>JSON.parse(JSON.stringify(frame(b,0,new CommanderView(side))));
const learn=(b,side,name)=>perform(b,side,{kind:"learn",name});
const cast=(b,side,name,point)=>perform(b,side,{kind:"cast",name,point});

for (const side of [0,1]) {
  const other=1-side;
  test("side "+side+": all skill paths survive snapshots and reconnects without revealing private choices",()=>{
    const options=powerChoices(side);
    for (let route=0;route<2**options.length;route++) {
      const b=new Battle(0,1,true);
      b.started=true;
      const choices=options.map((pair,i)=>pair[route>>i&1]);
      const home={x:b.keeps[side].x,z:0};
      const before=packet(b,other);
      const local=startView(side,packet(b,side));
      for (const [i,name] of choices.entries()) {
        assert.ok(!learn(b,side,name),"tier still locked");
        b.earn(side,POWER_TIERS[i]-b.points[side]);
        assert.ok(!cast(b,side,name,home),"unspent points cannot cast");
        assert.ok(learn(b,side,name));
        const learned=packet(b,side);
        assert.ok(validState(learned,side));
        assert.ok(!validState({...learned,points:POWER_TIERS[i]-1},side),"unearned tier in snapshot");
        assert.ok(!learn(b,side,name));
        assert.ok(cast(b,side,name,home));
        assert.ok(!cast(b,side,name,home),"cooldown");
      }
      // Simulation-specific bookkeeping (such as trampled squad IDs) must
      // never reach a client, even if the cast itself is in plain sight.
      for (const zone of b.zones) zone.trampled=new Set([9123]);
      const f=packet(b,side);
      assert.ok(validState(f,side));
      assert.equal(f.events.filter(e=>e.kind==="unlock").length,choices.length);
      assert.deepEqual(f.events.filter(e=>e.kind==="learn").map(e=>e.name),choices);
      assert.deepEqual(packet(b,other),before);
      applyFrame(local,f);
      for (const c of [local,startView(side,f)]) {
        assert.deepEqual(c.powers[side],choices);
        assert.deepEqual(c.powers[other],[]);
        assert.equal(c.points[side],POWER_TIERS.at(-1));
        assert.equal(c.points[other],0);
        assert.deepEqual(c.cooldowns,b.cooldownsBySide[side]);
        assert.equal(c.cooldowns,c.cooldownsBySide[side]);
        assert.deepEqual(c.zones.map(z=>z.name),choices.filter(id=>id!=="meteor"));
        assert.ok(c.zones.every(z=>Object.keys(z).length===6));
        assert.deepEqual(c.shots.map(s=>s.kind),choices.filter(id=>id==="meteor"));
      }
    }
  });

  test("side "+side+": scout reveals the keep to its caster and vanishes without a wire trace on the other side",()=>{
    const b=new Battle(0,1,true),enemy=b.keeps[other];
    b.started=true;
    const initial=packet(b,other);
    const view=new CommanderView(side),read=()=>frame(b,0,view);
    const c=startView(side,read());
    assert.ok(!c.keepVisible(side,c.keeps[other]));
    b.earn(side,POWER_TIERS[0]);
    assert.ok(learn(b,side,"scout"));
    assert.ok(cast(b,side,"scout",enemy));
    applyFrame(c,read());
    assert.ok(c.keepVisible(side,c.keeps[other]));
    assert.equal(c.army(other).length,1);
    assert.deepEqual(packet(b,other),initial);
    b.events.length=0;
    for (let i=0;i<MAGIC.scout.duration*30+1;i++) b.step(1/30);
    applyFrame(c,read());
    assert.equal(c.zones.length,0);
    assert.equal(c.army(other).length,0);
    assert.ok(!c.keepVisible(side,c.keeps[other]));
    assert.equal(packet(b,side).keeps[other],null);
  });

  test("side "+side+": fog hides hostile zones except threats overlapping a friendly squad",()=>{
    const b=new Battle(side,1,true),friend=b.army(side)[0];
    // Exercise the edge case even on maps where all troops can usually
    // see further than these spell radii.
    b.visible=(s,p)=>p.side===s;
    const spot={x:friend.x,z:friend.z};
    for (const name of Object.keys(MAGIC)) {
      const zone={name,side:other,x:spot.x,z:spot.z+.5,start:0,end:MAGIC[name].duration};
      assert.equal(showZone(b,zone),name!=="scout" && name!=="watch");
      assert.equal(showEvent(b,{...zone,kind:"power"}),name!=="scout" && name!=="watch");
      if (name==="meteor") assert.ok(showShot(b,{kind:name,side:other,to:zone}));
      zone.z=spot.z+MAGIC[name].radius+.1;
      assert.ok(!showZone(b,zone));
      assert.ok(!showEvent(b,{...zone,kind:"power"}));
      assert.ok(showZone(b,zone,other));
    }
  });

  test("side "+side+": groves can change hands but never accept a tower order",()=>{
    const b=new Battle(0,1,true),site=b.towers[2+other],scout=b.army(side)[0];
    b.started=true;
    assert.deepEqual([site.x,site.z],[GROVES[other].x,GROVES[other].z]);
    scout.x=site.x;scout.z=site.z;
    b.capture(TOWER.capture);
    b.capture(TOWER.capture);
    assert.equal(site.side,side);
    const gold=b.gold[side];
    assert.ok(!perform(b,side,{kind:"tower",index:2+other}));
    assert.equal(b.gold[side],gold);
    for (const s of [side,other]) {
      const f=packet(b,s);
      assert.ok(validState(f,s));
      const c=startView(s,f);
      assert.equal(c.towers[2+other].side,side);
      assert.equal(c.income(s),b.income(s));
      assert.ok(c.towers[2+other].grove);
      assert.ok(!c.towers[2+other].built);
    }
  });
}

test("the authority rejects forged combat credit, faction choices, cast coordinates and spell IDs",()=>{
  const b=new Battle(0,1,true);
  const point={x:0,z:0};
  b.started=true;
  assert.ok(!perform(b,0,{kind:"learn",name:"heal",points:9000}));
  b.earn(0,POWER_TIERS.at(-1));
  assert.ok(!perform(b,0,{kind:"learn",name:"heal",side:1}));
  for (const name of [null,undefined,false,1,["heal"],{},"constructor","__proto__","mirage","meteor"]) {
    assert.ok(!learn(b,0,name));
    assert.ok(!cast(b,0,name,point));
  }
  assert.ok(learn(b,0,"heal"));
  for (const point of [null,[],{},false,{x:NaN,z:0},{x:Infinity,z:0},{x:0,z:"2"},{x:26.01,z:0},{x:0,z:-15.01}]) {
    assert.ok(!cast(b,0,"heal",point));
  }
  assert.deepEqual(b.zones,[]);
  assert.equal(b.cooldowns.heal,0);
  assert.ok(cast(b,0,"heal",{x:26,z:-15}));
  assert.ok(validState(packet(b,0),0));
});

test("mirages do not leak hidden casts, selection targets or extra squads",()=>{
  const b=new Battle(0,1,true),view=new CommanderView(0);
  b.started=true;
  const read=()=>JSON.parse(JSON.stringify(frame(b,0,view)));
  const before=read();
  b.earn(1,POWER_TIERS[0]);
  assert.ok(learn(b,1,"mirage"));
  assert.ok(cast(b,1,"mirage",b.keeps[1]));
  assert.deepEqual(read(),before);
  const attacker=b.army(0)[0],defender=b.army(1)[0];
  attacker.x=b.keeps[1].x-4;
  b.attack(attacker,defender);
  const after=read();
  assert.equal(after.zones[0][0],"mirage");
  assert.equal(after.units.length,2);
  assert.ok(!after.events.some(e=>e.kind==="learn" || e.kind==="unlock"));
  assert.equal(after.points,0);
  assert.deepEqual(after.powers,[]);
  assert.equal(defender.hp,defender.max);
  assert.ok(validState(after,0));
});

test("reject stale site layouts, forged cooldowns, unearned powers and malformed zones on receipt",()=>{
  const b=new Battle(0,1,true);
  b.started=true;
  b.earn(0,POWER_TIERS[0]+.75);
  assert.ok(learn(b,0,"heal"));
  assert.ok(cast(b,0,"heal",{x:0,z:0}));
  const f=packet(b,0);
  assert.equal(f.points,POWER_TIERS[0]);
  assert.ok(validState(f,0));
  assert.ok(!validState(f,1));
  for(const points of [-1,0,null,NaN,Infinity,.99,Number.MAX_SAFE_INTEGER+1]) assert.ok(!validState({...f,points},0));
  for (const powers of [null,undefined,[],["mirage"],["constructor"],["heal","heal"]]) assert.ok(!validState({...f,powers},0));
  for (const spells of [undefined,[0,0],...[-1,Infinity,NaN,999,1].map(v=>f.spells.map(()=>v))]) assert.ok(!validState({...f,spells},0));
  for (const row of [null,[],["toString",1,1,1,0,2],["meteor",1,1,1,0,2],["scout",1,1,1,0,2],
      ["heal",0,-27,1,0,1],["heal",0,0,Infinity,0,1],["heal",0,0,1,5,3],["heal",0,0,1,2,3,4]]) {
    assert.ok(!validState({...f,zones:[row]},0));
  }
  assert.ok(!validState({...f,shrines:f.shrines.slice(0,2)},0));
  for (const event of [null,{kind:"learn",side:1,tier:1,name:"mirage"},{kind:"unlock",side:0,tier:88},
      {kind:"power",name:"scout",side:1,x:0,z:0},{kind:"power",name:"constructor",side:1,x:0,z:0}]) {
    assert.ok(!validState({...f,events:[event]},0));
  }
  f.shrines[2][2]=true;
  assert.ok(!validState(f,0));
});
