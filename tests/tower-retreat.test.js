import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER} from "../src/battle.js";

function setup(difficulty=2) {
  const b=new Battle(0,difficulty,true,{map:3,layout:0,factions:[0,1],bots:[1]});
  b.started=true;
  b.units.length=0;
  const post=b.towers[0];
  Object.assign(post,{side:1,hp:TOWER.wardHP,max:TOWER.wardHP});
  b.gold[1]=TOWER.cost;
  assert.ok(b.buildTower(1,0));
  b.capture(TOWER.build);
  // Keep this crossing quiet so the bot has no reinforcements to wait for.
  for(const key of ["nextBuy","nextScout","nextWave","nextUpgrade","nextSpell","nextTower"]) b[key]=Infinity;
  const u=b.spawn(1,"bow",post.x+10,post.z);
  u.hp=u.max*.35;
  const foe=b.keeps[0];
  u.order={target:foe};
  return {b,u,post,foe};
}
function advance(b,seconds) {
  for(let i=0;i<Math.round(seconds*30);i++) b.step(1/30);
}

test("A wounded bot pauses at its watchtower and rejoins the march after recovering",()=>{
  for(const difficulty of [1,2]) {
    const {b,u,post,foe}=setup(difficulty);
    const hp=u.hp;
    advance(b,7);
    assert.ok(u.recovering && u.hp>hp && !u.moving);
    assert.ok(Math.hypot(u.x-post.x,u.z-post.z)<=TOWER.healRadius);
    advance(b,10);
    assert.ok(u.x<post.x && u.hp>=u.max*.72 && u.moving);
    assert.equal(u.order.target,foe);
  }
});

test("No retreat overrides a scout, claim, defense, fight, crisis at home or final siege",()=>{
  const {b,u,foe,post}=setup();
  for(const change of [
    {order:{x:2,z:4,explore:true}}, {order:{target:b.towers[1]}}, {hold:true},
    {response:{id:5}}, {target:foe,x:foe.x+8,z:foe.z}, {target:post},
    {courtyard:true}, {lastHurt:b.time}, {hp:u.max*.6}
  ]) {
    const scout={...u,...change},order=scout.order;
    assert.equal(b.takeShelter(scout,foe),false);
    assert.equal(scout.order,order);
  }
  for(const change of [{contested:true},{lastHurt:b.time-1},{built:false},{side:0}]) {
    const original={...post};
    Object.assign(post,change);
    assert.equal(b.takeShelter(u,foe),false);
    Object.assign(post,original);
  }
  b.spawn(0,"horse",b.keeps[1].x-3,b.keeps[1].z);
  b.think(1);
  assert.equal(u.restUntil,undefined);
});

test("A hard stop and cooldown prevent endless retreats even for a badly wounded squad",()=>{
  const {b,u,foe}=setup();
  assert.ok(b.takeShelter(u,foe));
  b.time+=14.1;
  assert.equal(b.takeShelter(u,foe),false);
  b.time+=23;
  assert.equal(b.takeShelter(u,foe),false);
  b.time+=1;
  assert.ok(b.takeShelter(u,foe));
});

test("Easy keeps marching and player orders survive bot decisions",()=>{
  const {b,u,foe,post}=setup(0);
  const player=b.spawn(0,"bow",post.x-10,post.z);
  player.hp=40;
  player.order={target:b.keeps[1]};
  advance(b,1);
  assert.equal(u.order.target,foe);
  assert.equal(player.order.target,b.keeps[1]);
});
