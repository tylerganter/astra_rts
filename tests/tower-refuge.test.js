import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,TOWER} from "../src/battle.js";
import {CommanderView,frame,applyFrame,startView,validState} from "../src/network.js";

function fixture({built=true,faction=1}={}) {
  const b=new Battle(0,1,true,{map:3,layout:0,factions:[faction,2]});
  b.started=true;
  b.units.length=0;
  const site=b.towers[0];
  Object.assign(site,{side:0,hp:TOWER.wardHP,max:TOWER.wardHP});
  b.gold[0]=TOWER.cost;
  if(built) {
    assert.ok(b.buildTower(0,0));
    b.capture(TOWER.build);
  }
  const u=b.spawn(0,"pike",site.x-TOWER.healRadius+.5,site.z);
  u.hold=true;
  u.hp-=100;
  return {b,site,u};
}
function advance(b,seconds) {
  for(let i=0;i<Math.round(seconds*30);i++) b.step(1/30);
}
function close(actual,expected) {
  assert.ok(Math.abs(actual-expected)<.001,actual+" versus "+expected);
}

test("A finished watchtower heals wounded allies once both have been safe for four seconds",()=>{
  const {b,u,site}=fixture();
  b.hurt(u,10,false,false,1);
  const hp=u.hp;
  advance(b,3.9);
  close(u.hp,hp);
  b.hurt(site,1,false,false,1);
  advance(b,3.9);
  assert.equal(site.contested,false);
  close(u.hp,hp);
  advance(b,.2);
  assert.ok(u.hp>hp);
  const healed=u.hp;
  advance(b,1);
  close(u.hp-healed,TOWER.heal);
  b.hurt(site,site.hp,false,false,1);
  advance(b,1);
  close(u.hp-healed,TOWER.heal);
});

test("Patrols cannot heal through a contest, from a flag or at a hostile tower",()=>{
  const {b,u,site}=fixture({built:false});
  const hp=u.hp;
  advance(b,1);
  close(u.hp,hp);
  assert.ok(b.buildTower(0,0));
  advance(b,1);
  close(u.hp,hp);
  b.capture(TOWER.build);
  const foe=b.spawn(1,"sword",site.x,site.z);
  foe.stun=6;
  foe.hp-=50;
  site.cooldown=8;
  b.capture(0);
  assert.ok(site.contested);
  advance(b,1);
  close(u.hp,hp);
  close(foe.hp,foe.max-50);
  foe.x=site.x+TOWER.radius+.5;
  b.capture(0);
  advance(b,1);
  close(u.hp,hp+TOWER.heal);
  close(foe.hp,foe.max-50);
});

test("Tower healing respects distance, Bloom regeneration and maximum health",()=>{
  const {b,site,u}=fixture({faction:0});
  const hp=u.hp;
  advance(b,1);
  close(u.hp,hp+TOWER.heal);
  u.x=site.x-TOWER.healRadius-.5;
  advance(b,1);
  close(u.hp,hp+TOWER.heal+4);
  u.x=site.x-TOWER.healRadius+.5;
  u.hp=u.max-.2;
  advance(b,1);
  close(u.hp,u.max);
});

test("The recovery pulse follows visibility and stops on the first hit",()=>{
  const {b,u,site}=fixture();
  const own=new CommanderView(0),other=new CommanderView(1);
  const read=view=>JSON.parse(JSON.stringify(frame(b,0,view)));
  b.events.length=0;
  advance(b,.5);
  assert.equal(u.recovering,true);
  const f=read(own);
  assert.ok(validState(f,0));
  const c=startView(0,f);
  assert.equal(c.army(0)[0].recovering,true);
  for(const wrong of [null,"0",true,-1,2]) {
    const bad=structuredClone(f);
    bad.units[0][24]=wrong;
    assert.ok(!validState(bad,0));
  }
  assert.equal(read(other).units.length,0);
  const scout=b.spawn(1,"bow",u.x-3,u.z);
  const seen=read(other);
  assert.ok(validState(seen,1));
  const opponent=startView(1,seen);
  assert.ok(opponent.army(0)[0].recovering);
  b.hurt(u,1,true,false,1);
  applyFrame(c,read(own));
  applyFrame(opponent,read(other));
  assert.equal(c.army(0)[0].recovering,false);
  assert.equal(opponent.army(0)[0].recovering,false);
  Object.assign(scout,{x:b.keeps[1].x,z:b.keeps[1].z});
  applyFrame(opponent,read(other));
  assert.equal(opponent.army(0).length,0);
  b.hurt(site,site.hp,true,false,1);
  const breach=read(own);
  assert.ok(validState(breach,0));
  const lost=breach.events.find(e=>e.kind==="lost");
  assert.equal(lost.built,true,"the bolt launcher was on the bridge before the breach");
  lost.built="false";
  assert.ok(!validState(breach,0));
});

test("A contested grove has no healing effect and sheds no ballista when its guard falls",()=>{
  const {b,u}=fixture({built:false});
  const site=b.towers.find(s=>s.grove);
  Object.assign(site,{side:0,hp:TOWER.wardHP,max:TOWER.wardHP});
  Object.assign(u,{x:site.x,z:site.z});
  const hp=u.hp;
  advance(b,5);
  assert.equal(u.recovering,false);
  close(u.hp,hp);
  const enemy=b.spawn(1,"sword",site.x,site.z);
  b.capture(.2);
  assert.equal(site.contested,true);
  assert.ok(!b.buildTower(0,b.towers.indexOf(site)));
  b.hurt(site,site.hp,true,true,enemy.side);
  const lost=b.events.find(e=>e.kind==="lost");
  assert.equal(lost.built,false);
  assert.equal(site.side,null);
});
