import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {Battle, MAX_SQUADS} from "../src/battle.js";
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
