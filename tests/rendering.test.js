import {test} from "node:test";
import assert from "node:assert/strict";
import {nativeScale,Resolution} from "../src/resolution.js";
import {pickMarker} from "../src/targeting.js";

globalThis.matchMedia=()=>({matches:false});
const {World}=await import("../src/world.js");

test("render at full phone and laptop density with a fixed area ceiling",()=>{
  for(const [w,h,d] of [[390,844,3],[1440,900,2],[768,1024,2],[1024,768,1],[1280,720,1.25]]) {
    assert.equal(nativeScale(w,h,d),d);
    assert.equal(nativeScale(h,w,d),d);
  }
  for(const [w,h] of [[3840,2160],[1920,1080],[6144,3456]]) {
    const d=nativeScale(w,h,3);
    assert.ok(w*h*d*d<=5400001);
  }
});

test("sustained dropped frames ease pixel load, short hitches and menu time do not",()=>{
  const dense=new Resolution(390,844,3),normal=new Resolution(800,600,1);
  const run=(s,fps,seconds)=>{
    let changed=0;
    for(let i=0;i<fps*seconds;i++) if(s.sample(1/fps)) changed++;
    return changed;
  };
  assert.equal(run(normal,18,6),0);
  assert.equal(run(dense,18,2),0);
  assert.equal(dense.sample(0),false);
  assert.equal(run(dense,60,3),0);
  assert.equal(run(dense,45,9),0);
  assert.equal(dense.scale,3);
  assert.equal(run(dense,22,4),1);
  assert.ok(dense.scale>2 && dense.scale<3);
  run(dense,20,20);
  assert.equal(dense.scale,3*.6);
  assert.equal(run(dense,60,9),0);
  run(dense,60,90);
  assert.equal(dense.scale,3);
});

test("the troop camera margin includes paths, lances and airborne bodies in both orientations",()=>{
  for(const [width,height] of [[1440,900],[390,844],[568,320]]) for(const ppu of [6,14,38,78]) {
    const w=Object.assign(Object.create(World.prototype),{width,height,ppu,portrait:width<height,
      sine:.74,cx:13,cz:-21,centerY:height*.43});
    for(const x of [-5*ppu,0,width/2,width,width+5*ppu]) {
      for (const y of [-4*ppu,0,height/2,height,height+8*ppu]) assert.ok(w.inFrame(w.at(x,y)));
    }
    for(const [x,y] of [[-7*ppu,0],[width+7*ppu,0],[0,-7*ppu],[0,height+10*ppu]])
      assert.ok(!w.inFrame(w.at(x,y)));
  }
});

test("the rounded tip of an adjacent health bar cannot claim the soldier beside it",()=>{
  const w={ppu:12,screen:(x,y)=>[x,y]};
  for(const sign of [-1,1]) {
    const u={type:"pike"},other={type:"sword"};
    const marker={u:other,x:90,y:125,by:76,r:10,bar:{x:90,y:98.5,w:24,h:3}};
    const x=90+sign*14;
    const soldier={u,x,y:100,anchor:x,by:52,r:10,world:w,bar:{x,y:65,w:24,h:3},
      people:[{x,renderZ:100,radius:.65}]};
    const hit=(px,touch)=>pickMarker([marker,soldier],px,100,touch,()=>true).hit;
    for(const touch of [true,false]) {
      assert.equal(hit(x,touch),u);
      assert.equal(hit(90+sign*11.5,touch),other);
    }
  }
});
