import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,POWER_TIERS,ROSTER,BASE_INCOME} from "../src/battle.js";
import {HERO_TYPES,HERO_XP,REVIVAL_COST,REVIVAL_TIME,heroHealth,rewardHero} from "../src/heroes.js";
import {CommanderView,frame,applyFrame,startView,perform,validState} from "../src/network.js";
import {HostRoom} from "../src/room.js";
import {showEvent} from "../src/visibility.js";

const wire=value=>JSON.parse(JSON.stringify(value));
function snapshot(b,view) {
  const f=wire(frame(b,0,view));
  assert.ok(validState(f,view.side),"Host generated an invalid hero frame");
  return f;
}
const hero=(b,side)=>b.army(side).find(u=>u.level);

for (const [faction,type] of HERO_TYPES.entries()) {
  test(type+" has one host-controlled summon, retains XP and cannot replay a stale refund",()=>{
    const side=faction%2,factions=[faction,(faction+1)%4];
    if(side===1) factions.reverse();
    const b=new Battle(0,1,true,{factions}),view=new CommanderView(side);
    const send=action=>perform(b,side,action,view);
    const recruit=()=>send({kind:"recruit",type,cost:0,level:5,xp:820});
    const read=()=>snapshot(b,view);
    const local=startView(side,read());
    b.gold[side]=1000;
    b.started=true;
    assert.ok(!recruit());
    b.earn(side,POWER_TIERS[0]);
    for(const wrong of [null,{},[type],"constructor",...HERO_TYPES.filter(name=>name!==type)])
      assert.ok(!send({kind:"recruit",type:wrong}));
    for(const kind of ["hero","rank","skill","ultimate","arrival","revive","cast"])
      assert.ok(!send({kind,name:type,type,level:5,point:{x:0,z:0}}));
    assert.deepEqual(read().hero,[0,true,false]);
    assert.equal(b.gold[side],1000);
    assert.ok(recruit());
    assert.ok(!recruit());
    const spec=ROSTER[type];
    assert.equal(b.gold[side],1000-spec.cost);
    b.train(side,spec.build-1);
    const pending=read();
    assert.deepEqual(pending.queue,[[type,1,1]]);
    assert.deepEqual(startView(side,pending).queues[side],b.queues[side]);
    b.train(side,1);
    const unit=hero(b,side);
    assert.equal(unit.level,1);
    const arrived=read();
    assert.equal(arrived.events.filter(e=>e.kind==="hero" && e.name===type && e.action==="arrival").length,1);
    applyFrame(local,arrived);
    const first=hero(local,side);
    assert.ok(!recruit());
    Object.assign(b.upgrades[side],{weapon:2,armor:2,arrow:2});
    // A fractional award must not round up to the next level on reconnect.
    rewardHero(b,side,unit,HERO_XP[1]-.0001);
    const partial=startView(side,read());
    assert.equal(hero(partial,side).level,1);
    assert.equal(partial.heroes[side].xp,b.heroes[side].xp);
    rewardHero(b,side,unit,1);
    const ranked=read(),xp=b.heroes[side].xp;
    assert.deepEqual(ranked.hero,[xp,true,false]);
    assert.ok(ranked.events.some(e=>e.kind==="hero" && e.name===type && e.action==="rank"));
    applyFrame(local,ranked);
    assert.equal(hero(local,side),first,"a level up preserves the selected unit");
    assert.deepEqual([first.level,first.max,first.weapon,first.armor,first.arrow],[2,heroHealth(spec,2),0,0,0]);
    // Project the lethal hit before the simulation compacts the unit list.
    b.hurt(unit,unit.hp,true,true,1-side);
    const dead=read();
    assert.deepEqual(dead.hero,[xp,true,true]);
    assert.ok(!dead.units.some(row=>row[2]===type));
    applyFrame(local,dead);
    assert.equal(first.hp,0);
    assert.equal(local.price(side,type),REVIVAL_COST);
    const before=b.gold[side],cancelled=recruit();
    const cancel={kind:"cancel",index:0,id:cancelled.id};
    assert.ok(send(cancel));
    assert.equal(b.gold[side],before);
    assert.ok(recruit());
    assert.ok(!send(cancel));
    assert.equal(b.gold[side],before-REVIVAL_COST);
    const restoring=startView(side,read());
    assert.equal(restoring.price(side,type),REVIVAL_COST);
    assert.deepEqual(restoring.heroes[side],b.heroes[side]);
    b.train(side,spec.build);
    const revived=read();
    assert.deepEqual(revived.hero,[xp,true,false]);
    assert.ok(revived.events.some(e=>e.kind==="hero" && e.action==="revive" && e.level===2));
    for(const client of [local,restoring]){
      applyFrame(client,revived);
      const current=hero(client,side);
      assert.notEqual(current.id,first.id);
      assert.equal(current.level,2);
      assert.equal(current.hp,current.max);
    }
    send({kind:"order",ids:[first.id],hold:true});
    assert.ok(!hero(b,side).hold,"late orders cannot move the revived hero");
    send({kind:"order",ids:[hero(local,side).id],hold:true});
    assert.ok(hero(b,side).hold);
  });
}

test("Scouting a rival of the same faction reveals their rank and veil but no private record",()=>{
  const b=new Battle(2,1,true,{map:7,factions:[0,1,3,3]});
  b.started=true;
  const watch=new CommanderView(2),read=()=>snapshot(b,watch);
  const initial=read(),client=startView(2,initial);
  const enemy=b.spawn(3,"khepri",20,-20);
  rewardHero(b,3,enemy,HERO_XP[2]);
  assert.deepEqual(read(),initial,"no discovery IDs, events or XP should cross the fog");
  assert.equal(watch.id(enemy),undefined);
  b.events.length=0;
  const scout=b.army(2)[0],home={x:scout.x,z:scout.z};
  Object.assign(scout,{x:18,z:-20});
  enemy.hold=true;
  b.attack(enemy,scout);
  const visible=read(),event=visible.events.find(e=>e.kind==="hero");
  assert.equal(event.action,"skill");
  assert.equal(event.name,"khepri");
  assert.ok(!("xp" in event));
  assert.deepEqual(visible.hero,[0,false,false]);
  applyFrame(client,visible);
  for(const model of [client,startView(2,visible)]){
    const unit=hero(model,3);
    assert.deepEqual([unit.level,unit.veil,unit.hold,unit.order],[3,4,false,null]);
    assert.deepEqual(model.heroes[3],{xp:0,fallen:false,unlocked:false});
    assert.ok(showEvent(model,event));
  }
  const last=hero(client,3);
  Object.assign(scout,home);
  const hidden=read();
  assert.ok(!hidden.events.some(e=>e.kind==="hero"));
  assert.ok(!hidden.units.some(row=>row[2]==="khepri"));
  applyFrame(client,hidden);
  assert.equal(last.hp,0);
  assert.ok(!showEvent(client,event),"a lingering visual must also disappear on retreat");
  assert.deepEqual(client.heroes[3],{xp:0,fallen:false,unlocked:false});
  // An eliminated commander's rank ledger remains their own. The spectator
  // receives the other armies' public ranks but cannot spend their money.
  const own=b.spawn(2,"khepri",home.x,home.z);
  rewardHero(b,2,own,HERO_XP[1]);
  const before=read();
  assert.ok(!validState({...before,eliminated:[false,false,true,false]},2),"eliminated army still present");
  assert.ok(!validState({...before,eliminated:[false,false,true,false],
    units:before.units.filter(row=>row[2]==="khepri")},2),"eliminated hero still present");
  b.hurt(b.keeps[2],b.keeps[2].hp);
  b.resolveDefeats();
  const f=read(),spectator=startView(2,f);
  assert.ok(spectator.spectating);
  assert.deepEqual(f.hero,[HERO_XP[1],true,false]);
  assert.equal(hero(spectator,3).level,3);
  assert.equal(spectator.heroes[3].xp,0);
  assert.ok(!validState({...f,queue:[["khepri",6,1]]},2),"spectator cannot queue a new hero");
  b.gold[2]=1000;
  assert.ok(!perform(b,2,{kind:"recruit",type:"khepri"},watch));
  assert.deepEqual(b.queues[2],[]);
});

test("Every automatic ultimate reaches nearby observers, including Vesper's second life",()=>{
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  const heroes=b.seats.map(side=>b.spawn(side,b.heroType(side),-12+side%2,side>>1));
  for(const u of heroes)rewardHero(b,u.side,u,HERO_XP.at(-1));
  b.events.length=0;
  const [briar,vesper,marina,khepri]=heroes;
  b.attack(briar,khepri);
  b.attack(marina,khepri);
  b.attack(khepri,marina);
  b.hurt(vesper,10000,true,true,2);
  for(const side of b.seats) {
    const f=snapshot(b,new CommanderView(side)),client=startView(side,f);
    const ultimates=client.events.filter(e=>e.kind==="hero" && e.action==="ultimate");
    assert.deepEqual(ultimates.map(e=>e.name).sort(),[...HERO_TYPES].sort());
    assert.deepEqual(client.shots.map(s=>s.kind),["bud","pearl"]);
    assert.equal(hero(client,1).level,5);
    assert.ok(hero(client,1).hp>0 && !client.heroes[1].fallen);
    assert.ok(client.heroes.every((record,i)=>i===side || !record.xp && !record.unlocked));
  }
  for(const shot of b.shots)b.impact(shot);
  const impacts=snapshot(b,new CommanderView(3)).events.filter(e=>e.kind==="hit");
  assert.deepEqual(impacts.map(e=>e.source),["bud","pearl"]);
});

test("A hero projectile survives the caster's death but cannot be attributed to another faction",()=>{
  const b=new Battle(0,1,true,{factions:[0,2]});
  const briar=b.spawn(0,"briar",-3,0),marina=b.spawn(1,"marina",1,0);
  b.shoot(briar,marina,25);
  b.hurt(briar,briar.hp,true,true,1);
  for(const side of b.seats) {
    const f=snapshot(b,new CommanderView(side));
    assert.ok(!f.units.some(row=>row[2]==="briar"));
    assert.equal(f.shots[0][0],"bud");
    const shot=[...f.shots[0]];
    shot[0]="pearl";
    assert.ok(!validState({...f,shots:[shot]},side));
  }
  b.impact(b.shots.pop());
  const hit=snapshot(b,new CommanderView(1));
  const impact=hit.events.find(e=>e.kind==="hit");
  assert.equal(impact.source,"bud");
  assert.ok(!validState({...hit,events:[{...impact,source:"pearl"}]},1));
});

test("Malformed hero records, duplicate summons, impossible equipment and invalid effects are rejected",()=>{
  const b=new Battle(0,1,true,{factions:[0,1]}),view=new CommanderView(0);
  const initial=snapshot(b,view);
  const invalid=(f,changes)=>assert.equal(validState({...f,...changes},0),false,JSON.stringify(changes));
  for(const hero of [
    null,undefined,{},[],[0,true],[0,true,false,0],[0,1,false],[0,true,"false"],
    [0,false,true],[1,false,false],[1,true,false],
    ...[-1,NaN,Infinity,"0",null,HERO_XP.at(-1)+1].map(xp=>[xp,true,true])
  ])invalid(initial,{hero});
  invalid(initial,{hero:[1,true,false],eliminated:[true,false]});
  const item=["briar",8,1];
  invalid(initial,{queue:[item]});
  const ready={...initial,hero:[0,true,false]};
  assert.ok(validState({...ready,queue:[item]},0));
  for(const queue of [
    [item,["briar",10,2]],[["vesper",5,1]],[["briar",ROSTER.briar.build+1,1]],
    [["briar",NaN,1]],[["briar",-1,1]],[["briar",1,-1]]
  ])invalid(ready,{queue});
  invalid(ready,{hero:[0,true,true],queue:[["briar",REVIVAL_TIME+1,1]]});
  const u=b.spawn(0,"briar",-10,0);
  const active=snapshot(b,view);
  invalid(active,{queue:[item]});
  invalid(active,{hero:[0,false,false]});
  invalid(active,{hero:[0,true,true]});
  invalid(active,{hero:[HERO_XP[1],true,false]});
  const [sword,unit]=active.units;
  invalid(active,{units:[sword,unit,[unit[0]+1,...unit.slice(1)]]});
  invalid(active,{units:[sword,unit.slice(0,-1)]});
  for(const [index,value] of [
    [2,"vesper"],[5,0],[15,unit[15]+1],[18,1],[19,1],[20,1],
    [22,0],[22,"1"],[22,1.5],[22,6],[23,-1],[23,4.01],[23,Infinity]
  ]) {
    const row=[...unit];row[index]=value;
    invalid(active,{units:[sword,row]});
  }
  const ordinary=[...sword];ordinary[22]=1;
  invalid(initial,{units:[ordinary]});
  rewardHero(b,0,u,HERO_XP[1]);
  const promoted=snapshot(b,view);
  const rank=promoted.events.find(e=>e.kind==="hero");
  assert.equal(rank.action,"rank");
  for(const fields of [
    {action:"upgrade"},{action:"ultimate"},{level:1},{level:0},{level:6},{level:1.5},
    {name:"khepri"},{name:"sword"},{side:1},{side:2},{side:null},{x:NaN},{z:Infinity},
    {radius:undefined},{radius:-1},{radius:8},{radius:"2.5"}
  ])invalid(promoted,{events:[{...rank,...fields}]});
});

test("A guest reconnects mid-summon, skips deployment frames and starts clean on rematch",()=>{
  const room=new HostRoom(0,0,0);
  room.players=[{socket:true,faction:0},{socket:true,faction:2}];
  assert.ok(room.start());
  const match=room.match,side=1;
  const advance=seconds=>{for(let i=0;i<seconds*30;i++)match.advance()};
  const read=()=>wire(match.frames()[side]);
  const local=startView(side,read());
  const grove=local.towers.find(s=>s.grove && !s.hidden && s.x>0);
  match.order(side,{kind:"order",ids:[local.army(side)[0].id],point:{x:grove.x,z:grove.z}});
  advance(Math.ceil(ROSTER.marina.cost/BASE_INCOME));
  const action={kind:"recruit",type:"marina"};
  match.order(side,action);
  advance(3);
  const pending=read();
  assert.ok(validState(pending,side,local));
  assert.deepEqual(pending.queue,[["marina",ROSTER.marina.build-3,1]]);
  const guest=startView(side,pending);
  match.order(side,action);
  advance(ROSTER.marina.build-2);
  const skipped=match.frames(i=>i!==side);
  assert.equal(skipped[side],null);
  assert.deepEqual(skipped[0].hero,[0,false,false]);
  assert.deepEqual(skipped[0].queue,[]);
  const resumed=read();
  assert.ok(validState(resumed,side,guest));
  applyFrame(guest,resumed);
  assert.equal(guest.army(side).filter(u=>u.type==="marina").length,1);
  assert.deepEqual(guest.queues[side],[]);
  assert.ok(!guest.events.some(e=>e.kind==="spawn"),"a missed deployment animation is not replayed");
  room.restart();
  const fresh=wire(room.match.frames()[side]);
  assert.ok(validState(fresh,side,guest,true));
  const next=startView(side,fresh);
  assert.ok(!validState(resumed,side,next),"old battlefield cannot be replayed into the rematch");
  assert.deepEqual(fresh.hero,[0,false,false]);
  assert.deepEqual(next.army(side).map(u=>u.type),["sword"]);
});
