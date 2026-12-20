import assert from "node:assert/strict";
import test from "node:test";
import {distance,ROSTER,TOWER} from "../src/battle.js";
import {randomStream} from "../src/geometry.js";
import {roadDistance,shore} from "../src/land.js";
import {clearings,crossesWater,drawLayout,KEEP_RADIUS,MAPS,mapFor,mapLayouts,navigation} from "../src/maps.js";
import {routes} from "../src/trails.js";

const metric=(point,d,lateral=0)=>({
  x:point.x+point.dx*d-point.dz*lateral,
  z:point.z+point.dz*d+point.dx*lateral
});
const spread=times=>Math.max(...times)-Math.min(...times);
const epsilon=1e-7;

// Exercise the actual per-step routing and collision functions independently
// of skirmishes, spells and other things that may interrupt the order.
function march(nav,map,origin,target,type="sword",dt=1/30,arrival=.1) {
  const u={x:origin.x,z:origin.z,type};
  const spec=ROSTER[type],step=spec.speed*dt;
  for(let i=0;i*step<160;i++) {
    if(distance(u,target)<=arrival) return i*dt;
    const next=nav.waypoint(u,target),z=u.z;
    const speed=spec.swimSpeed && nav.inWater(u)?spec.swimSpeed:1;
    const f=Math.min(1,step*speed/distance(u,next));
    u.x+=(next.x-u.x)*f;
    u.z+=(next.z-u.z)*f;
    nav.constrain(u,z);
    if(!crossesWater(spec) && nav.inWater(u)) assert.fail(type+" left the bridge");
    for(const start of map.starts) {
      const x=u.x-start.x,z=u.z-start.z;
      if(x*x+z*z<KEEP_RADIUS**2-epsilon) assert.fail(type+" crossed a keep");
    }
  }
  assert.fail("Unreachable "+JSON.stringify({origin,target,type,u}));
}

test("Seat geometry preserves the six duels and places all free-for-all gates on land",()=>{
  assert.deepEqual(MAPS.map(m=>m.players),[2,2,2,2,2,2,3,4]);
  for(const m of MAPS) {
    const nav=navigation(m,ROSTER);
    assert.equal(m.starts.length,m.players);
    for(const [seat,p] of m.starts.entries()) {
      assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<epsilon);
      assert.ok(Math.abs(p.x)+KEEP_RADIUS<=m.maxX);
      assert.ok(Math.abs(p.z)+6<m.maxZ);
      assert.ok(nav.margin(p)>6);
      if(m.players===2) {
        const dx=seat?-1:1;
        assert.deepEqual(p,{x:-dx*m.keepX,z:0,dx,dz:0});
      }
      const edge=nav.onMap(p.x,p.z);
      assert.ok(distance(edge,metric(p,KEEP_RADIUS))<epsilon);
    }
  }
});

for(const map of MAPS.filter(m=>m.players>2)) {
  const nav=navigation(map,ROSTER);
  const {starts}=map;
  const doors=starts.map(p=>metric(p,3.68));
  const swords=starts.map(p=>metric(p,7.6));
  const homes=starts.map((_,seat)=>map.sites.find(t=>t.home===seat));
  const publicSites=map.sites.filter(t=>!t.hidden);
  const clear=clearings(map);
  const landings=map.channels.flatMap(c=>c.lanes.flatMap(lane=>[-1,1].map(d=>({x:c.x+d*c.edge,z:lane.z}))));

  test(map.name+" gives every seat an equal first claim and a connected central fight",()=>{
    const first=starts.map((start,i)=>{
      const home=homes[i];
      assert.ok(home?.grove && !home.hidden);
      assert.ok(distance(home,metric(start,12.5))<epsilon);
      for(const lateral of [-1.15,0,1.15]) {
        const spawn=metric(start,3.68,lateral);
        assert.ok(distance(spawn,nav.groundPoint(spawn.x,spawn.z))<epsilon);
      }
      for(const [j,offset] of [3.6,-3.6,0,3.6,-3.6,6.9,-6.9].entries()) {
        const pad=metric(start,j<2?4.2:j<5?7.8:1.9,offset);
        assert.ok(distance(pad,nav.groundPoint(pad.x,pad.z))<epsilon);
        assert.ok(map.sites.every(t=>distance(t,pad)>TOWER.radius+.7));
      }
      assert.ok(map.sites.every(t=>distance(t,swords[i])>TOWER.radius));
      return march(nav,map,swords[i],home,"sword",1/30,TOWER.radius)+TOWER.capture;
    });
    assert.ok(spread(first)<.04);
    const center=publicSites.find(p=>p.x===0 && p.z===(map.players===3?10:0));
    const times=homes.map(p=>march(nav,map,p,center));
    assert.ok(spread(times)<.2,"seconds to center "+times);
    const adjacent=doors.flatMap((p,i)=>doors.flatMap((q,j)=>
      i===j || (map.players===4 && i+j===3)?[]:[march(nav,map,p,q)]));
    assert.ok(spread(adjacent)<.6,"seconds to adjacent gates "+adjacent);
  });

  test(map.name+" hides a balanced scouting route per seat and rotates only secret sites",()=>{
    assert.equal(mapLayouts(map),2);
    assert.equal(clear.length,2*map.players);
    for(let layout=0;layout<2;layout++) {
      const variant=mapFor(map,layout);
      assert.equal(drawLayout(map,layout),1-layout);
      assert.deepEqual(variant.starts,starts);
      assert.deepEqual(variant.sites.filter(p=>!p.hidden),publicSites);
      assert.equal(routes(variant),routes(map));
      const secret=variant.sites.filter(p=>p.hidden);
      const times=secret.map((p,i)=>{
        assert.ok(p.grove && shore(p.x,p.z,variant)>1.5);
        assert.ok(clear.every(q=>q===p || distance(p,q)>2*TOWER.radius));
        assert.ok([...swords,...homes].every(q=>distance(p,q)>ROSTER.sword.sight+2));
        assert.ok(roadDistance(p.x,p.z,variant)>3.22);
        assert.ok(starts.every((q,j)=>i===j || distance(p,q)>distance(p,starts[i])));
        return march(nav,map,swords[i],p);
      });
      assert.ok(spread(times)<.3,"seconds to hidden sites "+times);
    }
    for(const p of [...starts,...publicSites.filter(t=>t.grove),...landings]) {
      assert.ok(roadDistance(p.x,p.z,map)<1,JSON.stringify(p));
    }
  });

  test(map.name+" connects every gate, bridge and site without clipping a castle",()=>{
    const ends=[...doors,...swords,...publicSites,...clear,...landings];
    for(const p of ends) for(const q of ends) march(nav,map,p,q,"horse",1/20);
    const rng=randomStream(7429+map.id);
    const point=flying=>(flying?nav.onMap:nav.groundPoint)((rng()*2-1)*map.maxX,(rng()*2-1)*map.maxZ);
    for(const type of ["sword","horse","dragon","leviathan"]) {
      const across=crossesWater(ROSTER[type]);
      for(let i=0;i<1000;i++) march(nav,map,point(across),point(across),type,i%2?1/15:1/30);
    }
  });
}
