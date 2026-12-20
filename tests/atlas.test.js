import test from "node:test";
import assert from "node:assert/strict";
import {projection,viewWindow} from "../src/atlas.js";
import {MAPS,mapLayouts,mapFor} from "../src/maps.js";

test("overview gestures map back to the exact marked site, including after rotation",()=>{
  for(const base of MAPS) for(let layout=0;layout<mapLayouts(base);layout++) {
    const terrain=mapFor(base.id,layout);
    for(const portrait of [false,true]) {
      const mini=projection({terrain,portrait});
      assert.equal(mini.rotated,portrait && base.scale>1);
      for(const {x,z} of [...terrain.sites,{x:terrain.keepX,z:0},{x:-terrain.maxX,z:terrain.maxZ}]) {
        const [px,py]=mini.point(x,z);
        assert.ok(px>0 && px<mini.width && py>0 && py<mini.height);
        const [wx,wz]=mini.ground(px/mini.width,py/mini.height);
        assert.ok(Math.hypot(wx-x,wz-z)<1e-10);
      }
    }
  }
});

test("the camera frame excludes controls and clips inside the overview in either orientation",()=>{
  for(const portrait of [true,false]) {
    const mini=projection({terrain:MAPS[3],portrait});
    const w={width:960,playTop:50,playBottom:650,at:(px,py)=>{
      assert.ok((px===0 && py===50) || (px===960 && py===650));
      const u=px===0?-.1:.6,v=py===50?.2:1.1;
      const [x,z]=mini.ground(u,v);return {x,z};
    }};
    const [left,top,width,height]=viewWindow(w,mini);
    assert.equal(left,2);
    assert.ok(Math.abs(top-mini.height*.2)<1e-9);
    assert.ok(Math.abs(width+left-mini.width*.6)<1e-9);
    assert.ok(Math.abs(height+top-mini.height+2)<1e-9);
  }
});
