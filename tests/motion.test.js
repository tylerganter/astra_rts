import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {Battle, KNOCKDOWN, MAX_SQUADS} from "../src/battle.js";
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
