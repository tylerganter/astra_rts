import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,REALMS,ROSTER,TYPES} from "../src/battle.js";

function field(faction) {
  const b=new Battle(0,1,true,{factions:[faction,(faction+1)%4]});
  b.started=true;
  b.units.length=0;
  return b;
}

for (const faction of REALMS.keys()) {
  test("faction "+faction+" unlocks specialists on Castle I completion and champions on Castle II completion",()=>{
    const b=field(faction), [specialist,champion]=b.roster(0).slice(TYPES.length);
    b.gold[0]=5000;
    for (const basic of TYPES) assert.equal(b.recruitError(0,basic),null);
    for (const [i,type] of [specialist,champion].entries()) {
      assert.equal(ROSTER[type].castle,i+1);
      assert.ok(b.upgrade(0,"castle"));
      const gold=b.gold[0];
      const duration=b.research[0].duration;
      b.advanceResearch(0,duration-.01);
      assert.match(b.recruitError(0,type),/castle/i);
      assert.equal(b.recruit(0,type),null);
      assert.equal(b.gold[0],gold);
      assert.equal(b.queues[0].length,0);
      b.advanceResearch(0,.01);
      assert.ok(b.recruit(0,type));
      assert.equal(b.gold[0],gold-ROSTER[type].cost);
      if (!i) {
        assert.match(b.recruitError(0,champion),/castle/i);
        assert.equal(b.recruitError(0,specialist),null);
      } else assert.match(b.recruitError(0,champion),/training/);
      b.train(0,ROSTER[type].build);
      assert.ok(b.army(0).some(u=>u.type===type));
    }
    assert.match(b.recruitError(0,champion),/one champion/);
    assert.equal(b.upgrades[1].castle,0);
    assert.match(b.recruitError(1,b.roster(1)[4]),/castle/i);
  });
}

test("Bloom's stronger heal reaches the back line without stacking or healing another sage",()=>{
  const b=field(0), a=b.spawn(0,"sage",-7,0), c=b.spawn(0,"sage",-7,.1);
  const ally=b.spawn(0,"bow",-.8,0);
  ally.hp-=60;
  c.hp-=60;
  b.mend(a);
  b.mend(c);
  assert.equal(ally.hp,ally.max-24);
  assert.equal(c.hp,c.max-60);
});

test("Bloom and Gloam volleys catch the edge of a formation without arcing to distant squads",()=>{
  for (const [faction,type] of [[0,"dragon"],[1,"spore"]]) {
    const b=field(faction), caster=b.spawn(0,type,-4,0), target=b.spawn(1,"sword",0,0);
    const edge=b.spawn(1,"pike",0,3.55),far=b.spawn(1,"horse",0,5);
    b.attack(caster,target);
    b.impact(b.shots.shift());
    assert.ok(edge.max-edge.hp>ROSTER[type].damage*.6);
    assert.equal(far.hp,far.max);
  }
});

test("Moon moth keeps pursuers slowed for a second attack cycle",()=>{
  const b=field(1), moth=b.spawn(0,"moth",-5,0), horse=b.spawn(1,"horse",0,0);
  b.attack(moth,horse);
  b.impact(b.shots.shift());
  assert.ok(horse.slow>=ROSTER.moth.period*2);
});

test("Tide's lightning slows two squads and Leviathan's wider surge breaks charges",()=>{
  const b=field(2), jelly=b.spawn(0,"jelly",-4,0), leviathan=b.spawn(0,"leviathan",-3,0);
  const target=b.spawn(1,"horse",0,0), other=b.spawn(1,"horse",0,4);
  b.attack(jelly,target);
  b.impact(b.shots.shift());
  b.impact(b.shots.shift());
  assert.equal(b.shots.length,0);
  assert.ok(other.max-other.hp>ROSTER.jelly.damage*.85);
  assert.ok(target.slow>=1.5 && other.slow>=1.5);
  other.run=5;
  const hp=other.hp;
  b.attack(leviathan,target);
  b.impact(b.shots.shift());
  assert.equal(other.run,0);
  assert.ok(other.slow>=2);
  assert.ok(hp-other.hp>=ROSTER.leviathan.damage*.5);
});

test("Canta's close-range burn and hammer can punish a spread formation",()=>{
  const b=field(3), bird=b.spawn(0,"phoenix",-3,0), titan=b.spawn(0,"smith",-2,0);
  const target=b.spawn(1,"sword",0,0), edge=b.spawn(1,"sword",0,3.55);
  b.attack(bird,target);
  b.impact(b.shots.shift());
  assert.equal(edge.burn,3);
  b.attack(titan,target);
  assert.equal(edge.stun,1);
  assert.ok(edge.hp<edge.max);
  const hp=edge.hp;
  for (const u of b.units) u.stun=5;
  for(let i=0;i<30;i++) b.step(1/30);
  assert.ok(Math.abs(hp-edge.hp-10)<1e-6);
});

test("bots train during Castle II and save a slot as the champion unlock approaches",()=>{
  for(const level of [0,1,2]) {
    const b=new Battle(0,level), side=b.enemy, queue=b.queues[side];
    const provision=()=>b.provision(b.army(side),[],false);
    b.time=160;
    b.spawn(side,"bow",b.keeps[side].x,5);
    b.gold[side]=2000;
    b.upgrades[side].castle=1;
    assert.ok(b.upgrade(side,"castle"));
    provision();
    assert.equal(queue.length,1);
    const elapsed=b.research[side].remaining-1;
    b.time+=elapsed;
    b.train(side,elapsed);
    b.advanceResearch(side,elapsed);
    provision();
    assert.equal(queue.length,0);
    b.advanceResearch(side,1);
    provision();
    assert.equal(queue[0]?.type,b.roster(side).at(-1));
  }
});

for (const level of [0,1,2]) {
  test("difficulty "+level+" earns and deploys both advanced troops for every faction",()=>{
    for (const faction of REALMS.keys()) {
      const b=new Battle(0,level,false,{factions:[(faction+1)%4,faction]});
      // An unopposed, durable target lets the bot reach late game without
      // bypassing its actual income, research, training or command logic.
      b.units=b.army(1);
      b.keeps[0].hp=b.keeps[0].max=100000;
      b.started=true;
      const awaited=new Set(b.roster(1).slice(TYPES.length));
      for (let i=0;i<30*480 && awaited.size;i++) {
        b.step(1/30);
        for (const u of b.units) if (awaited.has(u.type)) {
          assert.ok(b.upgrades[1].castle>=ROSTER[u.type].castle);
          if (u.target || (u.order && !u.order.rally)) awaited.delete(u.type);
        }
        b.events.length=0;
      }
      assert.deepEqual([...awaited],[],"unplayed troops for faction "+faction);
    }
  });
}
