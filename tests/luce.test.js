import {test} from "node:test";
import assert from "node:assert/strict";
import {Scene} from "three";
import {Battle,laneOf,EDGE,KEEP_X,distance} from "../src/battle.js";
import {Luce,Walk} from "../src/luce.js";
import {randomStream} from "../src/geometry.js";
import {floorAt} from "../src/land.js";

for(const side of [0,1]) test("Luce crosses bridges, sniffs, disappears and comes back for side "+side,()=>{
  const battle=new Battle(side);
  const scene=new Scene();
  const visitor=new Luce(scene);
  visitor.draw(battle,0,0);
  assert.equal(scene.children.length,0,"opt-in only");
  visitor.setEnabled(true);
  visitor.draw(battle,0,0);
  const root=scene.children[0],before=JSON.stringify(battle);
  assert.ok(root.visible);
  const seenLanes=new Set();
  const step=1/24;
  for(let seed=0;seed<8;seed++) {
    const p=visitor.walk=new Walk(side,randomStream(seed*36851));
    let hidden=false,returned=false,sniffed=false,walkedInFog=false;
    for(let n=0;n<90/step;n++) {
      const start={x:p.x,z:p.z};
      visitor.draw(battle,n*step,step);
      const d=distance(p,start);
      assert.ok(d<=step*2.55+.025,"no teleporting");
      assert.ok(Math.abs(p.x)<=17 && Math.abs(p.z)<13);
      if(Math.abs(p.x)<EDGE) {
        assert.ok(Math.abs(laneOf(p.z)-p.z)<1,"on a bridge");
        seenLanes.add(laneOf(p.z));
      }
      assert.ok(KEEP_X-Math.abs(p.x)>4.8,"outside the castle walls");
      assert.equal(root.visible,battle.visible(side,p));
      if(root.visible) {
        assert.ok(Math.abs(root.position.y-floorAt(p.x,p.z))<.06);
        if(hidden) returned=true;
      } else {
        if(hidden && d>.02) walkedInFog=true;
        hidden=true;
      }
      if(p.sniff>.95 && d===0) sniffed=true;
    }
    assert.ok(hidden && returned && walkedInFog && sniffed);
  }
  assert.equal(seenLanes.size,3);
  assert.equal(JSON.stringify(battle),before,"the visit must not affect any simulation state");
  assert.equal(scene.children.length,1);
  visitor.setEnabled(false);
  assert.equal(root.visible,false);
  visitor.setEnabled(true);
  const next=new Battle(1-side);
  visitor.draw(next,1,0);
  assert.ok(root.visible && visitor.walk.x*(side?-1:1)>0,"starts in the new faction's sight");
  assert.equal(scene.children.length,1,"reuse one model");
});
