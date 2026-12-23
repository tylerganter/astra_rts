import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,POWER_TIERS,TOWER} from "../src/battle.js";
import {HERO_TYPES,HERO_XP,HERO_RADIUS,heroHealth,rewardHero} from "../src/heroes.js";

function arena(name,level=1) {
  const faction=HERO_TYPES.indexOf(name);
  const b=new Battle(0,1,true,{map:0,layout:0,factions:[faction,(faction+1)%4]});
  b.started=true;
  b.units.length=0;
  b.heroes[0].xp=HERO_XP[level-1];
  const hero=b.spawn(0,name,-8,0);
  const squad=(side,x,z=0,type="horse")=>b.spawn(side,type,hero.x+x,hero.z+z);
  return {b,hero,squad};
}
const actions=b=>b.events.filter(e=>e.kind==="hero").map(e=>e.action);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+" != "+b);

test("Nearby fighting teaches a living hero, without farming repairs, healing or back-line kills",()=>{
  const {b,hero,squad}=arena("marina");
  const far=squad(1,HERO_RADIUS+.01),near=squad(1,HERO_RADIUS,0,"bow");
  b.hurt(far,far.hp,true,true,0);
  assert.equal(b.heroes[0].xp,0);
  hero.hp-=57;
  b.hurt(near,near.max/2,true,true,0);
  close(b.heroes[0].xp,25);
  near.hp=near.max;
  b.hurt(near,near.max/2,true,true,0);
  close(b.heroes[0].xp,25);
  while(near.hp>0) b.hurt(near,1,true,true,0);
  assert.equal(b.heroes[0].xp,100);
  assert.equal(hero.level,2);
  assert.equal(hero.max-hero.hp,57);
  assert.deepEqual(actions(b),["rank"]);
  const site=b.towers[0];
  Object.assign(site,{x:hero.x,z:hero.z,side:1,built:true,hp:TOWER.hp,max:TOWER.hp});
  b.hurt(site,site.hp,true,true,0);
  assert.equal(b.heroes[0].xp,100);
  b.earn(0,POWER_TIERS.at(-1));
  const fresh=squad(1,1,0,"bow");
  b.hurt(fresh,fresh.hp,true,true,0);
  assert.equal(b.heroes[0].xp,200,"the power cap must not cap the hero");
  b.hurt(hero,hero.hp,true,true,1);
  const late=squad(1,2);
  b.hurt(late,late.hp,true,true,0);
  assert.equal(b.heroes[0].xp,200);
});

test("Gear does not stack on heroes, including heroes who deploy after completing research",()=>{
  for(const name of HERO_TYPES) {
    const {b,hero,squad}=arena(name,2),foe=squad(1,2);
    const hp=hero.max;
    const hit=()=>{
      b.attack(hero,foe);
      return ROSTER[name].shot?b.shots.at(-1).damage:foe.max-foe.hp;
    };
    hero.nextSkill=100;
    const plain=hit();
    foe.hp=foe.max;
    b.gold[0]=8000;
    for(const kind of ["armor","weapon","arrow"]) {
      assert.ok(b.upgrade(0,kind));
      b.advanceResearch(0,b.research[0].duration);
    }
    assert.equal(hero.hp,hp);
    close(hit(),plain);
    b.hurt(hero,hero.hp,true,false,1);
    assert.ok(b.recruit(0,name));
    b.train(0,ROSTER[name].build);
    assert.equal(b.army(0)[0].hp,hp);
  }
});

test("Briar waits for a wound, cleanses at 3, then snags four foes instead of healing them",()=>{
  for(const level of [1,3,5]) {
    const {b,hero,squad}=arena("briar",level);
    const friend=squad(0,2),outside=squad(0,-6),enemy=squad(1,3);
    const more=[1,2,3,3.5].map(z=>squad(1,3,z));
    for(const unit of b.units) if(unit!==hero) unit.cooldown=10;
    friend.hp-=70;
    friend.acid=outside.acid=2;
    friend.burn=outside.burn=2;
    friend.hex=outside.hex=2;friend.weakness=outside.weakness=12;
    b.step(1/30);
    assert.equal(friend.acid===0,level>=3);
    assert.equal(friend.burn===0,level>=3);
    assert.equal(friend.hex===0,level>=3);
    assert.ok(outside.acid>0 && outside.burn>0 && outside.hex>0);
    assert.ok(friend.hp>friend.max-50);
    assert.deepEqual(actions(b),level===5?["skill","ultimate"]:["skill"]);
    const trapped=[enemy,...more].filter(u=>u.stun>0);
    assert.equal(trapped.length,level===5?4:0);
    const last=friend.hp;
    b.control(hero,1/30,[],[]);
    assert.equal(friend.hp,last);
    assert.ok(hero.nextPulse>8);
  }
});

test("Vesper's crescent drains once per slash and the second life cannot award extra XP",()=>{
  for(const level of [1,3,5]) {
    const {b,hero,squad}=arena("vesper",level);
    const victims=[1,1.5,2,2.5].map(x=>squad(1,x));
    for(const u of victims) u.hp=.4*u.max;
    hero.hp-=70;
    b.attack(hero,victims[0]);
    assert.equal(hero.hp,hero.max-(level>=3?25:70));
    assert.equal(victims.filter(u=>u.hp<.4*u.max).length,3);
    Object.assign(hero,{burn:1,slow:1,acid:1,stun:1,hex:1,weakness:12});
    const original=b.points[1];
    b.hurt(hero,5000,true,true,1);
    if(level===5) {
      assert.equal(hero.hp,Math.ceil(hero.max*.32));
      assert.equal(hero.acid+hero.burn+hero.slow+hero.stun+hero.hex,0);
      assert.equal(b.kills[1],0);
      assert.equal(b.heroes[0].fallen,false);
      close(b.points[1]-original,ROSTER.vesper.bounty*.5);
      b.hurt(hero,5000,true,true,1);
    }
    assert.equal(hero.hp,0);
    assert.equal(b.kills[1],1);
    assert.equal(b.heroes[0].fallen,true);
    close(b.points[1]-original,ROSTER.vesper.bounty);
    assert.equal(actions(b).filter(a=>a==="ultimate").length,Number(level===5));
  }
});

test("Marina snares 1, then 3, then 5. Whirlpools respect their cooldown",()=>{
  for(const [level,n] of [[1,1],[3,3],[5,5]]) {
    const {b,hero,squad}=arena("marina",level);
    const targets=[0,.5,1,1.5,2,2.5].map(z=>squad(1,4,z));
    const friendly=squad(0,4);
    for(const t of targets) t.run=6;
    b.attack(hero,targets[0]);
    assert.equal(targets.filter(u=>u.stun>0).length,n);
    assert.equal(targets.filter(u=>!u.run).length,n);
    assert.equal(targets.filter(u=>u.slow>0).length,level===5?5:0);
    assert.equal(friendly.hp,friendly.max);
    assert.deepEqual(actions(b),[level===5?"ultimate":"skill"]);
    b.time=8.99;
    b.attack(hero,targets[0]);
    assert.equal(actions(b).length,1);
    b.time=9;
    b.attack(hero,targets[0]);
    assert.equal(actions(b).length,2);
    assert.equal(b.shots.length,3);
  }
});

test("Khepri's veil protects only close allies and respects the stronger ward. Stonebreaker arrives at 3",()=>{
  const damage=[];
  for(const level of [1,3,5]) {
    const {b,hero,squad}=arena("khepri",level);
    const ally=squad(0,2),outside=squad(0,5),foe=squad(1,2);
    const site=b.towers[0];
    Object.assign(site,{side:1,hp:TOWER.hp,max:TOWER.hp,built:true});
    b.attack(hero,site);
    damage.push(site.max-site.hp);
    assert.equal(hero.veil,4);
    assert.equal(ally.veil,4);
    assert.ok(!outside.veil && !foe.veil);
    close(foe.max-foe.hp,level===5?46:0);
    b.hurt(ally,50);
    close(ally.max-ally.hp,36);
    b.powers[0]=["ward"];
    assert.ok(b.cast("ward",hero,0));
    b.hurt(ally,50);
    close(ally.max-ally.hp,61);
  }
  close(damage[1]-damage[0],55+ROSTER.khepri.damage*.21);
  close(damage[2]-damage[1],ROSTER.khepri.damage*.21);
});

test("Level five is the ceiling across all four factions and a fresh battle resets the hero",()=>{
  for(const type of HERO_TYPES) {
    const {b,hero}=arena(type);
    rewardHero(b,0,hero,1e6);
    assert.equal(hero.level,5);
    assert.equal(b.heroes[0].xp,HERO_XP[4]);
    assert.equal(hero.hp,heroHealth(ROSTER[type],5));
    rewardHero(b,0,hero,1e6);
    assert.deepEqual(actions(b),["rank"]);
    assert.deepEqual(new Battle().heroes[0],{xp:0,unlocked:false,fallen:false});
  }
});
