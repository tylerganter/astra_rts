import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {modelPicker} from "../src/keep-picking.js";
import {CAMP} from "../src/battle.js";

globalThis.matchMedia=()=>({matches:false});
const {grove}=await import("../src/groves.js");

test("draw range picking follows visible triangles without changing existing fortification pickers",()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([
    -2,0,0, -1,0,0, -1.5,1,0, 1,0,0, 2,0,0, 1.5,1,0
  ],3));
  const mesh=new T.Mesh(geometry),full=modelPicker(mesh),visible=modelPicker(mesh,false,true);
  const world={camera:new T.OrthographicCamera(),ppu:40,width:200,centerY:80};
  geometry.setDrawRange(0,3);
  assert.ok(visible(world,40,70));
  assert.ok(!visible(world,160,70));
  assert.ok(full(world,160,70));
  geometry.setDrawRange(3,3);
  assert.ok(!visible(world,40,70));
  assert.ok(visible(world,160,70));
  assert.ok(full(world,40,70));
});

test("the camp selects its grove only while visible and keeps a paused exit private",()=>{
  for(const portrait of [false,true]) {
    const scene=new T.Group(),site={x:0,z:-2,side:1,camp:CAMP.charges,campTime:0};
    const marker=grove(scene,site,()=>{});
    const camera=new T.OrthographicCamera(),s=portrait?.81:.735,c=Math.sqrt(1-s*s);
    camera.position.set(portrait?-c:0,s,portrait?0:c).multiplyScalar(91);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const world={camera,width:600,centerY:300,ppu:portrait?14:32};
    const draw=(owned=true,inSight=true,known=true)=>{
      marker.animate(0,site,portrait,known,inSight,site.side,owned);
      scene.updateMatrixWorld(true);
    };
    draw();
    const tent=scene.getObjectByName("forward-camp");
    const tap=(x,y,z)=>{
      const p=new T.Vector3(x,y,z).applyMatrix4(tent.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      return marker.pick(world,world.width/2+p.x*world.ppu,world.centerY-p.y*world.ppu,portrait);
    };
    const roof=()=>tap(0,2.39,.44),flag=()=>tap(-1,3.53,.02);
    assert.ok(roof() && flag());
    site.campPaused=true;
    draw();
    assert.ok(roof() && !flag());
    draw(false);
    assert.ok(roof() && flag(),"an opponent cannot see a private pause");
    site.contested=true;
    draw(false);
    assert.ok(roof() && !flag());
    site.contested=site.campPaused=false;
    site.campTime=CAMP.build/2;
    draw();
    assert.ok(roof());
    assert.ok(tent.scale.y>0 && tent.scale.y<1);
    site.campTime=0;
    draw(false,false);
    assert.ok(!roof());
    draw(false,false,false);
    assert.ok(!roof());
    site.camp=0;
    draw();
    assert.ok(!roof() && !flag());
  }
});
