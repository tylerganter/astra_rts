import {test} from "node:test";
import assert from "node:assert/strict";
import {createPeerRound,validState} from "../src/peer.js";
import {startView,applyFrame,DUEL_VERSION} from "../src/network.js";
import {ROSTER, DRAW, TOWER, UPGRADES, BUFF, KEEP_HP, POWER_TIERS, MAGIC} from "../src/battle.js";

function until(match,predicate,label) {
  for(let i=0;i<30*150;i++) {
    const states=match.states();
    if (predicate(...states)) return states;
    match.advance();
  }
  assert.fail("Timed out waiting for "+label);
}

test("static host uses the LAN rules for countdown, rosters and per-side fog",()=>{
  for(const side of [0,1]) {
    const match=createPeerRound(side), other=1-side;
    const states=match.states();
    assert.equal(states[0].keeps[other],null);
    assert.equal(states[1].keeps[side],null);
    const clients=states.map((state,i)=>startView(i?other:side,state));
    const update=()=>match.states().forEach((s,i)=>applyFrame(clients[i],JSON.parse(JSON.stringify(s))));
    for(const c of clients) {
      assert.deepEqual(c.army(c.player).map(u=>u.type),["sword"]);
      assert.equal(c.army(c.enemy).length,0,"opposing swords start hidden");
      assert.deepEqual(c.queues,[[],[]]);
      assert.ok(c.units.every(u=>c.visible(c.player,u)));
      assert.equal(c.gold[c.enemy],null);
      assert.equal(c.gold[c.player],0);
      assert.equal(c.started,false);
    }
    for(let i=0;i<90;i++) {
      assert.equal(match.countdown,3-Math.floor(i/30));
      match.order(i%2,{kind:"recruit",type:"sword"});
      match.advance();
    }
    update();
    for(const c of clients) {
      assert.equal(c.army(c.player).length,1);
      assert.deepEqual(c.queues,[[],[]]);
      assert.equal(c.started,true);
      assert.equal(c.time,0);
    }
    assert.deepEqual(match.vote(side),[false,false]);
    const selected=clients[0].army(side)[0];
    until(match,s=>s.gold>=UPGRADES.castle.costs[0],"castle savings");
    for(const player of [0,1]) {
      match.order(player,{kind:"recruit",type:player?"sage":"spore"});
      match.order(player,{kind:"recruit",type:player?"moth":"dragon"});
      match.order(player,{kind:"upgrade",type:"castle"});
      match.order(player,{kind:"recruit",type:player?"moth":"dragon"});
    }
    update();
    for (const c of clients) {
      assert.equal(c.research[c.player].type,"castle");
      assert.equal(c.research[c.enemy],null);
      assert.equal(c.upgrades[c.player].castle,0);
      assert.deepEqual(c.queues,[[],[]]);
    }
    until(match,s=>s.gold>=UPGRADES.castle.costs[1] && s.upgrades[2]===1,"lookout savings");
    for (const player of [0,1]) {
      const type=player?"moth":"dragon";
      match.order(player,{kind:"recruit",type});
      match.order(player,{kind:"upgrade",type:"castle"});
      match.order(player,{kind:"recruit",type});
    }
    update();
    for (const c of clients) {
      assert.equal(c.research[c.player].type,"castle");
      assert.equal(c.research[c.enemy],null);
      assert.equal(c.upgrades[c.player].castle,1);
      assert.deepEqual(c.queues,[[],[]]);
    }
    until(match,s=>s.gold>=ROSTER.dragon.cost && s.upgrades[2]===2,"finished lookout and flying beast savings");
    for(const player of [0,1]) match.order(player,{kind:"recruit",type:player?"moth":"dragon"});
    match.order(other,{kind:"learn",name:"scout",points:9999});
    match.order(other,{kind:"cast",name:"scout",point:{x:other?20:-20,z:5}});
    match.order(side,{kind:"order",ids:[selected.id],target:side?-1:-2});
    update();
    assert.equal(clients[0].army(side)[0],selected);
    assert.equal(selected.order.target,clients[0].keeps[other]);
    match.order(side,{kind:"order",ids:[selected.id],hold:true});
    for(const c of clients) {
      assert.equal(c.cooldowns.scout,0,"saving gold never unlocks a power");
      assert.deepEqual(c.points,[0,0]);
      assert.deepEqual(c.powers,[[],[]]);
      assert.deepEqual(c.zones,[]);
      assert.equal(c.army(c.player).length,1);
      const type=c.player?"moth":"dragon";
      assert.deepEqual(c.queues[c.player],[{type,remaining:ROSTER[type].build*8/10,id:1}]);
      assert.deepEqual(c.queues[c.enemy],[]);
      assert.equal(c.recruited[c.player],0);
      assert.equal(c.events.some(e=>e.kind==="spawn"),false);
    }
    for(let i=0;i<150;i++) match.advance();
    update();
    const bloom=clients.find(c=>c.player===0),gloam=clients.find(c=>c.player===1);
    assert.equal(bloom.queues[0][0].remaining,3);
    assert.equal(gloam.queues[1][0].remaining,1.4);
    // On the 6.4-second tick the moth deploys while the dragon keeps training.
    for(let i=0;i<42;i++) match.advance();
    update();
    assert.deepEqual(gloam.queues[1],[]);
    assert.equal(gloam.army(1).at(-1).type,"moth");
    assert.equal(bloom.queues[0][0].remaining,1.6);
    for(let i=0;i<48;i++) match.advance();
    update();
    for(const c of clients) {
      assert.equal(c.army(c.player).length,2);
      assert.deepEqual(c.queues,[[],[]]);
      assert.equal(c.army(c.player).at(-1).type,c.player?"moth":"dragon");
      assert.ok(c.army(c.enemy).every(u=>u.type!=="dragon" && u.type!=="moth" && u.order===null));
      assert.equal(c.upgrades[c.player].castle,2);
      assert.equal(c.upgrades[c.enemy].castle,0);
      assert.equal(c.events.filter(e=>e.side===c.enemy).length,0);
      assert.equal(c.keeps[c.player].max,KEEP_HP+2*BUFF.castle);
      assert.equal(c.keeps[c.enemy].max,KEEP_HP);
    }
    assert.deepEqual(match.states().map(s=>s.events),[[],[]]);
  }
});

test("private rally orders and precise training refunds use validated duel frames",()=>{
  const match=createPeerRound(0);
  for(let i=0;i<90;i++)match.advance();
  const guest=action=>match.order(1,action);
  const point={x:10.5,z:5.25};
  const [opponent,start]=until(match,(_,s)=>s.gold>=2*ROSTER.sword.cost,"two sword squads");
  guest({kind:"rally",point});
  guest({kind:"recruit",type:"sword"});
  guest({kind:"recruit",type:"sword"});
  const [unaware,q]=match.states();
  assert.deepEqual(unaware,opponent);
  assert.ok(validState(q));
  assert.deepEqual(q.rally,[point.x,point.z]);
  assert.deepEqual(q.queue.map(item=>item[2]),[1,2]);
  for (const rally of [undefined,[],[1],[0,1,2],[0,false],[1,Infinity],[27,0],[0,-16]]) {
    assert.ok(!validState({...q,rally}));
  }
  for (const queue of [[["bow",2]],[["bow",-1,1]],[["bow",30,1]],[["bow",2,0]],[["bow",2,.5]],
    [["bow",2,2**53]],[["bow",2,"1"]],[q.queue[0],q.queue[0]]]) assert.ok(!validState({...q,queue}));
  guest({kind:"cancel",index:1,id:1});
  guest({kind:"cancel",index:1,id:2});
  guest({kind:"cancel",index:1,id:2});
  const [other,state]=match.states();
  assert.deepEqual(other,opponent);
  assert.equal(state.gold,start.gold-ROSTER.sword.cost);
  assert.deepEqual(state.queue,[q.queue[0]]);
  const local=startView(1,state);
  assert.deepEqual(local.rallies,[null,point]);
  const [,deployed]=until(match,(_,s)=>s.recruited===1,"rallied swordsmen");
  applyFrame(local,deployed);
  assert.deepEqual(local.queues,[[],[]]);
  assert.deepEqual(local.army(1)[1].order,point);
  guest({kind:"rally",point:null});
  applyFrame(local,match.states()[1]);
  assert.deepEqual(local.rallies,[null,null]);
});

test("static peers validate equipment, site and research packets before accepting a round",()=>{
  const match=createPeerRound(1);
  for(let i=0;i<90;i++)match.advance();
  for(const [level,cost] of UPGRADES.arrow.costs.entries()) {
    until(match,s=>s.gold>=cost,"arrow savings");
    match.order(1,{kind:"upgrade",type:"arrow"});
    const [me,other]=match.states();
    assert.ok(validState(me));
    assert.equal(me.research[0],"arrow");
    assert.equal(other.research,null);
    assert.equal(me.upgrades[3],level);
    until(match,s=>!s.research,"arrow research");
  }
  until(match,s=>s.gold>=ROSTER.bow.cost,"archer savings");
  match.order(1,{kind:"recruit",type:"bow"});
  for(let i=0;i<151;i++)match.advance();
  const [mine,theirs]=match.states();
  assert.ok(validState(mine) && validState(theirs));
  assert.equal(startView(1,mine).upgrades[1].arrow,2);
  assert.ok(validState({...mine,winner:DRAW}));
  assert.equal(startView(1,{...mine,winner:DRAW}).winner,DRAW);
  assert.ok(!validState({...mine,winner:7}));
  assert.deepEqual(theirs.upgrades,[0,0,0,0]);
  assert.ok(!validState({...mine,version:DUEL_VERSION-1}));
  assert.ok(!validState({...mine,units:mine.units.map(row=>row.slice(0,17))}));
  assert.ok(!validState({...mine,upgrades:[0,0,0]}));
  for(const research of [undefined,[],["constructor",1,1],["weapon",1,2],["castle",10,-1],["arrow","7",2]]) {
    assert.ok(!validState({...mine,research}));
  }
  for(const shrine of [[null,0],[2,0,false,0,true],[0,-2,false,0,false],[1,1,true,-1,false],[0,1,0,0,false]]) {
    assert.ok(!validState({...mine,shrines:[mine.shrines[0],shrine,...mine.shrines.slice(2)]}));
  }
  assert.ok(!validState({...mine,shots:[["arrows",1,5,6,4,0,0,0,3]]}));
  const archer=mine.units.find(row=>row[2]==="bow");
  match.order(1,{kind:"order",ids:[archer[0]],target:-1});
  for(let i=0;i<300;i++) {
    match.advance();
    const packet=match.states()[1];
    assert.ok(validState(packet));
    if (packet.units.some(row=>row[2]==="bow")) {
      const scout=startView(0,packet);
      assert.equal(scout.army(1).find(u=>u.type==="bow").arrow,2);
      assert.equal(scout.upgrades[1].arrow,0);
      return;
    }
  }
  assert.fail("the advancing archers never entered sight");
});

test("static guests can capture and build a tower from a real squad order",()=>{
  const match=createPeerRound(0);
  for(let i=0;i<90;i++) match.advance();
  const guest=startView(1,match.states()[1]),site=guest.towers[1];
  match.order(1,{kind:"order",ids:[guest.army(1)[0].id],point:{x:site.x,z:site.z}});
  const capture=until(match,(a,b)=>b.shrines[1][0]===1 && b.gold>=TOWER.cost,"southern tower capture and savings");
  assert.deepEqual(capture[0].shrines.slice(0,4),capture[1].shrines.slice(0,4));
  match.order(0,{kind:"tower",index:1});
  match.order(1,{kind:"tower",index:1});
  const opening=match.states();
  assert.equal(opening[0].gold,capture[0].gold);
  assert.equal(opening[1].gold,capture[1].gold-TOWER.cost);
  for (const s of opening) {
    assert.ok(validState(s));
    assert.deepEqual(s.shrines[1],[1,-1,false,TOWER.build,false]);
    assert.ok(s.events.some(e=>e.kind==="build"));
  }
  const done=until(match,a=>a.shrines[1][2],"tower construction");
  for (const s of done) {
    assert.ok(validState(s));
    assert.deepEqual(s.shrines[1],[1,-1,true,0,false]);
    assert.ok(s.events.some(e=>e.kind==="built"));
  }
});

test("a real middle-lane fight unlocks different powers privately on both peers",()=>{
  const match=createPeerRound(0);
  for(let i=0;i<90;i++) match.advance();
  let step=0;
  const states=until(match,(...states)=>{
    if(states.every(s=>s.points>=POWER_TIERS[0] &&
        s.units.some(u=>u[1]===0 && u[5]<u[15] && Math.hypot(u[3],u[4])<5))) return true;
    if(step++%120===0) states.forEach((s,side)=>{
      const ids=s.units.filter(row=>row[1]===side).map(row=>row[0]);
      match.order(side,{kind:"recruit",type:"sword"});
      match.order(side,{kind:"order",ids,point:{x:0,z:0}});
    });
  },"combat credit for both sides and a wounded Bloom squad in sight");
  const spells=["heal","mirage"];
  const peers=states.map((s,side)=>startView(side,s));
  for (const [side,name] of spells.entries()) {
    match.order(side,{kind:"learn",name});
    match.order(side,{kind:"cast",name,point:{x:0,z:0}});
  }
  match.states().forEach((s,side)=>{
    assert.ok(validState(s,side));
    const b=peers[side],name=spells[side];
    const wounded=b.army(0).find(u=>u.hp<u.max && Math.hypot(u.x,u.z)<5);
    const healed=Math.min(wounded.max,wounded.hp+MAGIC.heal.healing);
    applyFrame(b,JSON.parse(JSON.stringify(s)));
    assert.deepEqual(b.powers[side],[name]);
    assert.deepEqual(b.powers[1-side],[]);
    assert.equal(b.points[1-side],0);
    assert.equal(b.cooldowns[name],MAGIC[name].cd);
    assert.equal(b.cooldowns[spells[1-side]],0);
    assert.deepEqual(b.zones,[]);
    assert.equal(wounded.hp,healed);
    assert.ok(wounded.effects.heal>b.time && wounded.effects.mirage>b.time);
    assert.deepEqual(b.events.filter(e=>e.kind==="learn").map(e=>e.name),[name]);
  });
});

test("a guest can win a complete duel and both players can agree to a clean rematch",()=>{
  const match=createPeerRound(1);
  for(let i=0;i<90;i++)match.advance();
  const views=match.states().map((s,i)=>startView(1-i,s));
  const [host,guest]=views;
  for(let step=0;step<30*240 && !match.complete;step++) {
    if(step%120===0) {
      for(const type of ["sword","bow","horse","pike"])match.order(0,{kind:"recruit",type});
      const army=guest.army(0);
      match.order(0,{kind:"order",ids:army.map(u=>u.id),target:-2});
    }
    match.advance();
    match.states().forEach((s,i)=>{
      assert.ok(validState(s));
      const wire=JSON.stringify(s);
      assert.ok(wire.length<24576);
      applyFrame(views[i],JSON.parse(wire));
    });
  }
  assert.equal(match.complete,true);
  assert.equal(host.winner,0);
  assert.equal(guest.winner,0);
  assert.equal(host.keeps[1].hp,0);
  assert.equal(guest.time,host.time);
  assert.ok(guest.kills[0]>0);
  assert.equal(host.recruited[1],0,"no bot acts on behalf of the host");
  assert.deepEqual(match.vote(0),[true,false]);
  assert.deepEqual(match.vote(0),[true,false]);
  assert.deepEqual(match.vote(1),[true,true]);
  const next=createPeerRound(1,match.round+1);
  assert.equal(next.round,2);
  assert.equal(next.countdown,3);
  assert.deepEqual(next.ready,[false,false]);
  for(const s of next.states()) {
    assert.equal(s.units.length,1,"a rematch clears prior sightings");
    assert.equal(s.time,0);
    assert.equal(s.winner,null);
    assert.equal(s.recruited,0);
    assert.deepEqual(s.queue,[]);
    assert.equal(s.rally,null);
    assert.equal(s.research,null);
    assert.deepEqual(s.shrines.slice(0,4).map(row=>row[0]),[null,null,null,null]);
    assert.deepEqual(s.shrines.slice(4),[null,null]);
    assert.ok(s.shrines.every(row=>!row?.length || !row[2] && row[3]===0));
    assert.equal(s.points,0);
    assert.deepEqual(s.powers,[]);
    assert.deepEqual(s.zones,[]);
    assert.ok(s.spells.every(cd=>cd===0));
  }
});
