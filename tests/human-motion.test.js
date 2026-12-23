import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {ATTACK_TIME,Battle} from "../src/battle.js";
import {HERO_TYPES} from "../src/heroes.js";
import {floorAt,riverX} from "../src/land.js";
import {stepLength} from "../src/unit-motion.js";
import {troops} from "../src/troops.js";

const none=new Set(),xyz=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00002,a+" != "+b);
const at=(m,x=0,y=0,z=0)=>xyz(x,y,z).applyMatrix4(m);
const scale=m=>xyz().setFromMatrixScale(m);
const axis=xyz(1,0,0);

function stage(humans,mirror=0) {
  const scene=new T.Scene(),world={reduceMotion:{matches:false},inFrame:()=>true};
  const draw=troops(scene,world,humans);
  const battle=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  battle.visible=()=>true;
  battle.units.length=0;
  const team=HERO_TYPES.map((type,i)=>battle.spawn(i^mirror,type,-14-i,2));
  const part=(u,name)=>scene.getObjectByName(u.type+"-"+name);
  function matrix(u,name,i=0) {
    const m=new T.Matrix4(),mesh=part(u,name);
    assert.ok(mesh?.count>i,u.type+" "+name);
    mesh.getMatrixAt(i,m);
    return m;
  }
  function frame(time,portrait=false,dt=.1,selection=none) {
    battle.time=time;
    return draw(battle,time,dt,selection,portrait);
  }
  return {scene,battle,team,world,part,matrix,frame};
}

test("the original heroes are the default and a live change replaces only hero meshes",()=>{
  const original=stage();
  original.frame(0);
  assert.equal(original.part(original.team[2],"tentacle").count,6);
  assert.equal(original.part(original.team[1],"tail").count,1);
  let human=false;
  const {scene,battle,team,frame,part}=stage(()=>human);
  battle.spawn(0,"sword",-8,2);
  const selected=new Set([team[2]]),record=frame(0,false,.1,selected).get(team[2]);
  const ordinary=scene.children.filter(m=>!team.some(u=>m.name.startsWith(u.type+"-")));
  const rings=ordinary.find(m=>m.geometry.type==="RingGeometry");
  const count=scene.children.length;
  for(let tick=1;tick<=4;tick++) {
    human=!human;
    let disposed=0;
    const old=scene.children.filter(m=>!ordinary.includes(m));
    for(const m of old)m.geometry.addEventListener("dispose",()=>disposed++);
    const poses=frame(tick/10,tick%2===0,.1,selected);
    assert.equal(disposed,old.length);
    assert.ok(old.every(m=>m.parent===null));
    assert.ok(ordinary.every(m=>scene.children.includes(m)));
    assert.equal(rings.count,1);
    assert.equal(poses.get(team[2]),record);
    assert.equal(!!part(team[1],"tail"),!human);
    assert.equal(!!part(team[2],"tentacle"),!human);
    for(const u of team)assert.equal(!!part(u,"forearm"),human);
    if(!human)assert.equal(scene.children.length,count);
  }
});

test("both hands meet the sleeves and grips throughout mirrored attacks and level changes",()=>{
  for(const mirror of [0,1]) {
    const {scene,team,frame,part,matrix}=stage(()=>true,mirror);
    const ranks=team.map(()=>[]);
    for(let step=0;step<=30;step++) {
      const t=step/30;
      for(const u of team) Object.assign(u,{attack:ATTACK_TIME*(1-t),angle:t*5-2,
        walk:2*t,moving:step<8,level:step<10?1:step<20?3:5});
      frame(t*ATTACK_TIME,step>15,ATTACK_TIME/30);
      for(const [j,u] of team.entries()) {
        const body=matrix(u,"body"),head=matrix(u,"head");
        near(scale(body).distanceTo(xyz(1,1,1)),0);
        near(scale(head).distanceTo(xyz(1,1,1)),0);
        near(at(body,0,1.37,.03).distanceTo(at(head)),0);
        assert.equal(part(u,"weapon").count,u.type==="vesper"?2:1);
        for(let k=0;k<2;k++) {
          const side=(k?1:-1)*(u.side&1?-1:1);
          const arm=matrix(u,"arm",k),forearm=matrix(u,"forearm",k);
          near(at(body,.365*side,.792,.022).distanceTo(at(arm)),0);
          near(at(arm,0,0,1).distanceTo(at(forearm)),0);
          near(scale(arm).distanceTo(xyz(1,1,.463)),0);
          near(scale(forearm).distanceTo(xyz(1,1,.434)),0);
          if(k || u.type==="vesper") {
            const tool=matrix(u,"weapon",u.type==="vesper"?k:0);
            near(at(forearm,0,0,1).distanceTo(at(tool)),0);
            const shaft=new T.Line3(at(tool,0,-.23),at(tool,0,u.type==="vesper"?.72:1.2));
            const headCenter=at(head);
            assert.ok(shaft.closestPointToPoint(headCenter,true,xyz()).distanceTo(headCenter)>.45);
          }
        }
        if(step%10===0 && step<30) {
          const meshes=scene.children.filter(m=>m.name.startsWith(u.type+"-"));
          let indices=0;
          for(const m of meshes) {
            if(m===part(u,"lenses")) assert.equal(m.instanceColor,null);
            else assert.equal(m.instanceColor.getY(0),step/10);
            indices+=Math.min(m.geometry.drawRange.count,m.geometry.index.count)*m.count;
          }
          ranks[j].push(indices);
        }
      }
      for(const m of scene.children) {
        assert.ok(m.count<=m.instanceMatrix.count);
        assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
      }
    }
    for(const [a,b,c] of ranks)assert.ok(a<b && b<c);
  }
});

test("a planted boot holds its world position during the weight transfer",()=>{
  const {team,part,matrix,frame}=stage(()=>true);
  const first=[];
  for(let tick=0;tick<=12;tick++) {
    for(const u of team) {
      const walk=.971*stepLength(u.type,u.side)*.43*tick/12;
      Object.assign(u,{moving:true,id:0,angle:0,walk,z:1+walk});
    }
    const poses=frame(tick/30);
    for(const [j,u] of team.entries()) {
      const flex=part(u,"leg").geometry.attributes.articulation;
      assert.equal(flex.getX(0),2);
      // Apply the same knee hinge as the vertex shader to the ankle.
      const boot=xyz(0,-.409,-.114).applyAxisAngle(axis,flex.getY(0))
        .add(xyz(0,-.506,.071)).applyMatrix4(matrix(u,"leg"));
      const p=poses.get(u).points[0];
      near(boot.y,p.floor+.106);
      near(boot.x,p.lx);
      near(boot.z+.095,p.lz);
      first[j]??=boot;
      near(boot.x,first[j].x);
      near(boot.z,first[j].z);
    }
  }
});

test("at rest both cameras see faces and reduced motion removes breathing and scarf flutter",()=>{
  const {scene,team,frame,world,part,matrix}=stage(()=>true);
  world.reduceMotion.matches=true;
  for(const portrait of [false,true]) {
    for(const u of team)u.angle=portrait?Math.PI/2:Math.PI;
    frame(2,portrait);
    const previous=scene.children.map(m=>m.instanceMatrix.array.slice(0,16*m.count));
    frame(4,portrait);
    scene.children.forEach((m,i)=>assert.deepEqual(m.instanceMatrix.array.slice(0,16*m.count),previous[i]));
    near(part(team[3],"scarf").geometry.attributes.articulation.getZ(0),0);
    for(const u of team) {
      const face=xyz(0,0,1).transformDirection(matrix(u,"head"));
      assert.ok(face.y>.4 && face.y<.54);
      assert.ok((portrait?-face.x:face.z)>.69);
    }
  }
});

test("Marina wades into a flutter kick and keeps her face and pearl above water, then walks on the bridge",()=>{
  const {battle,team,frame,matrix}=stage(()=>true);
  const u=team[2],channel=battle.map.channels[0],center=riverX(5,channel);
  battle.units=[u];
  assert.ok(floorAt(center,5,battle.map)<-.85);
  let previous,low=Infinity,high=-Infinity;
  for(let i=0;i<=135;i++) {
    const walk=i*.047;
    Object.assign(u,{z:5,x:center-4.8+Math.min(4.8,walk),angle:Math.PI/2,moving:true,walk});
    const p=frame(i/30,false,1/30).get(u).points[0];
    const pelvis=at(matrix(u,"body")).y;
    if(i===0)near(p.swim,0);
    if(previous!==undefined)assert.ok(Math.abs(pelvis-previous)<.2);
    previous=pelvis;
    if(i>103) {
      assert.ok(p.swim>.99);
      assert.ok(pelvis<p.floor && p.ly<p.floor && p.ry<p.floor);
      assert.ok(at(matrix(u,"head")).y>p.floor+.47);
      assert.ok(at(matrix(u,"weapon"),0,1).y>p.floor+.4);
      const hand=at(matrix(u,"forearm"),0,0,1).y;
      high=Math.max(high,hand);low=Math.min(low,hand);
    }
  }
  assert.ok(low<-.34 && high>-.34);
  Object.assign(u,{x:channel.x,z:0,moving:false});
  const p=frame(5).get(u).points[0];
  near(p.swim,0);
  near(p.ly,p.floor+.106);
  assert.ok(at(matrix(u,"body")).y>p.floor+.93);
});

test("the kimono is pinned at the waist, catches air when moving and obeys the lighting and motion preference",()=>{
  const {team,world,frame,matrix,part}=stage(()=>true);
  const [briar,vesper]=team;
  frame(1);
  const robe=part(briar,"robe"),hem=robe.geometry.attributes.articulation;
  assert.deepEqual(matrix(briar,"robe"),matrix(briar,"body"));
  const flutter=hem.getZ(0),drag=hem.getW(0);
  assert.ok(flutter>0 && drag>0);
  const lights=part(vesper,"forearm").material.uniforms.lightsTime;
  assert.equal(lights.value,1);
  Object.assign(briar,{moving:true,walk:1.56});
  frame(2);
  assert.ok(hem.getZ(0)>flutter && hem.getW(0)>drag);
  world.reduceMotion.matches=true;
  frame(3);
  assert.equal(hem.getZ(0),0);
  assert.equal(lights.value,-1);
  assert.deepEqual(matrix(briar,"robe"),matrix(briar,"body"));
});

test("the two crescent cuts land in order and Khepri winds up before the downward blow",()=>{
  const {team,frame,matrix}=stage(()=>true);
  const [,vesper,,khepri]=team,peaks=[0,0],depth=[0,0],mace=[];
  for(let i=0;i<=30;i++) {
    const t=i/30;
    for(const u of [vesper,khepri])Object.assign(u,{angle:0,attack:(1-t)*ATTACK_TIME,target:team[0]});
    frame(ATTACK_TIME*t);
    for(const hand of [0,1]){
      const tip=at(matrix(vesper,"weapon",hand),0,.58);
      if(tip.z-vesper.z>depth[hand]) {
        depth[hand]=tip.z-vesper.z;
        peaks[hand]=t;
      }
    }
    mace.push(at(matrix(khepri,"weapon"),0,.79).y);
  }
  assert.ok(depth.every(d=>d>1.3));
  assert.ok(peaks[0]-peaks[1]>.1);
  assert.ok(Math.max(...mace.slice(0,10))>mace[0]+.25);
  assert.ok(Math.min(...mace.slice(15,26))<mace[0]-.75);
  near(team[3].attack,0);
});

test("Vesper’s glass follows her head through turns and damage flashes without inheriting their color",()=>{
  const {team,frame,part,matrix,world}=stage(()=>true);
  const vesper=team[1];
  for(let i=0;i<12;i++) {
    Object.assign(vesper,{angle:.67*i,hit:i%2?.19:0,moving:i>2,walk:i*.17,attack:i*.034});
    world.reduceMotion.matches=i>8;
    frame(i*.05,i>5);
    const glass=part(vesper,"lenses"),face=part(vesper,"head");
    assert.equal(glass.count,face.count);
    assert.deepEqual(matrix(vesper,"lenses"),matrix(vesper,"head"));
    assert.ok(glass.material.transparent && !glass.material.depthWrite);
    assert.equal(glass.material.color.getHex(),0xff138d);
    near(glass.material.opacity,.748);
    assert.equal(glass.instanceColor,null);
    assert.ok(glass.renderOrder>face.renderOrder);
    near(face.instanceColor.getX(0),i%2?.74:0);
  }
});
