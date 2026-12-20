import test from "node:test";
import assert from "node:assert/strict";
import {BASE_INCOME,Battle,distance,MAX_SQUADS,ROSTER,SITE_INCOME,TOWER} from "../src/battle.js";
import {DEFAULT_MAP,MAPS,mapFor,mapLayouts,clearings} from "../src/maps.js";
import {floorAt,roadDistance,shore} from "../src/land.js";
import {Walk} from "../src/luce.js";
import {randomStream} from "../src/geometry.js";

const dt=1/30;
function advance(b,seconds) {
  for(let i=0;i<seconds/dt;i++) b.step(dt);
}
function dry(nav,p) {
  const lane=nav.laneAt(p);
  return !lane || Math.abs(p.z-lane.z)<=lane.half+1e-7;
}

const duels=MAPS.filter(m=>m.players===2);

test("eight distinct crossing plans, stable ids and safe fallback",()=>{
  assert.equal(mapFor(99),DEFAULT_MAP);
  assert.equal(mapFor(null),DEFAULT_MAP);
  assert.deepEqual(MAPS.map(mapLayouts),[2,2,1,2,2,2,2,2]);
  assert.equal(mapLayouts(-1),0);
  assert.deepEqual(MAPS.map(m=>m.channels.map(c=>c.lanes.length)),[[3],[2],[2,2],[5],[2,2],[3,2,3],[4,4],[5]]);
  for(const [id,map] of MAPS.entries()) {
    assert.equal(mapFor(id),map);
    assert.equal(mapFor(map),map);
    assert.equal(mapFor(id,9),map);
    assert.ok(map.name && map.it && map.description && map.descriptionIt);
  }
});

for(const original of duels) {
  test(original.name+" keeps the woods, opening travel time and visible objectives consistent",()=>{
    const clear=clearings(original);
    assert.equal(clear.length,mapLayouts(original)*2);
    for(let i=0;i<mapLayouts(original);i++) {
      const map=mapFor(original.id,i);
      assert.equal(mapFor(map),map);
      assert.equal(map.layout,i);
      assert.equal(map.channels,original.channels);
      assert.deepEqual(clearings(map),clear);
      assert.deepEqual(map.sites.filter(s=>!s.hidden),original.sites.filter(s=>!s.hidden));
      for(let x=-20*map.scale;x<=20*map.scale;x+=2) for(let z=-13*map.scale;z<=13*map.scale;z+=2)
        assert.equal(roadDistance(x,z,map),roadDistance(x,z,original));
      const starts=new Battle(0,1,true,{map}).units;
      for(const side of [0,1]) {
        const s=map.sites.filter(t=>t.hidden)[side],u=starts[side];
        assert.equal(clear[2*i+side],s);
        assert.ok(shore(s.x,s.z,map)>1.5);
        assert.equal(distance(u,s),distance(starts[1-side],clear[2*i+1-side]));
        if(map.scale===1) assert.ok(Math.abs(distance(u,s)-distance(u,original.sites[4+side]))<.2);
        assert.ok(clear.every(t=>t===s || distance(s,t)>2*TOWER.radius));
      }
    }
  });
}
const boards=duels.flatMap(m=>Array.from({length:mapLayouts(m)},(_,i)=>mapFor(m.id,i)));
for(const map of boards) {
  const label=map.name+" #"+(map.layout+1);
  const match=(factions=[0,1])=>new Battle(0,1,true,{map:map.id,layout:map.layout,factions});
  test(label+" begins symmetric and neutral, with two distant hidden clearings",()=>{
    const b=match([1,1]); // Test even with both players' extended scouting.
    assert.equal(b.map,map);
    assert.deepEqual([b.income(0),b.income(1)],[BASE_INCOME,BASE_INCOME]);
    assert.equal(b.towers.length,map.scale===1?6:8);
    assert.equal(b.towers.filter(s=>s.hidden).length,2);
    for(const s of b.towers) {
      assert.equal(s.side,null);
      assert.ok(b.towers.some(t=>t.x===-s.x && t.z===-s.z && t.grove===s.grove && t.hidden===s.hidden));
      assert.ok(dry(b.nav,s));
      assert.equal(!!b.nav.laneAt(s),!s.grove);
      for(const i of [0,1]) assert.equal(!!b.knownSite(s,i),!s.hidden);
    }
  });

  test(label+" idle deployment never captures territory without an order",()=>{
    for(const faction of [0,1,2,3]) {
      const b=match([faction,faction]);
      b.gold=[2000,2000];
      for(const side of [0,1]) for(let i=1;i<MAX_SQUADS;i++) assert.ok(b.recruit(side,"sword"));
      advance(b,45);
      assert.equal(b.units.length,MAX_SQUADS*2);
      assert.ok(!b.events.some(e=>e.kind==="capture" || e.kind==="discover"),"faction "+faction);
      for(const s of b.towers) assert.equal(s.side,null);
    }
  });

  test(label+" both armies can scout, take and lose a hidden clearing",()=>{
    for(const side of [0,1]) {
      const b=match();
      const grove=b.towers.filter(s=>s.hidden)[side],rival=1-side;
      const [scout]=b.army(side),[raider]=b.army(rival);
      b.command([scout],grove);
      advance(b,18*map.scale);
      assert.ok(b.knownSite(grove,side));
      assert.ok(!b.knownSite(grove,rival));
      assert.equal(b.siteOwner(grove,side),side);
      assert.equal(b.siteOwner(grove,rival),null);
      assert.equal(b.income(side),BASE_INCOME+SITE_INCOME);
      assert.ok(!b.buildTower(side,b.towers.indexOf(grove)));
      // Isolate the capture from the combat layer.
      b.hurt(scout,scout.hp);
      Object.assign(raider,{x:grove.x,z:grove.z});
      b.capture(dt);
      assert.equal(b.income(side),BASE_INCOME);
      assert.ok(b.knownSite(grove,rival));
      b.capture(TOWER.capture*2);
      assert.equal(grove.side,side,"occupying the clearing is not enough");
      b.hurt(grove,grove.hp,true,false,rival);
      assert.equal(grove.side,null);
      b.capture(TOWER.capture);
      assert.equal(grove.side,rival);
      assert.ok(b.knownSite(grove,side));
      assert.ok(!b.siteVisible(side,grove));
      assert.equal(b.siteOwner(grove,side),null);
    }
  });

  test(label+" every site, crossing, flank and bank connects without walking through water",()=>{
    const {nav,units}=match();
    const points=map.sites.concat(units,[
      {x:-25*map.scale,z:14*map.scale},{x:25*map.scale,z:-14*map.scale}
    ]);
    for(const c of map.channels) {
      for(const l of c.lanes) {
        points.push({x:c.x,z:l.z});
        for(let i=-5;i<=5;i++) assert.ok(floorAt(c.x+i*c.edge/5,l.z,map)>.1);
      }
      points.push(nav.groundPoint(c.x-.4,-3),nav.groundPoint(c.x+.4,3));
    }
    for(const from of points) for(const to of points) {
      const u={x:from.x,z:from.z,type:"horse"};
      for(let i=0;i<24*map.scale/dt && distance(u,to)>.36;i++) {
        const next=nav.waypoint(u,to),d=distance(u,next),z=u.z;
        const f=Math.min(1,ROSTER.horse.speed*dt/d);
        u.x+=(next.x-u.x)*f;
        u.z+=(next.z-u.z)*f;
        nav.constrain(u,z);
        assert.ok(dry(nav,u));
      }
      assert.ok(distance(u,to)<=.36,JSON.stringify({from,to,u}));
    }
  });

  if(map.layout) continue; // Bridges and dog paths are shared by both layouts.
  test(map.name+" a full mixed column can rally on any bridge and leave by either bank",()=>{
    for(const c of map.channels) for(const lane of c.lanes) for(const side of [0,1]) {
      const b=match();
      // Isolate the route from the siege. This keeps both gates in place
      // while a group marches out, reforms and receives a second order.
      b.units=[];
      b.keeps[1-side].cooldown=180*map.scale;
      b.keeps[1-side].hp=b.keeps[1-side].max=1e6;
      const sign=side?-1:1;
      b.gold[side]=2000;
      b.setRally(side,{x:c.x,z:lane.z});
      for(let i=0;i<MAX_SQUADS;i++) assert.ok(b.recruit(side,b.roster(side)[i%4]));
      advance(b,73+32*(map.scale-1));
      assert.equal(b.units.length,MAX_SQUADS);
      assert.ok(b.units.every(u=>!u.order && Math.abs(u.z-lane.z)<1.5 && Math.abs(u.x-c.x)<c.edge+2));
      for(const d of [sign,-sign]) {
        b.command(b.units,{x:d*(map.keepX-6.6),z:0});
        advance(b,32*map.scale);
        assert.ok(b.units.every(u=>!u.order && d*(u.x-c.x)>=c.edge-1e-7 && dry(b.nav,u)));
      }
    }
  });

  test(map.name+" Luce trots across each river using only the bridges",()=>{
    const {nav}=match();
    for(const side of [0,1]) {
      const walk=new Walk(side,randomStream(45),map);
      const channels=new Set();
      for(let i=0;i<90*map.scale/dt;i++) {
        walk.advance(dt);
        assert.ok(dry(nav,walk));
        for(const c of map.channels) if(Math.abs(walk.x-c.x)<c.edge) channels.add(c);
      }
      assert.equal(channels.size,map.channels.length);
    }
  });
}

test("Split Falls sends opposite wings of an attack over different bridges",()=>{
  const b=new Battle(0,1,true,{map:1});
  b.units=[];
  for(const side of [0,1]) {
    const sign=side?-1:1;
    const from=z=>({x:-14*sign,z:z*sign,type:"sword"});
    const goal=b.keeps[1-side];
    assert.ok(b.nav.waypoint(from(-2),goal).z*sign<0);
    assert.ok(b.nav.waypoint(from(2),goal).z*sign>0);
    assert.ok(b.nav.waypoint(from(0),goal).z*sign<0);
  }
});
