import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

globalThis.matchMedia=()=>({matches:false});
const {buildPose}=await import("../src/fortify.js");
const {arrowTowers}=await import("../src/arrow-towers.js");
const {fracture}=await import("../src/fracture.js");

test("the archer galleries rise from the bastions in sequence within the original rendering budget",()=>{
  const roofs=new Set();
  for(let faction=0;faction<4;faction++) {
    const root=new T.Group(),towers=arrowTowers(root,faction);
    const draw=work=>{
      towers.animate(buildPose(0,work),false,0,null,false);
      return root.children.filter(o=>o.visible);
    };
    assert.equal(draw(.4).length,0);
    assert.equal(draw(.6).length,1);
    const first=root.children[0].position.y;
    assert.equal(draw(.8).length,2);
    assert.ok(first<root.children[0].position.y);
    assert.ok(root.children[0].position.y>root.children[1].position.y);
    assert.equal(draw(1).length,2);
    for(const tower of root.children) {
      assert.equal(tower.position.y,2.5);
      assert.equal(tower.name,"archer-gallery");
      const body=tower.getObjectByName("arrow-tower"),g=body.geometry;
      assert.ok(body.castShadow && body.receiveShadow);
      assert.ok(g.attributes.position.count<=2656 && g.index.count/3<=2052);
      for(const attr of Object.values(g.attributes)) {
        assert.ok(attr.array.every(Number.isFinite));
        assert.equal(attr.count,g.attributes.position.count);
      }
      let count=0;
      for(const [first,n] of g.userData.chunks) {
        assert.equal(first,count);
        assert.equal(n%3,0);
        count+=n;
      }
      assert.equal(count,g.index.count);
      const [start,n]=g.userData.chunks.at(-1);
      const cap=g.index.array.slice(start,start+n);
      roofs.add(JSON.stringify(Array.from(cap,i=>g.attributes.position.getY(i))));
      assert.equal(tower.getObjectByName("arrow-flash").visible,false);
    }
  }
  assert.equal(roofs.size,4);
});

test("arrows start at the nearest fixed opening on both banks, in portrait and landscape",()=>{
  for(let faction=0;faction<4;faction++) for(const portrait of [false,true]) for(const side of [-1,1]) {
    const root=new T.Group(),towers=arrowTowers(root,faction);
    root.position.set(-20*side,0,4);
    root.rotation.y=portrait ? -Math.PI/2+side*.195 : side*.257;
    root.scale.y=portrait ? (side>0?.801:.914) : 1;
    const draw=(t,missile=null,quiet=false)=>towers.animate(buildPose(2),portrait,t,missile,quiet);
    draw(0);
    const [left,right]=root.children;
    assert.ok(Math.abs(towers.muzzle(-1).distanceTo(towers.muzzle(1))-7.3)<1e-8);
    for(const sign of [-1,1]) {
      const mount=sign<0?left:right,other=sign<0?right:left;
      assert.equal(mount.position.z,portrait&&faction===2?1.15:2.25);
      const flash=mount.getObjectByName("arrow-flash");
      for(let i=0;i<8;i++) {
        const angle=i*Math.PI/4,aim=angle+(i%2?.21:-.17),start=i+1;
        const to=mount.localToWorld(new T.Vector3(9*Math.sin(aim),0,9*Math.cos(aim)));
        const shot={start,to,arm:sign};
        const expected=mount.localToWorld(new T.Vector3(.91*Math.sin(angle),1.62,.91*Math.cos(angle)));
        draw(start,shot);
        assert.equal(flash.visible,true);
        assert.equal(other.getObjectByName("arrow-flash").visible,false);
        assert.ok(towers.muzzle(sign).distanceTo(expected)<1e-8);
        assert.ok(flash.getWorldPosition(new T.Vector3()).distanceTo(expected)<1e-8);
        const bright=flash.material.opacity;
        // Target motion must not move an arrow that already left.
        shot.to.set(-60,0,5);
        draw(start+.13,shot);
        assert.ok(flash.material.opacity<bright && flash.material.opacity>0);
        assert.ok(towers.muzzle(sign).distanceTo(expected)<1e-8);
        draw(start+.3);
        assert.equal(flash.visible,false);
        draw(start+.48,{...shot,start:start+.48},true);
        assert.equal(flash.visible,false);
      }
      draw(0);
    }
  }
});

test("arrows do not glow in rubble or when a new match starts",()=>{
  const root=new T.Group(),towers=arrowTowers(root,3),pose=buildPose(1);
  towers.animate(pose,false,1,{arm:-1,start:1,to:{x:5,z:7}},false);
  const lit=()=>{
    let count=0;
    root.traverseVisible(m=>{if(m.name==="arrow-flash")count++});
    return count;
  };
  assert.equal(lit(),1);
  const collapse=fracture(root,3);
  for(const t of [0,.25,1]) {
    collapse(t);
    assert.equal(lit(),0);
  }
  collapse(-1);
  towers.animate(pose,false,0,null,false);
  assert.equal(lit(),0);
  assert.equal(root.children.length,2);
});

test("rotating an ongoing volley remaps the original aim and a rematch discards it",()=>{
  const root=new T.Group(),towers=arrowTowers(root,2),pose=buildPose(2);
  root.position.set(20,0,0);
  const shot={start:57.14,to:{x:11.26,z:5.12},arm:-1};
  const draw=(portrait,time,projectile)=>{
    root.rotation.y=portrait?-Math.PI/2-.195:-.257;
    towers.animate(pose,portrait,time,projectile,false);
  };
  const error=point=>{
    const origin=root.children[0].getWorldPosition(new T.Vector3());
    const aimed=towers.muzzle(-1).clone().sub(origin),desired=new T.Vector3(point.x,0,point.z).sub(origin);
    aimed.y=desired.y=0;
    return aimed.angleTo(desired);
  };
  draw(false,57.14,shot);
  assert.ok(error(shot.to)<=Math.PI/8);
  const other={...shot,to:{x:24.73,z:-6.57}};
  draw(true,57.31,other);
  assert.ok(error(shot.to)<=Math.PI/8);
  draw(false,57.41,other);
  assert.ok(error(shot.to)<=Math.PI/8);
  towers.reset();
  draw(false,57.41,other);
  assert.ok(error(other.to)<=Math.PI/8);
});
