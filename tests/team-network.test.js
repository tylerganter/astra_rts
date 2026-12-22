import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,CASTLE_SIGHT,DRAW,KEEP_HP,MAGIC,POWER_TIERS,TOWER} from "../src/battle.js";
import {CommanderView,applyFrame,frame,invitationParams,perform,startView,validState} from "../src/network.js";
import {HostRoom} from "../src/room.js";
import {showEvent,showZone} from "../src/visibility.js";

const map=7;
function game() {
  const b=new Battle(0,1,true,{map,teams:true});
  b.started=true;
  return b;
}
const read=(b,view)=>JSON.parse(JSON.stringify(frame(b,0,view)));
const occupy=(room,side)=>room.players[side]={side,faction:0,socket:{}};

test("Basin invites seat a partner first, honour explicit teams and reserve disconnected seats",()=>{
  assert.equal(new URLSearchParams(invitationParams("A",map)).has("teams"),false);
  assert.equal(new URLSearchParams(invitationParams("A",map,true)).get("teams"),"1");
  for (const other of [0,6]) assert.throws(()=>new HostRoom(0,other,3,true),RangeError);
  for (const host of [0,1,2,3]) {
    const room=new HostRoom(host,map,3,true),ally=host^2;
    occupy(room,host);
    assert.equal(room.openSeat,ally);
    assert.equal(room.seatFor("ally"),ally);
    assert.equal(room.seatFor("invalid"),-1);
    const rivals=[0,1,2,3].filter(i=>i!==host && i!==ally);
    for (const seat of rivals) {
      assert.equal(room.seatFor("rival"),seat);
      occupy(room,seat);
      assert.equal(room.openSeat,ally);
    }
    assert.equal(room.seatFor("rival"),-1);
    occupy(room,ally).socket=null;
    assert.equal(room.openSeat,-1);
    assert.equal(room.start(true),false);
    assert.equal(room.roster(host).teams,true);
    assert.equal(room.roster(host).connected[ally],false);
    room.players[ally].socket={};
    assert.ok(room.start());
    for(const [side,f] of room.match.frames().entries()) {
      assert.ok(f.teams && validState(f,side));
      assert.deepEqual(f.factions,[0,0,0,0]);
      assert.deepEqual(f.keeps.map(Boolean),f.factions.map((_,i)=>i===side || i===(side^2)));
      assert.equal(f.gold,0);
      assert.equal(f.units.length,2);
      assert.ok(f.units.every(row=>row[1]===side || row[1]===(side^2)));
    }
  }
});

test("ally actions and purchases stay private, but a finished castle extends both views",()=>{
  const b=game(),v=new CommanderView(0),partner=new CommanderView(2);
  const before=read(b,v),local=startView(0,before);
  b.gold[2]=2500;
  b.kills[2]=4;
  b.recruited[2]=7;
  b.earn(2,POWER_TIERS[0]);
  assert.ok(b.learn(2,"watch"));
  assert.ok(b.recruit(2,"pike"));
  assert.ok(b.upgrade(2,"castle"));
  assert.ok(b.upgrade(2,"armor"));
  assert.ok(b.setRally(2,{x:-28,z:-20}));
  b.command(b.army(2),null,b.keeps[1]);
  assert.deepEqual(read(b,v),before);
  const own=read(b,partner);
  assert.ok(validState(own,2));
  assert.deepEqual(own.powers,["watch"]);
  assert.equal(own.queue.length,1);
  assert.equal(own.units.find(row=>row[1]===2)[14],b.keeps[1].id);
  b.advanceResearch(2,b.research[2].remaining);
  const result=read(b,v);
  assert.ok(validState(result,0,local));
  assert.equal(result.research,null);
  assert.deepEqual(result.events,[]);
  applyFrame(local,result);
  for (const client of [local,startView(0,result)]) {
    assert.equal(client.gold[2],null);
    assert.deepEqual(client.powers[2],[]);
    assert.equal(client.heroes[2].unlocked,false);
    assert.equal(client.kills[2],0);
    assert.equal(client.recruited[2],0);
    assert.equal(client.army(2)[0].order,null);
    assert.equal(client.upgrades[2].armor,0);
    assert.equal(client.vision(0).find(s=>s.x===b.keeps[2].x && s.z===b.keeps[2].z).r,CASTLE_SIGHT[1]);
  }
});

test("shared scouting, jelly sight and warnings reach only the right observers",()=>{
  const b=game(),v=new CommanderView(0),ally=new CommanderView(2),rival=new CommanderView(1);
  const site=b.towers.find(s=>s.hidden),i=b.towers.indexOf(site),enemy=b.army(3)[0];
  Object.assign(enemy,{x:site.x,z:site.z});
  assert.equal(read(b,v).shrines[i],null);
  for (const [side,name,spot] of [[0,"scout",b.keeps[1]],[2,"watch",site]]) {
    b.earn(side,POWER_TIERS[0]);
    assert.ok(b.learn(side,name));
    assert.ok(b.cast(name,spot,side));
  }
  b.capture(.1);
  const mine=read(b,v),theirs=read(b,ally),other=read(b,rival);
  for (const [side,f] of [[0,mine],[2,theirs]]) {
    assert.ok(validState(f,side));
    assert.equal(f.zones[0][0],"scout");
    assert.equal(f.jellies[0][1],2);
    assert.ok(f.events.some(e=>e.kind==="power" && e.name==="watch"));
    assert.ok(f.events.some(e=>e.kind==="discover" && e.side===side));
    assert.ok(f.events.every(e=>!["discover","learn","unlock"].includes(e.kind) || e.side===side));
    const model=startView(side,f);
    assert.ok(model.siteVisible(side,model.towers[i]));
    assert.ok(model.keepVisible(side,model.keeps[1]));
    assert.equal(model.army(3).length,1);
    assert.deepEqual(model.powers[side^2],[]);
    assert.ok(model.events.every(e=>showEvent(model,e)));
  }
  assert.deepEqual(other.zones,[]);
  assert.ok(!other.events.some(e=>e.kind==="power"));
  assert.ok(!validState({...other,zones:mine.zones},1));
  assert.ok(!validState({...other,events:mine.events.filter(e=>e.name==="watch" && e.kind==="power")},1));
  b.events.length=0;
  b.hurt(b.jellies[0],MAGIC.watch.hp);
  b.step(1/30);
  const after=read(b,v);
  assert.deepEqual(after.shrines[i],[]);
  assert.equal(after.units.some(row=>row[1]===3),false);
  assert.deepEqual(after.jellies,[]);
  b.visible=()=>false;
  const zone={name:"meteor",side:1,x:b.army(2)[0].x,z:b.army(2)[0].z};
  assert.ok(showZone(b,zone,0),"the ally is within the blast radius");
  assert.ok(!showZone(b,{...zone,name:"scout"},0));
});

test("forged ally attacks, foreign orders and game mode changes fail on the wire",()=>{
  const b=game(),v=new CommanderView(0),own=b.army(0)[0],ally=b.army(2)[0];
  const flag=b.towers[0];
  Object.assign(flag,{side:2,hp:TOWER.wardHP});
  b.earn(2,POWER_TIERS[0]);
  b.learn(2,"watch");
  b.cast("watch",flag,2);
  const initial=read(b,v),local=startView(0,initial);
  assert.ok(validState(initial,0,local));
  const order={kind:"order",ids:[v.id(own)],target:b.keeps[1].id};
  perform(b,0,order,v);
  perform(b,0,{...order,ids:[v.id(ally)]},v);
  assert.equal(ally.order,null);
  for (const target of [v.id(ally),flag.id,b.keeps[2].id,v.id(b.jellies[0])]) {
    perform(b,0,{...order,target,point:{x:9,z:3}},v);
    assert.equal(own.order.target,b.keeps[1]);
    for (const column of [13,14]) {
      const forged=structuredClone(initial);
      forged.units[0][column]=target;
      assert.equal(validState(forged,0),false);
    }
  }
  const leak=structuredClone(initial);
  leak.units[1][14]=[1,1];
  assert.equal(validState(leak,0),false);
  for (const teams of [false,undefined,1,"true",null]) {
    const invalid={...initial,teams};
    assert.equal(validState(invalid,0,local),false);
    assert.throws(()=>applyFrame(local,invalid),RangeError);
  }
  const duel=read(new Battle(0,1,true),new CommanderView(0));
  assert.equal(validState({...duel,teams:true},0),false);
});

test("eliminated partners retain team fog and receive the canonical team result",()=>{
  for (const fallen of [[],[0],[0,2]]) {
    const b=game(),v=new CommanderView(0),local=startView(0,read(b,v));
    if (fallen.length) {
      b.hurt(b.keeps[0],KEEP_HP);
      b.step(1/30);
      const watching=read(b,v);
      assert.ok(validState(watching,0,local));
      applyFrame(local,watching);
      assert.equal(local.spectating,true);
      assert.deepEqual(local.units.map(u=>u.side),[2]);
      assert.deepEqual(watching.keeps.map(Boolean),[false,false,true,false]);
      assert.equal(watching.scores,undefined);
      assert.equal(validState({...watching,winner:2,scores:b.kills},0),false);
    }
    b.kills=[1,3,6,2];
    for (const side of [1,3,...fallen.slice(1)]) b.hurt(b.keeps[side],KEEP_HP);
    b.step(1/30);
    const result=read(b,v),winner=fallen.length===0?0:fallen.length===1?2:DRAW;
    assert.equal(result.winner,winner);
    assert.ok(validState(result,0,local));
    assert.ok(!validState({...result,winner:null,scores:undefined},0));
    assert.ok(!validState({...result,winner:winner===2?0:2},0));
    applyFrame(local,result);
    assert.deepEqual(local.kills,b.kills);
    assert.equal(local.allied(0,local.winner),winner!==DRAW);
  }
});

test("two friends can face two bots and remake the same teams by unanimous vote",()=>{
  const room=new HostRoom(3,map,0,true);
  occupy(room,3);
  occupy(room,room.openSeat);
  assert.equal(room.seatFor("ally"),-1);
  assert.ok(room.start(true));
  const first=room.match;
  assert.deepEqual(first.ready,[true,false,true,false]);
  const model=startView(1,first.frames()[1]);
  for(let i=0;i<30*1200 && !first.complete;i++) {
    first.advance();
    if (i%30===0) assert.ok(validState(first.frames()[1],1,model));
  }
  assert.ok(first.complete);
  assert.equal(room.vote(3),false);
  assert.equal(room.vote(0),false);
  assert.equal(room.vote(1),true);
  const next=room.match.frames()[1];
  assert.ok(validState(next,1,model,true));
  assert.equal(next.teams,true);
  assert.equal(next.gold,0);
  assert.deepEqual(next.units.map(row=>row[1]),[1,3]);
  assert.deepEqual(next.eliminated,[false,false,false,false]);
  assert.deepEqual(room.match.ready,first.ready.map((_,i)=>i%2===0));
});
