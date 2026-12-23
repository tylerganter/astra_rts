import test from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,TOWER,MAGIC,POWER_TIERS,SIEGE_BONUS,KEEP_HP,BASE_INCOME,SITE_INCOME,UPGRADES,
  powerChoices,direction,groundPoint} from "../src/battle.js";

function skirmish(player=0) {
  const b=new Battle(player,1,true);
  b.started=true;
  b.units=[];
  return b;
}
const advance=(b,s)=>{for(let i=0;i<Math.round(s*30);i++) b.step(1/30)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" != "+b);
function learn(b,side,name) {
  const tiers=powerChoices(side);
  const i=tiers.findIndex(row=>row.includes(name));
  assert.ok(i!==-1,"unavailable power "+name);
  if(b.points[side]<POWER_TIERS[i]) b.earn(side,POWER_TIERS[i]-b.points[side]);
  while(b.powers[side].length<i) assert.ok(b.learn(side,tiers[b.powers[side].length][0]));
  assert.ok(b.learn(side,name));
}
function cast(b,side,name,p) {
  learn(b,side,name);
  assert.ok(b.cast(name,p,side));
}

test("groves start neutral, block income under attack and change hands in two stages",()=>{
  for(const side of [0,1]){
    const b=skirmish(side),land=b.towers[side+2],other=1-side;
    assert.equal(b.income(side),BASE_INCOME);
    assert.equal(land.side,null);
    assert.equal(b.buildTower(side,side+2),false);
    const guard=b.spawn(side,"pike",land.x-1.4,land.z);
    b.command([guard],null,null,true);
    advance(b,TOWER.capture);
    assert.equal(land.side,side);
    assert.equal(b.income(side),BASE_INCOME+SITE_INCOME);
    const raider=b.spawn(other,"pike",land.x+1.4,land.z);
    guard.cooldown=raider.cooldown=20;
    b.command([guard],null,null,true);
    b.command([raider],null,null,true);
    advance(b,4);
    assert.equal(land.contested,true);
    assert.equal(land.progress,direction(side));
    assert.equal(b.income(side),BASE_INCOME);
    b.hurt(guard,guard.max);
    advance(b,TOWER.capture);
    assert.equal(land.side,side,"unarmed presence cannot break the guard");
    b.hurt(land,land.hp,true,false,other);
    assert.equal(land.side,null);
    advance(b,TOWER.capture);
    assert.equal(land.side,other);
    assert.equal(b.income(other),BASE_INCOME+SITE_INCOME);
    assert.equal(b.buildTower(other,side+2),false);
    assert.deepEqual(b.events.filter(e=>e.kind==="capture" || e.kind==="lost").map(e=>e.side),[side,side,other]);
  }
});

test("three sites buy Armor I sooner than one, and retaking territory cuts the lead",()=>{
  for(const flip of [false,true]){
    const b=skirmish();
    b.gold=[0,0];
    b.towers[2].side=0;b.towers[3].side=1;
    b.towers[0].side=b.towers[1].side=0;
    advance(b,10);
    if(flip)b.towers[0].side=1;
    advance(b,25);
    close(b.gold[0]-b.gold[1],flip?30:105);
    assert.equal(b.upgrade(0,"armor"),!flip);
    assert.equal(b.upgrade(1,"armor"),false);
    advance(b,flip?60/9:13);
    assert.equal(b.gold[1],UPGRADES.armor.costs[0]);
  }
});

test("combat XP is a finite budget even through healing, armor and lethal overkill",()=>{
  for(const type of Object.keys(ROSTER)){
    const b=skirmish(),u=b.spawn(1,type,1,0),cost=ROSTER[type].bounty??ROSTER[type].cost;
    b.hurt(u,u.hp*.5,true,true);
    close(b.points[0],cost*.25);
    u.hp=u.max;
    b.gold[1]=500;
    assert.ok(b.upgrade(1,"armor"));b.advanceResearch(1,UPGRADES.armor.times[0]);
    b.hurt(u,u.hp*.5,true,true);
    close(b.points[0],cost*.25);
    b.hurt(u,u.hp*4,true,true);
    b.hurt(u,1,true,true);
    close(b.points[0],cost);close(b.points[1],cost*.25);
    assert.equal(b.kills[0],1);
  }
});

test("passive fire, spells, secondary corrosion and siege damage cannot generate powers",()=>{
  const b=skirmish();
  for(const kind of ["bolt","tower","meteor"]) {
    const to=b.spawn(1,"bow",0,0);to.hp=1;
    b.impact({kind,side:0,to,damage:50,from:{x:6,z:0}});
  }
  const u=b.spawn(1,"sword",0,0);u.acid=1;u.hp=1;
  advance(b,1);
  b.attack(b.spawn(0,"sword",17,0),b.keeps[1]);
  assert.equal(b.kills[0],4);
  assert.deepEqual(b.points,[0,0]);
});

test("the hero and first power unlock at 200, with steeper thresholds for each later choice",()=>{
  assert.deepEqual(POWER_TIERS,[200,600,1400,3000]);
  const b=skirmish(),hero=b.heroType(0);
  b.gold[0]=ROSTER[hero].cost;
  for(const [i,threshold] of POWER_TIERS.entries()) {
    const spell=b.choices(0)[i][0];
    b.earn(0,threshold-1-b.points[0]);
    assert.equal(b.learn(0,spell),false);
    assert.equal(b.events.filter(e=>e.kind==="unlock").length,i);
    if(i===0) assert.equal(b.recruit(0,hero),null);
    b.earn(0,1);
    assert.equal(b.events.at(-1).kind,"unlock");
    assert.equal(b.events.at(-1).tier,i+1);
    if(i===0) assert.ok(b.recruit(0,hero));
    assert.ok(b.learn(0,spell));
    assert.equal(b.points[0],threshold);
  }
});

test("points unlock each tier once and never let a player learn both branches or skip ahead",()=>{
  for(const side of [0,1]){
    const b=skirmish(side), choices=powerChoices(side), p={x:0,z:0};
    const targets=()=>{
      b.spawn(0,"sword",0,0).hp=90;
      if(side) b.spawn(1,"sword",2,0);
    };
    targets();
    assert.ok(!b.learn(side,choices[0][0]));
    assert.ok(!b.cast(choices[0][0],p));
    assert.ok(!b.learn(2,"heal"));
    b.earn(side,POWER_TIERS[3]+1000);
    b.earn(side,1);
    assert.deepEqual(b.events.filter(e=>e.kind==="unlock").map(e=>e.tier),[1,2,3,4]);
    assert.ok(!b.learn(side,choices[3][0]));
    for(const [i,pair] of choices.entries()) {
      assert.ok(!b.learn(side,powerChoices(1-side)[i][0]));
      assert.ok(b.learn(side,pair[0]));
      assert.ok(!b.learn(side,pair[1]));
      assert.ok(!b.cast(pair[1],p));
      for (const bad of [null,{}, {x:NaN,z:0},{x:0,z:16},{x:-27,z:0}]) assert.ok(!b.cast(pair[0],bad));
      assert.ok(b.cast(pair[0],p));
      assert.ok(!b.cast(pair[0],p));
    }
    advance(b,70);
    assert.equal(b.zones.length,0);
    targets();
    assert.ok(b.cast(choices[0][0],p));
    b.winner=side;
    assert.ok(!b.cast(choices[1][0],p));
    assert.equal(b.points[side],POWER_TIERS[3]);
  }
});

test("an unlocked tier raises direct siege damage even before picking a spell",()=>{
  for (const side of [0,1]) {
    const b=skirmish(side), u=b.spawn(side,"sword",17*direction(side),0),k=b.keeps[1-side];
    b.attack(u,k);
    const base=KEEP_HP-k.hp;
    for(const [i,threshold] of POWER_TIERS.entries()) {
      for(const [points,rank] of [[threshold-1,i],[threshold,i+1]]) {
        b.earn(side,points-b.points[side]);
        const prev=k.hp;b.attack(u,k);
        close(prev-k.hp,base*(1+SIEGE_BONUS*rank/100));
      }
    }
  }
});

test("Lantern Sight temporarily reveals a castle and troops without sharing opponent vision",()=>{
  const b=skirmish(),k=b.keeps[1], enemy=b.spawn(1,"bow",16,0);
  b.command([enemy],null,null,true);
  const before=b.vision(1);
  assert.equal(b.visible(0,enemy),false);
  cast(b,0,"scout",k);
  assert.equal(b.visible(0,k),true);assert.equal(b.visible(0,enemy),true);
  assert.deepEqual(b.vision(1),before);
  advance(b,MAGIC.scout.duration);
  assert.equal(b.visible(0,k),false);assert.equal(b.visible(0,enemy),false);
});

test("Hard scouts the approach before a siege using a legal point for either faction",()=>{
  for(const side of [0,1]) {
    const b=new Battle(1-side,2);
    const army=b.army(side);
    b.command(army,null,b.keeps[1-side]);
    b.earn(side,POWER_TIERS[0]);b.castForBot(army,[]);
    assert.equal(b.zones[0]?.name,"scout");
    assert.ok(b.keepVisible(side,b.keeps[1-side]));
  }
});

test("Bloom Burst heals living allies once, before the next tick, capped at full health",()=>{
  const b=skirmish(),u=b.spawn(0,"pike",0,0),far=b.spawn(0,"pike",10,0);
  const near=b.spawn(0,"bow",3,0),dead=b.spawn(0,"sword",1,0);
  u.lastHurt=far.lastHurt=near.lastHurt=b.time;
  u.hp=far.hp=95;near.hp-=12;dead.hp=0;
  cast(b,0,"heal",u);
  close(u.hp,155);close(near.hp,near.max);close(far.hp,95);close(dead.hp,0);
  assert.equal(b.zones.length,0);
  assert.equal(u.effects.heal,MAGIC.heal.flash);
  b.hurt(u,40);
  far.x=-2;
  advance(b,3);
  close(u.hp,115);close(far.hp,95);
  assert.ok(!u.effects?.heal);
});

test("empty casts and imperceptible wounds leave powers ready without probing the fog",()=>{
  const b=skirmish(),u=b.spawn(0,"sword",-18,0),enemy=b.spawn(1,"bow",16,0);
  b.powers[0]=["heal","ward","mirage"];
  u.hp=u.max-2e-12;
  assert.equal(b.cast("heal",u),false);
  assert.equal(b.cast("ward",enemy),false);
  assert.equal(b.cast("mirage",enemy),false);
  assert.deepEqual(b.events,[]);
  for(const name of b.powers[0]) assert.equal(b.cooldowns[name],0);
  u.hp=4.4;
  assert.ok(b.cast("heal",u));
  assert.equal(b.events.find(e=>e.kind==="float").text,"+60");
  close(u.hp,64.4);
});

test("Ward travels with the original squad, expires on time and skips late arrivals",()=>{
  const b=skirmish(),u=b.spawn(0,"pike",0,0),far=b.spawn(0,"pike",10,0);
  cast(b,0,"ward",u);
  u.x=-10;far.x=0;
  b.hurt(u,100);b.hurt(far,100);
  close(u.hp,u.max-50);close(far.hp,far.max-100);
  advance(b,MAGIC.ward.duration);
  const hp=u.hp;
  b.hurt(u,100);close(u.hp,hp-100);
  assert.ok(!u.effects?.ward);
});

test("Hallucinations follow the victim until expiry and waste alternating attacks",()=>{
  const b=skirmish(1),source=b.spawn(0,"sword",-1,0),victim=b.spawn(1,"sword",1,0);
  cast(b,1,"mirage",source);
  b.attack(source,victim);close(victim.hp,victim.max);
  b.attack(source,victim);close(victim.hp,victim.max-ROSTER.sword.damage);
  b.attack(source,victim);close(victim.hp,victim.max-ROSTER.sword.damage);
  source.x=-9;
  b.attack(source,victim);close(victim.hp,victim.max-ROSTER.sword.damage*2);
  b.attack(source,victim);close(victim.hp,victim.max-ROSTER.sword.damage*2);
  b.time=MAGIC.mirage.duration;
  b.attack(source,victim);b.attack(source,victim);
  close(victim.hp,victim.max-ROSTER.sword.damage*4);
});

test("roots trap ground troops but leave fliers free, acid and moths slow moving troops",()=>{
  for(const id of ["roots","swarm","rain"]){
    const b=skirmish(),side=id==="roots"?0:1;
    const ground=b.spawn(1-side,"sword",0,0),flying=b.spawn(1-side,side?"dragon":"moth",0,0);
    cast(b,side,id,{x:0,z:0});
    for(const u of [ground,flying]) b.command([u],{x:9,z:0});
    advance(b,1);
    assert.ok(ground.hp<ground.max);
    if(id==="roots") {
      close(ground.x,0);assert.ok(flying.x>3);close(flying.hp,flying.max);
    }else {
      assert.ok(ground.x>1 && ground.x<2);assert.ok(flying.x<3);
      if(id==="swarm"){
        const victim=b.spawn(side,"sword",ground.x+2,0);
        b.attack(ground,victim,1);close(victim.max-victim.hp,ROSTER.sword.damage*.55);
      }
    }
  }
});

test("the stampede front hits once, pushes along walkable ground and misses airborne units",()=>{
  const b=skirmish(), ground=b.spawn(1,"pike",-5,8), air=b.spawn(1,"moth",-5,8);
  ground.hold=air.hold=true;
  cast(b,0,"stampede",ground);
  advance(b,.9);close(ground.hp,ground.max);
  advance(b,1.5);close(ground.hp,ground.max-142);close(air.hp,air.max);
  assert.ok(ground.x>-5);assert.deepEqual({x:ground.x,z:ground.z},groundPoint(ground.x,ground.z));
  assert.equal(b.events.filter(e=>e.kind==="trample").length,1);
});

test("the herd spans a lane in either direction and leaves safe ground behind",()=>{
  for(const side of [0,1]) {
    const b=skirmish(side),d=direction(side);
    b.powers[side]=["stampede"];
    const corner=b.spawn(1-side,"pike",5*d,4);
    const behind=b.spawn(1-side,"sword",-4*d,7);
    const outside=b.spawn(1-side,"pike",0,4.6);
    assert.ok(b.cast("stampede",{x:0,z:0}));
    b.time=1.2;b.advancePowers(1.2);
    behind.z=0;
    b.time=2.4;b.advancePowers(1.2);
    assert.equal(corner.hp,corner.max-142);
    assert.equal(behind.hp,behind.max);
    assert.equal(outside.hp,outside.max);
    assert.equal(b.zones.length,0);
  }
});

test("Tide saves Undertow when the only visible enemies are flying",()=>{
  const b=skirmish(),ally=b.spawn(0,"sword",-5,0),dragon=b.spawn(1,"dragon",0,0);
  b.powers[0]=["undertow"];
  b.castForBot([ally],[dragon],0);
  assert.equal(b.cooldowns.undertow,0);
  const rank=b.spawn(1,"horse",0,1);
  b.castForBot([ally],[dragon,rank,b.spawn(1,"sword",1,2)],0);
  assert.equal(b.cooldowns.undertow,MAGIC.undertow.cd);
});

test("meteor telegraphs long enough to dodge and never damages a castle",()=>{
  const b=skirmish(),target=b.spawn(1,"bow",-2,0),horse=b.spawn(1,"horse",2,0);
  target.hold=true;b.command([horse],{x:13,z:0});
  cast(b,0,"meteor",{x:0,z:0});
  advance(b,2);close(target.hp,target.max);
  advance(b,.75);close(horse.hp,horse.max);close(target.hp,target.max-155);
  assert.equal(b.keeps[1].hp,KEEP_HP);
});

test("final powers need an army to break the gate and expire cleanly",()=>{
  for(const [name,side,multiplier] of [["solar",0,1.85],["siege",0,2.7],["siege",1,2.7],["eclipse",1,1]]){
    const b=skirmish(side),k=b.keeps[1-side];
    const u=b.spawn(side,"sword",k.x-direction(side)*4.1,0);
    u.hold=true;u.cooldown=2;
    cast(b,side,name,k);
    advance(b,1);close(k.hp,k.max);
    const prev=k.hp;
    b.attack(u,k);
    const damage=prev-k.hp;
    if(name==="eclipse"){
      const flag=b.towers[0];flag.side=0;flag.built=true;
      b.zones[0].x=flag.x;b.zones[0].z=flag.z;
      const t=b.spawn(side,"pike",flag.x,flag.z);
      b.capture(.1);assert.equal(b.shots.length,0);
      b.zones[0].x=k.x;b.zones[0].z=k.z;
      b.step(1/30);assert.ok(!b.shots.some(s=>s.kind==="bolt"));
      b.hurt(t,1000);
    }
    b.units=[];
    advance(b,15);
    const hp=k.hp;
    b.attack(u,k);
    close(damage,(hp-k.hp)*multiplier);
    assert.ok(k.hp<k.max);
  }
});

test("a Hard bot can raid for income while regrouping on a three-second retry",()=>{
  const b=new Battle(0,2);
  b.time=110;b.nextWave=113;b.wave=2;b.nextScout=55;
  b.spawn(1,"sword",17,4);
  b.think();
  const orders=b.army(1).filter(u=>u.order && !u.order.target);
  assert.equal(orders.length,1);
  assert.ok(b.towers.some(t=>t.x===orders[0].order.x && t.z===orders[0].order.z && t.side!==1));
});
