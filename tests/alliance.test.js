import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,BASE_INCOME,SITE_INCOME,TOWER,KEEP_HP,DRAW,MAGIC,ROSTER} from "../src/battle.js";

function basin({player=0,difficulty=1,...options}={}) {
  const b=new Battle(player,difficulty,true,{map:7,teams:true,...options});
  b.started=true;
  return b;
}
const at=(unit,{x,z})=>Object.assign(unit,{x,z});
const sides=units=>units.map(u=>u.side);
const tick=(b,count=1)=>{for(let i=0;i<count;i++) b.step(1/30)};

test("Only the explicit Basin team mode pairs commanders by bank, independent of faction",()=>{
  for (const map of [0,1,2,3,4,5,6]) assert.equal(basin({map}).teams,false);
  for (const teams of [false,undefined,"true",1]) {
    const ffa=basin({teams});
    assert.equal(ffa.teams,false);
    assert.deepEqual(sides(ffa.rivals(0)),[1,2,3]);
    assert.deepEqual(ffa.friends(0),ffa.army(0));
  }
  for (const player of [0,1,2,3]) {
    const b=basin({player,factions:[2,2,2,2]});
    assert.equal(b.teams,true);
    assert.equal(b.enemy,player^1);
    for (const side of b.seats) assert.equal(b.allied(player,side),player%2===side%2);
    for (const invalid of [null,undefined,DRAW,4,1.5,"0"]) {
      assert.equal(b.allied(invalid,invalid),false);
      assert.equal(b.allied(invalid,player),false);
      assert.equal(b.allied(player,invalid),false);
    }
    assert.deepEqual(sides(b.army(player)),[player]);
    assert.deepEqual(sides(b.friends(player)),[player%2,2+player%2]);
    assert.deepEqual(sides(b.rivals(player)),[1-player%2,3-player%2]);
    b.hurt(b.army(player^2)[0],999);
    assert.deepEqual(b.friends(player),b.army(player));
  }
});

test("Scouting shares the observer's sight, hidden discoveries and pursuit while a target is in view",()=>{
  const b=basin({factions:[0,1,1,3]});
  const [own,enemy,partner]=b.units,grove=b.towers.find(s=>s.hidden);
  const home=b.keeps[2],edge={x:home.x-17,z:home.z};
  assert.equal(b.visible(0,edge),false);
  b.finishResearch(2,"castle");
  b.finishResearch(2,"castle");
  assert.equal(b.visible(0,edge),true);
  assert.equal(b.upgrades[0].castle,0);
  at(partner,{x:grove.x+9,z:grove.z});
  b.capture(0);
  assert.deepEqual(grove.discovered,[true,false,true,false]);
  assert.equal(b.siteVisible(0,grove),true);
  at(enemy,grove);
  b.command([own],null,enemy);
  assert.equal(own.order.target,enemy);
  at(partner,home);
  b.trackTarget(own);
  assert.deepEqual(own.order,{x:grove.x,z:grove.z});
  assert.equal(b.knownSite(grove,0),true);
  assert.equal(b.siteVisible(0,grove),false);
  b.powers[2]=["scout"];
  assert.ok(b.cast("scout",grove,2));
  assert.ok(b.siteVisible(0,grove));
  assert.ok(b.visible(0,enemy));
  b.time+=MAGIC.scout.duration;
  assert.equal(b.siteVisible(0,grove),false);
  assert.equal(b.visible(0,enemy),false);
});

test("A shared capture preserves the first claimant and never shares the owner's treasury or controls",()=>{
  const b=basin(),[own,enemy,partner]=b.units,s=b.towers[0];
  b.gold.fill(1500);
  at(partner,s);
  b.capture(1);
  at(own,s);
  b.capture(1);
  assert.equal(s.claimant,2);
  assert.equal(s.contested,false);
  at(enemy,s);
  b.capture(5);
  assert.equal(s.contested,true);
  assert.equal(s.side,null);
  at(enemy,b.keeps[1]);
  b.capture(1);
  assert.equal(s.side,2);
  assert.equal(b.income(2),BASE_INCOME+SITE_INCOME);
  assert.equal(b.income(0),BASE_INCOME);
  assert.equal(b.heroes[0].unlocked,false);
  assert.equal(b.heroes[2].unlocked,true);
  assert.equal(b.buildTower(0,0),false);
  assert.ok(b.buildTower(2,0));
  b.capture(TOWER.build);
  assert.ok(s.built);
  assert.equal(s.contested,false);
  assert.equal(b.shots.length,0);
  assert.ok(b.recruit(2,"pike"));
  assert.ok(b.upgrade(2,"armor"));
  assert.ok(b.setRally(2,s));
  assert.equal(b.gold[0],1500);
  assert.equal(b.queues[0].length,0);
  assert.equal(b.research[0],null);
  assert.equal(b.rallies[0],null);
  b.advanceResearch(2,b.research[2].duration);
  assert.ok(partner.max>own.max);
  const index=b.towers.findIndex(t=>t.home===2),grove=b.towers[index];
  at(partner,grove);
  b.capture(1);
  at(own,grove);
  at(partner,b.keeps[2]);
  b.capture(2);
  assert.equal(grove.side,0);
  assert.equal(b.buildCamp(2,index),false);
  assert.ok(b.buildCamp(0,index));
  assert.equal(b.routeCamp(2,index,false),false);
  assert.equal(b.campFor(2),undefined);
});

test("Orders, autonomous targets, reprisals and shots exclude allies, their keeps, towers and jellies",()=>{
  const b=basin(),[own,,partner]=b.units,s=b.towers[0];
  at(own,s);
  at(partner,s);
  Object.assign(s,{side:2,built:true,hp:TOWER.hp,max:TOWER.hp});
  b.powers[2]=["watch"];
  assert.ok(b.cast("watch",s,2));
  const watch=b.jellies[0];
  assert.ok(b.visible(0,watch));
  assert.equal(b.acquire(own),null);
  assert.equal(b.defenseTarget(b.keeps[0],10),null);
  assert.equal(b.defenseTarget(s,TOWER.range),null);
  b.command([own,partner],{x:1,z:0});
  assert.equal(partner.order,null);
  for (const target of [partner,s,watch,b.keeps[2]]) {
    const hp=target.hp;
    b.command([own],null,target);
    assert.equal(own.order,null);
    assert.equal(b.canHit(own,target),false);
    b.attack(own,target);
    b.shoot(b.keeps[0],target,100);
    b.hurt(target,9999,true,true,0);
    assert.equal(target.hp,hp);
  }
  assert.equal(b.shots.length,0);
  assert.equal(b.points[0],0);
  b.onRangedHit(own,{kind:"tower",side:2,from:s});
  assert.equal(own.response,null);
  own.order={target:s};
  b.trackTarget(own);
  assert.equal(own.order,null);
  b.command([own],s);
  assert.deepEqual(own.order,{x:s.x,z:s.z});
  b.hurt(watch,999,true,false,1);
  assert.equal(b.jellies.length,0);
});

test("Projectiles, charges and champion attacks cannot apply damage or status effects to a partner",()=>{
  const b=basin(),[own,enemy,partner,rival]=b.units;
  for (const u of b.units) at(u,{x:0,z:0});
  const clean=()=>{
    assert.equal(partner.hp,partner.max);
    for (const key of ["stun","knockdown","acid","slow","burn","hit"]) assert.equal(partner[key],0,key);
    assert.equal(partner.response,null);
  };
  for (const kind of ["arrows","stone","sting","surge","moon","flare","spores","breath","meteor"]) {
    const hit=to=>b.impact({kind,side:0,from:own,shooter:own.id,to,damage:1,arrow:2});
    if (kind!=="meteor") hit(partner);
    hit(enemy);
    clean();
  }
  assert.equal(b.shots.length,1);
  assert.equal(b.shots[0].to,rival);
  assert.ok(rival.stun>0 && rival.burn>0 && rival.slow>0);
  const rider=b.spawn(0,"horse",-1,0),titan=b.spawn(0,"smith",-2,0);
  rider.run=5;
  b.attack(rider,partner);
  b.attack(titan,enemy);
  clean();
  rider.through={dx:1,dz:0,until:2,exit:8};
  const attacks=[];
  b.control(rider,1/30,[],attacks);
  assert.ok(attacks.length);
  assert.ok(attacks.every(a=>!b.allied(0,a.focus.side)));
  const marina=b.spawn(0,"marina",-2,0);
  marina.level=5;
  rival.hp=rival.max;
  b.attack(marina,rival);
  clean();
});

test("Offensive powers skip teammates, and support magic heals, cleanses and strengthens them",()=>{
  for (const name of ["roots","rain","solar","swarm","stampede","undertow","tempest","cinders","anvil","volcano"]) {
    const b=basin(),[,enemy,partner]=b.units;
    at(partner,{x:-1,z:0});
    at(enemy,partner);
    b.powers[0]=[name];
    assert.ok(b.cast(name,{x:0,z:0},0));
    assert.equal(b.hostileZone(name,2,partner),undefined);
    b.time=MAGIC[name].duration;
    b.advancePowers(b.time);
    assert.deepEqual([partner.hp,partner.x,partner.stun,partner.slow,partner.burn],[partner.max,-1,0,0,0],name);
    assert.ok(enemy.hp<enemy.max,name);
  }
  const b=basin(),[,enemy,partner]=b.units;
  at(partner,{x:0,z:0});
  at(enemy,partner);
  for (const u of [partner,enemy]) Object.assign(u,{hp:100,burn:1,acid:1,slow:1});
  b.powers[0]=["heal","tidepool","ward","kindle"];
  for (const name of b.powers[0]) assert.ok(b.cast(name,partner,0));
  b.time=1;
  b.advancePowers(1);
  assert.equal(enemy.hp,100);
  assert.equal(partner.hp,100+MAGIC.heal.healing+MAGIC.tidepool.healing);
  assert.equal(partner.acid+partner.burn+partner.slow,0);
  const hp=partner.hp;
  b.hurt(partner,20,true,false,1);
  assert.equal(partner.hp,hp-10);
  b.attack(partner,enemy,1);
  assert.equal(enemy.hp,100-1.35*ROSTER.sword.damage);
});

test("allied commanders refresh a shared enchantment without stacking it or wasting a bot cast",()=>{
  const b=basin({factions:[3,1,3,0],bots:[2]});
  const [one,enemy,two]=b.units;
  at(one,{x:-7,z:0});at(two,{x:-7,z:2});at(enemy,{x:-5,z:0});
  one.lastHurt=two.lastHurt=b.time;
  b.powers[0]=["kindle"];b.powers[2]=["kindle"];
  assert.ok(b.cast("kindle",one,0));
  b.castForBot([two],[enemy],2,b.plans[2]);
  assert.equal(b.cooldownsBySide[2].kindle,0);
  b.time=6;
  assert.ok(b.cast("kindle",two,2));
  assert.equal(one.effects.kindle,6+MAGIC.kindle.duration);
  assert.equal(two.effects.kindle,one.effects.kindle);
  b.time=9;
  b.attack(one,enemy,1);
  assert.equal(enemy.hp,enemy.max-ROSTER.sword.damage*1.35);
});

test("Sages, heroes, towers and keeps support either commander on the same bank",()=>{
  const b=basin(),[,enemy,partner]=b.units,flag=b.towers[0];
  at(partner,flag);
  at(enemy,flag);
  partner.hp=enemy.hp=100;
  b.mend(b.spawn(0,"sage",0,0));
  assert.equal(partner.hp,136);
  assert.equal(enemy.hp,100);
  const briar=b.spawn(0,"briar",0,0);
  briar.level=3;
  partner.acid=partner.burn=2;
  b.control(briar,1/30,[],[]);
  assert.equal(partner.hp,170);
  assert.equal(partner.acid+partner.burn,0);
  b.attack(b.spawn(0,"khepri",0,0),enemy);
  assert.ok(partner.veil>0);
  assert.equal(enemy.veil,undefined);
  Object.assign(flag,{side:0,built:true});
  enemy.lastHurt=-TOWER.quiet;
  assert.equal(b.refuge(partner),flag);
  assert.equal(b.refuge(enemy),undefined);
  at(partner,{x:b.keeps[0].x+4,z:b.keeps[0].z});
  const before=partner.hp;
  tick(b);
  assert.equal(partner.hp,before+10/30);
});

test("A defeated partner sees only surviving team vision and shares victory with the last allied gate",()=>{
  const b=basin(),[own,enemy,partner]=b.units;
  const hidden=b.towers.find(s=>s.hidden);
  b.hurt(b.keeps[0],KEEP_HP);
  tick(b);
  assert.ok(b.spectating);
  assert.equal(b.winner,null);
  assert.equal(own.hp,0);
  assert.equal(b.income(0),0);
  assert.deepEqual(b.vision(0),b.vision(2));
  assert.equal(b.visible(0,enemy),false);
  assert.equal(b.siteVisible(0,hidden),false);
  assert.equal(b.setRally(0,partner),false);
  at(enemy,partner);
  assert.equal(b.visible(0,enemy),true);
  b.hurt(b.keeps[1],KEEP_HP);
  tick(b);
  assert.equal(b.enemy,3);
  assert.equal(b.winner,null);
  b.hurt(b.keeps[3],KEEP_HP);
  tick(b);
  assert.equal(b.winner,2);
  assert.ok(b.allied(b.player,b.winner));
  assert.equal(b.spectating,false);
});

test("A fallen gate releases its buildings, pending attacks and sight but leaves an ally in the capture ring",()=>{
  for (const player of [0,1,2,3]) {
    const b=basin({player}),mate=player^2,foe=player^1;
    const own=b.army(player)[0],partner=b.army(mate)[0],enemy=b.army(foe)[0];
    const [claim,post]=b.towers,keep=b.keeps[player];
    at(own,post);
    b.capture(TOWER.capture);
    at(own,claim);
    b.capture(TOWER.capture/2);
    at(partner,claim);
    at(enemy,{x:keep.x+8,z:keep.z});
    b.impact({kind:"bolt",from:keep,to:enemy,side:player,damage:1});
    assert.ok(enemy.response?.exit);
    b.shoot(keep,enemy,10);
    b.powers[player]=["watch","scout"];
    assert.ok(b.cast("watch",b.keeps[foe],player));
    assert.ok(b.cast("scout",b.keeps[foe],player));
    assert.ok(b.keepVisible(mate,b.keeps[foe]));
    b.hurt(keep,KEEP_HP,true,false,foe);
    b.resolveDefeats();
    assert.equal(post.side,null);
    assert.equal(claim.claimant,mate);
    assert.equal(Math.abs(claim.progress),.5);
    assert.equal(enemy.response,null);
    assert.equal(b.shots.length+b.jellies.length+b.zones.length,0);
    assert.equal(b.keepVisible(mate,b.keeps[foe]),false);
    b.capture(TOWER.capture/2);
    assert.equal(claim.side,mate);
    assert.equal(b.income(mate),BASE_INCOME+SITE_INCOME);
  }
});

test("Victory uses the first surviving teammate after all same-tick blows, including mutual destruction",()=>{
  for (const [fallen,winner] of [[[1,3],0],[[0,2],1],[[0,1,2],3],[[0,1,2,3],DRAW]]) {
    for (const shots of [fallen,[...fallen].reverse()]) {
      const b=basin();
      for (const side of shots) b.shots.push({kind:"arrows",side:side^1,to:b.keeps[side],damage:KEEP_HP,end:.01});
      tick(b);
      assert.equal(b.winner,winner);
      assert.deepEqual(b.eliminated,b.seats.map(side=>fallen.includes(side)));
    }
  }
});

test("Bots read shared threats and cast support without taking command of an ally's army",()=>{
  for (const side of [0,1,2,3]) {
    const b=basin({bots:[side]});
    const guard=b.army(side)[0],partner=b.army(side^2)[0],raider=b.army(side^1)[0];
    const plan=b.plans[side],keep=b.keeps[side^2];
    plan.front=side^2;
    assert.equal(b.chooseFront(side,plan,[guard]).side,side^1);
    at(raider,partner);
    at(guard,{x:keep.x,z:keep.z+5});
    partner.hp=50;
    const order=partner.order={x:0,z:0};
    b.powers[side]=["heal"];
    plan.nextSpell=0;
    b.think(side);
    assert.equal(guard.order.target,raider);
    assert.equal(partner.order,order);
    assert.equal(partner.hp,50+MAGIC.heal.healing);
  }
});

test("A four-bot Basin match reaches a team decision without allied fire or hostile allied orders",()=>{
  const b=basin({bots:[0,1,2,3],layout:1});
  for(let i=0;i<30*1200 && b.winner===null;i++) {
    tick(b);
    b.events.length=0;
    for (const u of b.units) {
      assert.ok(!b.allied(u.side,u.order?.target?.side));
      assert.ok(!b.allied(u.side,u.target?.side));
    }
    for (const shot of b.shots) assert.ok(!b.allied(shot.side,shot.to.side));
  }
  assert.ok(b.active(b.winner));
  assert.ok(b.seats.every(side=>!b.active(side) || b.allied(side,b.winner)));
});
