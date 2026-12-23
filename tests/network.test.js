import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, MAGIC, POWER_TIERS, ROSTER, rosterFor, UPGRADES, TOWER, BUFF, KEEP_HP } from "../src/battle.js";
import { CommanderView, frame, applyFrame, joinCode, probeServer } from "../src/network.js";
import { perform } from "../server.mjs";

function client(side) {
  const b=new Battle(side,1,true);
  b.units.length=0;
  return b;
}
const wire=(b,view)=>JSON.parse(JSON.stringify(frame(b,0,view)));
const finish=(b,side)=>b.advanceResearch(side,b.research[side].remaining);
function learnMeteor(b,side) {
  b.points[side]=POWER_TIERS[1];
  assert.ok(perform(b,side,{kind:"learn",name:"scout"}));
  assert.ok(perform(b,side,{kind:"learn",name:"meteor"}));
}

test("only a commander's own sword squad is sent until scouting reveals the opponent",()=>{
  for (const side of [0,1]) {
    const b=new Battle(0,1,true),view=new CommanderView(side),other=1-side;
    b.started=true;
    const scout=b.army(side)[0],enemy=b.army(other)[0];
    const first=wire(b,view);
    assert.deepEqual(first.units.map(u=>u.slice(1,4)),[[side,"sword",side?14:-14]]);
    assert.equal(view.id(enemy),undefined);
    assert.equal(first.keeps.length,2);
    const ids=[view.id(scout)];
    perform(b,side,{kind:"order",ids,target:2},view);
    assert.equal(scout.order,null,"guessing the next alias cannot target an unseen squad");
    perform(b,side,{kind:"order",ids,point:{x:0,z:0}},view);
    for(let i=0;i<180 && !b.visible(side,enemy);i++) {
      assert.equal(wire(b,view).units.length,1);
      b.step(1/30);
    }
    const seen=wire(b,view);
    assert.equal(seen.units.length,2);
    const target=seen.units.find(row=>row[1]===other)[0];
    perform(b,side,{kind:"order",ids,target},view);
    assert.equal(scout.order.target,enemy);
  }
});

test("enemy keeps stay targetable while their state and effects follow the fog",()=>{
  for (const side of [0,1]) {
    const b=new Battle(0,1,true),view=new CommanderView(side),local=client(side);
    const other=1-side,enemy=b.keeps[other],scout=b.army(side)[0];
    const start=scout.x,sign=Math.sign(enemy.x);
    b.started=true;
    const before=wire(b,view);
    assert.equal(before.keeps[other],null);
    assert.deepEqual(before.keeps[side],[KEEP_HP,0,KEEP_HP]);
    b.gold[other]=b.upgradeCost(other,"castle");
    assert.ok(b.upgrade(other,"castle"));
    finish(b,other);
    b.hurt(enemy,257);
    b.shoot(enemy,scout,37);
    b.event("hit",enemy,{side,source:"arrows"});
    b.event("hit",scout,{side:other,source:"bolt"});
    b.shots.push({kind:"arrows",side,start:0,end:1,from:scout,to:enemy});
    assert.deepEqual(wire(b,view),before,"no hidden damage, upgrades, bolts or impacts on the wire");
    perform(b,side,{kind:"order",ids:[view.id(scout)],target:enemy.id},view);
    applyFrame(local,wire(b,view));
    const commanded=local.army(side)[0],objective=local.keeps[other];
    assert.equal(commanded.order.target,objective);
    assert.equal(objective.id,enemy.id);
    assert.equal(objective.x,enemy.x);
    scout.x=sign*3;
    assert.ok(!b.visible(side,{x:enemy.x,z:enemy.z}),"center is still in fog");
    assert.ok(b.keepVisible(side,enemy),"seeing the nearest wall reveals the keep");
    const seen=wire(b,view);
    assert.equal(enemy.max,KEEP_HP+BUFF.castle);
    assert.deepEqual(seen.keeps[other],[enemy.max-257,.19,enemy.max]);
    assert.deepEqual(seen.shots.map(s=>s[0]),["stone","arrows"]);
    assert.deepEqual(seen.events.map(e=>e.kind),["bow","hit","hit"]);
    applyFrame(local,seen);
    assert.deepEqual([objective.hp,objective.hit,objective.max],seen.keeps[other]);
    assert.equal(local.shots[0].arm,b.shots[0].arm);
    scout.x=start;
    const hidden=wire(b,view);
    assert.equal(hidden.keeps[other],null);
    assert.deepEqual(hidden.shots,[]);
    assert.deepEqual(hidden.events,[]);
    applyFrame(local,hidden);
    assert.deepEqual([objective.hp,objective.hit,objective.max],[KEEP_HP,0,KEEP_HP]);
    assert.equal(commanded.order.target,objective);
    b.hurt(enemy,enemy.hp);
    const result=wire(b,view);
    assert.equal(result.winner,side,"the commander still sees the result");
    assert.equal(result.keeps[other],null,"the result does not reveal an unscouted keep");
    assert.deepEqual(result.events,[],"a hidden castle falling does not disclose effects");
    assert.equal(wire(b,new CommanderView(other)).keeps[other][0],0,"the defender sees their fallen keep");
  }
});

test("commander frames retain selections, upgrade stats, targets and spells",()=>{
  const b=new Battle(0,1,true),guest=client(1),view=new CommanderView(1);
  b.started=true;
  b.gold[1]=ROSTER.spore.cost+b.upgradeCost(1,"armor")+b.upgradeCost(1,"castle");
  assert.ok(perform(b,1,{kind:"upgrade",type:"castle"}));
  finish(b,1);
  const friendly=b.army(1)[0],foe=b.army(0)[0];
  foe.x=0;
  learnMeteor(b,1);
  b.events.length=0;
  applyFrame(guest,wire(b,view));
  const selected=guest.army(1)[0],seen=guest.army(0)[0];
  // Target references form cycles but the wire format must remain acyclic.
  perform(b,1,{kind:"order",ids:[view.id(friendly)],target:-1},view);
  friendly.target=foe;
  foe.target=friendly;
  friendly.slow=.85;
  perform(b,1,{kind:"cast",name:"meteor",point:{x:foe.x,z:foe.z}});
  assert.ok(perform(b,1,{kind:"recruit",type:"spore"}));
  perform(b,1,{kind:"upgrade",type:"armor"});
  finish(b,1);
  const data=wire(b,view);
  assert.ok(JSON.stringify(data).length<2500);
  applyFrame(guest,data);
  assert.equal(guest.player,1);
  assert.equal(guest.enemy,0);
  assert.equal(guest.army(1)[0],selected);
  assert.equal(selected.order.target,guest.keeps[0]);
  assert.equal(selected.target,seen);
  assert.equal(selected.slow,.85);
  assert.equal(seen.target,null,"enemy targets stay private");
  assert.deepEqual(guest.army(1).map(u=>u.type),["sword"]);
  assert.deepEqual(guest.queues[1],[{type:"spore",remaining:ROSTER.spore.build*9/10,id:1}]);
  assert.equal(guest.army(1).at(-1).max,b.army(1).at(-1).max);
  assert.equal(guest.upgrades[1].armor,1);
  assert.equal(guest.upgrades[1].castle,1);
  assert.equal(guest.cooldowns.meteor,MAGIC.meteor.cd);
  assert.equal(guest.cooldownsBySide[0].meteor,0);
  assert.equal(guest.shots[0].kind,"meteor");
  assert.equal(guest.shots[0].side,1);
  assert.deepEqual(guest.events.map(e=>e.kind),["incoming","upgrade"]);
  b.units.splice(b.units.indexOf(foe),1);
  applyFrame(guest,wire(b,view));
  assert.equal(seen.hp,0);
  assert.equal(guest.units.includes(seen),false);
  assert.equal(selected.target,null);
});

test("orders, purchases, spells and effects behind fog leave no wire trace",()=>{
  for (const side of [0,1]) {
    const data=extra=>{
      const b=new Battle(0,1,true), enemy=1-side;
      const view=new CommanderView(side);
      b.started=true;
      for(const u of b.army(enemy)) { u.x=b.keeps[enemy].x*.85; u.z=-10; }
      const start=wire(b,view);
      assert.equal(start.units.length,b.army(side).length);
      if (extra) {
        b.gold[enemy]=9908;
        for (const type of ["weapon","arrow","castle"]) {
          assert.ok(b.upgrade(enemy,type));
          finish(b,enemy);
        }
        assert.ok(b.upgrade(enemy,"armor"));
        const x=b.keeps[enemy].x*.92,z=11;
        assert.ok(b.recruit(enemy,rosterFor(enemy)[4]));
        const hidden=b.spawn(enemy,rosterFor(enemy)[4],x,z);
        learnMeteor(b,enemy);
        assert.ok(b.cast("scout",{x,z},enemy));
        assert.ok(b.cast("meteor",{x,z},enemy));
        b.event("pulse",hidden,{side:enemy});
        b.event("clash",hidden);
        b.event("fall",hidden,{side:enemy});
        b.event("hit",hidden,{side,source:"arrows"});
        b.kills[side]++;
        b.command([hidden],{x:0,z:11});
        b.army(side)[0].target=hidden;
        b.army(side)[0].order={target:hidden};
        // Disclose neither end of a projectile revealing an unseen squad.
        const friend=b.army(side)[0];
        b.shots.push({kind:"arrows",start:0,end:1,side:enemy,from:hidden,to:friend});
        b.shots.push({kind:"arrows",start:0,end:1,side,from:friend,to:hidden});
      }
      b.gold[side]=ROSTER.sword.cost;
      assert.ok(b.recruit(side,"sword"));
      b.spawn(side,"pike",b.keeps[side].x*.85,-9);
      return wire(b,view);
    };
    assert.deepEqual(data(true),data(false),"hidden actions cannot alter stats, FX or unit IDs");
  }
});

test("equipment appears on first sight, with independent projectile rank, poison and hex",()=>{
  for (const side of [0,1]) {
    const enemy=1-side,b=new Battle(0,1,true),view=new CommanderView(side),local=client(side);
    b.started=true;
    b.gold[enemy]=8000;
    const scout=b.army(side)[0];
    const troops=rosterFor(enemy).map(type=>type==="sword"?b.army(enemy)[0]:b.spawn(enemy,type,-scout.x,0));
    const archer=troops.find(u=>u.type==="bow");
    const start=wire(b,view);
    for(const type of ["weapon","weapon","armor","arrow"]) {
      assert.ok(perform(b,enemy,{kind:"upgrade",type}));
      finish(b,enemy);
    }
    assert.deepEqual(wire(b,view),start,"unseen purchases must leave no trace");
    for (const u of troops) u.x=scout.x*.55;
    const seen=wire(b,view);
    applyFrame(local,seen);
    const gear=Object.fromEntries(local.army(enemy).map(u=>[u.type,[u.weapon,u.armor,u.arrow]]));
    for(const type of ["sword","pike","horse"]) assert.deepEqual(gear[type],[2,1,0]);
    assert.deepEqual(gear.bow,[0,0,1]);
    for(const type of rosterFor(enemy).slice(4))assert.deepEqual(gear[type],[0,1,0]);
    assert.deepEqual(local.upgrades[enemy],{weapon:0,armor:0,castle:0,arrow:0});
    b.shoot(archer,scout,20);
    assert.ok(perform(b,enemy,{kind:"upgrade",type:"arrow"}));
    applyFrame(local,wire(b,view));
    assert.equal(local.army(enemy).find(u=>u.type==="bow").arrow,1);
    assert.deepEqual(local.research,[null,null],"even a visible squad cannot reveal its next upgrade");
    finish(b,enemy);
    applyFrame(local,wire(b,view));
    assert.equal(local.army(enemy).find(u=>u.type==="bow").arrow,2);
    assert.equal(local.shots[0].arrow,1,"in-flight arrows retain the technology at launch");
    b.impact(b.shots.pop());
    applyFrame(local,wire(b,view));
    assert.equal(local.army(side)[0].acid,enemy===0?3:0);
    assert.equal(local.army(side)[0].hex,enemy===1?2.5:0);
    assert.equal(local.events.at(-1).arrow,1);
    b.shoot(archer,scout,20);
    applyFrame(local,wire(b,view));
    assert.equal(local.shots[0].arrow,2);
    archer.x=-scout.x;
    assert.equal(wire(b,view).shots[0][8],2,"a visible projectile keeps its visible launch position");
    b.shots.pop();
    b.events.length=0;
    b.shoot(archer,scout,20);
    const whileHidden=wire(b,view);
    assert.equal(whileHidden.shots.length,0);
    b.impact(b.shots.pop());
    const hit=wire(b,view);
    assert.equal(Object.hasOwn(hit.events.at(-1),"arrow"),false);
    applyFrame(local,hit);
    assert.equal(local.army(side)[0].acid,enemy===0?3:0);
    assert.equal(local.army(side)[0].hex,enemy===1?2.5:0);
    assert.ok(!local.army(enemy).some(u=>u.type==="bow"));
    assert.ok(local.army(enemy).every(u=>u.arrow===0));
    archer.x=scout.x*.5;
    archer.acid=1.75;
    applyFrame(local,wire(b,view));
    const returned=local.army(enemy).find(u=>u.type==="bow");
    assert.equal(returned.arrow,2);
    assert.equal(returned.acid,1.75);
  }
});

test("visible opponents keep orders private and become untargetable after leaving sight",()=>{
  const b=new Battle(0,1,true),view=new CommanderView(1),guest=client(1);
  b.started=true;
  const u=b.army(1)[0],enemy=b.army(0)[0];
  enemy.x=-10; enemy.z=11;
  assert.equal(b.visible(1,enemy),false);
  b.towers[1].side=1;
  b.towers[1].progress=-1;
  assert.equal(b.visible(1,enemy),false);
  b.towers[1].built=true;
  assert.equal(b.visible(1,enemy),true);
  enemy.order={x:17.123,z:11.456};
  enemy.target=u;
  enemy.hold=true;
  b.shots.push({kind:"breath",start:0,end:1,side:0,from:enemy,to:u});
  b.event("pulse",enemy,{side:0});
  b.event("upgrade",enemy,{side:0,upgrade:"weapon",level:1});
  const data=wire(b,view);
  assert.equal(JSON.stringify(data).includes("17.123"),false);
  assert.deepEqual(data.events.map(e=>e.kind),["pulse"]);
  applyFrame(guest,data);
  assert.equal(guest.shots[0].kind,"breath");
  assert.equal(guest.income(1),b.income(1));
  const alias=view.id(enemy),mine=view.id(u);
  const seen=guest.units.find(q=>q.id===alias);
  assert.equal(seen.target,null);
  assert.equal(seen.order,null);
  assert.equal(seen.hold,false);
  const attack={kind:"order",ids:[mine],target:alias};
  perform(b,1,attack,view);
  assert.equal(u.order.target,enemy);
  b.towers[1].side=null;
  b.towers[1].progress=0;
  b.towers[1].built=false;
  applyFrame(guest,wire(b,view));
  assert.equal(seen.hp,0);
  assert.equal(guest.shots.length,0);
  assert.equal(guest.units.find(q=>q.id===mine).order,null);
  u.order=null;
  perform(b,1,attack,view);
  assert.equal(u.order,null,"a stale target ID must fail");
  perform(b,1,{kind:"order",ids:[mine],target:-1},view);
  assert.equal(u.order.target,b.keeps[0],"keeps remain public objectives");
});

test("both commanders can buy their own creatures and improvements",()=>{
  for (const side of [0,1]) {
    const b=new Battle(0,1,true),view=new CommanderView(side),local=client(side);
    b.started=true;
    b.gold[side]=6000;
    const mine=rosterFor(side), foreign=rosterFor(1-side);
    const recruit=type=>perform(b,side,{kind:"recruit",type});
    const improve=type=>perform(b,side,{kind:"upgrade",type,side:1-side});
    for (const type of foreign.slice(4)) assert.ok(!recruit(type));
    assert.ok(!recruit(mine[4]),"Castle I is required for specialists");
    assert.ok(!recruit(mine[5]),"Castle II is required for champions");
    for (const kind of ["missing","constructor",null]) assert.ok(!improve(kind));
    assert.equal(b.gold[side],6000);
    for (const kind of Object.keys(UPGRADES)) {
      for (const [level,cost] of UPGRADES[kind].costs.entries()) {
        const before=b.gold[side];
        assert.equal(improve(kind),true);
        assert.equal(before-b.gold[side],cost);
        assert.equal(improve(kind),false,"one active project at a time");
        assert.equal(b.upgrades[side][kind],level);
        const duration=UPGRADES[kind].times[level];
        assert.deepEqual(wire(b,view).research,[kind,duration,duration]);
        b.advanceResearch(side,duration-.25);
        applyFrame(local,wire(b,view));
        assert.deepEqual(local.research[side],{type:kind,remaining:.25,duration});
        assert.equal(local.upgrades[side][kind],level);
        assert.equal(wire(b,new CommanderView(1-side)).research,null);
        finish(b,side);
        applyFrame(local,wire(b,view));
        assert.equal(local.research[side],null);
        assert.equal(local.upgrades[side][kind],level+1);
      }
      assert.equal(improve(kind),false,"max level");
      assert.equal(b.upgrades[1-side][kind],0);
    }
    assert.equal(recruit(mine[4]).type,mine[4]);
    assert.equal(recruit(mine[5]).type,mine[5]);
    assert.ok(!recruit(mine[5]),"one flying beast at a time");
    const queued=wire(b,view);
    const times=mine.slice(4).map(type=>ROSTER[type].build*8/10);
    assert.deepEqual(queued.queue,mine.slice(4).map((type,i)=>[type,times[i],i+1]));
    applyFrame(local,queued);
    assert.equal(local.army(side).length,1);
    assert.deepEqual(local.queues[side],b.queues[side]);
    assert.equal(local.recruited[side],0);
    assert.equal(local.events.some(e=>e.kind==="spawn"),false);
    const step=n=>{for(let i=0;i<n;i++) b.step(1/30);};
    step(30);
    applyFrame(local,wire(b,view));
    assert.equal(local.queues[side][0].remaining,times[0]-1);
    assert.equal(local.queues[side][1].remaining,times[1]);
    step(Math.round(30*(times[0]-1)));
    applyFrame(local,wire(b,view));
    assert.equal(local.recruited[side],1);
    assert.equal(local.army(side).at(-1).type,mine[4]);
    assert.equal(local.events.some(e=>e.kind==="spawn"),true);
    assert.equal(local.queues[side][0].remaining,times[1]);
    step(Math.round(30*times[1]));
    applyFrame(local,wire(b,view));
    const flying=b.army(side).at(-1);
    assert.equal(flying.type,mine[5]);
    assert.equal(local.recruited[side],2);
    assert.equal(local.queues[side].length,0);
    assert.deepEqual(local.upgrades[side],b.upgrades[side]);
    assert.equal(local.keeps[side].max,b.keeps[side].max);
    assert.equal(local.keeps[side].hp,b.keeps[side].hp);
    assert.deepEqual(local.army(side).map(u=>u.max),b.army(side).map(u=>u.max));
    perform(b,side,{kind:"order",ids:[view.id(flying)],point:{x:0,z:6}},view);
    assert.deepEqual(flying.order,{x:0,z:6},"fliers hover over water");
  }
});

test("rallies and training refunds stay private, reject malformed orders and survive queue changes",()=>{
  for (const side of [0,1]) {
    const b=new Battle(0,1,true),other=1-side,me=client(side);
    const mine=new CommanderView(side),theirs=new CommanderView(other);
    const send=action=>perform(b,side,action,mine);
    const rally={kind:"rally",point:{x:side?9.37:-9.37,z:4.08}};
    const cancel=(index,id)=>send({kind:"cancel",index,id});
    assert.ok(!send(rally),"countdown");
    assert.deepEqual(b.rallies,[null,null]);
    b.started=true;
    b.gold[side]=900;
    b.gold[other]=900;
    const foreign=b.recruit(other,"bow");
    const before=wire(b,theirs);
    assert.ok(send(rally));
    for (const point of [undefined,[],false,{},1,{x:null,z:0},{x:NaN,z:0},{x:Infinity,z:0},
      {x:1,z:"1"},{x:26.1,z:0},{x:-27,z:0},{x:0,z:15.1},{x:0,z:-1e40}]) {
      assert.ok(!send({kind:"rally",point}));
    }
    assert.ok(!send({kind:"rally",point:null,side:other}));
    assert.deepEqual(b.rallies[side],rally.point);
    const recruit=()=>send({kind:"recruit",type:"bow"});
    const a=recruit(),c=recruit(),d=recruit();
    assert.equal(a.id,foreign.id,"IDs are issued independently by each side");
    const spent=b.gold[side];
    for (const index of [undefined,null,"0",false,-1,.1,4,9,10,NaN,Infinity,1e40]) assert.ok(!cancel(index,a.id));
    for (const id of [undefined,null,"1",true,-1,0,.5,NaN,Infinity,2**53,c.id]) assert.ok(!cancel(0,id));
    assert.ok(!send({kind:"cancel",side:other,index:0,id:foreign.id}));
    assert.equal(b.gold[side],spent);
    assert.ok(cancel(1,c.id));
    assert.ok(!cancel(1,c.id),"a repeated tap cannot cancel the next identical item");
    assert.ok(!cancel(2,d.id),"the index must still match");
    assert.equal(b.gold[side],spent+ROSTER.bow.cost);
    assert.deepEqual(wire(b,theirs),before,"opponent sees no rally, refund, queue or gold changes");
    applyFrame(me,wire(b,mine));
    assert.deepEqual(me.rallies[side],rally.point);
    assert.equal(me.rallies[other],null);
    assert.deepEqual(me.queues[side],[a,d]);
    assert.deepEqual(me.queues[other],[]);
    b.train(side,ROSTER.bow.build);
    assert.ok(!cancel(0,a.id),"late cancellation cannot refund a deployed squad");
    assert.ok(cancel(0,d.id));
    const newest=recruit();
    assert.ok(newest.id>d.id);
    assert.ok(!cancel(0,d.id),"a reused index needs the new ID");
    const clear={kind:"rally",point:null};
    assert.ok(send(clear));
    applyFrame(me,wire(b,mine));
    assert.deepEqual(me.rallies,[null,null]);
    assert.equal(me.queues[side][0].id,newest.id);
    assert.deepEqual(b.queues[other],[foreign]);
    b.winner=other;
    assert.ok(!send(rally));
    assert.ok(!cancel(0,newest.id));
  }
});

test("both players see tower construction, contest, projectiles and loss without hidden troop positions",()=>{
  for (const side of [0,1]) {
    const other=1-side,index=side,b=new Battle(0,1,true),site=b.towers[index];
    const views=[0,1].map(s=>new CommanderView(s)),clients=[client(0),client(1)];
    const update=()=>views.forEach((v,i)=>{
      const c=clients[i],data=wire(b,v),s=c.towers[index];
      applyFrame(c,data);
      assert.equal(c.shrines[index],s,"render object is stable");
      assert.deepEqual([s.side,s.progress,s.built,s.remaining,s.contested],data.shrines[index]);
      assert.equal(c.income(i),b.income(i));
      assert.equal(s.cooldown,0,"the internal attack timer is private");
    });
    const scout=b.army(side)[0],foe=b.army(other)[0],home=scout.x;
    scout.x=site.x;scout.z=site.z;
    b.capture(TOWER.capture);
    assert.equal(site.side,side);
    scout.x=home;scout.z=0;
    const build=(player,i)=>perform(b,player,{kind:"tower",index:i,cost:0,side});
    b.gold.fill(TOWER.cost);
    assert.ok(!build(side,index),"countdown");
    b.started=true;
    const gold=[...b.gold];
    for(const i of [null,undefined,"0","1",.5,-1,2,[],{},true]) assert.ok(!build(side,i));
    assert.ok(!build(other,index),"an opponent cannot spend the owner's gold");
    assert.deepEqual(b.gold,gold);
    assert.equal(build(side,index),true);
    assert.ok(!build(side,index),"duplicate order");
    assert.equal(b.gold[side],gold[side]-TOWER.cost);
    b.capture(1.5);
    update();
    for (const c of clients) {
      assert.equal(c.towers[index].remaining,TOWER.build-1.5);
      assert.deepEqual(c.events.map(e=>e.kind),["capture","build"]);
      assert.equal(c.army(c.enemy).length,0);
    }
    b.events.length=0;
    scout.x=foe.x=site.x;scout.z=foe.z=site.z;
    b.capture(1);
    update();
    for (const c of clients) {
      assert.equal(c.towers[index].contested,true);
      assert.equal(c.towers[index].remaining,TOWER.build-1.5,"building pauses under contest");
    }
    scout.x=home;scout.z=0;
    foe.x=TOWER.range-.2;
    b.capture(TOWER.build-1.5);
    update();
    for (const c of clients) {
      assert.equal(c.towers[index].contested,false);
      assert.equal(c.towers[index].remaining,0);
      assert.equal(c.towers[index].built,true);
      assert.ok(c.events.some(e=>e.kind==="built"));
      assert.equal(c.shots[0].kind,"tower");
      assert.equal(c.shots[0].side,side);
    }
    foe.x=-home;foe.z=0;
    update();
    assert.equal(clients[side].shots.length,0,"a retreating target's position is never disclosed");
    foe.x=site.x;foe.z=site.z;
    b.capture(TOWER.capture*2);
    update();
    assert.ok(clients.every(c=>c.towers[index].hp===TOWER.hp));
    b.hurt(site,site.hp,true,false,other);
    update();
    for (const c of clients) {
      assert.equal(c.towers[index].side,null);
      assert.equal(c.towers[index].built,false);
      assert.ok(c.events.some(e=>e.kind==="lost"));
    }
    b.capture(TOWER.capture);
    update();
    assert.ok(clients.every(c=>c.towers[index].side===other));
  }
});

test("authoritative server accepts only legal orders from each commander",()=>{
  const b=new Battle(0,1,true),u=b.army(0)[0],v=b.army(1)[0],point={x:4,z:0};
  b.gold.fill(2*ROSTER.pike.cost);
  const initial=b.gold[0];
  perform(b,1,{kind:"recruit",type:"sword"});
  perform(b,1,{kind:"upgrade",type:"castle"});
  assert.equal(b.units.length,2,"one sword squad per side");
  assert.deepEqual(b.queues,[[],[]],"countdown blocks recruitment");
  assert.equal(b.upgrades[1].castle,0);
  b.started=true;
  for (const action of [null,{},false,{kind:"recruit",type:"missing"},{kind:"order",point},
    {kind:"order",ids:[u.id],target:u.id},{kind:"order",ids:[v.id],point},
    {kind:"order",ids:[u.id],target:-1},{kind:"order",ids:[u.id],point:{x:NaN,z:0}},
    {kind:"order",ids:[u.id],point:{x:"1",z:0}},{kind:"order",ids:[u.id],point:{x:1e60,z:0}},
    {kind:"cast",name:"nonexistent",point},{kind:"cast",name:"heal",point:{}}]) perform(b,0,action);
  assert.equal(u.order,null);
  assert.equal(v.order,null);
  assert.equal(b.events.length,0);
  perform(b,0,{kind:"order",ids:[u.id,666,v.id],point});
  assert.deepEqual(u.order,point);
  assert.equal(v.order,null,"ignore foreign and absent squads while ordering survivors");
  perform(b,0,{kind:"order",ids:[u.id],target:-2});
  assert.equal(u.order.target,b.keeps[1]);
  perform(b,0,{kind:"order",ids:[u.id],hold:true});
  assert.equal(u.hold,true);
  for (const side of [0,1]) learnMeteor(b,side);
  assert.ok(!perform(b,0,{kind:"cast",name:"meteor",point,side:1}));
  assert.equal(b.shots.length,0);
  perform(b,0,{kind:"cast",name:"meteor",point});
  assert.equal(b.shots.length,1);
  assert.equal(b.shots[0].side,0);
  perform(b,1,{kind:"cast",name:"meteor",point});
  assert.equal(b.shots[1].side,1);
  for (let i=0;i<12;i++) perform(b,0,{kind:"recruit",type:"pike",side:1,cost:0});
  assert.equal(b.gold[0],initial%ROSTER.pike.cost);
  assert.equal(b.gold[1],initial);
});

test("offline game never attempts to start an online room",async t=>{
  t.after(()=>delete globalThis.location);
  globalThis.location=new URL("file:///index.html?join=abCd23zz");
  assert.equal(joinCode(),"ABCD23ZZ");
  assert.equal(await probeServer(),false);
});

test("late-game troop losses no longer decay the castle or disclose its state",()=>{
  for(const side of [0,1]) {
    const b=new Battle(0,1,true),opponent=1-side;
    b.started=true;b.time=201;
    b.hurt(b.keeps[opponent],2);
    const victim=b.army(opponent)[0];
    victim.hp=.01;victim.acid=1;
    b.step(1/30);
    const view=new CommanderView(side);
    const own=wire(b,new CommanderView(opponent)),blind=wire(b,view);
    assert.equal(own.keeps[opponent][0],KEEP_HP-2);
    assert.ok(!own.events.some(e=>e.kind==="eclipse"));
    assert.equal(blind.keeps[opponent],null);
    assert.ok(!blind.events.some(e=>e.kind==="eclipse"));
    b.army(side)[0].x=b.keeps[opponent].x*.4;
    const scouted=wire(b,view);
    assert.equal(scouted.keeps[opponent][0],KEEP_HP-2);
  }
});
