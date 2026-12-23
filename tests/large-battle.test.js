import test from "node:test";
import assert from "node:assert/strict";
import {Battle,KEEP_RADIUS,KEEP_X,POWER_TIERS,ROSTER,direction,distance,onMap} from "../src/battle.js";
import {MAPS,mapLayouts,mapFor} from "../src/maps.js";

const large=MAPS.filter(m=>m.scale===2 && m.players===2);
const dt=1/30;
function advance(b,seconds) {
  for(let i=0;i<seconds*30 && b.winner===null;i++) b.step(dt);
}

test("larger battlefields give four times the area at the original combat scale",()=>{
  const home=MAPS[0];
  assert.equal(large.length,3);
  const classic=new Battle();
  const first=distance(classic.keeps[0],classic.units[0]);
  for(const map of large) for(const side of [0,1]) {
    const b=new Battle(side,1,true,{map});
    const sign=direction(side), keep=b.keeps[side], [starter]=b.army(side);
    assert.equal(map.maxX*map.maxZ,home.maxX*home.maxZ*4);
    assert.equal(keep.x,-sign*KEEP_X*2);
    assert.ok(Math.abs(distance(starter,keep)-first)<1e-6);
    assert.equal(b.sight(starter),classic.sight(classic.units[side]));
    assert.equal(b.keepVisible(side,b.keeps[1-side]),false);
    assert.equal(b.nav.onMap(keep.x,0).x,keep.x+sign*KEEP_RADIUS);
    assert.deepEqual(onMap(KEEP_X,0,map),{x:KEEP_X,z:0});
    assert.deepEqual(onMap(90,-70,map.id),{x:map.maxX,z:-map.maxZ});
    b.gold[side]=ROSTER.pike.cost;
    assert.ok(b.recruit(side,"pike"));
    advance(b,ROSTER.pike.build);
    const [,recruit]=b.army(side);
    assert.ok(distance(keep,recruit)<4);
    assert.ok(distance(keep,recruit)>=KEEP_RADIUS);
  }
});

test("ground orders, flying orders, rallies and powers reach the full perimeter",()=>{
  for(const map of large) for(const side of [0,1]) {
    const b=new Battle(side,1,true,{map});
    const sign=direction(side), [scout]=b.army(side);
    const target={x:-sign*map.maxX,z:sign*map.maxZ};
    b.command([scout],target);
    assert.deepEqual(scout.order,target);
    b.setRally(side,target);
    assert.deepEqual(b.rallies[side],target);
    advance(b,20);
    assert.ok(distance(scout,target)<.36);

    const beast=b.spawn(side,b.roster(side).at(-1),scout.x,scout.z);
    const other={x:sign*map.maxX,z:target.z};
    b.command([beast],other);
    assert.deepEqual(beast.order,other);
    advance(b,33);
    assert.ok(distance(beast,other)<.36);
    b.earn(side,POWER_TIERS[0]);
    assert.ok(b.learn(side,"scout"));
    assert.equal(b.cast("scout",{x:52.01,z:30},side),false);
    assert.equal(b.cast("scout",{x:52,z:-30.01},side),false);
    assert.ok(b.cast("scout",{x:52*sign,z:-30},side));
    assert.ok(b.zone("scout",side,{x:52*sign,z:-30}));
  }
});

test("a nearby grove is a quick opening choice in either seat on every large layout",()=>{
  for(const base of large) for(let layout=0;layout<mapLayouts(base);layout++) {
    const map=mapFor(base,layout);
    const b=new Battle(0,1,true,{map});
    for(const side of [0,1]) b.command(b.army(side),b.towers[2+side]);
    advance(b,4);
    assert.ok(b.towers.every(s=>s.side===null));
    advance(b,2);
    assert.deepEqual(b.towers.filter(s=>s.side!==null).map(s=>s.side),[0,1]);
    assert.equal(b.gold[0],b.gold[1]);
    assert.ok(b.towers.filter(s=>s.hidden).every(s=>s.discovered.every(d=>!d)));
  }
});

test("attacking swords cross each river to reach the other wall with no manual steering",()=>{
  for(const map of large) for(const side of [0,1]) {
    const b=new Battle(side,1,true,{map});
    b.units=b.army(side);
    const [u]=b.units, keep=b.keeps[1-side];
    b.command([u],null,keep);
    const seen=new Set();
    for(let i=0;i<36*30 && keep.hp===keep.max;i++) {
      b.step(dt);
      for(const c of map.channels) if(Math.abs(c.x-u.x)<c.edge) seen.add(c.x);
    }
    assert.equal(seen.size,map.channels.length);
    assert.ok(keep.hp<keep.max);
    assert.ok(b.time>25 && b.time<34);
  }
});

test("a bot with distant patrols recruits local defenders when attacked",()=>{
  for(const map of large) for(const difficulty of [1,2]) {
    const b=new Battle(0,difficulty,false,{map});
    const side=b.enemy;
    b.spawn(side,"bow",0,0);
    const army=b.army(side);
    army[0].x=-map.keepX/2;
    b.gold[side]=ROSTER.bow.cost;
    b.nextBuy=100;
    b.provision(army,[],false);
    assert.equal(b.queues[side].length,0);
    b.provision(army,[],true);
    assert.equal(b.queues[side].length,1);
  }
});

test("Normal's first minute of income on large maps is closer to Easy than to Hard",()=>{
  let easyIncome=0,normalIncome=0;
  for(const map of large) {
    // Compare the same uncontested minute across both layouts and starting
    // sides. Gold spent on troops shouldn't hide how fast the map was claimed.
    const [easy,normal,hard]=[0,1,2].map(level=>{
      let earned=0;
      for(let layout=0;layout<mapLayouts(map);layout++) for(const side of [0,1]) {
        const b=new Battle(side,level,false,{map,layout});
        b.started=true;
        for(let frame=0;frame<60*30;frame++) {
          earned+=b.income(b.enemy)*dt;
          b.step(dt);
        }
      }
      return earned;
    });
    // With no opening cash, Easy and Normal sometimes claim the same
    // first site and both spend the rest of the minute marching.
    assert.ok(easy<=normal && normal-easy<hard-normal,map.name+" · "+[easy,normal,hard].map(Math.round));
    easyIncome+=easy;
    normalIncome+=normal;
  }
  assert.ok(easyIncome<normalIncome);
});

test("all bot levels claim territory and finish a siege against an idle player",()=>{
  for(const map of large) for(let layout=0;layout<mapLayouts(map);layout++) {
    for(const difficulty of [0,1,2]) {
      const b=new Battle(layout,difficulty,false,{map,layout});
      b.started=true;
      advance(b,90);
      const label=[map.name,layout,difficulty].join(" ");
      assert.ok(b.events.some(e=>e.kind==="capture" && e.side===b.enemy),label);
      assert.ok(b.keeps[layout].hp<b.keeps[layout].max,label);
      advance(b,190);
      assert.equal(b.winner,b.enemy,label);
    }
  }
});
