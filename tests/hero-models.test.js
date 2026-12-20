import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {Battle,ROSTER} from "../src/battle.js";
import {troops} from "../src/troops.js";
import {CommanderView,frame,startView,applyFrame} from "../src/network.js";

const heroes=["briar","vesper","marina","khepri"];

test("hero regalia grows only at levels 3 and 5, independently of troop equipment",()=>{
  const scene=new T.Scene(), draw=troops(scene);
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  b.visible=()=>true;
  for(const [side,type] of heroes.entries()) {
    assert.equal(ROSTER[type].hero,true);
    b.units.length=0;
    const u=b.spawn(side,type,0,0);
    const selected=new Set([u]);
    const levels=[];
    for(let level=1;level<=5;level++) {
      Object.assign(b.upgrades[side],{armor:level%3,weapon:level%3});
      Object.assign(u,{level,weapon:2,armor:2,walk:level*.39,moving:true,attack:level*.075});
      const result=draw(b,level*.1,.1,selected,level%2===0);
      assert.equal(result.get(u).points.length,1);
      assert.ok(result.get(u).points[0].radius>1);
      let triangles=0;
      for(const {count,geometry:g,instanceColor,instanceMatrix} of scene.children) {
        if(!count || !instanceColor) continue;
        assert.ok(count<=instanceMatrix.count);
        assert.ok(instanceMatrix.array.subarray(0,16*count).every(Number.isFinite));
        assert.equal(instanceColor.getY(0),Math.floor((level-1)/2));
        assert.equal(instanceColor.getZ(0),0);
        assert.ok(g.attributes.position.count<65536);
        const n=Math.min(g.index.count,g.drawRange.count);
        assert.ok(n>0 && n%3===0);
        assert.ok(g.index.array.subarray(0,n).every(i=>i<g.attributes.position.count));
        triangles+=n*count/3;
      }
      levels.push(triangles);
    }
    assert.equal(levels[0],levels[1]);
    assert.equal(levels[2],levels[3]);
    assert.ok(levels[0]<levels[2] && levels[2]<levels[4],type);
  }
});

test("all four hero rigs cross the river, attack and vanish under fog",()=>{
  const scene=new T.Scene(),draw=troops(scene);
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  b.units.length=0;
  const team=heroes.map((type,side)=>b.spawn(side,type,side-2,0));
  for(let tick=0;tick<22;tick++) {
    b.visible=()=>tick!==15;
    for(const u of team) {
      u.level=1+tick%5;
      u.walk+=.25;
      u.x+=.161;
      u.angle+=.227;
      u.moving=tick<13;
      u.attack=Math.max(0,.42-Math.abs(tick-12)/20);
    }
    const people=draw(b,tick/20,.05,new Set(),tick>15);
    assert.equal(people.size,tick===15?0:4);
    for(const mesh of scene.children) {
      assert.ok(mesh.count<=mesh.instanceMatrix.count);
      assert.equal(mesh.visible,tick!==15 && mesh.count>0);
      assert.ok(mesh.instanceMatrix.array.subarray(0,16*mesh.count).every(Number.isFinite));
    }
  }
});

test("remote heroes keep facing their target between strikes despite hidden orders",()=>{
  const host=new Battle(0,1,true,{factions:[0,3]}),view=new CommanderView(0);
  const scout=host.army(0)[0],jackal=host.spawn(1,"khepri",scout.x-2,scout.z);
  Object.assign(jackal,{angle:Math.PI/2,attack:.42,target:scout});
  const remote=startView(0,frame(host,0,view));
  const u=remote.army(1).find(u=>u.level);
  assert.equal(u.target,null);
  const draw=troops(new T.Scene()),selected=new Set();
  const heading=t=>draw(remote,t,.1,selected,true).get(u).angle;
  const bearing=heading(0);
  host.time=1;jackal.attack=0;
  applyFrame(remote,frame(host,0,view));
  assert.equal(heading(1),bearing);
  assert.notEqual(heading(3),bearing,"the guard pose returns after combat");
});
