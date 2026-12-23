import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {Battle, KNOCKDOWN, MAGIC, MAX_SQUADS, members} from "../src/battle.js";
import {floorAt} from "../src/land.js";
import {troops} from "../src/troops.js";

test("four full mounted armies can charge, strike and leave the camera without clipping their batches",()=>{
  const scene=new T.Scene(), selected=new Set();
  let visible=true;
  const pose=troops(scene,{inFrame:()=>visible});
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  b.units.length=0;
  b.visible=()=>true;
  for (const seat of b.seats) for (let i=0;i<MAX_SQUADS;i++) {
    const u=b.spawn(seat,"horse",seat*5-10,i);
    u.weapon=u.armor=i%3;
    if(!seat) selected.add(u);
  }
  for(let frame=0;frame<26;frame++) {
    visible=frame!==20;
    for(const u of b.units) {
      u.moving=frame<12;u.angle+=.039;
      if(u.moving) u.walk+=.235;
      u.attack=frame<12 ? 0 : Math.max(0,.42-(frame-12)/20);
    }
    const people=pose(b,frame/20,.05,selected,frame>20);
    assert.equal(people.size,visible?4*MAX_SQUADS:0);
    for(const mesh of scene.children) {
      assert.equal(mesh.visible,visible);
      assert.ok(mesh.count<=mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.subarray(0,16*mesh.count).every(Number.isFinite));
    }
  }
});

test("Sun Forge follows each visible soldier and clears reused shadows and expired effects",()=>{
  const scene=new T.Scene(),draw=troops(scene);
  const b=new Battle(0,1,true,{factions:[0,3]});
  b.units=[];
  const lit=b.spawn(1,"sword",-13,0),plain=b.spawn(1,"sword",12,0);
  const shadows=scene.children.find(m=>m.geometry.type==="PlaneGeometry");
  const {sunlight}=shadows.geometry.attributes;
  assert.ok(sunlight?.isInstancedBufferAttribute);
  const sample=(time,visible,glowing)=>{
    b.time=time;
    b.visible=(_,u)=>visible || u!==lit;
    draw(b,time+20,.1,new Set()); // The battle clock controls expiry.
    assert.equal(shadows.count,members(plain)+(visible?members(lit):0));
    let bright=0;
    for(let i=0;i<shadows.count;i++) {
      if(sunlight.getX(i)===0) continue;
      assert.ok(sunlight.getX(i)>0);
      assert.ok(Math.abs(shadows.instanceMatrix.array[i*16+12]-lit.x)<2);
      bright++;
    }
    assert.equal(bright,glowing?members(lit):0);
  };
  sample(0,true,false);
  lit.effects={kindle:MAGIC.kindle.duration};
  sample(1,true,true);
  lit.x+=6;
  sample(2,true,true);
  sample(3,false,false); // The plain squad takes over the illuminated slots.
  sample(4,true,true);
  sample(lit.effects.kindle,true,false);
});

test("falling swords and archers keep weapons, cloth and bodies above ground from eight directions",()=>{
  for(let faction=0;faction<4;faction++) for(const type of ["sword","bow"]) {
    const side=faction%2,scene=new T.Scene(),draw=troops(scene);
    const b=new Battle(side,0,true,{map:3,layout:0,factions:[faction,faction]});
    b.units=[];
    Object.assign(b.upgrades[side],{armor:2,weapon:2,arrow:2});
    const u=b.spawn(side,type,side?18:-18,0),selected=new Set([u]);
    const ground=floorAt(u.x,u.z,b.map),indices=new Map();
    for(let k=0;k<8;k++) for(const tick of [4,7,14,23,28,31]) {
      u.knockAngle=k*Math.PI/4;
      u.knockdown=KNOCKDOWN-tick/30;
      draw(b,tick/30,1/30,selected,!!side);
      let lowest=Infinity;
      for(const mesh of scene.children) if(mesh.visible && mesh.instanceColor) {
        // The rig shares vertex buffers between equipment tiers. Check only
        // the visible triangles, transformed by each soldier's actual pose.
        if(!indices.has(mesh)) indices.set(mesh,[...new Set(mesh.geometry.index.array)]);
        const xyz=mesh.geometry.attributes.position.array,m=mesh.instanceMatrix.array;
        for(let i=0;i<16*mesh.count;i+=16) for(const p of indices.get(mesh)) {
          const y=m[i+1]*xyz[p*3]+m[i+5]*xyz[p*3+1]+m[i+9]*xyz[p*3+2]+m[i+13];
          lowest=Math.min(lowest,y-ground);
        }
      }
      // A boot can sink a little into the grass as the fighter gets up.
      assert.ok(Number.isFinite(lowest) && lowest>-.145,
        `faction ${faction} ${type} at ${k*45} degrees, tick ${tick}, height ${lowest}`);
    }
  }
});

test("a battlefield of casualties leaves no targets or invalid poses and gives new troops priority",()=>{
  const scene=new T.Scene(),draw=troops(scene);
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  b.visible=()=>true;
  b.units=[];
  const fill=()=>{
    for(const side of b.seats) for(let j=0;j<MAX_SQUADS;j++) {
      const u=b.spawn(side,side%2?"bow":"sword",side*7-10,j-3);
      u.moving=true;
      u.walk=j+.2;
      u.armor=u.weapon=u.arrow=2;
    }
  };
  const sample=time=>{
    const live=draw(b,time,1/30,new Set(b.units.filter(u=>!u.side)));
    assert.equal(live.size,b.units.length);
    assert.ok(b.units.every(u=>live.has(u)));
    let bodies=0;
    for(const mesh of scene.children) {
      assert.ok(mesh.count<=mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.subarray(0,16*mesh.count).every(Number.isFinite));
      if(mesh.geometry.type==="PlaneGeometry") bodies+=mesh.count;
      if(mesh.geometry.type==="RingGeometry") assert.equal(mesh.count,b.units.length?6*MAX_SQUADS:0);
    }
    return bodies;
  };
  fill();
  const size=22*MAX_SQUADS;
  assert.equal(sample(0),size);
  for(const u of b.units) Object.assign(u,{hp:0,knockdown:KNOCKDOWN,knockAngle:Math.PI/2});
  b.units=[];
  for(const t of [.03,.15,.28,.36]) assert.equal(sample(t),size);
  fill();
  assert.equal(sample(.4),size);
  b.units=[];
  assert.equal(sample(.74),0);
});
