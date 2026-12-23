import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,REALMS,ROSTER,UPGRADES,POWER_TIERS,powerChoices,rosterFor,TOWER,BASE_INCOME} from "../src/battle.js";
import {MAPS,mapFor,mapLayouts} from "../src/maps.js";
import {CommanderView,frame,startView,applyFrame,perform,validState,validMap,validFaction,nextLayout} from "../src/network.js";
import {createPeerRound} from "../src/peer.js";

const wire=(b,side)=>JSON.parse(JSON.stringify(frame(b,0,new CommanderView(side))));

const variants=MAPS.flatMap(({id})=>Array.from({length:mapLayouts(id)},(_,i)=>mapFor(id,i)));
for (const {id:map,name:title,sites,layout} of variants) {
  const name=title+" layout "+layout;
  if (MAPS[map].players===2) test(name+" supports each ordered faction pair, including mirrors and reversed seats",()=>{
    for (const a of REALMS.keys()) for (const c of REALMS.keys()) {
      const factions=[a,c],setup={map,layout,factions};
      const b=new Battle(0,1,true,setup);
      b.started=true;
      for (const side of [0,1]) {
        const faction=factions[side],roster=rosterFor(faction);
        b.gold[side]=10000;
        b.upgrades[side].castle=2;
        const home=b.army(side)[0];
        home.hp-=60;
        const before=wire(b,1-side);
        for (const type of Object.keys(ROSTER))
          assert.equal(!!perform(b,side,{kind:"recruit",type}),roster.includes(type));
        const choices=powerChoices(faction);
        b.earn(side,POWER_TIERS.at(-1));
        for (const [i,[spell]] of choices.entries()) {
          const foreign=powerChoices((faction+1)%REALMS.length)[i][0];
          assert.ok(!perform(b,side,{kind:"learn",name:foreign}));
          assert.ok(perform(b,side,{kind:"learn",name:spell}));
          // No visible enemies at home for Hallucinations.
          assert.equal(perform(b,side,{kind:"cast",name:spell,point:home}),spell!=="mirage");
        }
        const sent=wire(b,side);
        assert.ok(validState(sent,side));
        assert.deepEqual(sent.queue.map(row=>row[0]),roster);
        assert.deepEqual(wire(b,1-side),before,"orders, treasury and remote power choices stay private");
        const local=startView(side,sent);
        assert.equal(local.mapId,map);
        assert.equal(local.layout,layout);
        assert.deepEqual(local.factions,factions);
        assert.deepEqual(local.towers.map(({x,z})=>[x,z]),sites.map(({x,z})=>[x,z]));
        assert.deepEqual(local.powers[side],choices.map(pair=>pair[0]));
        assert.deepEqual(local.roster(side),roster);
        assert.deepEqual(local.cooldowns,b.cooldownsBySide[side]);
        assert.equal(local.gold[1-side],null);
        assert.ok(validState(sent,side,local));
        assert.ok(!validState({...sent,map:(map+1)%MAPS.length},side,local));
        assert.ok(!validState({...sent,layout:1-layout},side,local));
        assert.ok(!validState({...sent,factions:[a,(c+1)%REALMS.length]},side,local));
      }
      for (const host of [0,1]) {
        const match=createPeerRound(host,1,setup);
        // Let both players earn castle and specialist gold at the base rate.
        const specialists=factions.map(faction=>rosterFor(faction)[4]);
        const price=Math.max(...specialists.map(type=>ROSTER[type].cost));
        const saving=Math.ceil((UPGRADES.castle.costs[0]+price)/BASE_INCOME);
        for (let i=0;i<90+30*saving;i++) match.advance();
        for (const side of [0,1]) match.order(side,{kind:"upgrade",type:"castle"});
        for (let i=0;i<30*UPGRADES.castle.times[0];i++) match.advance();
        for (const side of [0,1]) match.order(side,{kind:"recruit",type:specialists[side]});
        for (let i=0;i<240;i++) match.advance();
        for (const [index,state] of match.states().entries()) {
          const side=host^index;
          assert.ok(validState(state,side));
          assert.deepEqual(state.factions,factions);
          assert.equal(state.map,map);
          assert.equal(state.layout,layout);
          assert.equal(state.upgrades[2],1);
          assert.equal(state.units.at(-1)[2],specialists[side]);
        }
        const next=nextLayout(map,match.layout);
        assert.equal(next,mapLayouts(map)===2?1-layout:0);
        const oldView=startView(host,match.states()[0]);
        for (const [i,state] of createPeerRound(host,2,{...setup,layout:next}).states().entries()) {
          assert.equal(state.map,map);
          assert.equal(state.layout,next);
          assert.deepEqual(state.factions,factions);
          assert.equal(state.units.length,1);
          if (!i) {
            assert.ok(validState(state,host,oldView,true));
            assert.equal(validState(state,host,oldView),layout===next);
            if (next!==layout) {
              assert.throws(()=>applyFrame(oldView,state),/Mismatched battlefield/);
              assert.ok(!validState({...state,layout},host,oldView,true));
            }
          }
        }
      }
    }
  });

  test(name+" hides undiscovered groves and forgets their control on retreat",()=>{
    for (const side of [0,1]) {
      const b=new Battle(side,1,true,{map,layout});
      b.started=true;
      const foe=1-side,site=b.towers.filter(s=>s.hidden)[foe],index=b.towers.indexOf(site);
      const initial=wire(b,side),local=startView(side,initial);
      assert.equal(initial.shrines[index],null);
      assert.equal(local.towers[index].snapshotVisible,false);
      assert.ok(!local.knownSite(local.towers[index]));
      const defender=b.army(foe)[0],scout=b.army(side)[0];
      Object.assign(defender,{x:site.x,z:site.z});
      b.capture(TOWER.capture);
      assert.equal(site.side,foe);
      assert.ok(wire(b,foe).events.some(e=>e.kind==="discover"));
      assert.deepEqual(wire(b,side),initial,"no enemy discovery, capture or progress through fog");
      Object.assign(scout,{x:site.x,z:site.z});
      b.capture(.5);
      const visible=wire(b,side);
      assert.ok(validState(visible,side));
      assert.ok(!validState({...visible,layout:1-layout},side),"discovery must correspond to the actual layout");
      assert.equal(visible.events.filter(e=>e.kind==="discover").length,1);
      assert.ok(visible.events.filter(e=>e.kind==="discover").every(e=>e.side===side));
      applyFrame(local,visible);
      assert.equal(local.towers[index].snapshotVisible,true);
      assert.equal(local.siteOwner(local.towers[index]),foe);
      assert.ok(local.towers[index].contested);
      b.events.length=0;
      scout.x=b.keeps[side].x;scout.z=0;
      b.capture(.5);
      const fog=wire(b,side);
      assert.ok(validState(fog,side));
      assert.deepEqual(fog.shrines[index],[]);
      applyFrame(local,fog);
      assert.equal(local.towers[index].snapshotVisible,false);
      for(const view of [local,startView(side,fog)]) {
        const territory=view.towers[index];
        assert.ok(view.knownSite(territory));
        assert.ok(!view.siteVisible(side,territory));
        assert.equal(territory.side,null);
        assert.equal(territory.progress,0);
        assert.equal(territory.contested,false);
        assert.equal(view.income(side),b.income(side));
      }
      b.earn(side,POWER_TIERS[0]);
      assert.ok(b.learn(side,"scout"));
      assert.ok(b.cast("scout",site,side));
      applyFrame(local,wire(b,side));
      assert.equal(local.siteOwner(local.towers[index]),foe);
    }
  });
}

test("V3 validates map, faction, site and faction-specific units before applying received frames",()=>{
  const b=new Battle(0,1,true,{map:2,factions:[3,2]});
  const state=wire(b,0);
  assert.ok(validState(state,0));
  for (const id of [null,undefined,false,"0",{},[],1.5,-1,Infinity,"__proto__"]) {
    assert.ok(!validFaction(id) && !validMap(id));
    assert.ok(!validState({...state,map:id},0));
    assert.ok(!validState({...state,layout:id},0));
    assert.ok(!validState({...state,factions:[3,id]},0));
  }
  for(const factions of [0,[1],[0,1,2],[0,4],null]) assert.ok(!validState({...state,factions},0));
  assert.ok(!validState({...state,map:MAPS.length},0));
  assert.ok(!validState({...state,map:3},0),"Classic sites cannot describe a large map");
  assert.ok(!validState({...state,layout:1},0),"Moonlit Isle has one layout");
  assert.ok(!validState({...state,map:0,layout:2},0));
  assert.ok(!validState({...state,queue:[["jelly",3,1]]},0));
  assert.ok(!validState({...state,units:[...state.units,...state.units]},0));
  for (const [i,value] of [[15,0],[5,1e12],[5,-10]]) {
    const row=[...state.units[0]];
    row[i]=value;
    assert.ok(!validState({...state,units:[row]},0));
  }
  for (const event of [{kind:"capture"},{kind:"discover",side:1},{kind:"hit",source:"__proto__"},
    {kind:"upgrade",upgrade:"constructor",level:1},{kind:"upgrade",upgrade:"armor",level:99}]) {
    assert.ok(!validState({...state,events:[{side:0,x:1,z:2,...event}]},0));
  }
  for(const row of [null,[],[0,1,true,5,0]]) assert.ok(!validState({...state,shrines:[row,...state.shrines.slice(1)]},0));
  for(const type of ["leviathan","dragon","__proto__",[],2]) {
    const row=[...state.units[0]];
    row[2]=type;
    assert.ok(!validState({...state,units:[row]},0));
  }
  assert.ok(!validState({...state,shots:[["unknown",1,0,1,0,0,0,0]]},0));
  for (const [side,type] of [[0,"smith"],[0,"phoenix"],[1,"leviathan"],[1,"jelly"]]) {
    const u=b.spawn(side,type,1,0);
    b.upgrades[side].weapon=2;
    if (ROSTER[type].shot) b.shoot(u,b.spawn(1-side,"pike",2,0),10);
    const snapshot=wire(b,side);
    assert.ok(validState(snapshot,side));
    assert.equal(snapshot.units.find(row=>row[2]===type)[18],type==="smith"?2:0);
    if (ROSTER[type].shot) assert.equal(snapshot.shots.at(-1)[0],ROSTER[type].shot);
  }
});

test("both duel seats receive hammer stuns in sight without sharing translated text",()=>{
  const b=new Battle(0,1,true,{factions:[3,0]});
  b.units.length=0;
  const smith=b.spawn(0,"smith",-1,0),target=b.spawn(1,"sword",1,0);
  b.attack(smith,target);
  for(const side of [0,1]) {
    const sent=wire(b,side);
    assert.ok(validState(sent,side));
    const local=startView(side,sent);
    assert.deepEqual(local.events.filter(e=>e.kind==="hammer"),[{kind:"hammer",x:1,z:0}]);
    assert.equal(local.army(1).at(-1).stun,1);
  }
  smith.x=-20;
  assert.ok(!wire(b,0).events.some(e=>e.kind==="hammer"),"the stun event cannot leak through fog");
});

test("burn and acid timers are independent, bounded, and visible only with the squad",()=>{
  const b=new Battle(1,1,true,{map:1,factions:[3,2]});
  const squad=b.army(0)[0],view=new CommanderView(1);
  const before=frame(b,0,view),local=startView(1,before);
  squad.acid=1.234;
  squad.burn=2.345;
  assert.deepEqual(frame(b,0,view),before);
  squad.x=8;
  for (const [seconds,expected] of [[2.345,2.345],[7,3],[-1,0]]) {
    squad.burn=seconds;
    const packet=frame(b,0,view);
    assert.ok(validState(packet,1));
    applyFrame(local,packet);
    assert.equal(local.army(0)[0].burn,expected);
    assert.equal(local.army(0)[0].acid,1.234);
    for (const invalid of [3.01,-1,null,"1"]) {
      packet.units[0][21]=invalid;
      assert.ok(!validState(packet,1));
    }
  }
});

test("rally points, spells and transmitted sight stay inside the room's own boundaries",()=>{
  for(const map of MAPS) for(const side of [0,1]) {
    const b=new Battle(side,1,true,{map});
    b.started=true;
    b.earn(side,POWER_TIERS[0]);
    assert.ok(perform(b,side,{kind:"learn",name:"scout"}));
    const act=(kind,point)=>perform(b,side,{kind,point,name:"scout",map:5});
    const far={x:side?-39:39,z:side?-21:21};
    const outside=[{x:0,z:map.maxZ+.1},{x:26*map.scale+.1,z:5}];
    if(map.scale===1) outside.push(far);
    for(const point of outside) {
      assert.equal(act("rally",point),false);
      assert.equal(act("cast",point),false);
    }
    assert.equal(b.rallies[side],null);
    assert.equal(b.zones.length,0);
    const target=map.scale===1?{x:20,z:11}:far;
    assert.ok(act("rally",target));
    assert.ok(act("cast",target));
    const sent=wire(b,side);
    assert.ok(validState(sent,side));
    assert.deepEqual(sent.rally,[target.x,target.z]);
    const local=startView(side,sent);
    assert.deepEqual(local.rallies[side],target);
    assert.equal(local.zones[0].x,target.x);
    assert.equal(local.zones[0].z,target.z);
    assert.equal(wire(b,1-side).zones.length,0);
    for(const {x,z} of outside) {
      assert.ok(!validState({...sent,rally:[x,z]},side));
      const zone=sent.zones[0].slice();
      zone[2]=x;zone[3]=z;
      assert.ok(!validState({...sent,zones:[zone]},side));
      assert.ok(!validState({...sent,events:[{kind:"power",name:"scout",side,x,z}]},side));
    }
  }
});
