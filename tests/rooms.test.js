import {test} from "node:test";
import assert from "node:assert/strict";
import {MAPS,mapLayouts} from "../src/maps.js";
import {BASE_INCOME,ROSTER} from "../src/battle.js";
import {HostRoom} from "../src/room.js";
import {startView,validState} from "../src/network.js";

function occupy(room,side,faction=side) {
  room.players[side]={side,faction,socket:{}};
}

test("the host cannot fill a duel, take a disconnected player's seat, or start twice",()=>{
  const duel=new HostRoom(1,0);
  occupy(duel,1);
  assert.equal(duel.start(true),false);
  const party=new HostRoom(2,7);
  assert.equal(party.start(true),false);
  occupy(party,2,0);
  occupy(party,0,0);
  party.players[0].socket=null;
  assert.equal(party.waiting,true);
  assert.equal(party.openSeat,1);
  assert.equal(party.start(true),false);
  assert.deepEqual(party.roster(2),{
    kind:"roster",side:2,host:2,teams:false,factions:[0,null,0,null],connected:[false,false,true,false]
  });
  party.players[0].socket={};
  assert.equal(party.start(),false);
  assert.equal(party.start(true),true);
  assert.equal(party.start(true),false);
  assert.equal(party.openSeat,-1);
  assert.deepEqual(party.setup.bots,[1,3]);
  assert.deepEqual(party.setup.factions,[0,1,0,2]);
  assert.deepEqual(party.match.frames().map(Boolean),[true,false,true,false]);
  assert.deepEqual(party.match.ready,[false,true,false,true]);
});

for (const {id,name,players} of MAPS.filter(m=>m.players>2)) {
  test(name+" automatically starts a full human room from any host seat",()=>{
    for (let host=0;host<players;host++) {
      const room=new HostRoom(host,id);
      occupy(room,host);
      const seats=room.players.map((_,i)=>i);
      for (const side of seats) {
        if (side===host) continue;
        assert.equal(room.start(),false);
        assert.equal(room.openSeat,side);
        occupy(room,side);
      }
      assert.equal(room.start(),true);
      assert.equal(room.openSeat,-1);
      const match=room.match;
      assert.equal(match.countdown,3);
      const frames=JSON.parse(JSON.stringify(match.frames()));
      for (const [side,state] of frames.entries()) {
        assert.ok(validState(state,side));
        assert.equal(state.layout,match.layout);
        assert.equal(state.map,id);
        assert.deepEqual(state.factions,seats);
        assert.deepEqual(state.keeps.map(Boolean),seats.map(i=>i===side));
        assert.deepEqual(state.units.map(u=>u[1]),[side]);
        const b=startView(side,state);
        assert.deepEqual(b.gold.map(x=>x!==null),seats.map(i=>i===side));
        match.order(side,{kind:"recruit",type:"pike"});
      }
      for (let i=0;i<90;i++) match.advance();
      assert.equal(match.countdown,0);
      assert.ok(match.frames().every(state=>!state.queue.length && state.gold===0));
      const units=["sword","horse","pike","bow"];
      for (let i=0;i<30*Math.ceil(ROSTER.horse.cost/BASE_INCOME);i++) match.advance();
      for (const side of seats) match.order(side,{kind:"recruit",type:units[side]});
      const masked=match.frames(i=>i!==host);
      assert.deepEqual(masked.map(Boolean),seats.map(i=>i!==host));
      assert.deepEqual(match.frames().map(s=>s.queue[0]?.[0]),units.slice(0,players));
      assert.equal(room.vote(host),false,"no early rematch");
      assert.deepEqual(match.ready,seats.map(()=>false));
    }
  });

  test(name+" fills open seats with bots and restarts only by unanimous human vote",()=>{
    const host=players-1;
    const room=new HostRoom(host,id);
    occupy(room,host);
    occupy(room,0);
    assert.ok(room.start(true));
    const match=room.match;
    const expected=room.players.map(p=>p===null);
    assert.deepEqual(match.ready,expected);
    // Prove the AI is active without a renderer or a client for any bot.
    for (let i=0;i<30*20*60 && !match.complete;i++) {
      match.advance();
      if (i%60===0) match.frames();
    }
    assert.ok(match.complete);
    assert.equal(room.vote(host),false);
    assert.equal(room.vote(host),false);
    assert.equal(room.vote(1),false);
    assert.equal(room.match,match);
    assert.equal(room.vote(0),true);
    const next=room.match;
    assert.equal(next.round,2);
    if (mapLayouts(id)>1) assert.notEqual(next.layout,match.layout);
    assert.equal(next.countdown,3);
    assert.deepEqual(next.ready,expected);
    assert.deepEqual(next.frames().map(Boolean),expected.map(x=>!x));
    assert.deepEqual(next.frames()[0].factions,match.frames()[0].factions);
  });
}
