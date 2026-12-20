import test from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,BASE_INCOME} from "../src/battle.js";
import {drawLayout,MAPS,mapLayouts} from "../src/maps.js";
const dt=1/30;

test("every battlefield keeps both sides even until the first order",()=>{
  for(const map of MAPS) for(let layout=0;layout<mapLayouts(map);layout++) {
    for(let f=0;f<4;f++) for(let g=0;g<4;g++) {
      const b=new Battle(0,2,false,{map,layout,factions:[f,g]});
      for(let i=0;i<90;i++) b.step(dt);
      assert.equal(b.time,0);
      assert.deepEqual(b.gold,b.seats.map(()=>180));
      assert.equal(b.layout,layout);
      assert.deepEqual(b.units.map(u=>u.type),b.seats.map(()=>"sword"));
      assert.equal(b.units[0].x,-b.units[1].x);
      for (const seat of b.seats) {
        assert.equal(b.income(seat),BASE_INCOME);
        assert.equal(b.towers.filter(s=>b.knownSite(s,seat)).length,map.sites.filter(s=>!s.hidden).length);
      }
      assert.ok(b.towers.every(s=>s.side===null && s.progress===0));
    }
    const next=drawLayout(map,layout);
    assert.equal(drawLayout(map,next),layout);
    if (mapLayouts(map)>1) assert.notEqual(next,layout);
  }
  assert.equal(new Battle(0,1,false,{layout:1}).layout,1);
});

test("Hard scouts public landmarks identically until a squad sees a clearing",()=>{
  for(const map of MAPS.filter(m=>mapLayouts(m)>1)) for(const seat of [0,1]) {
    const games=[0,1].map(layout=>new Battle(seat,2,false,{map,layout}));
    const snapshot=b=>b.army(b.enemy).map(u=>[u.type,u.x,u.z,u.order?.x,u.order?.z]);
    for(const b of games) b.started=true;
    let found=false;
    for(let i=0;i<30*35*map.scale;i++) {
      for(const b of games) b.step(dt);
      if(games.some(b=>b.towers.some(s=>s.hidden && b.knownSite(s,b.enemy)))) {
        found=true;
        break;
      }
      assert.deepEqual(snapshot(games[0]),snapshot(games[1]));
    }
    assert.ok(found,"A scout should leave the courtyard and find a grove");
  }
});

test("a lone raider draws one counter, a breach draws the garrison",()=>{
  for(const player of [0,1]) {
    const b=new Battle(player,2);
    b.nextScout=b.nextWave=b.nextBuy=100;
    const side=b.enemy;
    const keep=b.keeps[side],sign=Math.sign(keep.x);
    const raider=b.army(player)[0];
    raider.x=keep.x-sign*10;
    const guard=b.spawn(side,"horse",keep.x-sign*6,1);
    b.spawn(side,"bow",keep.x-sign*5,-1);
    assert.equal(ROSTER[guard.type].strong,raider.type);
    b.think();
    assert.deepEqual(b.army(side).filter(u=>u.order?.target===raider),[guard]);
    b.think();
    assert.equal(b.army(side).filter(u=>u.order?.target===raider).length,1);
    raider.x=keep.x-sign*6;
    b.think();
    assert.ok(b.army(side).every(u=>u.order?.target===raider));
  }
});
