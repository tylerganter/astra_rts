import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,REALMS,TOWER,BUFF,rosterFor,distance,direction} from "../src/battle.js";
import {MAPS} from "../src/maps.js";
import {frame,CommanderView,validState,startView,perform} from "../src/network.js";
import {weapons} from "../src/icons.js";

const dt=1/30;
function advance(b,seconds) {
  for (let i=0;i<Math.round(seconds/dt);i++) b.step(dt);
}
function world(factions=[2,3],map=0) {
  const b=new Battle(0,1,true,{factions,map});
  b.units.length=0;
  b.started=true;
  return b;
}
const same=(n,m)=>assert.ok(Math.abs(n-m)<1e-6,n+" should equal "+m);

function completeCastle(b,side) {
  b.gold[side]+=b.upgradeCost(side,"castle");
  assert.ok(b.upgrade(side,"castle"));
  b.advanceResearch(side,b.research[side].duration);
}

test("each faction brings a different specialist at Castle I and champion at Castle II",()=>{
  const champions=["dragon","moth","leviathan","smith"],specialists=["sage","spore","jelly","phoenix"];
  for(const faction of REALMS.keys()) {
    const b=world([faction,faction]);
    const [special,champion]=rosterFor(faction).slice(4);
    assert.deepEqual([special,champion],[specialists[faction],champions[faction]]);
    for(const id of b.roster(0)) assert.ok(weapons[id],id+" needs a distinct field badge");
    assert.equal(ROSTER[champion].count,1);
    assert.equal(ROSTER[champion].elite,true);
    assert.equal(Boolean(ROSTER[champion].flying),faction<2);
    for(const side of [0,1]) {
      b.gold[side]=1000;
      assert.match(b.recruitError(side,special),/castle/);
      assert.match(b.recruitError(side,champion),/castle/);
      completeCastle(b,side);
      assert.ok(b.recruit(side,special));
      assert.ok(b.recruit(side,special));
      assert.equal(b.recruit(side,champion),null);
      completeCastle(b,side);
      assert.ok(b.recruit(side,champion));
      assert.match(b.recruitError(side,champion),/training/);
      b.train(side,30);
      assert.equal(b.army(side).filter(u=>u.type===champion).length,1);
      assert.match(b.recruitError(side,champion),/one champion/);
    }
  }
});

test("a Castle I Sunbird raids within pike reach and remains highly vulnerable to arrows",()=>{
  const b=world([3,0]);
  b.gold[0]=ROSTER.phoenix.cost;
  assert.equal(b.recruit(0,"phoenix"),null);
  completeCastle(b,0);
  assert.ok(b.recruit(0,"phoenix"));
  advance(b,ROSTER.phoenix.build);
  const [bird]=b.army(0);
  assert.equal(bird.type,"phoenix");
  assert.equal(b.upgrades[0].castle,1);
  assert.ok(ROSTER.phoenix.reach<ROSTER.pike.reach);
  assert.ok(ROSTER.phoenix.speed>ROSTER.horse.speed);
  bird.x=-8;bird.z=0;bird.order=null;
  const sword=b.spawn(1,"sword",-6,0);
  assert.ok(!b.canHit(sword,bird));
  for (const kind of ["pike","bow"]) {
    const counter=b.spawn(1,kind,-5.2,0);
    assert.ok(b.canHit(counter,bird));
    const hp=bird.hp;
    b.attack(counter,bird);
    if(kind==="bow") b.impact(b.shots.shift());
    assert.ok(hp-bird.hp>=ROSTER[kind].damage*(kind==="bow"?2:1));
  }
});

test("Moon moth speeds the claim only after a guard falls, including fractional ticks",()=>{
  for(const side of [0,1]) for(const siteIndex of [0,2,4]) {
    const b=world([1,1]),s=b.towers[siteIndex];
    const moth=b.spawn(side,"moth",s.x,s.z);
    b.spawn(side,"sword",s.x+.5,s.z);
    s.side=1-side;s.progress=direction(1-side);
    b.capture(1);
    same(s.progress,direction(1-side));
    const defender=b.spawn(1-side,"moth",s.x,s.z);
    b.capture(1);
    assert.equal(s.contested,true);
    same(s.progress,direction(1-side));
    defender.hp=0;
    b.hurt(s,TOWER.wardHP,true,false,side);
    b.capture(.75);
    assert.equal(s.side,null);
    same(s.progress,.5*direction(side));
    // Leaving cuts the bonus immediately, without erasing earned progress.
    moth.z+=TOWER.radius+1;
    b.capture(1.49);
    assert.equal(s.side,null);
    b.capture(.01);
    assert.equal(s.side,side);
  }
});

test("only the moth speeds the claim following a tower breach",()=>{
  for(const type of ["smith","moth","dragon","leviathan"]) {
    const b=world([REALMS.findIndex((_,id)=>rosterFor(id).includes(type)),0]);
    const s=b.towers[0];
    Object.assign(s,{side:1,built:true,progress:-1});
    b.spawn(0,type,s.x,s.z);
    const claim=TOWER.capture/(type==="moth"?2:1);
    b.capture(15);
    assert.ok(s.built && s.side===1);
    assert.equal(s.hp,TOWER.hp);
    b.hurt(s,s.hp);
    b.capture(claim*.5);
    assert.equal(s.built,false);
    assert.equal(s.side,null);
    same(s.progress,.5);
    b.capture(claim*.5);
    assert.equal(s.side,0);
  }
});

test("the Titan's slam stops clustered ground troops without stunning fliers or allies",()=>{
  for(const rank of [0,1,2]) {
    const b=world([3,0]);
    b.upgrades[0].weapon=rank;
    const titan=b.spawn(0,"smith",-7,0),target=b.spawn(1,"sword",-5,0);
    const horse=b.spawn(1,"horse",-5,3),flying=b.spawn(1,"dragon",-5,1);
    const friend=b.spawn(0,"pike",-5,-2),far=b.spawn(1,"bow",-5,-ROSTER.smith.slamRadius-.1);
    horse.run=5;
    b.attack(titan,target);
    const damage=ROSTER.smith.damage*(1+rank*BUFF.weapon/100);
    same(target.max-target.hp,damage);
    same(horse.max-horse.hp,damage*.5);
    same(horse.stun,1);
    assert.equal(horse.run,0);
    for(const u of [friend,far,flying]) {
      assert.equal(u.max,u.hp);
      assert.equal(u.stun,0);
    }
    const before=horse.hp;
    b.attack(titan,target);
    assert.equal(horse.hp,before);
    assert.equal(b.events.filter(e=>e.kind==="hammer").length,1);
  }
});

test("the Leviathan swims across every river off-deck, in both directions, and walks at normal speed on bridges",()=>{
  for(const map of MAPS) for(const c of map.channels) for(const side of [0,1]) {
    const b=world([2,2],map),dir=direction(side);
    const z=Array.from({length:map.maxZ*2-1},(_,i)=>i-map.maxZ+1)
      .find(z=>c.lanes.every(l=>Math.abs(l.z-z)>l.half+3.2));
    assert.ok(Number.isFinite(z));
    const unit=b.spawn(side,"leviathan",c.x-dir*(c.edge+1),z);
    const destination={x:c.x+dir*(c.edge+1),z};
    b.command([unit],destination);
    const seen=new Set();
    for(let i=0;i<150 && unit.order;i++) {
      const water=b.nav.inWater(unit),x=unit.x,remaining=distance(unit,destination);
      b.step(dt);
      if(remaining>.45) {
        same(unit.z,z);
        same((unit.x-x)*dir,ROSTER.leviathan.speed*dt*1.12*(water?1.65:1));
        seen.add(water);
      }
    }
    assert.equal(seen.size,2);
    assert.ok(distance(unit,destination)<.36,map.name);
    unit.x=c.x;unit.z=c.lanes[0].z;
    assert.equal(b.nav.inWater(unit),false);
    b.command([unit],{x:c.x+dir*2,z:unit.z});
    b.step(dt);
    same((unit.x-c.x)*dir,ROSTER.leviathan.speed*dt*1.12);
  }
});

test("a swimmer can shelter in deep water but still be shot or attacked from a nearby bank",()=>{
  const b=world([2,3],1);
  const u=b.spawn(0,"leviathan",0,0);
  const sword=b.spawn(1,"sword",7,0),bow=b.spawn(1,"bow",7,3);
  assert.equal(b.canHit(sword,u),false);
  assert.equal(b.canHit(bow,u),true);
  b.command([sword,bow],null,u);
  assert.equal(sword.order,null);
  assert.equal(bow.order.target,u);
  u.x=5;
  assert.equal(b.canHit(sword,u),true);
  b.command([sword],null,u);
  advance(b,.1);
  assert.ok(u.hp<u.max && sword.x>=b.map.channels[0].edge);
  u.x=8;
  assert.ok(b.canHit(sword,u));
});

test("a duel keeps swim destinations, champion locks and raider orders intact in both seats",()=>{
  for(const side of [0,1]) {
    const b=world(side?[3,2]:[2,3],1);
    const u=b.spawn(side,"leviathan",direction(side)*-9,0);
    perform(b,side,{kind:"order",ids:[u.id],point:{x:0,z:0}});
    assert.deepEqual(u.order,{x:0,z:0});
    b.gold[1-side]=ROSTER.phoenix.cost+ROSTER.smith.cost;
    assert.ok(!perform(b,1-side,{kind:"recruit",type:"phoenix"}));
    completeCastle(b,1-side);
    assert.ok(perform(b,1-side,{kind:"recruit",type:"phoenix"}));
    assert.ok(!perform(b,1-side,{kind:"recruit",type:"smith"}));
    advance(b,2.4);
    const view=new CommanderView(side),packet=JSON.parse(JSON.stringify(frame(b,0,view)));
    assert.ok(validState(packet,side));
    const local=startView(side,packet),[copy]=local.army(side);
    assert.equal(copy.type,"leviathan");
    assert.ok(local.nav.inWater(copy));
    assert.ok(Math.abs(copy.x-u.x)<.01);
    assert.deepEqual(local.queues[1-side],[]);
    assert.deepEqual(local.roster(1-side).slice(4),["phoenix","smith"]);
  }
});

test("the bot sends fliers on raids and reserves Titans for assaults from either seat",()=>{
  for (const player of [0,1]) {
    for(const [faction,scout] of [[1,"moth"],[3,"phoenix"],[3,"horse"]]) {
      const b=new Battle(player,1,false,{factions:[faction,faction],map:3});
      const side=b.enemy, x=b.keeps[side].x+direction(side)*6;
      b.units.length=0;
      const types=scout==="horse"?["smith","horse"]:["horse",scout];
      const pair=types.map(type=>b.spawn(side,type,x,1));
      b.raid(pair,[]);
      assert.ok(pair[1].order,scout+" should raid");
      assert.ok(!pair[0].order,types[0]+" should remain available");
    }
  }
});
