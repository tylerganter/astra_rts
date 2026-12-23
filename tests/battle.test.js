import test from "node:test";
import {clearings} from "../src/maps.js";
import assert from "node:assert/strict";
import {
  Battle, DRAW, POWER_TIERS, TYPES, ROSTER, MAX_SQUADS, MAGIC, KEEP_X, EDGE, LANES, distance, groundPoint,
  REALMS, UPGRADES, TOWER, BUFF, KEEP_HP, rosterFor, KEEP_VOLLEY
} from "../src/battle.js";

const dt=1/30;
function advance(b,seconds,check) {
  for (let n=0;n<Math.round(seconds/dt) && b.winner===null;n++) {
    b.step(dt);
    check?.(b);
  }
}
function field() {
  const b=new Battle(0,1,true);
  b.units=[];
  return b;
}
// Isolate combat tests from the rest of the battle clock.
function equip(b,side,kind,levels=1) {
  for(let i=0;i<levels;i++) {
    b.gold[side]+=b.upgradeCost(side,kind);
    assert.ok(b.upgrade(side,kind));
    b.advanceResearch(side,b.research[side].duration);
  }
}
function duel(first,second,spacing=10) {
  const b=field();
  b.factions=[1,1]; // Compare the same passive on both seats.
  const a=b.spawn(0,first,-spacing/2,0), c=b.spawn(1,second,spacing/2,0);
  b.command([a],null,c);
  b.command([c],null,a);
  advance(b,22);
  return {a,c,events:b.events.map(e=>e.kind)};
}

test("no income, enemy action, or combat before the first player order",()=>{
  const b=new Battle();
  const initial=JSON.stringify(b);
  advance(b,120);
  assert.equal(JSON.stringify(b),initial);
});

test("both factions start with one sword squad near the castle and can train all four core types",()=>{
  const b=new Battle(1,2,true);
  for (const side of [0,1]) {
    assert.deepEqual(b.army(side).map(u=>u.type),["sword"]);
    assert.equal(b.army(side)[0].x,side===0?-14:14);
    assert.equal(b.army(side)[0].z,side===0?-.2:.2);
    assert.deepEqual(b.queues[side],[]);
    assert.deepEqual(rosterFor(side).slice(0,4),TYPES);
    assert.deepEqual(rosterFor(side).slice(4),side===0 ? ["sage","dragon"] : ["spore","moth"]);
    assert.equal(rosterFor(side).length,6);
    for(const wrong of [...rosterFor(1-side).slice(4),"missing"]) {
      assert.ok(b.recruitError(side,wrong));
      assert.equal(b.recruit(side,wrong),null);
    }
    b.gold[side]=0;
    assert.equal(b.recruit(side,"sword"),null);
    b.gold[side]=1500;
    equip(b,side,"castle",2);
    for (const type of [...rosterFor(side),"pike","bow","horse"]) {
      const before=b.gold[side], item=b.recruit(side,type);
      assert.deepEqual(item,{id:b.queues[side].length,type,remaining:b.buildTime(side,type)});
      assert.equal(b.gold[side],before-ROSTER[type].cost);
    }
    assert.equal(b.army(side).length,1);
    assert.equal(b.queues[side].length,MAX_SQUADS-1);
    assert.match(b.recruitError(side,"pike"),/slots/);
    const gold=b.gold[side];
    assert.equal(b.recruit(side,"pike"),null);
    assert.equal(b.gold[side],gold);
  }
  advance(b,54);
  for (const side of [0,1]) {
    assert.equal(b.army(side).length,MAX_SQUADS);
    assert.equal(b.queues[side].length,0);
    assert.equal(b.recruit(side,"pike"),null);
    b.hurt(b.army(side)[0],999);
    assert.ok(b.recruit(side,"pike"));
  }
});

test("training uses each side's own FIFO and only the front recruit counts down",()=>{
  const b=field();
  b.gold[0]=220;
  for(const [faction,signature] of [[7,10],[7,8],[6.5,9],[6.5,12]].entries()) {
    const list=rosterFor(faction);
    assert.deepEqual(list.map(id=>ROSTER[id].build),[3,4,6,5,...signature]);
  }
  const sword=b.recruit(0,"sword"),horse=b.recruit(0,"horse");
  b.gold[1]=ROSTER.pike.cost;
  assert.ok(b.recruit(1,"pike"));
  assert.ok(b.started);
  assert.deepEqual(b.recruited,[0,0]);
  assert.equal(b.events.length,0);
  advance(b,3-dt);
  assert.equal(b.units.length,0);
  assert.ok(Math.abs(sword.remaining-dt)<1e-7);
  assert.equal(horse.remaining,6);
  b.step(dt);
  assert.deepEqual(b.units.map(u=>u.type),["sword"]);
  assert.deepEqual(b.queues[0],[horse]);
  assert.deepEqual(b.recruited,[1,0]);
  assert.equal(b.events.filter(e=>e.kind==="spawn").length,1);
  advance(b,1);
  assert.deepEqual(b.army(1).map(u=>u.type),["pike"]);
  assert.ok(Math.abs(horse.remaining-5)<1e-7);
  advance(b,5);
  assert.deepEqual(b.army(0).map(u=>u.type),["sword","horse"]);
  assert.deepEqual(b.queues,[[],[]]);
  assert.deepEqual(b.recruited,[2,1]);
});

test("training carries fractional time forward and ends with the battle",()=>{
  const b=field();
  b.gold[0]=270;
  for(const type of ["sword","pike","bow"]) b.recruit(0,type);
  b.step(7.25);
  assert.deepEqual(b.army(0).map(u=>u.type),["sword","pike"]);
  assert.deepEqual(b.queues[0],[{id:3,type:"bow",remaining:4.75}]);
  b.hurt(b.keeps[0],5000);
  b.step(10);
  assert.equal(b.queues[0][0].remaining,4.75);
  assert.equal(b.army(0).length,2);
});

test("canceling a queued or partly trained squad refunds its full cost and preserves all other timers",()=>{
  for(const side of [0,1]) {
    const b=field();
    b.gold[side]=1000;
    const first=b.recruit(side,"pike"),middle=b.recruit(side,"horse"),last=b.recruit(side,"pike");
    assert.deepEqual([first.id,middle.id,last.id],[1,2,3]);
    advance(b,2);
    const before=b.gold[side],remaining=first.remaining;
    assert.ok(Math.abs(remaining-2)<1e-7);
    assert.ok(b.cancelTraining(side,1,middle.id));
    assert.equal(b.gold[side],before+ROSTER.horse.cost);
    assert.deepEqual(b.queues[side],[first,last]);
    assert.equal(first.remaining,remaining);
    assert.equal(last.remaining,ROSTER.pike.build);
    assert.equal(b.cancelTraining(side,1,middle.id),false);
    assert.equal(b.cancelTraining(side,2,last.id),false);
    assert.ok(b.cancelTraining(side,0,first.id));
    assert.equal(b.gold[side],before+ROSTER.horse.cost+ROSTER.pike.cost);
    assert.equal(last.remaining,ROSTER.pike.build);
    assert.equal(b.recruit(side,"pike").id,4);
    advance(b,4-dt);
    assert.equal(b.army(side).length,0);
    b.step(dt);
    assert.equal(b.army(side).length,1);
    assert.equal(b.queues[side][0].id,4);
    assert.equal(b.cancelTraining(side,0,last.id),false,"a stale cancel cannot remove an identical successor");
    assert.equal(b.queues[side][0].remaining,ROSTER.pike.build);
  }
});

test("training IDs are independent and neither canceled nor deployed IDs are reused",()=>{
  const b=field();
  b.gold.fill(2*ROSTER.sword.cost);
  const first=b.recruit(0,"sword");
  assert.equal(first.id,1);
  assert.ok(b.cancelTraining(0,0,first.id));
  const second=b.recruit(0,"sword");
  assert.equal(second.id,2);
  advance(b,3);
  const third=b.recruit(0,"sword"),other=b.recruit(1,"sword");
  assert.equal(third.id,3);
  assert.equal(other.id,1);
  const initial=JSON.stringify(b);
  for(const args of [[0,0,2],[1,0,third.id],[0,1,third.id],[0,"0",third.id],
      ["0",0,third.id],[2,0,third.id],[0,-1,third.id],[0,.5,third.id],[0,0,"3"],
      [0,0],[0,0,0],[0,0,NaN],[0,0,Infinity]]) assert.equal(b.cancelTraining(...args),false);
  assert.equal(JSON.stringify(b),initial);
  assert.ok(b.cancelTraining(0,0,third.id));
  assert.deepEqual(b.queues[1],[other]);
  b.hurt(b.keeps[0],5000);
  assert.equal(b.cancelTraining(1,0,other.id),false);
});

test("canceling even a flying beast immediately frees its slot and returns all gold",()=>{
  const b=field();
  equip(b,0,"castle",2);
  b.gold[0]=9999;
  const flying=b.recruit(0,"dragon");
  advance(b,5);
  const before=b.gold[0];
  assert.match(b.recruitError(0,"dragon"),/training/);
  assert.ok(b.cancelTraining(0,0,flying.id));
  assert.equal(b.gold[0],before+ROSTER.dragon.cost);
  advance(b,2);
  assert.equal(b.gold[0],before+ROSTER.dragon.cost);
  const again=b.recruit(0,"dragon");
  for(let i=1;i<MAX_SQUADS;i++) assert.ok(b.recruit(0,"pike"));
  assert.match(b.recruitError(0,"horse"),/slots/);
  assert.ok(b.cancelTraining(0,0,again.id));
  assert.ok(b.recruit(0,"horse"));
});

test("rally points are optional, side-specific, snapped to ground and never start combat",()=>{
  const b=new Battle(),initial=JSON.stringify(b.units);
  assert.deepEqual(b.rallies,[null,null]);
  const point={x:.4,z:3.2};
  assert.ok(b.setRally(0,point));
  assert.deepEqual(b.rallies,[groundPoint(point.x,point.z),null]);
  point.x=18;
  assert.equal(b.rallies[0].x,.4);
  assert.ok(b.setRally(1,{x:40,z:-90}));
  assert.deepEqual(b.rallies[1],{x:25.3,z:-15});
  assert.ok(b.setRally(1,{x:KEEP_X,z:0}));
  assert.ok(distance(b.rallies[1],b.keeps[1])>=3.64);
  const saved=JSON.stringify(b.rallies);
  for(const invalid of [undefined,0,false,"",[],[1,2],{}, {x:1},{x:"1",z:1},
      {x:1,z:NaN},{x:Infinity,z:0},{x:0,z:-Infinity}]) assert.equal(b.setRally(0,invalid),false);
  for(const side of [-1,2,null,undefined,"0",NaN]) assert.equal(b.setRally(side,null),false);
  assert.equal(JSON.stringify(b.rallies),saved);
  assert.ok(b.setRally(0,null));
  assert.equal(b.rallies[0],null);
  assert.ok(b.rallies[1]);
  advance(b,10);
  assert.equal(b.time,0);
  assert.equal(b.started,false);
  assert.deepEqual(b.events,[]);
  assert.equal(JSON.stringify(b.units),initial);
  b.hurt(b.keeps[0],5000);
  assert.equal(b.setRally(1,null),false);
});

test("new deployments use the latest rally while existing troops keep their orders",()=>{
  const b=field(),first={x:0,z:LANES[0]},second={x:0,z:LANES[2]};
  b.gold[0]=500;
  for(let i=0;i<3;i++) b.recruit(0,"sword");
  assert.ok(b.setRally(0,first));
  advance(b,3);
  const lead=b.army(0)[0];
  assert.deepEqual(lead.order,{...first,rally:true});
  assert.ok(b.setRally(0,second));
  advance(b,3);
  const follow=b.army(0)[1];
  assert.deepEqual(lead.order,{...first,rally:true});
  assert.deepEqual(follow.order,{...second,rally:true});
  assert.ok(b.setRally(0,null));
  advance(b,3);
  assert.ok(b.army(0)[2].order.x<-13,"clearing restores the original castle muster");
  assert.equal(follow.order.z,second.z);
  advance(b,15);
  assert.ok(distance(lead,first)<.5);
  assert.ok(distance(follow,second)<.5);
  assert.ok(b.towers.slice(0,2).every(s=>s.side===0));
});

test("rallying archers fire at threats on the way, resume marching and accept manual orders",()=>{
  for(const side of [0,1]) {
    const b=field(),sign=side?1:-1;
    const point={x:-sign*6,z:0},foe=b.spawn(1-side,"sword",0,0);
    b.command([foe],null,null,true);
    b.setRally(side,point);
    b.gold[side]=ROSTER.bow.cost;
    assert.ok(b.recruit(side,"bow"));
    advance(b,10);
    const squad=b.army(side)[0];
    assert.ok(foe.hp<foe.max && foe.hp>0);
    assert.equal(squad.target,foe);
    assert.deepEqual(squad.order,{...point,rally:true});
    const stopped=squad.x;
    b.hurt(foe,foe.hp);
    advance(b,1);
    assert.ok(Math.abs(squad.x-stopped)>1.5);
    b.command([squad],{x:sign*10,z:5});
    assert.ok(!squad.order.rally);
    advance(b,9);
    assert.ok(distance(squad,{x:sign*10,z:5})<.5);
    assert.deepEqual(b.rallies[side],point);
  }
});

test("rally slots and tied formation ranks rotate with the army on either bank",()=>{
  for (const point of [{x:-5.4,z:0},{x:0,z:0},{x:3.4,z:11.6},{x:-12,z:-7}]) {
    const b=field();
    for (const side of [0,1]) {
      const sign=side?-1:1;
      b.setRally(side,{x:sign*point.x,z:sign*point.z});
      for(let i=0;i<MAX_SQUADS;i++) b.deploy(side,TYPES[i%TYPES.length]);
    }
    const assertMirrored=()=>{
      const a=b.army(0),c=b.army(1);
      for (let i=0;i<a.length;i++) {
        const dx=a[i].order.x+c[i].order.x, dz=a[i].order.z+c[i].order.z;
        assert.ok(Math.hypot(dx,dz)<1e-6,`slot ${i} at ${point.x},${point.z} differs by ${dx},${dz}`);
      }
    };
    assertMirrored();
    for(const u of b.units) u.z=0;
    b.command(b.army(0),point);
    b.command(b.army(1),{x:-point.x,z:-point.z});
    assertMirrored();
  }
});

test("a full queue rallies in two files along any bridge without blocking later squads",()=>{
  for(const side of [0,1]) for(const z of LANES) {
    const b=field(),point={x:0,z};
    b.setRally(side,point);
    b.gold[side]=2000;
    for(let i=0;i<MAX_SQUADS;i++) assert.ok(b.recruit(side,TYPES[i%TYPES.length]));
    advance(b,65);
    const army=b.army(side);
    assert.equal(army.length,MAX_SQUADS);
    assert.ok(army.every(u=>!u.order && Math.abs(u.z-z)<1.5 && Math.abs(u.x)<6.3));
    for(const a of army) for(const c of army) if(a!==c) assert.ok(distance(a,c)>1.5);
    const exit={x:side?-8:8,z};
    b.command(army,exit);
    advance(b,20);
    assert.ok(army.every(u=>!u.order && Math.sign(u.x)===Math.sign(exit.x)));
  }
});

test("an off-center bridge rally keeps slow reinforcements clear of the opposing bank",()=>{
  for(const side of [0,1]) for(const lane of LANES) for(const rank of [1,2]) for(const x of [1.76,-1.76]) {
    const b=field(),sign=side?-1:1;
    b.factions[side]=0; // Mirror the same mix of fast cavalry and slow sages.
    equip(b,side,"castle",rank);
    b.gold[side]=2000;
    const point={x:sign*x,z:lane-sign*.38};
    assert.ok(b.setRally(side,point));
    for(const type of ["sword","horse","sage","bow","pike","horse","bow","horse","sage","sage"]) {
      assert.ok(b.recruit(side,type));
    }
    advance(b,3);
    assert.deepEqual(b.army(side)[0].order,{...point,rally:true});
    advance(b,69);
    const army=b.army(side);
    assert.equal(army.length,MAX_SQUADS);
    assert.ok(b.units.every(u=>!u.order && Math.abs(u.x)<6.3 && Math.abs(u.z-lane)<1.5),
      `side ${side}, marker ${point.x},${point.z}, castle ${rank}`);
    for(const a of army) for(const c of army) if(a!==c) assert.ok(distance(a,c)>1.5);
    b.command(army,{x:sign*9,z:lane});
    advance(b,20);
    assert.ok(army.every(u=>!u.order && Math.sign(u.x)===sign));
  }
});

test("swords are the cheapest scouts and the weakest melee troops outside their counter",()=>{
  const s=ROSTER.sword;
  for (const spec of Object.values(ROSTER)) if (spec!==s) assert.ok(s.cost<spec.cost);
  for (const spec of [ROSTER.pike, ROSTER.horse]) {
    assert.ok(s.hp<spec.hp);
    assert.ok(s.damage/s.period<spec.damage/spec.period);
  }
  // An archer line has time to stop a lone squad from range. Swords still
  // punish archers caught without a screen in the melee test below.
  assert.equal(duel("bow","sword",10).c.hp,0);
  assert.equal(duel("sword","bow",10).a.hp,0);
});

test("swords beat pikes, pikes impale horses, cavalry trample swords from either side",()=>{
  for (const [type,victim,effect] of [
    ["sword","pike"],["pike","horse","impale"],["horse","sword","trample"]
  ]) {
    const left=duel(type,victim),right=duel(victim,type);
    assert.equal(left.c.hp,0);
    assert.equal(right.a.hp,0);
    assert.ok(left.a.hp>0);
    assert.equal(left.a.hp,right.c.hp);
    if (effect) {
      assert.ok(left.events.includes(effect));
      assert.ok(right.events.includes(effect));
      assert.ok(!duel(type,victim,2.35).events.includes(effect),"the charge needs a running start");
    }
  }
});

test("equal duels resolve simultaneously with no first-faction melee advantage",()=>{
  for (const type of TYPES) {
    const {a,c}=duel(type,type);
    assert.equal(a.hp,0);
    assert.equal(c.hp,0);
  }
});

test("archers fire a delayed volley from safety and lose when caught in melee",()=>{
  const b=field(), archer=b.spawn(0,"bow",-4,0), sword=b.spawn(1,"sword",4,0);
  b.command([sword],null,null,true);
  advance(b,.1);
  assert.equal(b.shots[0].kind,"arrows");
  assert.equal(sword.hp,sword.max);
  advance(b,1);
  assert.ok(sword.hp<sword.max);
  assert.equal(archer.hp,archer.max);
  assert.equal(sword.x,4);
  for (const type of ["pike","sword","horse"]) assert.equal(duel("bow",type,2.4).a.hp,0);
});

test("a ground order lets an archer disengage and retreat to its keep for healing",()=>{
  const b=field(), archer=b.spawn(0,"bow",-3,0), sword=b.spawn(1,"sword",-.7,0);
  b.command([sword],null,null,true);
  advance(b,.2);
  assert.ok(archer.hp<archer.max);
  b.command([archer],{x:-17,z:0});
  advance(b,11);
  assert.equal(archer.order,null);
  assert.ok(archer.x<-16.5);
  assert.equal(archer.hp,archer.max);
});

test("formations can enter all three bridges, stop, and continue to the far bank",()=>{
  for (const lane of LANES) {
    const b=field();
    for(let i=0;i<6;i++) b.spawn(0,"sword",-17+(i%2)*3.2,lane+3.1*(Math.floor(i/2)-1));
    b.command(b.units,{x:0,z:lane});
    const onLand=({units})=>{
      for (const u of units) if (Math.abs(u.x)<EDGE) {
        assert.ok(Math.abs(u.z-lane)<=(lane===0?1.28:.93)+1e-6);
      }
    };
    advance(b,17,onLand);
    assert.ok(b.units.every(u=>!u.order && Math.abs(u.x)<EDGE));
    b.command(b.units,{x:9,z:lane});
    advance(b,17,onLand);
    assert.ok(b.units.every(u=>!u.order && u.x>EDGE));
  }
});

test("a full mixed army can seize either tower and continue to the far bank",()=>{
  for (const side of [0,1]) for (const towerIndex of [0,1]) {
    const b=new Battle(side,1,true), tower=b.towers[towerIndex];
    b.units=b.army(side);
    b.keeps[1-side].cooldown=180;
    b.gold[side]=1800;
    equip(b,side,"castle",2);
    for (const type of [...rosterFor(side),"pike","horse","bow"]) assert.ok(b.recruit(side,type));
    advance(b,60);
    assert.equal(b.units.length,MAX_SQUADS);
    advance(b,5);
    b.command(b.units,tower);
    advance(b,23);
    assert.equal(tower.side,side);
    assert.ok(b.units.every(u=>!u.order && Math.abs(u.x)<5.5 && Math.abs(u.z-tower.z)<2));
    const sign=side===0?1:-1;
    b.command(b.units,{x:sign*10,z:tower.z});
    advance(b,23);
    assert.ok(b.units.every(u=>!u.order && sign*u.x>EDGE));
  }
});

test("a shifted archer rank leaves room for the last squads on a narrow bridge",()=>{
  for (const x of [13.6,14.32,15.8]) {
    const b=field(),tower=b.towers[1];
    b.spawn(0,"sword",-7.8,-.2);
    b.spawn(0,"pike",-12.1,-6.1);
    b.spawn(0,"horse",-11.7,6.4);
    b.spawn(0,"bow",-x,.5);
    for(const type of rosterFor(0)) b.deploy(0,type);
    b.started=true;
    advance(b,5);
    b.command(b.units,tower);
    assert.ok(b.units.every(u=>Math.abs(u.order.x)<EDGE),"all ten assigned slots are on the bridge");
    advance(b,23);
    assert.equal(tower.side,0);
    assert.ok(b.units.every(u=>!u.order && Math.abs(u.x)<5.5 && Math.abs(u.z-tower.z)<2));
  }
});

test("oncoming allied squads pass each other and a held guard on a narrow bridge",()=>{
  const b=field(), z=LANES[0];
  const a=b.spawn(0,"sword",-8,z), c=b.spawn(0,"sword",8,z);
  b.command([a],{x:8,z});
  b.command([c],{x:-8,z});
  advance(b,15);
  assert.ok(a.x>7 && c.x<-7);
  const guard=b.spawn(0,"pike",0,z);
  b.command([guard],null,null,true);
  b.command([a],{x:-12,z});
  advance(b,16);
  assert.equal(guard.x,0);
  assert.equal(guard.z,z);
  assert.ok(a.x<-10);
  const foe=b.spawn(1,"pike",8,z);
  b.command([foe],null,null,true);
  b.command([a],null,foe);
  advance(b,15);
  assert.equal(foe.hp,0,"the guard also allows an attacking squad to pass");
});

test("opposing ground orders break through a blocking enemy before continuing",()=>{
  const b=field(), a=b.spawn(0,"sword",-8,0), c=b.spawn(1,"pike",8,0);
  b.command([a],{x:8,z:0});
  b.command([c],{x:-8,z:0});
  advance(b,18);
  assert.equal(c.hp,0);
  assert.ok(a.hp>0 && a.x>7);
  assert.equal(a.order,null);
});

test("squads can path behind their keep and back to another crossing",()=>{
  const b=field(), squad=b.spawn(0,"horse",-17.95,0);
  for (const goal of [{x:-25.3,z:0},{x:0,z:11.6},{x:0,z:-11.6},{x:0,z:0}]) {
    b.command([squad],goal);
    advance(b,16,()=>{
      assert.ok(distance(squad,b.keeps[0])>=3.649);
    });
    assert.ok(distance(squad,goal)<.4);
    assert.equal(squad.order,null);
  }
  assert.deepEqual(groundPoint(0,0),{x:0,z:0});
  assert.ok(groundPoint(-KEEP_X,0).x>-KEEP_X);
});

test("contested watchtowers stop converting until a single faction remains",()=>{
  const b=field(), s=b.towers[0];
  const a=b.spawn(0,"sword",-1.4,s.z), c=b.spawn(1,"sword",1.4,s.z);
  b.command([a],null,null,true);
  b.command([c],null,null,true);
  advance(b,4);
  assert.equal(s.side,null);
  assert.equal(s.progress,0);
  assert.equal(s.contested,true);
  b.command([c],{x:6.8,z:s.z}); // Clear the flag without claiming the forest beyond it.
  advance(b,6);
  assert.equal(s.side,0);
  assert.equal(b.income(0),7.5);
  b.command([a],{x:-10,z:s.z});
  b.command([c],s);
  advance(b,11);
  assert.equal(s.side,1);
  assert.equal(b.income(0),6);
  assert.equal(b.income(1),7.5);
  assert.ok(b.events.some(e=>e.kind==="lost" && e.side===0));
});

test("a neutral bridge needs three seconds, yields 1.5 gold per second and grants local sight",()=>{
  for(const side of [0,1]) {
    const b=field(),site=b.towers[side];
    assert.equal(b.towers,b.shrines);
    assert.equal(b.buildTower(side,side),false);
    assert.equal(b.started,false);
    const scout=b.spawn(side,"sword",0,site.z);
    b.command([scout],null,null,true);
    advance(b,3-dt);
    assert.equal(site.side,null);
    assert.ok(Math.abs(site.progress)>.98 && Math.abs(site.progress)<1);
    b.step(dt);
    assert.equal(site.side,side);
    assert.equal(site.progress,side?-1:1);
    assert.equal(site.built,false);
    assert.equal(site.remaining,0);
    assert.equal(b.income(side),7.5);
    assert.equal(b.events.filter(e=>e.kind==="capture" && e.side===side).length,1);
    b.hurt(scout,scout.hp);
    const at=x=>({x:side?-x:x,z:site.z});
    assert.ok(b.visible(side,at(9.5)));
    assert.ok(!b.visible(side,at(9.51)));
    assert.equal(b.buildTower(1-side,side),false);
    for(const bad of [-1,2,null,"0",NaN]) assert.equal(b.buildTower(side,bad),false);
    b.gold[side]=119;
    assert.equal(b.buildTower(side,side),false);
    assert.equal(b.gold[side],119);
    advance(b,1);
    assert.equal(b.gold[side],126.5);
    assert.equal(b.buildTower(side,side),true);
    assert.equal(b.gold[side],6.5);
    assert.equal(site.remaining,8);
    b.gold[side]=500;
    assert.equal(b.buildTower(side,side),false);
    assert.equal(b.gold[side],500);
    advance(b,8-dt);
    assert.equal(site.built,false);
    assert.equal(b.visible(side,at(9.51)),false,"construction alone does not grant tower sight");
    assert.equal(b.visible(side,at(14)),false);
    b.step(dt);
    assert.equal(site.built,true);
    assert.equal(site.remaining,0);
    assert.equal(b.income(side),7.5);
    assert.equal(b.visible(side,at(14)),true);
    assert.equal(b.visible(side,at(14.01)),false);
    assert.equal(b.buildTower(side,side),false);
    assert.deepEqual(b.events.filter(e=>["build","built"].includes(e.kind)).map(e=>[e.kind,e.side]),
      [["build",side],["built",side]]);
  }
});

test("a threatened site blocks construction, pauses a paid project and cancels it when lost",()=>{
  const b=field(), s=b.towers[0],owner=b.spawn(0,"sword",-1.4,s.z);
  b.command([owner],null,null,true);
  advance(b,3);
  function contest() {
    const foe=b.spawn(1,"sword",1.4,s.z);
    // This check exercises the building clock. Isolate damage until the breach.
    foe.cooldown=owner.cooldown=30;
    b.command([foe],null,null,true);
    advance(b,1);
    assert.ok(s.contested);
    return foe;
  }
  const guard=contest();
  b.gold[0]=TOWER.cost;
  assert.equal(b.buildTower(0,0),false);
  b.hurt(guard,guard.hp);
  b.step(dt);
  assert.ok(b.buildTower(0,0));
  advance(b,2);
  const remaining=s.remaining;
  const raider=contest();
  advance(b,10);
  assert.equal(s.remaining,remaining);
  assert.equal(s.built,false);
  b.hurt(raider,raider.hp);
  advance(b,1);
  assert.ok(Math.abs(s.remaining-5)<1e-7);
  contest();
  b.hurt(owner,owner.hp);
  advance(b,3);
  assert.equal(s.side,0);
  b.hurt(s,s.hp);
  assert.equal(s.side,null);
  assert.equal(s.built,false);
  assert.equal(s.remaining,0);
  advance(b,3);
  assert.equal(s.side,1);
  assert.ok(!b.events.some(e=>e.kind==="built"));
  assert.ok(b.buildTower(1,0));
});

test("each bridge can build independently while troops train and equipment upgrades",()=>{
  const b=field();
  for(const s of b.towers.slice(0,2)) b.command([b.spawn(0,"pike",0,s.z)],null,null,true);
  advance(b,3);
  equip(b,0,"castle");
  b.gold[0]=2*TOWER.cost+ROSTER.sage.cost+UPGRADES.armor.costs[0];
  assert.ok(b.recruit(0,"sage"));
  assert.ok(b.upgrade(0,"armor"));
  assert.ok(b.buildTower(0,0));
  assert.ok(b.buildTower(0,1));
  assert.equal(b.gold[0],0);
  advance(b,7);
  assert.equal(b.army(0).at(-1).type,"sage");
  assert.equal(b.upgrades[0].armor,0);
  assert.ok(b.towers.slice(0,2).every(t=>Math.abs(t.remaining-1)<1e-7));
  advance(b,1);
  assert.ok(b.towers.slice(0,2).every(t=>t.built));
  assert.equal(b.income(0),9);
  advance(b,UPGRADES.armor.times[0]-TOWER.build);
  assert.equal(b.upgrades[0].armor,1);
});

test("built towers strike nearby foes every 1.8s, including fliers, and never allies",()=>{
  const b=field(),s=b.towers[1],ally=b.spawn(0,"pike",0,s.z);
  b.gold[0]=TOWER.cost;
  b.command([ally],null,null,true);
  advance(b,3);
  assert.ok(b.buildTower(0,1));
  advance(b,8);
  assert.ok(TOWER.range>=7.5 && TOWER.range<ROSTER.bow.reach);
  assert.ok(TOWER.damage>=18);
  const foe=b.spawn(1,"moth",TOWER.range+.01,s.z);
  b.command([foe],null,null,true);
  foe.cooldown=30;
  advance(b,2);
  assert.equal(b.shots.length,0);
  foe.x=TOWER.range;
  b.step(dt);
  const shot=b.shots[0];
  assert.equal(shot.kind,"tower");
  assert.equal(shot.side,0);
  assert.equal(shot.to,foe);
  assert.equal(shot.damage,TOWER.damage);
  assert.equal(foe.hp,foe.max);
  advance(b,1.8-dt);
  assert.equal(foe.hp,foe.max-TOWER.damage);
  assert.equal(b.shots.length,0);
  b.step(dt);
  assert.equal(b.shots[0].kind,"tower");
  advance(b,1);
  assert.equal(foe.hp,foe.max-2*TOWER.damage);
  assert.equal(ally.hp,ally.max);
});

test("each uncontested site adds 1.5 gold, with no subsidies for waiting",()=>{
  const b=field();
  assert.deepEqual(b.towers.map(s=>s.side),Array(6).fill(null));
  for(const side of [0,1]) {
    assert.equal(b.income(side),6);
    assert.equal(b.buildTower(side,side+2),false);
  }
  b.towers[0].side=1;
  for (const time of [0,44.99,45,90,135,600]) {
    b.time=time;
    assert.equal(b.income(0),6);
    assert.equal(b.income(1),7.5);
  }
  b.towers[0].contested=true;
  assert.equal(b.income(1),6);
});

test("duels disable the bot and track earned powers, targets and healing per commander",()=>{
  const b=field(), a=b.spawn(0,"sword",-1.5,0), c=b.spawn(1,"sword",1.5,0);
  b.command([a],null,null,true);
  b.command([c],null,null,true);
  for (const side of [0,1]) {
    assert.equal(b.cast("meteor",a,side),false);
    b.earn(side,POWER_TIERS[1]);
    assert.ok(b.learn(side,side?"mirage":"heal"));
    assert.ok(b.learn(side,"meteor"));
  }
  assert.ok(b.cast("meteor",a,1));
  assert.equal(b.cast("meteor",a,1),false);
  assert.equal(b.cooldowns.meteor,0);
  advance(b,MAGIC.meteor.duration-dt);
  assert.equal(a.hp,a.max);
  advance(b,2*dt);
  assert.ok(a.hp<a.max);
  assert.equal(c.hp,c.max);
  assert.equal(b.cast("heal",a,1),false);
  const wounded=a.hp;
  assert.ok(b.cast("heal",a,0));
  assert.equal(a.hp,wounded+MAGIC.heal.healing);
  assert.ok(b.cast("meteor",c,0));
  assert.equal(b.cooldowns.meteor,MAGIC.meteor.cd);
  advance(b,3);
  assert.ok(c.hp<c.max);
  assert.ok(a.hp>wounded && a.hp<a.max);
  advance(b,84);
  assert.deepEqual(b.recruited,[0,0]);
  assert.ok(b.cooldownsBySide.every(cds=>Object.values(cds).every(cd=>cd===0)));
});

test("the bot counters visible cavalry but cannot see horses hidden in fog",()=>{
  for (const visible of [true,false]) {
    const b=new Battle(1,2);
    const horses=[-3,0,3].map(z=>b.spawn(1,"horse",visible?-5:16,z));
    b.gold[0]=ROSTER.bow.cost;
    b.command(horses,null,null,true);
    b.step(dt);
    assert.equal(b.queues[0][0].type,visible?"pike":"bow");
    advance(b,7);
    assert.equal(b.army(0).filter(u=>u.type==="pike").length,visible ? 1 : 0);
    b.command(b.army(1),{x:-5,z:0});
    advance(b,18);
    assert.equal(b.events.some(e=>e.kind==="incoming" && e.side===0),false);
    assert.ok(b.points[0]<POWER_TIERS[1]);
  }
});

test("bots fund their own defenders and repel an opening attack before their first raid",()=>{
  for (const level of [0,1,2]) {
    const b=new Battle(0,level), sword=b.army(0)[0];
    b.command([sword],null,b.keeps[1]);
    advance(b,10);
    assert.deepEqual(b.queues[1],[]);
    assert.deepEqual(b.army(1).map(u=>u.type),["sword"]);
    const defender=level===2?"bow":"pike";
    while(!b.queues[1].length && b.time<18) b.step(dt);
    assert.equal(b.queues[1][0].type,defender);
    assert.equal(b.army(1).length,1);
    assert.ok(b.gold[1]>=0 && b.gold[1]<b.income(1),"bot pays for its first recruit as soon as it can");
    advance(b,ROSTER[defender].build-dt);
    assert.deepEqual(b.army(1).map(u=>u.type),["sword",defender]);
    advance(b,7);
    assert.equal(b.wave,0);
    assert.equal(sword.hp,0);
    assert.ok(b.keeps[1].hp>KEEP_HP*.9);
  }
});

test("unopposed bot pressure increases with difficulty and defeats a passive keep on both layouts",()=>{
  for (const side of [0,1]) {
    const hits=[0,0,0];
    for (const layout of [0,1]) {
      const hp=[0,1,2].map(level=>{
        const b=new Battle(side,level,false,{layout});
        b.started=true;
        let firstHit;
        advance(b,90,()=>{if(b.keeps[side].hp<KEEP_HP) firstHit??=b.time});
        assert.ok(firstHit<60);
        hits[level]+=firstHit;
        const remaining=b.keeps[side].hp;
        // Even with reduced arrow damage, a passive castle must fall within four minutes.
        advance(b,150);
        assert.equal(b.winner,1-side);
        assert.equal(b.keeps[side].hp,0);
        assert.ok(b.events.some(e=>e.kind==="capture" && e.side===1-side));
        return remaining;
      });
      assert.ok(hp[0]>hp[1] && hp[1]>hp[2]);
    }
    // Hard scouts the two hidden clearings in sequence. Compare first hits
    // across both routes, and sustained damage separately on each layout.
    assert.ok(hits[0]>hits[1] && hits[1]>hits[2]);
  }
});

test("all factions can scout both layouts, win a supported assault on Normal and finish the match",()=>{
  const order=["sword","pike","bow","horse"],limit=5;
  for(const layout of [0,1]) for(const factions of [[0,1],[2,3]]) for(const side of [0,1]) {
    const b=new Battle(side,1,false,{layout,factions});
    const [river,woods]=clearings(b.map).filter((_,i)=>i%2===side);
    const signature=b.choices(side)[0][0];
    let next=0, patrol,patrolAt;
    b.command(b.army(side),b.towers[2+side]);
    for (let sec=0; sec<360 && b.winner===null; sec++) {
      // Save for a weapon upgrade before sending a full wave. A lone scout
      // can take neutral ground, but an occupied site takes real damage.
      const opening=b.army(side);
      if(opening.length>=limit && !b.research[side]) {
        const upgrade=["weapon","armor","arrow","castle"].find(t=>!b.upgrades[side][t]);
        if(upgrade)b.upgrade(side,upgrade);
      }
      while ((opening.length<limit || b.research[side] || b.upgrades[side].weapon) && b.recruit(side,order[next%order.length])) next++;
      // Wait until the opening squads assemble, then send reinforcements.
      const army=b.army(side), enemies=b.army(1-side).filter(u=>b.visible(side,u));
      if (!patrol && army.length>=2) {
        patrol=army[1];
        patrolAt=sec;
        b.command([patrol],river);
      }
      // Both amber rings are public. Check the second when the first was empty.
      if (patrol && sec===patrolAt+7 && !b.towers.some(s=>s.hidden && b.knownSite(s,side))) {
        b.command([patrol],woods);
      }
      if (sec===7) b.command([army[0]],b.towers[side]);
      if (sec>=20 && sec%6===0) {
        const scout=army.find(u=>!u.target && !u.order && !ROSTER[u.type].shot);
        const site=scout && b.towers.filter(s=>b.knownSite(s,side) && b.siteOwner(s,side)!==side)
          .sort((a,b)=>distance(scout,a)-distance(scout,b))[0];
        if (scout && site && army.length>=3) b.command([scout],site);
        const wave=army.filter(u=>(!site || u!==scout) && u.order?.target?.type!=="site");
        if(wave.length>=limit || wave.some(u=>u.order?.target?.type==="keep"))
          b.command(wave,null,b.keeps[1-side]);
      }
      b.learn(side,[signature,"meteor","ward","siege"][b.powers[side].length]);
      if (enemies.length>=2) {
        b.cast("meteor",enemies[0]);
        if(signature!=="heal") b.cast(signature,signature==="mirage"?enemies[0]:army[0],side);
      }
      const wounded=army.find(t=>t.max-t.hp>75);
      if (wounded && signature==="heal") b.cast("heal",wounded);
      advance(b,1);
    }
    assert.ok(b.towers.some(s=>s.hidden && s.discovered[side]));
    assert.equal(b.winner,side,"faction "+factions[side]+" layout "+layout);
    assert.equal(b.keeps[1-side].hp,0);
    const end=b.time;
    assert.equal(b.recruit(side,"sword"),null);
    assert.equal(b.cast("heal",{x:0,z:0}),false);
    advance(b,1);
    assert.equal(b.time,end);
  }
});

test("an empty treasury blocks the old opening rush until the castle earns each recruit",()=>{
  const b=new Battle(0,1,true);
  assert.deepEqual(b.gold,[0,0]);
  assert.deepEqual(b.research,[null,null]);
  for(const kind of Object.keys(UPGRADES)) assert.equal(b.upgrade(0,kind),false);
  for(const type of ["sword","sword","bow","pike","horse"]) assert.equal(b.recruit(0,type),null);
  assert.equal(b.started,false);
  b.command(b.army(0),{x:-12,z:0});
  advance(b,5);
  assert.deepEqual(b.gold,[30,30]);
  for(const side of b.seats) for(const type of TYPES) assert.equal(b.recruit(side,type),null);
  assert.deepEqual(b.queues,[[],[]]);
  advance(b,70/6-5-dt);
  assert.equal(b.recruit(0,"sword"),null);
  b.step(dt);
  assert.deepEqual(b.gold,[70,70]);
  assert.ok(b.recruit(0,"sword"));
  assert.equal(b.recruit(0,"sword"),null);
  advance(b,ROSTER.sword.build-dt);
  assert.equal(b.army(0).length,1);
  b.step(dt);
  assert.equal(b.army(0).length,2);
  advance(b,100/6-ROSTER.sword.build-dt);
  assert.equal(b.recruit(0,"bow"),null);
  b.step(dt);
  assert.ok(b.recruit(0,"bow"));
  assert.deepEqual(b.gold,[0,170]);
  advance(b,130/6);
  assert.deepEqual(b.gold,[130,300]);
  assert.equal(b.army(0).length,3);
  assert.equal(b.upgrade(1,"weapon"),false);
  advance(b,10);
  assert.ok(b.upgrade(1,"weapon"));
  assert.equal(b.gold[1],0);
});

test("saving from the opening unlocks one champion per army after both castle projects",()=>{
  assert.deepEqual(REALMS,["Bloom","Gloam","Tide","Canta"]);
  for(const side of [0,1]) for(const faction of REALMS.keys()) {
    const rival=(faction+1)%REALMS.length;
    const b=new Battle(side,1,true,{factions:side?[rival,faction]:[faction,rival]});
    const [specialist,beast]=rosterFor(faction).slice(-2),enemy=rosterFor(rival).at(-1);
    const initial=b.gold[side];
    assert.match(b.recruitError(side,beast),/castle/i);
    assert.equal(b.recruit(side,beast),null);
    assert.equal(b.gold[side],initial);
    b.command(b.army(side),null,null,true);
    const {costs,times}=UPGRADES.castle;
    // With no sites, the new unit unlocks before its training price is saved.
    const saveFor=type=>{
      const price=ROSTER[type].cost;
      assert.match(b.recruitError(side,type),/gold/);
      advance(b,(price-b.gold[side])/b.income(side)-dt);
      assert.equal(b.recruit(side,type),null);
      b.step(dt);
      assert.equal(b.gold[side],price);
      assert.equal(b.recruitError(side,type),null);
    };
    advance(b,(costs[0]-initial)/b.income(side));
    assert.equal(b.gold[side],costs[0]);
    assert.ok(b.upgrade(side,"castle"));
    advance(b,times[0]-dt);
    assert.match(b.recruitError(side,specialist),/castle/i);
    assert.match(b.recruitError(side,beast),/castle/i);
    b.step(dt);
    saveFor(specialist);
    assert.match(b.recruitError(side,beast),/castle/i);
    advance(b,(costs[1]-b.gold[side])/b.income(side)-dt);
    assert.equal(b.upgrade(side,"castle"),false);
    b.step(dt);
    assert.equal(b.gold[side],costs[1]);
    assert.ok(b.upgrade(side,"castle"));
    advance(b,times[1]-dt);
    assert.match(b.recruitError(side,beast),/castle/i);
    b.step(dt);
    saveFor(beast);
    const before=b.gold[side];
    const order=b.recruit(side,beast);
    assert.ok(ROSTER[order.type].elite);
    assert.equal(b.gold[side],before-ROSTER[beast].cost);
    b.gold[side]=800;
    assert.equal(b.recruit(side,enemy),null);
    assert.equal(b.recruit(side,beast),null);
    assert.match(b.recruitError(side,beast),/training/);
    assert.equal(b.gold[side],800);
    const duration=b.buildTime(side,beast);
    assert.equal(duration,ROSTER[beast].build*80/100);
    advance(b,duration-dt);
    assert.ok(!b.army(side).some(u=>u.type===beast));
    b.step(dt);
    const unit=b.army(side).find(u=>u.type===beast);
    assert.ok(unit);
    assert.equal(b.recruit(side,beast),null);
    assert.match(b.recruitError(side,beast),/one champion/);
    b.hurt(unit,unit.hp);
    assert.ok(b.recruit(side,beast));
  }
});

test("research charges once, takes the stated time and applies only at completion",()=>{
  const b=field();
  assert.equal(UPGRADES.weapon.name,"Melee");
  assert.deepEqual(UPGRADES.arrow.costs,[340,680]);
  assert.deepEqual(UPGRADES.weapon.costs,[360,700]);
  assert.deepEqual(UPGRADES.armor.costs,[360,700]);
  assert.deepEqual(UPGRADES.castle.costs,[440,820]);
  assert.equal(b.upgrade(0,"missing"),false);
  assert.equal(b.started,false);
  for(const kind of Object.keys(UPGRADES)) {
    for(const [rank,cost] of UPGRADES[kind].costs.entries()) {
      const duration=(kind==="castle"?[15,30]:[12,24])[rank];
      assert.equal(b.upgradeCost(0,kind),cost);
      assert.equal(b.upgradeTime(0,kind),duration);
      b.gold[0]=cost-.01;
      assert.equal(b.upgrade(0,kind),false);
      assert.equal(b.gold[0],cost-.01);
      b.gold[0]=cost;
      assert.ok(b.upgrade(0,kind));
      assert.equal(b.gold[0],0);
      assert.ok(b.started);
      assert.deepEqual(b.research[0],{type:kind,duration,remaining:duration});
      assert.equal(b.research[1],null);
      b.gold[0]=1000;
      assert.equal(b.cancelUpgrade(0,1),false,"an active job cannot be refunded");
      assert.equal(b.gold[0],1000);
      const before=b.events.length;
      advance(b,duration-dt);
      assert.equal(b.events.length,before);
      assert.equal(b.upgrades[0][kind],rank);
      assert.ok(Math.abs(b.research[0].remaining-dt)<1e-7);
      b.step(dt);
      assert.equal(b.research[0],null);
      assert.equal(b.upgrades[0][kind],rank+1);
      assert.equal(b.events.at(-1).upgrade,kind);
      assert.equal(b.events.at(-1).level,rank+1);
    }
    assert.equal(b.upgrades[1][kind],0);
    assert.equal(b.upgrades[0][kind],2);
    assert.equal(b.upgradeCost(0,kind),null);
    assert.equal(b.upgradeTime(0,kind),null);
    b.gold[0]=1000;
    assert.equal(b.upgrade(0,kind),false);
    assert.equal(b.gold[0],1000);
  }
  assert.equal(b.events.filter(e=>e.kind==="upgrade").length,8);
  b.hurt(b.keeps[1],5000);
  assert.equal(b.upgrade(1,"castle"),false);
  assert.equal(b.keeps[1].hp,0);
});

test("both sides train and research simultaneously, and unfinished projects freeze at victory",()=>{
  const b=field();
  for(const side of [0,1]) {
    b.gold[side]=1000;
    assert.ok(b.upgrade(side,side?"castle":"armor"));
    assert.ok(b.recruit(side,"bow"));
    assert.ok(b.recruit(side,"sword"));
  }
  advance(b,5);
  assert.deepEqual(b.army(0).map(u=>u.max),[ROSTER.bow.hp]);
  assert.ok(Math.abs(b.research[0].remaining-(UPGRADES.armor.times[0]-5))<1e-7);
  assert.ok(Math.abs(b.research[1].remaining-(UPGRADES.castle.times[0]-5))<1e-7);
  advance(b,3);
  const base=[ROSTER.bow.hp,ROSTER.sword.hp];
  assert.deepEqual(b.army(0).map(u=>u.max),base);
  advance(b,UPGRADES.armor.times[0]-8);
  assert.deepEqual(b.army(0).map(u=>u.max),[base[0],Math.round(base[1]*(1+BUFF.armor/100))]);
  assert.deepEqual(b.army(1).map(u=>u.max),base);
  const remaining=b.research[1].remaining;
  b.hurt(b.keeps[0],5000);
  b.step(20);
  assert.equal(b.research[1].remaining,remaining);
  assert.equal(b.upgrades[1].castle,0);
  assert.equal(b.upgrade(0,"weapon"),false);
});

test("opening choices delay the first upgrade, with no prerequisite beyond its price",()=>{
  for(const type of Object.keys(UPGRADES)) {
    for(const opener of [[],["bow","sword"]]) {
      const b=new Battle(0,1,true);
      b.command(b.army(0),null,null,true);
      const cost=opener.reduce((total,id)=>total+ROSTER[id].cost,0);
      advance(b,cost/b.income(0));
      for(const recruit of opener) assert.ok(b.recruit(0,recruit));
      const needed=UPGRADES[type].costs[0]-b.gold[0];
      const seconds=needed/b.income(0);
      const ticks=Math.ceil(seconds/dt-1e-8);
      advance(b,(ticks-1)*dt);
      assert.equal(b.upgrade(0,type),false);
      b.step(dt);
      assert.equal(b.upgrade(0,type),true);
      advance(b,UPGRADES[type].times[0]);
      assert.equal(b.upgrades[0][type],1);
      assert.ok(Math.abs(b.time-(cost/b.income(0)+ticks*dt+UPGRADES[type].times[0]))<1e-6);
    }
  }
});

test("each equipment tier wins a mirror duel more decisively from either side",()=>{
  for (const side of [0,1]) for(const type of TYPES) for(const tech of (type==="bow"?["arrow"]:["armor","weapon"])) {
    let previous=0;
    for(const tier of [1,2]){
      const b=field(),x=side?5:-5;
      b.factions=[1,1];
      const strong=b.spawn(side,type,x,0),base=b.spawn(1-side,type,-x,0);
      for(let i=0;i<tier;i++) equip(b,side,tech);
      b.command([strong],null,base);
      b.command([base],null,strong);
      advance(b,22);
      assert.equal(base.hp,0);
      const fraction=strong.hp/strong.max;
      assert.ok(fraction>previous+.1,type+" "+tech+" "+tier);
      previous=fraction;
    }
  }
});

test("fully equipped troops retain their counters even against fully equipped enemies",()=>{
  for(const [first,second] of [["sword","pike"],["pike","horse"],["horse","sword"],["horse","bow"]]) {
    const b=field(),a=b.spawn(0,first,-5,0),c=b.spawn(1,second,5,0);
    for(const side of [0,1]) for(const tech of ["weapon","arrow","armor"]) {
      equip(b,side,tech);
      equip(b,side,tech);
    }
    b.command([a],null,c);
    b.command([c],null,a);
    advance(b,22);
    assert.equal(c.hp,0);
    assert.ok(a.hp>0,first+" vs "+second);
  }
});

test("armor preserves damage ratios and weapons affect existing troops and pending recruits",()=>{
  const b=field(), sword=b.spawn(0,"sword",-7,0), foe=b.spawn(1,"sword",7,0);
  b.gold[0]=5000;
  b.factions=[1,1]; // Isolate armor from Bloom’s passive healing.
  sword.hp=sword.max/2;
  for(let level=1;level<=2;level++) {
    b.recruit(0,"sword");
    equip(b,0,"armor");
    equip(b,0,"weapon");
    assert.equal(sword.hp,sword.max/2);
    assert.equal(sword.max,ROSTER.sword.hp*(1+BUFF.armor*level/100));
    advance(b,ROSTER.sword.build);
    const fresh=b.army(0).at(-1);
    assert.notEqual(fresh,sword);
    assert.equal(fresh.hp,sword.max);
    for(const u of [sword,fresh]) {
      const before=foe.hp;
      b.attack(u,foe,1);
      assert.ok(Math.abs(before-foe.hp-ROSTER.sword.damage*(1+BUFF.weapon*level/100))<.0001);
    }
    assert.equal(foe.max,ROSTER.sword.hp);
  }
});

test("melee boosts include charges and impales, arrows boost archers, and neither boosts magic",()=>{
  for (const side of [0,1]) for (const type of rosterFor(side)) {
    const target=type==="horse"?"sword":type==="pike"?"horse":"pike";
    const damage=kind=>{
      const x=side?1:-1;
      const b=field(),a=b.spawn(side,type,x,0),t=b.spawn(1-side,target,-x,0);
      if (kind) equip(b,side,kind);
      a.run=t.run=4;
      b.attack(a,t);
      if (type==="horse") assert.ok(b.events.some(e=>e.kind==="trample"));
      if (type==="pike") assert.ok(b.events.some(e=>e.kind==="impale"));
      if (b.shots.length) b.impact(b.shots[0]);
      return t.max-t.hp;
    };
    const normal=damage();
    assert.ok(normal>0);
    const melee=["sword","horse","pike"].includes(type);
    assert.ok(Math.abs(damage("weapon")-normal*(melee?1.35:1))<.001,type);
    assert.ok(Math.abs(damage("arrow")-normal*(type==="bow"?[1.15,1.25][side]:1))<.001,type);
  }
});

test("Bloom arrows keep their appearance and damage from launch through impact",()=>{
  const b=field(),archer=b.spawn(0,"bow",-4,0),victim=b.spawn(1,"pike",4,0);
  for (let level=0;level<=2;level++) {
    b.attack(archer,victim);
    const shot=b.shots.shift();
    assert.equal(shot.kind,"arrows");
    assert.equal(shot.arrow,level);
    assert.ok(Math.abs(shot.damage-ROSTER.bow.damage*[1,1.15,1.4][level])<.001);
    if (level<2) equip(b,0,"arrow");
    const before=victim.hp;
    b.impact(shot);
    assert.equal(victim.hp,before-shot.damage);
    assert.equal(b.events.at(-1).kind,"hit");
    assert.equal(b.events.at(-1).arrow,level);
    assert.equal(victim.acid,level?3:0);
    if (level) assert.equal(victim.poisonDamage,level*3);
  }
  assert.equal(b.upgrades[1].arrow,0);
  b.attack(archer,b.keeps[1]);
  const bolt=b.shots.shift();
  b.impact(bolt);
  assert.ok(Math.abs(bolt.damage-ROSTER.bow.damage*1.4*.25)<.001);
  assert.equal(b.keeps[1].acid,undefined);
});

test("a queued archer uses the latest arrows and a volley survives its shooter's death",()=>{
  const b=field();
  b.gold[0]=ROSTER.bow.cost;
  assert.ok(b.recruit(0,"bow"));
  equip(b,0,"arrow");
  equip(b,0,"arrow");
  advance(b,ROSTER.bow.build);
  const archer=b.army(0)[0], victim=b.spawn(1,"pike",4,0);
  Object.assign(archer,{x:-4,z:0,order:null});
  b.step(dt);
  assert.equal(b.shots[0].arrow,2);
  b.hurt(archer,archer.hp);
  assert.ok(!b.visible(0,victim));
  advance(b,.5);
  assert.equal(victim.hp,victim.max);
  assert.equal(victim.acid,0);
  advance(b,.1);
  assert.ok(victim.acid>2.9);
  advance(b,3);
  assert.equal(victim.acid,0);
  assert.ok(Math.abs(victim.hp-(victim.max-ROSTER.bow.damage*1.4-18))<.0001);
});

test("Bloom venom refreshes for three seconds, never stacks and never grants vision",()=>{
  const b=field(),a=b.spawn(0,"bow",-4,0),c=b.spawn(0,"bow",-4,3),t=b.spawn(1,"sword",4,0);
  equip(b,0,"arrow");
  equip(b,0,"arrow");
  function strike(archer) {
    b.attack(archer,t);
    b.impact(b.shots.shift());
    archer.cooldown=10;
  }
  strike(a);
  strike(c);
  const hp=t.hp;
  advance(b,1);
  assert.ok(Math.abs(t.hp-(hp-6))<.0001);
  assert.ok(t.hit<=0,"the initial hit flash fades while poison remains active");
  assert.ok(Math.abs(t.acid-2)<.0001);
  strike(a);
  assert.equal(t.acid,3);
  const refreshed=t.hp;
  t.x=10;
  assert.ok(!b.visible(0,t));
  advance(b,3);
  assert.equal(t.acid,0);
  assert.ok(Math.abs(t.hp-(refreshed-18))<.0001);
  const final=t.hp;
  advance(b,1);
  assert.equal(t.hp,final);
});

test("poison can finish a retreating squad and credits its defeat exactly once",()=>{
  const b=field(),a=b.spawn(1,"bow",4,0),t=b.spawn(0,"sword",-4,0);
  b.factions=[1,0];
  equip(b,1,"arrow");
  equip(b,1,"arrow");
  b.attack(a,t);
  const shot=b.shots.shift();
  t.hp=shot.damage+2;
  b.impact(shot);
  b.command([t],{x:-16,z:0});
  advance(b,2);
  assert.equal(t.hp,0);
  assert.equal(b.kills[1],1);
  assert.equal(b.army(0).length,0);
});

test("fully upgraded archers from every faction need a screen against charging cavalry",()=>{
  for (const faction of [0,1,2,3]) for (const side of [0,1]) {
    const b=field(),x=side?5:-5;
    b.factions[side]=faction;
    const archers=b.spawn(side,"bow",x,0),cavalry=b.spawn(1-side,"horse",-x,0);
    equip(b,side,"arrow");
    equip(b,side,"arrow");
    b.command([archers],null,cavalry);
    b.command([cavalry],null,archers);
    advance(b,12);
    assert.ok(b.events.some(e=>e.kind==="hit" && e.arrow===2));
    assert.ok(b.events.some(e=>e.kind==="trample"));
    assert.equal(archers.hp,0);
    assert.ok(cavalry.hp>0);
  }
});

test("bots prioritize arrow upgrades against spotted fliers and can reach the second arrow rank",()=>{
  for (const visible of [true,false]) {
    const b=new Battle(0,2);
    b.spawn(1,"bow",16,4);
    b.spawn(0,"dragon",visible?5:-14,4);
    b.gold[1]=5000;
    equip(b,1,"castle");
    b.nextBuy=100;
    b.nextUpgrade=0;
    b.think();
    b.advanceResearch(1,b.research[1]?.remaining??0);
    assert.equal(b.upgrades[1].arrow,visible?1:0);
    b.nextUpgrade=0;
    b.think();
    b.advanceResearch(1,b.research[1]?.remaining??0);
    assert.equal(b.upgrades[1].arrow,visible?2:1);
    for (let i=0;i<6;i++) {
      b.nextUpgrade=0;
      b.think();
      b.advanceResearch(1,b.research[1]?.remaining??0);
    }
    assert.equal(b.upgrades[1].arrow,2);
  }
});

test("Easy delays fortification and raises wave frequency only after earning the final tier",()=>{
  for(const side of [0,1]) for(const complete of [false,true]) {
    const b=new Battle(side,0), enemy=b.enemy;
    b.gold[enemy]=600;
    b.nextBuy=Infinity;
    b.earn(enemy,POWER_TIERS.at(-1)-(complete?0:1));
    b.time=129;
    b.think();
    assert.equal(b.research[enemy],null);
    assert.equal(b.nextWave-b.time,complete ? 25 : 39);
    b.time=130;
    b.think();
    assert.equal(b.research[enemy].type,"castle");
    b.advanceResearch(enemy,UPGRADES.castle.times[0]);
    b.gold[enemy]=1000;
    b.time=224;
    b.think();
    assert.equal(b.research[enemy],null);
    b.time=225;
    b.think();
    assert.equal(b.research[enemy].type,"castle");
    assert.equal(b.research[enemy].duration,UPGRADES.castle.times[1]);
  }
});

test("Easy can spend a large reserve between waves only after earning the last rank and lookout",()=>{
  for (const side of [0,1]) for (const [castle,rank,gold] of [
    [1,true,550], [2,false,550], [2,true,549], [2,true,550]
  ]) {
    const b=new Battle(side,0), enemy=b.enemy, beast=rosterFor(enemy).at(-1);
    equip(b,enemy,"castle",castle);
    b.earn(enemy,POWER_TIERS.at(-1)-(rank?0:1));
    b.time=600;
    b.nextBuy=b.nextUpgrade=b.time+7;
    b.gold[enemy]=gold;
    b.think();
    if (castle===2 && rank && gold===550) {
      assert.deepEqual(b.queues[enemy].map(q=>q.type),[beast]);
      assert.equal(b.gold[enemy],gold-ROSTER[beast].cost);
    } else {
      assert.deepEqual(b.queues[enemy],[]);
      assert.equal(b.gold[enemy],gold);
    }
  }
});

test("Normal and Hard spend surplus gold instead of idling during a long siege",()=>{
  for (const side of [0,1]) for(const difficulty of [0,1,2]) {
    const b=new Battle(side,difficulty), enemy=b.enemy, beast=rosterFor(enemy).at(-1);
    equip(b,enemy,"castle",2);
    b.time=245;
    for (const t of b.towers.slice(0,3)) t.side=enemy;
    b.nextBuy=b.nextUpgrade=b.time+7;
    b.gold[enemy]=ROSTER[beast].cost-1;
    b.think();
    assert.deepEqual(b.queues[enemy],[]);
    b.gold[enemy]++;
    b.think();
    if (difficulty===0) {
      assert.deepEqual(b.queues[enemy],[],"Easy keeps its slower pace");
    } else {
      assert.equal(b.queues[enemy][0].type,beast);
      assert.equal(b.gold[enemy],0);
      b.gold[enemy]=1000;
      b.think();
      assert.equal(b.queues[enemy].length,1,"a surplus cannot overfill a busy queue");
    }
  }
});

test("a castle upgrade increases keep health, bolt range and damage",()=>{
  const b=field(),keep=b.keeps[0],target=b.spawn(1,"pike",keep.x+10.2,0);
  b.command([target],null,null,true);
  advance(b,.5);
  assert.equal(b.shots.length,0);
  const initial=keep.hp;
  equip(b,0,"castle");
  assert.equal(keep.hp,initial+BUFF.castle);
  assert.equal(keep.max,initial+BUFF.castle);
  advance(b,.1);
  assert.equal(b.shots[0].kind,"stone");
  assert.ok(b.shots[0].damage>31);
  advance(b,1);
  assert.ok(target.hp<target.max-31);
});

test("starting fog hides enemy swords and keeps, and rejects attacks on unseen squads",()=>{
  const b=new Battle(0,1,true);
  for(const side of [0,1]) {
    const enemy=b.army(1-side);
    assert.ok(!b.visible(side,b.keeps[1-side]));
    assert.ok(b.keepVisible(side,b.keeps[side]));
    assert.ok(b.army(side).every(u=>b.visible(side,u)));
    assert.equal(enemy.filter(u=>b.visible(side,u)).length,0);
    b.command(b.army(side),null,enemy[0]);
    assert.ok(b.army(side).every(u=>u.order===null));
    assert.ok(!b.started);
  }
});

test("armies can march toward a hidden castle and spot its nearest wall",()=>{
  for (const side of [0,1]) {
    const b=new Battle(side,1,true), scout=b.army(side)[0], foe=b.keeps[1-side];
    b.command([scout],null,foe);
    advance(b,2);
    assert.equal(scout.order.target,foe);
    assert.ok(!b.keepVisible(side,foe));
    scout.x=Math.sign(foe.x)*(KEEP_X-ROSTER.sword.sight-3.5);
    scout.z=0;
    assert.ok(b.keepVisible(side,foe));
    assert.ok(b.visible(side,foe));
    assert.ok(distance(scout,foe)>ROSTER.sword.sight);
    b.hurt(scout,scout.hp);
    assert.ok(!b.keepVisible(side,foe));
    b.hurt(foe,foe.hp);
    assert.ok(!b.keepVisible(side,foe),"game end should not lift the shroud");
  }
});

test("a pursuer only knows the last visible position, even if a scout dies",()=>{
  const b=field();
  const hunter=b.spawn(0,"pike",-10,1), scout=b.spawn(0,"sword",-5,0);
  const prey=b.spawn(1,"horse",8,0);
  assert.ok(b.visible(0,prey));
  b.command([hunter],null,prey);
  advance(b,.1);
  assert.equal(hunter.order.target,prey);
  b.hurt(scout,scout.hp);
  prey.x=17;
  assert.ok(!b.visible(0,prey));
  advance(b,.1);
  assert.equal(hunter.target,null);
  assert.deepEqual(hunter.order,{x:8,z:0});
});

test("an enemy leaving sight during movement is dropped before the next frame",()=>{
  const b=field();
  const hunter=b.spawn(0,"pike",-5,0),prey=b.spawn(1,"horse",6,0);
  b.command([hunter],null,prey);
  b.command([prey],{x:12,z:0});
  b.step(dt);
  assert.ok(!b.visible(0,prey));
  assert.equal(hunter.target,null);
  assert.deepEqual(hunter.order,{x:6,z:0});
});

test("a built tower resists an unsupported rush and must fall before the claim timer starts",()=>{
  const b=field(),tower=b.towers[1],spot={x:12,z:tower.z};
  b.gold[0]=TOWER.cost;
  assert.equal(b.visible(0,spot),false);
  const squad=b.spawn(0,"pike",0,tower.z);
  b.command([squad],null,null,true);
  advance(b,3);
  b.hurt(squad,squad.hp);
  assert.equal(tower.side,0);
  assert.ok(!b.visible(0,spot));
  assert.ok(b.buildTower(0,1));
  advance(b,8);
  assert.ok(b.visible(0,spot));
  assert.equal(b.income(0),7.5);
  const raider=b.spawn(1,"horse",0,tower.z);
  b.command([raider],null,null,true);
  advance(b,5-dt);
  assert.ok(tower.contested);
  assert.equal(tower.side,0);
  assert.ok(tower.built);
  assert.ok(b.visible(0,spot));
  b.step(dt);
  assert.ok(tower.hp>0 && tower.hp<tower.max);
  assert.ok(raider.hp<raider.max);
  b.hurt(tower,tower.hp);
  assert.equal(tower.side,null);
  assert.equal(tower.built,false);
  assert.equal(tower.remaining,0);
  assert.equal(b.visible(0,spot),false);
  assert.equal(b.income(0),6);
  advance(b,3-dt);
  assert.equal(tower.side,null);
  b.step(dt);
  assert.equal(tower.side,1);
  assert.equal(b.income(1),7.5);
  assert.equal(tower.built,false);
  b.hurt(raider,raider.hp);
  assert.ok(!b.visible(1,{x:-12,z:tower.z}));
});

test("beasts cross open water directly, safely skirting a friendly castle",()=>{
  for (const side of [0,1]) {
    const b=field(),sign=side===0?1:-1, type=rosterFor(side).at(-1);
    const beast=b.spawn(side,type,-sign*9,6);
    b.command([beast],{x:0,z:6});
    advance(b,3);
    assert.ok(distance(beast,{x:0,z:6})<.4);
    b.command([beast],{x:sign*9,z:6});
    advance(b,3);
    assert.ok(distance(beast,{x:sign*9,z:6})<.4);
    const behind={x:-25.3*sign,z:0};
    b.command([beast],behind);
    advance(b,15);
    assert.ok(distance(beast,behind)<.4);
  }
});

test("archer volleys counter both fliers while swords and cavalry cannot hit them",()=>{
  for (const side of [0,1]) {
    const b=field(), type=rosterFor(side).at(-1);
    const beast=b.spawn(side,type,-2.9,0);
    const melee=[b.spawn(1-side,"sword",-.75,0),b.spawn(1-side,"horse",-.8,.4)];
    b.command(melee,null,beast);
    assert.ok(melee.every(u=>u.order===null));
    // Hold the screen well ahead of the archers. Idle infantry now flee
    // the dragon and can drag an incoming splash hit into the back line.
    b.command(melee,null,null,true);
    const archers=b.spawn(1-side,"bow",5.4,0);
    b.command([beast],null,null,true);
    b.command([archers],null,beast);
    advance(b,1);
    assert.ok(beast.hp<beast.max-2*ROSTER.bow.damage);
    // A fresh dragon now needs eight volleys. Include the last arrow flight.
    advance(b,13);
    assert.equal(beast.hp,0);
    assert.equal(archers.hp,archers.max);
  }
});

test("pikes can fight hovering beasts from a bridge but never chase one into open water",()=>{
  const b=field(),pike=b.spawn(0,"pike",-5,6),moth=b.spawn(1,"moth",0,6);
  b.command([pike],null,moth);
  assert.equal(pike.order,null);
  assert.equal(b.acquire(pike),null);
  moth.z=4.2;
  moth.cooldown=30;
  b.command([moth],null,null,true);
  b.command([pike],null,moth);
  advance(b,7);
  assert.ok(moth.hp<moth.max);
  assert.ok(Math.abs(pike.x)<EDGE && Math.abs(pike.z)<=1.28);
});

test("the toad sage fires magic and its healing pulses do not stack",()=>{
  const b=field();
  const a=b.spawn(0,"sage",-3,0),other=b.spawn(0,"sage",-3,1.25);
  const ally=b.spawn(0,"sword",-5.5,0),far=b.spawn(0,"sword",-13,0);
  const enemy=b.spawn(1,"sword",2,0);
  for (const u of b.units) b.command([u],null,null,true);
  for (const u of b.units) u.lastHurt=b.time;
  ally.hp=far.hp=120;
  a.hp=other.hp=95;
  advance(b,.2);
  assert.equal(ally.hp,156);
  assert.equal(far.hp,120);
  assert.equal(a.hp,95);
  assert.equal(other.hp,95);
  assert.ok(b.shots.some(s=>s.kind==="sage"));
  assert.ok(b.events.some(e=>e.kind==="pulse"));
  advance(b,1);
  assert.ok(enemy.hp<enemy.max);
  advance(b,3.6);
  assert.equal(ally.hp,192);
});

test("spores and dragon breath damage nearby enemies but spare allies",()=>{
  for(const [type,kind,side] of [["spore","spores",1],["dragon","breath",0]]) {
    const b=field(),u=b.spawn(side,type,-3,0);
    const victim=b.spawn(1-side,"sword",1,0),near=b.spawn(1-side,"pike",2.8,0);
    const ally=b.spawn(side,"horse",1,0),far=b.spawn(1-side,"sword",6,0);
    b.attack(u,victim);
    assert.equal(b.shots[0].kind,kind);
    b.impact(b.shots[0]);
    assert.ok(victim.hp<victim.max && near.hp<near.max);
    assert.equal(ally.hp,ally.max);
    assert.equal(far.hp,far.max);
  }
});

test("moonlight slows a moving target until the effect wears off",()=>{
  const b=field(),moth=b.spawn(1,"moth",-6,0),victim=b.spawn(0,"sword",-.2,0);
  b.attack(moth,victim);
  assert.equal(b.shots[0].kind,"moon");
  b.impact(b.shots.pop());
  b.hurt(moth,moth.hp);
  b.command([victim],{x:14,z:0});
  const start=victim.x;
  advance(b,1);
  assert.ok(victim.x-start<.7*ROSTER.sword.speed);
  advance(b,2);
  const mid=victim.x;
  advance(b,1);
  assert.ok(victim.x-mid>.95*ROSTER.sword.speed);
});

test("each bot can build its castle and send both exclusive recruits",()=>{
  for (const side of [0,1]) {
    const b=new Battle(side,1), seen=new Set();
    b.started=true;
    // Keep the target standing long enough to observe a complete roster.
    b.keeps[side].hp=b.keeps[side].max=100000;
    advance(b,480,()=>{
      for (const u of b.army(1-side)) seen.add(u.type);
    });
    assert.equal(b.upgrades[1-side].castle,2);
    assert.ok(b.events.some(e=>e.kind==="built" && e.side===1-side));
    for (const type of rosterFor(1-side)) assert.ok(seen.has(type),type);
  }
});

test("Hard regroups after a failed raid and saves enough gold to launch a champion",()=>{
  for (const side of [0,1]) {
    const b=new Battle(side,2), enemy=b.enemy;
    b.units=b.army(enemy);
    b.spawn(enemy,"sword",b.keeps[enemy].x*.74,4);
    b.spawn(enemy,"pike",b.keeps[enemy].x*.74,-4);
    // With its economy intact it can wait for the fourth member. A bot
    // down to a single site sends a raider during this window instead.
    b.towers[0].side=b.towers[2+enemy].side=enemy;
    b.wave=1;
    b.time=50;
    b.nextBuy=52;
    b.nextUpgrade=52;
    equip(b,enemy,"castle",2);
    b.think();
    assert.ok(b.units.every(u=>!u.order));
    b.spawn(enemy,"bow",b.keeps[enemy].x*.74,0);
    b.gold[enemy]=200;
    b.time=52;
    b.think();
    assert.equal(b.gold[enemy],200);
    const beast=rosterFor(enemy).at(-1);
    b.gold[enemy]=ROSTER[beast].cost;
    b.time=53;
    b.think();
    assert.deepEqual(b.queues[enemy],[{id:1,type:beast,remaining:b.buildTime(enemy,beast)}]);
    assert.ok(b.army(enemy).some(u=>u.order?.target===b.keeps[side]));
    assert.equal(b.gold[enemy],0);
  }
});

test("both castle upgrades illuminate a wider area even if the army is gone",()=>{
  for(const side of [0,1]) {
    const b=new Battle(side,1,true),k=b.keeps[side];
    b.units.length=0;
    const position=d=>({x:k.x+Math.sign(-k.x)*d,z:0,side:1-side});
    assert.equal(b.visible(side,position(14)),false);
    equip(b,side,"castle");
    assert.equal(b.visible(side,position(14)),true);
    assert.equal(b.visible(side,position(17)),false);
    equip(b,side,"castle");
    assert.equal(b.visible(side,position(17)),true);
    assert.equal(b.visible(side,position(19)),false);
    assert.equal(k.max,KEEP_HP+2*BUFF.castle);
  }
});

test("a lone archer must enter bolt range to siege a castle, even if the castle is unupgraded",()=>{
  for(const side of [0,1]) for(const tier of [0,1,2]) for(const z of LANES) {
    const b=field(),target=b.keeps[1-side];
    for(let i=0;i<tier;i++) equip(b,1-side,"castle");
    const bow=b.spawn(side,"bow",side?12:-12,z);
    b.command([bow],null,target);
    advance(b,42);
    assert.ok(target.hp<target.max && target.hp>target.max*.8);
    assert.equal(bow.hp,0);
    assert.equal(b.winner,null);
  }
});

test("same-tick castle losses are a draw regardless of attack or projectile order",()=>{
  for(const mode of ["swords","arrows","both"]) for(const reverse of [false,true]) {
    const b=field();
    b.started=true;
    for(const side of reverse?[1,0]:[0,1]) {
      const goal=b.keeps[1-side];
      goal.hp=1;
      if(mode==="swords" || (mode==="both" && side===0)) {
        const troop=b.spawn(side,"sword",side?-17.45:17.45,0);
        b.command([troop],null,goal);
      } else {
        b.shots.push({kind:"arrows",side,end:dt,damage:2,to:goal});
      }
    }
    b.step(dt);
    assert.deepEqual(b.keeps.map(k=>k.hp),[0,0]);
    assert.equal(b.winner,DRAW);
    b.step(dt);
    assert.equal(b.time,dt);
    assert.equal(b.recruit(0,"sword"),null);
  }
});

test("opposing formations meet symmetrically regardless of which player's army spawned first",()=>{
  for(const side of [0,1]) {
    const b=field(),sign=side?-1:1;
    const pairs=[-.8,.8].map(z=>[
      b.spawn(side,"sword",-.9*sign,z),b.spawn(1-side,"sword",.9*sign,-z)
    ]);
    b.separate(dt);
    for(const [a,c] of pairs) {
      assert.ok(Math.abs(a.x+c.x)<1e-9 && Math.abs(a.z+c.z)<1e-9);
    }
  }
});

test("squad deaths never damage either castle, even after the third minute",()=>{
  for(const side of [0,1]) for(const breached of [false,true]) for(const early of [false,true]) {
    const b=field(),keep=b.keeps[side];
    b.started=true;
    b.time=180-(early?2:1)*dt;
    if(breached) b.hurt(keep,1);
    for(const z of [0,1.2]) {
      const u=b.spawn(side,"sword",0,z);
      u.hp=.1;u.acid=1;
    }
    const hp=keep.hp;
    advance(b,1);
    assert.equal(b.kills[1-side],2);
    assert.equal(keep.hp,hp);
    assert.equal(b.events.filter(e=>e.kind==="eclipse").length,0);
    const after=keep.hp;
    advance(b,100);
    assert.equal(keep.hp,after,"no passive damage or retroactive losses");
  }
});

test("a breach on the same tick as a squad loss deals only direct damage",()=>{
  for(const reverse of [false,true]) {
    const b=field();
    b.started=true;
    b.time=180;
    const keep=b.keeps[0],troop=b.spawn(0,"sword",0,0);
    for(const to of reverse?[troop,keep]:[keep,troop]) {
      b.shots.push({kind:"arrows",side:1,end:b.time+dt,damage:to===troop?troop.hp:2,to});
    }
    b.step(dt);
    assert.equal(keep.hp,KEEP_HP-2);
    assert.equal(b.kills[1],1);
  }
});

test("simultaneous sieges can draw after castle expansion",()=>{
  const b=field();
  b.started=true;
  b.time=180;
  for(const side of [0,1]) {
    equip(b,side,"castle");
    const k=b.keeps[side];
    b.hurt(k,k.hp-15);
    b.shots.push({kind:"arrows",side:1-side,end:b.time+dt,damage:15,to:k});
    const u=b.spawn(side,"pike",side?6:-6,0);
    u.hp=.01;u.acid=1;
  }
  b.step(dt);
  assert.deepEqual(b.keeps.map(k=>k.hp),[0,0]);
  assert.equal(b.winner,DRAW);
  assert.deepEqual(b.kills,[1,1]);
});

test("castle towers alternate and spread their volleys across enemy ground formations only",()=>{
  for(const side of [0,1]) {
    const b=field(),keep=b.keeps[side],enemy=1-side;
    const x=keep.x+(side?-7:7);
    const target=b.spawn(enemy,"sword",x,0),close=b.spawn(enemy,"pike",x,2);
    const far=b.spawn(enemy,"bow",x,-KEEP_VOLLEY.radius-.1);
    const friend=b.spawn(side,"pike",x,-1),bird=b.spawn(enemy,"dragon",x,1);
    b.shoot(keep,target,27);
    equip(b,side,"castle");
    for(let i=0;i<3;i++) b.shoot(keep,target,33);
    const [bolt,stone,left,right]=b.shots;
    assert.equal(bolt.kind,"bolt","a projectile already in flight stays a bolt");
    assert.deepEqual([stone.arm,left.arm,right.arm],[1,-1,1]);
    assert.ok(stone.end>bolt.end);
    b.impact(stone);
    assert.equal(target.hp,target.max-33);
    assert.ok(Math.abs(close.hp-(close.max-KEEP_VOLLEY.splash*33))<.0001);
    for(const u of [friend,far,bird]) assert.equal(u.hp,u.max);
    assert.deepEqual(b.points,[0,0]);
    const hp=target.hp;
    b.shoot(keep,bird,33);
    b.impact(b.shots.at(-1));
    assert.equal(target.hp,hp,"an airborne impact should not damage troops below");
    assert.equal(bird.hp,bird.max-33);
  }
});
