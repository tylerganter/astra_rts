import test from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER} from "../src/battle.js";
import {CommanderView,frame,startView,validState} from "../src/network.js";
import {showShot} from "../src/visibility.js";

const damageBonus=(f,rank,building=false)=>{
  if (building && f===3) return [1,1.3,1.6][rank];
  return (f===1?[1,1.25,1.5]:[1,1.15,1.4])[rank];
};
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+" != "+y);
function arena(faction,rank,teams=false) {
  const b=new Battle(0,1,true,{factions:[1,faction,3,0],map:teams?7:0,teams});
  b.units=[];
  b.started=true;
  b.upgrades[1].arrow=rank;
  const bow=b.spawn(1,"bow",4,0),target=b.spawn(0,"sword",-4,0);
  bow.cooldown=target.cooldown=60;
  bow.hold=target.hold=true;
  function volley(t=target) {
    b.attack(bow,t);
    bow.cooldown=60;
    const s=b.shots.pop();
    b.impact(s);
    return s;
  }
  return {b,bow,target,volley};
}
function tick(b,n) {
  for (let i=0;i<n;i++) b.step(1/30);
}
const packet=(b,side=0)=>JSON.parse(JSON.stringify(frame(b,0,new CommanderView(side))));

test("arrow ranks use the shooter's faction and equipment at launch, even against heroes",()=>{
  for(const f of [0,1,2,3]) for(const rank of [0,1,2]) {
    const {b,bow,target}=arena(f,rank);
    const hero=b.spawn(0,"vesper",-3,0);
    b.attack(bow,hero);
    const s=b.shots.pop();
    b.upgrades[1].arrow=2;
    b.hurt(bow,bow.hp);
    b.impact(s);
    close(hero.max-hero.hp,ROSTER.bow.damage*damageBonus(f,rank));
    assert.equal(hero.acid,f===0 && rank?3:0);
    assert.equal(hero.hex,f===1 && rank?2.5:0);
    assert.equal(hero.burn,f===3?[0,.5,1.2][rank]:0);
    const chain=f===2 && rank>0;
    assert.equal(b.shots.length,Number(chain));
    if(chain) assert.equal(b.shots[0].to,target);
  }
});

test("Bloom poison and Canta fire have different ticks and durations, no stacking or passive power income",()=>{
  for(const f of [0,3]) for(const rank of [1,2]) {
    const {b,target,volley}=arena(f,rank);
    volley();volley();
    const hp=target.hp,points=b.points.slice();
    const ticks=f===0?90:rank===1?15:36;
    tick(b,ticks);
    close(hp-target.hp,f===0?rank*9:rank===1?5:12);
    assert.equal(target.acid+target.burn,0);
    assert.deepEqual(b.points,points);
    tick(b,1);
    assert.deepEqual(b.points,points);
  }
});

test("weaker volleys cannot overwrite a stronger poison, curse or lingering Sunbird burn",()=>{
  for(const [f,timer] of [[0,"acid"],[1,"hex"],[3,"burn"]]) {
    const {b,target,volley}=arena(f,2);
    volley();
    tick(b,6);
    const time=target[timer];
    b.upgrades[1].arrow=1;
    volley();
    close(target[timer],time);
    if (f===0) assert.equal(target.poisonDamage,6);
    if (f===1) assert.equal(target.weakness,24);
    if (f===3) {
      target.burn=2;target.burnSide=3;
      volley();
      assert.equal(target.burn,2);
      assert.equal(target.burnSide,3);
    }
  }
});

test("Gloam dampens the target's attacks on the move, refreshes once and yields to a stronger spell",()=>{
  for (const rank of [1,2]) {
    const {b,target,bow,volley}=arena(1,rank);
    function damage() {
      const hp=bow.hp;
      b.attack(target,bow,1);
      target.cooldown=60;
      return hp-bow.hp;
    }
    volley();
    tick(b,30);
    volley();
    target.x+=2;
    const normal=ROSTER.sword.damage;
    close(damage(),normal*(1-rank*.12));
    for (const name of ["swarm","eclipse"]) {
      b.zones=[{side:1,name,x:target.x,z:target.z,end:b.time+1}];
      close(damage(),normal*.55);
    }
    b.zones=[];
    tick(b,74);
    assert.ok(target.hex>0);
    tick(b,1);
    assert.equal(target.hex,0);
    close(damage(),normal);
  }
});

test("Tide arcs to one nearest living enemy across teams, even on a killing hit, without a slow or a second jump",()=>{
  for (const rank of [1,2]) {
    const {b,target,volley}=arena(2,rank,true);
    const friend=b.spawn(3,"sword",-3,0),dead=b.spawn(2,"sword",-2,0);
    dead.hp=0;
    const farther=b.spawn(0,"pike",-1,0),other=b.spawn(2,"sword",-1.25,0);
    target.hp=1;
    volley();
    assert.equal(target.hp,0);
    const arc=b.shots.shift();
    assert.equal(arc.kind,"arc");
    assert.equal(arc.to,other);
    assert.equal(arc.shooter,b.army(1)[0].id);
    b.impact(arc);
    close(other.max-other.hp,rank*5);
    assert.equal(other.slow,0);
    assert.equal(b.shots.length,0);
    assert.ok([friend,farther].every(u=>u.hp===u.max));
    assert.equal(b.kills[1],1);
  }
});

test("Tide's jump has a hard reach limit and never targets structures",()=>{
  const {b,volley,target}=arena(2,2);
  const far=b.spawn(0,"pike",target.x+4.251,target.z);
  Object.assign(b.towers[0],{side:0,hp:120,x:target.x,z:target.z});
  volley();
  assert.equal(b.shots.length,0);
  far.x=target.x+4.25;
  volley();
  assert.equal(b.shots[0].to,far);
});

test("archers deal quarter damage to buildings before upgrades, with full damage against Watch Jellies",()=>{
  for(const f of [0,1,2,3]) for(const rank of [0,1,2]) {
    const {b,volley}=arena(f,rank);
    const site=Object.assign(b.towers[0],{side:0,hp:180}),jelly={x:0,z:0,side:0,hp:150,type:"watch"};
    for(const obj of [site,b.keeps[0],jelly]) {
      const hp=obj.hp;
      volley(obj);
      const base=ROSTER.bow.damage*(obj===jelly?1:.25);
      close(hp-obj.hp,base*damageBonus(f,rank,obj!==jelly));
      assert.ok(!obj.burn && !obj.acid && !obj.hex);
      assert.equal(b.shots.length,0);
    }
  }
});

test("lightning flight and impact survive the wire without leaking either endpoint through fog",()=>{
  const {b,bow,target,volley}=arena(2,2);
  const next=b.spawn(0,"sword",-2,0);
  volley();
  const arc=b.shots[0],f=packet(b);
  assert.ok(validState(f,0));
  assert.equal(startView(0,f).shots[0].kind,"arc");
  assert.equal(f.shots[0].length,8);
  assert.equal(f.shots[0][1],1);
  f.shots[0][1]=0;
  assert.ok(!validState(f,0),"only Tide can create lightning");
  f.shots[0][1]=1;
  f.shots[0].push(2);
  assert.ok(!validState(f,0),"the arc does not disclose the archer's rank");
  assert.ok(showShot(b,arc,1));
  bow.x=next.x+b.sight(bow)-.1;
  assert.ok(b.visible(1,next) && !b.visible(1,target));
  assert.equal(packet(b,1).shots.length,0);
  bow.x=4;next.x=-20;
  assert.ok(b.visible(1,target) && !b.visible(1,next));
  assert.equal(packet(b,1).shots.length,0);
  b.impact(b.shots.shift());
  const hit=packet(b);
  assert.ok(validState(hit,0));
  assert.equal(hit.events.at(-1).source,"arc");
  assert.ok(!packet(b,1).events.some(e=>e.source==="arc"));
});

test("multiplayer shows remaining curse time, never the hidden Gloam archer's rank or location",()=>{
  const {b,bow,volley}=arena(1,2);
  volley();
  bow.x=20;
  const f=packet(b);
  assert.ok(validState(f,0));
  assert.equal(f.units.length,1);
  assert.equal(f.events.at(-1).arrow,undefined);
  const affected=startView(0,f).army(0)[0];
  assert.equal(affected.hex,2.5);
  assert.equal(affected.weakness,undefined);
  for(const invalid of [2.501,-1,null,"1"]) {
    f.units[0][25]=invalid;
    assert.ok(!validState(f,0));
  }
});
