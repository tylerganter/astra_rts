import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,BUFF,KEEP_HP,MAX_SQUADS,POWER_TIERS,ROSTER,UPGRADES,trainingSchedule} from "../src/battle.js";
import {HERO_TYPES,REVIVAL_COST,REVIVAL_TIME} from "../src/heroes.js";
import {CommanderView,frame,startView,applyFrame,validState,perform} from "../src/network.js";

const dt=1/30;
const advance=(b,seconds)=>{for(let i=0;i<Math.round(seconds*30);i++) b.step(dt)};
function prepared(faction=0) {
  const b=new Battle(0,1,true,{factions:[faction,(faction+1)%4]});
  b.gold[0]=9999;
  b.earn(0,POWER_TIERS[0]);
  return b;
}

test("Prepaid research finishes all eight upgrades in 153 seconds for 4,400 gold",()=>{
  // Try a rush straight to lookout as well as a spread of first-tier choices.
  for(const order of [
    ["castle","castle","armor","weapon","arrow","weapon","armor","arrow"],
    ["arrow","armor","weapon","castle","weapon","armor","arrow","castle"]
  ]){
    const b=prepared();
    const castle=b.keeps[0];
    b.hurt(castle,50);
    const start=b.gold[0];
    let seconds=0;
    assert.ok(b.upgrade(0,order[0]));
    for(const [index,kind] of order.entries()) {
      assert.equal(b.research[0].type,kind);
      const duration=UPGRADES[kind].times[b.upgrades[0][kind]];
      assert.ok(Math.abs(b.research[0].remaining-duration)<1e-7);
      if(index+1<order.length) assert.ok(b.upgrade(0,order[index+1]));
      for(const other in UPGRADES) assert.ok(!b.upgrade(0,other));
      advance(b,duration-dt);
      assert.equal(Object.values(b.upgrades[0]).reduce((a,c)=>a+c),index);
      b.step(dt);
      seconds+=duration;
      assert.equal(b.queuedResearch[0],null);
      assert.equal(castle.max,KEEP_HP+b.upgrades[0].castle*BUFF.castle);
      assert.equal(castle.max-castle.hp,50,"fortification cannot heal existing damage");
    }
    assert.equal(b.research[0],null);
    assert.equal(start+seconds*b.income(0)-b.gold[0],4400);
    assert.equal(seconds,153);
    assert.ok(Math.abs(b.time-seconds)<1e-7);
    assert.equal(castle.max,3050);
    for(const kind in UPGRADES) assert.equal(b.upgrades[0][kind],2);
  }
});

test("Five minutes of two-site income buys only the five cheapest upgrades from a zero start",()=>{
  const b=new Battle(0,1,true);
  b.command(b.army(0),null,null,true);
  b.towers[0].side=b.towers[1].side=0;
  assert.equal(b.gold[0],0);
  assert.equal(b.income(0),9);
  // Hold both sites from the first tick and spend everything on the forge.
  const order=["arrow","armor","weapon","castle","arrow","weapon","armor","castle"];
  let bought=0;
  for(let i=0;i<300*30;i++) {
    b.step(dt);
    if(b.upgrade(0,order[bought])) bought++;
  }
  assert.equal(bought,5);
  assert.deepEqual(b.upgrades[0],{arrow:2,armor:1,weapon:1,castle:1});
  assert.equal(b.research[0],null);
  assert.equal(b.queuedResearch[0],null);
  assert.equal(b.gold[0],520);
  for(const kind in UPGRADES) assert.equal(b.upgrade(0,kind),false);
});

test("A first-tier investment is feasible early, and winning never requires a tech tier",()=>{
  const b=new Battle(0,1,true);
  b.started=true;
  advance(b,30);
  assert.equal(b.upgrade(0,"weapon"),false);
  advance(b,30);
  assert.equal(b.upgrade(0,"castle"),false);
  assert.ok(b.upgrade(0,"weapon"));
  assert.equal(b.gold[0],0);
  advance(b,UPGRADES.weapon.times[0]);
  assert.equal(b.upgrades[0].weapon,1);
  assert.equal(b.recruit(0,"briar"),null);
  b.hurt(b.keeps[1],KEEP_HP);
  assert.equal(b.winner,0);
});

for(const [faction,hero] of HERO_TYPES.entries()) {
  test(hero+" summons alongside regular squads and research, with two clocks shared on reconnect",()=>{
    const b=prepared(faction),view=new CommanderView(0),rival=new CommanderView(1);
    const read=()=>{
      const f=JSON.parse(JSON.stringify(frame(b,0,view)));
      assert.ok(validState(f,0));
      assert.deepEqual(frame(b,0,rival).queue,[]);
      return f;
    };
    for(const type of ["bow",hero,"horse","sword"]) assert.ok(b.recruit(0,type));
    const id=b.queues[0][1].id;
    assert.equal(b.recruit(0,hero),null);
    assert.ok(b.upgrade(0,"armor"));
    advance(b,2);
    const local=startView(0,read());
    assert.deepEqual(trainingSchedule(local.queues[0]),[
      {position:1,eta:3},{position:1,eta:34},{position:2,eta:9},{position:3,eta:12}
    ]);
    advance(b,4);
    applyFrame(local,read());
    assert.deepEqual(local.queues[0].map(q=>q.type),[hero,"horse","sword"]);
    assert.equal(perform(b,0,{kind:"cancel",index:1,id},view),false);
    assert.equal(b.army(0).at(-1).type,"bow");
    advance(b,UPGRADES.armor.times[0]-b.time);
    applyFrame(local,read());
    assert.equal(local.upgrades[0].armor,1);
    assert.deepEqual(local.queues[0].map(q=>q.type),[hero,"sword"]);
    advance(b,local.queues[0].at(-1).remaining);
    assert.deepEqual(b.army(0).map(u=>u.type),["sword","bow","horse","sword"]);
    advance(b,ROSTER[hero].build-b.time-dt);
    assert.ok(!b.army(0).some(u=>u.type===hero));
    b.step(dt);
    assert.equal(b.army(0).at(-1).type,hero);
    assert.equal(b.queues[0].length,0);
  });
  test(hero+" revival can be cancelled without losing XP, progress or the next squad",()=>{
    const b=prepared(faction);
    b.heroes[0].xp=270;
    b.heroes[0].fallen=true;
    assert.equal(b.buildTime(0,hero),REVIVAL_TIME);
    const first=b.recruit(0,hero);
    for(let i=2;i<MAX_SQUADS;i++) assert.ok(b.recruit(0,"horse"));
    assert.equal(b.recruit(0,"sword"),null);
    b.train(0,2);
    const gold=b.gold[0];
    assert.ok(b.cancelTraining(0,0,first.id));
    assert.equal(b.gold[0]-gold,REVIVAL_COST);
    assert.equal(b.queues[0][0].remaining,4);
    assert.ok(b.recruit(0,hero));
    b.train(0,REVIVAL_TIME-dt);
    assert.ok(b.heroes[0].fallen);
    b.train(0,dt);
    assert.equal(b.heroes[0].fallen,false);
    assert.equal(b.army(0).find(u=>u.type===hero).level,3);
    assert.equal(b.army(0).filter(u=>u.type==="horse").length,5);
  });
}

test("Equal-time deployments keep purchase order with large and small simulation steps",()=>{
  for(const first of [true,false]) {
    const b=prepared();
    const orders=Array(6).fill("horse");
    orders.splice(first?0:orders.length,0,"briar");
    for(const type of orders) assert.ok(b.recruit(0,type));
    const split=prepared();
    for(const type of orders) assert.ok(split.recruit(0,type));
    b.train(0,ROSTER.briar.build);
    for(let i=0;i<30*ROSTER.briar.build;i++) split.train(0,dt);
    const expected=first?["briar","horse"]:["horse","briar"];
    assert.deepEqual(b.army(0).slice(-2).map(u=>u.type),expected);
    assert.deepEqual(b.army(0),split.army(0));
  }
});
