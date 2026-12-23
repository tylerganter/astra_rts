import test from "node:test";
import assert from "node:assert/strict";
import {Battle,BUFF,MAGIC,POWER_TIERS,REALMS,ROSTER,direction} from "../src/battle.js";

const dt=1/30;
const tick=(b,n=1)=>{for(let i=0;i<n;i++) b.step(dt)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" != "+b);
const center={x:0,z:0};

// Faction IDs and seats are independent. Run the simulation without bot
// orders so routes, volleys and spell timing can be measured in isolation.
function field(left,right=1) {
  const b=new Battle(0,1,true,{factions:[left,right]});
  b.units=[];
  b.started=true;
  return b;
}
function cast(b,name,at=center,side=0) {
  const choices=b.choices(side),tier=choices.findIndex(pair=>pair.includes(name));
  assert.ok(tier>=0,name+" must belong to this faction");
  b.earn(side,POWER_TIERS[tier]);
  for(let i=0;i<tier;i++) assert.ok(b.learn(side,choices[i][0]));
  assert.ok(b.learn(side,name));
  assert.ok(b.cast(name,at,side));
  assert.equal(b.cooldownsBySide[side][name],MAGIC[name].cd);
  assert.ok(!b.cast(name,at,side));
}

test("both armor ranks skip wounded archers and archers in training for every faction",()=>{
  for(const faction of REALMS.keys()) {
    const b=field(1,faction),archer=b.spawn(1,"bow",8,0);
    const support=b.spawn(1,b.roster(1)[4],12,0);
    b.hurt(archer,41);
    b.gold[1]=2000;
    for(const rank of [1,2]) {
      assert.ok(b.recruit(1,"bow"));
      assert.ok(b.upgrade(1,"armor"));
      b.advanceResearch(1,b.research[1].remaining);
      b.train(1,ROSTER.bow.build);
      assert.equal(b.upgrades[1].armor,rank);
      assert.equal(support.max,Math.round(ROSTER[support.type].hp*(1+BUFF.armor*rank/100)));
      const bows=b.army(1).filter(u=>u.type==="bow");
      assert.equal(bows.length,rank+1);
      for(const u of bows) {
        assert.equal(u.max,ROSTER.bow.hp);
        assert.equal(u.hp,u===archer?u.max-41:u.max);
      }
    }
  }
});

test("Bloom regrows in the field after five quiet seconds, without stacking castle healing",()=>{
  const b=field(1,0),away=b.spawn(1,"sword",6,0),home=b.spawn(1,"sword",17,0);
  const other=b.spawn(0,"sword",-6,0);
  for(const u of [away,home,other]) b.hurt(u,120);
  tick(b,4*30);
  b.hurt(away,10);
  tick(b,4*30+29);
  close(away.hp,away.max-130);
  tick(b,2);
  const previous=away.hp,inKeep=home.hp;
  tick(b,30);
  close(away.hp-previous,4);
  close(home.hp-inKeep,10);
  close(other.hp,other.max-120);
  tick(b,35*30);
  close(away.hp,away.max);
});

test("Gloam sees two tiles farther and discovers groves before a normal scout",()=>{
  for(const faction of [0,1]) {
    const b=field(faction),u=b.spawn(0,"pike",-4,0),target=b.spawn(1,"pike",u.x+ROSTER.pike.sight+1,0);
    assert.equal(b.sight(u),ROSTER.pike.sight+(faction===1?2:0));
    assert.equal(b.visible(0,target),faction===1);
    const grove=b.towers.find(s=>s.hidden);
    u.x=grove.x;u.z=grove.z-8.5;
    b.capture(dt);
    assert.equal(b.knownSite(grove),faction===1);
    u.z+=2;
    b.capture(dt);
    assert.ok(b.knownSite(grove));
    assert.equal(b.events.filter(e=>e.kind==="discover" && e.side===0).length,1);
  }
});

test("Tide accelerates every ground class on either bank and leaves flying speed alone",()=>{
  for(const side of [0,1]) {
    const b=side?field(1,2):field(2,1),sign=direction(side);
    let boost;
    for(const type of b.roster(side)) {
      const u=b.spawn(side,type,-11*sign,0);
      b.command([u],center);
      const before=u.x;
      tick(b);
      const ratio=Math.abs(u.x-before)/(dt*ROSTER[type].speed);
      if(ROSTER[type].flying) close(ratio,1);
      else {
        assert.ok(ratio>1);
        boost??=ratio;
        close(ratio,boost);
      }
      b.units=[];
    }
  }
});

test("bell jelly stings the nearest second enemy once and slows both victims",()=>{
  const b=field(2),jelly=b.spawn(0,"jelly",-5,0),ally=b.spawn(0,"sword",.1,0);
  const first=b.spawn(1,"sword",0,0),third=b.spawn(1,"bow",3,0),next=b.spawn(1,"pike",2,0);
  b.attack(jelly,first);
  const shot=b.shots.shift();
  assert.equal(shot.kind,"sting");
  b.impact(shot);
  const chain=b.shots.shift();
  assert.ok(chain.chain && chain.to===next && chain.damage>0 && chain.damage<shot.damage);
  b.impact(chain);
  assert.equal(b.shots.length,0);
  assert.ok(first.slow>0 && next.slow>0 && first.hp<first.max && next.hp<next.max);
  assert.ok(ally.hp===ally.max && third.hp===third.max);
  next.x=third.x=10;
  b.attack(jelly,first);b.impact(b.shots.shift());
  assert.equal(b.shots.length,0,"No distant jump");
});

test("Leviathan breaks charging enemies in a wave without interrupting allied cavalry",()=>{
  const b=field(1,2),sea=b.spawn(1,"leviathan",6,0),friend=b.spawn(1,"horse",1,0);
  const near=b.spawn(0,"horse",-3,0),main=b.spawn(0,"horse",0,0),far=b.spawn(0,"horse",-9,0);
  for(const u of [friend,near,main,far]) u.run=4;
  b.attack(sea,main);b.impact(b.shots.shift());
  for(const u of [near,main]) assert.ok(!u.run && u.slow>0 && u.hp<u.max);
  for(const u of [friend,far]) assert.ok(u.run===4 && !u.slow && u.hp===u.max);
});

test("Canta melee gains fury below half health and deals extra siege damage",()=>{
  const hit=(faction,type,power,siege)=>{
    const b=field(faction),u=b.spawn(0,type,5,0),t=siege?b.keeps[1]:b.spawn(1,"sword",7,0);
    u.hp=u.max*power;
    b.attack(u,t);
    if(b.shots.length) b.impact(b.shots.shift());
    return t.max-t.hp;
  };
  for(const type of ["sword","bow"]) for(const siege of [true,false]) for(const hp of [.5,.49]) {
    const normal=hit(1,type,hp,siege);
    close(hit(3,type,hp,siege),normal*(type==="bow"?1:(hp<.5?1.25:1)*(siege?1.1:1)));
  }
});

test("smiths use weapon research, have a stun cooldown and cannot target fliers",()=>{
  const b=field(3),smith=b.spawn(0,"smith",4,0),victim=b.spawn(1,"pike",6,0);
  const air=b.spawn(1,"moth",6,0);
  assert.ok(!b.canHit(smith,air));
  victim.run=5;
  b.attack(smith,victim);
  assert.ok(victim.stun>0 && victim.run===0 && smith.brace>0);
  assert.ok(b.events.some(e=>e.kind==="hammer"));
  assert.ok(!b.events.some(e=>e.kind==="impale"));
  const damage=victim.max-victim.hp,hp=victim.hp;
  victim.stun=0;b.upgrades[0].weapon=1;
  b.attack(smith,victim);
  close(victim.stun,0);
  close(hp-victim.hp,damage*(1+BUFF.weapon/100));
  const keep=b.keeps[1];
  smith.brace=0;
  b.attack(smith,keep);
  assert.ok(keep.max-keep.hp>hp-victim.hp);
  assert.equal(b.events.filter(e=>e.kind==="hammer").length,1,"no stun cue on cooldown or against keeps");
});

test("phoenix splash burns nearby enemies for the full duration with no passive combat points",()=>{
  const b=field(3),bird=b.spawn(0,"phoenix",-6,0),target=b.spawn(1,"pike",0,0);
  const wing=b.spawn(1,"pike",2,0),far=b.spawn(1,"sword",7,0);
  b.attack(bird,target);b.impact(b.shots.shift());
  assert.ok(target.burn>0 && wing.burn===target.burn && !far.burn);
  const points=[...b.points],hp=target.hp,duration=target.burn;
  b.units=b.army(1);
  tick(b);
  const dps=(hp-target.hp)/dt;
  assert.ok(dps>0);
  tick(b,Math.ceil(duration/dt)+5);
  close(hp-target.hp,dps*duration);
  close(wing.max-wing.hp,dps*duration);
  close(far.hp,far.max);
  assert.deepEqual(b.points,points);
});

test("Slipstream follows the original allies at full speed for eight seconds",()=>{
  const b=field(2),u=b.spawn(0,"pike",-1,0),enemy=b.spawn(1,"pike",1,0);
  function stride(t) {
    b.command([t],{x:t.x+Math.sign(t.x)*3,z:0});
    const moves=[];
    b.control(t,dt,moves,[]);
    return moves[0].step;
  }
  const ordinary=stride(u),opposing=stride(enemy);
  cast(b,"current");
  assert.ok(stride(u)>ordinary);
  close(stride(enemy),opposing);
  b.attack(u,enemy);b.attack(enemy,u);
  assert.ok(u.cooldown<ROSTER.pike.period);
  close(enemy.cooldown,ROSTER.pike.period);
  u.x=-MAGIC.current.radius-1;
  close(stride(u),ordinary*1.6);
  b.attack(u,enemy);
  close(u.cooldown,ROSTER.pike.period/1.2);
  b.time=MAGIC.current.duration;
  close(stride(u),ordinary);
  b.attack(u,enemy);
  close(u.cooldown,ROSTER.pike.period);
});

test("Undertow pulls and slows ground troops each tick, respecting banks and fliers",()=>{
  const b=field(2),bank=b.map.channels[0].edge;
  const p={x:bank-2,z:6},u=b.spawn(1,"horse",bank+1,p.z),air=b.spawn(1,"moth",u.x,u.z);
  u.run=4;
  cast(b,"undertow",p);
  tick(b);
  const loss=u.max-u.hp;
  assert.ok(loss>0 && u.slow>0 && u.run===0 && u.x<bank+1);
  tick(b,MAGIC.undertow.duration*30);
  close(u.max-u.hp,loss*MAGIC.undertow.duration*30);
  close(u.x,bank);
  close(air.x,bank+1);close(air.hp,air.max);
  assert.ok(air.slow<=0);
});

test("Pearl Spring removes burns, poison, hex and slow before the first damage tick and never resurrects",()=>{
  const b=field(1,2),ally=b.spawn(1,"pike",1,0),dead=b.spawn(1,"bow",0,0);
  const far=b.spawn(1,"pike",9,0),other=b.spawn(0,"pike",-3,0);
  for(const u of [ally,far,other]) {
    u.hold=true;u.hp=50;
    u.burn=u.acid=u.hex=u.slow=2;u.weakness=24;
  }
  b.hurt(dead,dead.max);
  cast(b,"tidepool",center,1);
  const {duration,healing}=MAGIC.tidepool;
  tick(b);
  close(ally.hp,50+healing*dt);
  assert.ok(!ally.acid && !ally.burn && !ally.hex && ally.slow<=0);
  assert.ok(far.hp<50 && other.hp<50 && far.hex>0 && other.hex>0);
  tick(b,duration*30);
  close(ally.hp,50+duration*healing);
  close(dead.hp,0);
});

test("Maelstrom slows and hurts troops while suppressing tower and castle shots until expiry",()=>{
  for(const kind of ["tower","bolt"]) {
    const b=field(2);
    const fort=kind==="bolt"?b.keeps[1]:Object.assign(b.towers[0],{side:1,built:true,progress:-1});
    const ally=b.spawn(0,"pike",fort.x+(kind==="bolt"?-6:5),fort.z);
    const foe=b.spawn(1,"sword",fort.x,fort.z+(kind==="bolt"?5:4));
    ally.hold=foe.hold=true;
    cast(b,"tempest",fort);
    tick(b);
    const loss=foe.max-foe.hp;
    assert.ok(loss>0 && foe.slow>0);
    tick(b,MAGIC.tempest.duration*30-2);
    close(ally.hp,ally.max);
    assert.ok(!b.events.some(e=>e.kind==="bow"));
    tick(b,2);
    close(foe.max-foe.hp,loss*30*MAGIC.tempest.duration);
    assert.ok(b.shots.some(s=>s.kind===kind && s.to===ally));
  }
});

test("Sun Forge empowers nearby allied attacks but does not boost enemy damage",()=>{
  const b=field(3),inside=b.spawn(0,"sword",-1,0),outside=b.spawn(0,"sword",-10,0);
  const foe=b.spawn(1,"sword",1,0);
  cast(b,"kindle");
  function hit(u,t) {
    const before=t.hp;
    b.attack(u,t,1);
    return before-t.hp;
  }
  inside.x=-10;outside.x=-1;
  const base=hit(outside,foe);
  close(hit(inside,foe),base*1.35);
  close(hit(foe,inside),base);
});

test("Sand Veil deals damage in its area and leaves a weaker, finite burn on retreat",()=>{
  const b=field(3),foe=b.spawn(1,"pike",1,0),ally=b.spawn(0,"pike",-3,0);
  foe.hold=ally.hold=true;
  cast(b,"cinders");
  const points=[...b.points];
  tick(b);
  const loss=foe.max-foe.hp;
  assert.ok(loss>0 && foe.burn>0);
  tick(b,29);
  close(foe.max-foe.hp,loss*30);
  foe.x=MAGIC.cinders.radius+2;
  const hp=foe.hp,burn=foe.burn;
  tick(b);
  const lingering=hp-foe.hp;
  assert.ok(lingering>0 && lingering<loss);
  tick(b,Math.ceil(burn/dt)+3);
  close(hp-foe.hp,lingering*burn/dt);
  close(ally.hp,ally.max);
  assert.deepEqual(b.points,points);
});

test("Sky Hammer gives a two-second dodge window, stuns once, and misses troops who escaped",()=>{
  const b=field(3),caught=b.spawn(1,"pike",-2,0),escape=b.spawn(1,"horse",2,0);
  b.command([escape],{x:12,z:0});
  cast(b,"anvil");
  tick(b,2*30-1);
  close(caught.hp,caught.max);
  assert.ok(escape.x>MAGIC.anvil.radius);
  tick(b);
  assert.ok(caught.hp<caught.max && caught.stun>1.9);
  close(escape.hp,escape.max);
  const hp=caught.hp;
  tick(b,2*30+1);
  close(caught.hp,hp);
  assert.ok(caught.stun<=0);
  assert.equal(b.events.filter(e=>e.kind==="meteor").length,1);
});

test("Sandstorm emits exactly three pulses at precise ticks even after a fractional match clock",()=>{
  // Reversing a float addition by subtracting dt used to miss the 8s
  // pulse after 255 ticks and repeat it after 831 ticks.
  for(const start of [0,255,831,5377]) {
    const b=field(3);
    tick(b,start);
    const victim=b.spawn(1,"horse",1,0),outside=b.spawn(1,"pike",10,0);
    cast(b,"volcano");
    const impacts=[];
    for(let n=1;n<=MAGIC.volcano.duration*30+1;n++) {
      const hp=victim.hp;
      tick(b);
      if(victim.hp<hp) impacts.push(n);
    }
    assert.deepEqual(impacts,[30,135,240]);
    close(outside.hp,outside.max);
    assert.equal(b.events.filter(e=>e.kind==="meteor").length,3);
  }
});

test("Sandstorm weakens walls only during the spell and requires troops to damage a castle",()=>{
  const b=field(3),fort=b.keeps[1];
  cast(b,"volcano",fort);
  tick(b,30);
  close(fort.hp,fort.max);
  const smith=b.spawn(0,"smith",fort.x-4,0);
  b.attack(smith,fort);
  const empowered=fort.max-fort.hp,previous=fort.hp;
  b.units=[];
  tick(b,MAGIC.volcano.duration*30);
  close(fort.hp,previous);
  b.attack(smith,fort);
  assert.ok(empowered>previous-fort.hp && fort.hp<previous);
});

test("Tide can send an idle Leviathan across the channel while archers stay behind",()=>{
  const b=field(0,2), leviathan=b.spawn(1,"leviathan",8,0),guard=b.spawn(1,"bow",15,0);
  const home=b.towers.find(s=>s.grove && !s.hidden && s.x>0);
  home.side=1;
  b.raid(b.army(1),[],1,b.botPlan(1),b.keeps[0]);
  const crossing=b.towers.find(s=>!s.grove && s.x===leviathan.order?.x && s.z===leviathan.order.z);
  assert.ok(crossing);
  assert.equal(guard.order,null);
  tick(b,9*30);
  assert.equal(crossing.side,1);
});
