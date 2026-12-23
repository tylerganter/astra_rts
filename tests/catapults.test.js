import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

globalThis.matchMedia=()=>({matches:false});
const {buildPose}=await import("../src/fortify.js");
const {artillery}=await import("../src/catapults.js");

test("the twin engines rise in sequence and fit their original rendering budget",()=>{
  for(let faction=0;faction<4;faction++) {
    const root=new T.Group(),guns=artillery(root,faction);
    const draw=work=>{
      guns.animate(buildPose(0,work),false,0,null,false);
      return root.children.filter(o=>o.visible);
    };
    assert.equal(draw(.4).length,0);
    assert.equal(draw(.6).length,1);
    assert.equal(draw(1).length,2);
    for(const engine of root.children) {
      let draws=0,vertices=0,triangles=0;
      engine.traverseVisible(m=>{
        if(!m.isMesh) return;
        draws++;
        vertices+=m.geometry.attributes.position.count;
        triangles+=m.geometry.index.count/3;
        assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      });
      // Counts include the duplicate outline pass.
      assert.ok(draws<=6 && vertices<=2656 && triangles<=2052);
    }
  }
});

test("both launch points track their loaded stones on each bank and camera",()=>{
  for(let faction=0;faction<4;faction++) for(const portrait of [false,true]) for(const side of [-1,1]) {
    const root=new T.Group(),guns=artillery(root,faction);
    root.position.set(-20*side,0,4);
    root.rotation.y=portrait ? -Math.PI/2+side*.195 : side*.257;
    root.scale.y=portrait ? (side>0?.801:.914) : 1;
    const draw=(t,missile=null,quiet=false)=>guns.animate(buildPose(2),portrait,t,missile,quiet);
    draw(0);
    const [left,right]=root.children;
    assert.ok(Math.abs(guns.muzzle(-1).distanceTo(guns.muzzle(1))-7.3)<1e-8);
    for(const sign of [-1,1]) {
      const mount=sign<0?left:right,other=sign<0?right:left;
      assert.equal(mount.position.z,portrait&&faction===2?1.15:2.25);
      const arm=mount.getObjectByName("throwing-arm"),ball=arm.getObjectByName("catapult-stone");
      const shot={start:4,to:{x:-10*side,z:8},arm:sign};
      const loaded=arm.rotation.x;
      const socket=()=>ball.getWorldPosition(new T.Vector3());
      draw(4,shot);
      assert.equal(ball.visible,false);
      assert.equal(other.getObjectByName("catapult-stone").visible,true);
      const release=socket();
      assert.ok(guns.muzzle(sign).distanceTo(release)<1e-8);
      const angle=arm.rotation.x;
      shot.to.z=5;
      draw(4.13,shot);
      assert.ok(arm.rotation.x>angle);
      assert.ok(guns.muzzle(sign).distanceTo(release)<1e-8);
      draw(7);
      assert.equal(arm.rotation.x,loaded);
      assert.equal(ball.visible,true);
      draw(0,null,true);
      const still=socket();
      draw(4.13,shot,true);
      assert.ok(socket().distanceTo(still)<1e-8);
      assert.ok(guns.muzzle(sign).distanceTo(still)<1e-8);
      draw(0);
      assert.equal(arm.rotation.x,loaded);
    }
  }
});
