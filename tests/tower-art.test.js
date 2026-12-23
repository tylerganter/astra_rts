import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {Battle,TOWER} from "../src/battle.js";
import {teamColors} from "../src/team-colors.js";

const calm={matches:false};
globalThis.matchMedia=()=>calm;
const {crossings}=await import("../src/structures.js");
// Only the two lantern glows need a canvas in this geometry test.
globalThis.document={createElement:()=>({getContext:()=>({
  scale(){},createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};

function pose(art) {
  const result=[];
  art.traverseVisible(o=>{if(o.isMesh) result.push(...o.matrixWorld.elements)});
  return result;
}
function hasEnamel(tower,tint) {
  const a=tower.children[0].geometry.attributes.color,c=new T.Color(tint);
  for(let i=0;i<a.count;i++)
    if(Math.abs(a.getX(i)-c.r)+Math.abs(a.getY(i)-c.g)+Math.abs(a.getZ(i)-c.b)<.0001) return true;
  return false;
}

test("watchtower ornaments follow faction across mirror captures without changing selection",()=>{
  const scene=new T.Group(),battle=new Battle(0,0,true,{map:1}),site=battle.towers[0];
  const posts=crossings(scene,{...battle.map,sites:[site]},()=>{});
  const tower=scene.getObjectByName("watchtower");
  for(const portrait of [false,true]) {
    const camera=new T.OrthographicCamera(),s=portrait?.81:.735,c=Math.sqrt(1-s*s);
    camera.position.set(portrait?-c:0,s,portrait?0:c).multiplyScalar(91);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const world={camera,width:600,centerY:300,ppu:portrait?14:32};
    function draw(t=0) {
      posts.animate(t,battle,portrait);
      scene.updateMatrixWorld(true);
      const active=[];
      scene.traverseVisible(o=>{if(o.name==="tower-art") active.push(o)});
      assert.ok(active.length<=1);
      return active[0];
    }
    let footprint;
    for(const faction of [2,3,1,0]) {
      battle.factions=[faction,faction];
      Object.assign(site,{side:1,built:false,hp:TOWER.hp,max:TOWER.hp,remaining:0});
      assert.equal(draw(),undefined);
      assert.equal(tower.visible,false);
      site.remaining=TOWER.build*.45;
      const art=draw();
      assert.equal(art?.userData.faction,faction);
      const growing=pose(art);
      Object.assign(site,{built:true,remaining:0});
      assert.equal(draw(),art);
      assert.notDeepEqual(pose(art),growing);
      assert.ok(hasEnamel(tower,teamColors(battle)[1]));
      site.side=0;
      assert.equal(draw(),art);
      assert.ok(hasEnamel(tower,teamColors(battle)[0]));

      const p=art.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse);
      const pick=(x,y)=>posts.pickPost(world,300+(p.x+x)*world.ppu,300-(p.y+y)*world.ppu,portrait);
      const mask=[-1.6,-1.2,-.65,0,.65,1.2,1.6].flatMap(x=>[-1,0,1].map(y=>pick(x,y)));
      assert.equal(pick(0,0),0);
      assert.ok(mask.includes(-1));
      footprint??=mask;
      assert.deepEqual(mask,footprint);

      const start=pose(art);
      assert.notDeepEqual(pose(draw(2)),start);
      calm.matches=true;
      const still=pose(draw(2));
      assert.deepEqual(pose(draw(4)),still);
      calm.matches=false;
      site.snapshotVisible=false;
      assert.equal(draw(),undefined);
      delete site.snapshotVisible;
      site.side=null;
      assert.equal(draw(),undefined);
    }
  }
  assert.equal(scene.getObjectsByProperty("name","tower-art").length,4);
});
