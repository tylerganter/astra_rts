import * as T from "three";
import {height,meadows,water} from "./land.js";
import {lanterns} from "./lanterns.js";
import {footwork} from "./footwork.js";
import {wilds} from "./wilds.js";
import {strongholds,crossings} from "./structures.js";
import {Resolution} from "./resolution.js";
import {clamp} from "./battle.js";
import {mapFor,DEFAULT_MAP} from "./maps.js";

// Scene lighting, troops, and Luce survive a board change. Dispose only
// geometry and textures owned by the departing map or castle pair. Ink
// shader programs and Three's sprite geometry are shared across meshes.
function replaceLayer(scene,old) {
  if(old) {
    old.removeFromParent();
    const resources=new Set();
    old.traverse(o=>{
      if(o.geometry && !o.isSprite) resources.add(o.geometry);
      if(o.material) resources.add(o.material);
      if(o.material?.map) resources.add(o.material.map);
    });
    scene.traverse(o=>{
      resources.delete(o.geometry);
      resources.delete(o.material);
      resources.delete(o.material?.map);
    });
    for(const resource of resources) resource.dispose();
  }
  const group=new T.Group();
  scene.add(group);
  return group;
}

// Keep the spill shader in the local XY frame of the door. Only Z (up)
// needs to change as the model turns between the two camera orientations.
function fitDoorway(mesh,terrain) {
  const {width,height:depth}=mesh.geometry.parameters;
  mesh.geometry.dispose();
  const plane=mesh.geometry=new T.PlaneGeometry(width,depth,36,36);
  const p=plane.attributes.position,last=new T.Matrix4();
  return ()=>{
    mesh.updateWorldMatrix(true,false);
    if(last.equals(mesh.matrixWorld)) return;
    const m=last.copy(mesh.matrixWorld).elements;
    if(Math.abs(m[9])<.0001) return;
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getY(i);
      const x=m[0]*u+m[4]*v+m[12],z=m[2]*u+m[6]*v+m[14];
      p.setZ(i,(height(x,z,terrain)+.078-m[1]*u-m[5]*v-m[13])/m[9]);
    }
    p.needsUpdate=true;
    plane.computeBoundingSphere();
  };
}

export class World {
  constructor(canvas) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:"high-performance"});
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    const scene=this.scene=new T.Scene();
    this.actors=new T.Group();
    scene.add(this.actors);
    this.footwork=footwork(this);
    scene.background=new T.Color(0x190e36);
    // Only the high woods on the far bank catch this thin veil of mist.
    scene.fog=new T.Fog(0x624a99,88,163);
    this.camera=new T.OrthographicCamera(-35,35,25,-25,.5,230);
    const sky=new T.HemisphereLight(0xb7c8ff,0xd5baf2,1.82);
    const sun=new T.DirectionalLight(0xf7e6ff,3.2);
    sun.position.set(-42,50,-27);
    sun.castShadow=true;
    const shadow=this.shadow=sun.shadow;
    shadow.mapSize.set(2048,2048);
    Object.assign(shadow.camera,{left:-41,right:41,top:35,bottom:-35,near:.5,far:151});
    shadow.camera.updateProjectionMatrix();
    shadow.bias=-.00026; shadow.normalBias=.045; shadow.radius=2.5;
    this.casters=[];
    this.keepLevels=[];
    scene.add(sky,sun,sun.target);
    this.reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
    this.zoom=1;this.cx=0;this.cz=0;
    this.resize();
  }
  setMap(map,factions=[0,1]) {
    const terrain=mapFor(map);
    const changed=this.terrain?.id!==terrain.id;
    if(this.terrain!==terrain) this.renderer.shadowMap.needsUpdate=true;
    this.terrain=terrain;
    // Grove layouts share immutable scenery. Rebuilding it on a reroll
    // would stall the rematch and give away whether a grove had moved.
    if(changed) {
      const reach=terrain.scale===1?41:68;
      const depth=terrain.scale===1?35:58;
      Object.assign(this.shadow.camera,{left:-reach,right:reach,top:depth,bottom:-depth});
      this.shadow.camera.updateProjectionMatrix();
      const layer=this.land=replaceLayer(this.scene,this.land);
      const ground=meadows(terrain);
      this.groveClock=ground.lights.time;
      this.forest=wilds(layer,ground.shade,terrain,ground.lights);
      this.forest(this.portrait);
      this.lanterns=lanterns(layer,terrain);
      this.crossings=crossings(layer,terrain,ground.shade);
      ground.create(layer);
      this.map=ground.canvas;
      this.waterClock=water(layer,terrain);
    } else if(factions.every((f,i)=>f===this.factions[i])) return;
    this.factions=[...factions];
    this.keeps=replaceLayer(this.scene,this.keeps);
    this.castles=strongholds(this.keeps,terrain,factions);
    this.spill=new Map();
    this.keeps.traverse(o=>{
      if(o.name==="threshold-glow") this.spill.set(o,fitDoorway(o,terrain));
    });
  }
  resize() {
    const w=this.width=window.innerWidth,h=this.height=window.innerHeight;
    const before=this.portrait;
    this.portrait=matchMedia("(max-aspect-ratio: 10/11),(max-width:600px) and (min-height:500px)").matches;
    this.forest?.(this.portrait);
    if(before!==this.portrait) this.renderer.shadowMap.needsUpdate=true;
    this.sine=this.portrait?.81:.735;
    this.cosine=Math.sqrt(1-this.sine*this.sine);
    const top=document.querySelector("nav").getBoundingClientRect().bottom;
    const foot=document.getElementById("cards").getBoundingClientRect().top;
    if(this.portrait) {
      const bottom=foot-document.getElementById("commandDeck").offsetHeight-9;
      this.centerY=(top+bottom)/2+4;
      this.scale=Math.min(w/31,(bottom-top-18)/47.5);
    } else {
      this.scale=Math.min(w/62,h/33);
      this.centerY=Math.min(h*.461,foot-46-this.scale*10);
      if(h<560) {
        this.scale=Math.min(this.scale,(foot-top-37)/21.4);
        this.centerY=(top+foot-35)/2;
      }
    }
    this.scale=Math.max(5,this.scale);
    // The strip reserved for commands shouldn't count as navigable map
    // space. On wide, short screens leave room to pull edge sites clear.
    this.playTop=top;
    this.playBottom=foot-(this.portrait?document.getElementById("commandDeck").offsetHeight+9:49);
    this.resolution=new Resolution(w,h,window.devicePixelRatio);
    this.renderer.setPixelRatio(this.resolution.scale);
    this.renderer.setSize(w,h,false);
    this.cameraUpdate();
  }
  // Skip the joints and instance uploads of off-camera armies. Keep a
  // margin for flying tails, turning formations, lances and elevation.
  inFrame({x,z}) {
    const dx=x-this.cx,dz=z-this.cz;
    const across=this.portrait?dz:dx;
    if(Math.abs(across)>this.width/(2*this.ppu)+6) return false;
    const y=this.centerY+(this.portrait?-dx:dz)*this.sine*this.ppu;
    return y>=-6*this.ppu && y<=this.height+9*this.ppu;
  }
  sample(dt) {
    if(this.resolution.sample(dt)) this.renderer.setPixelRatio(this.resolution.scale);
  }
  home(battle) {
    const k=battle.keeps[battle.player];
    this.focus(battle.map.scale>1?k.x:0,k.z,1);
  }
  focus(x,z,zoom=this.zoom) {
    this.zoom=zoom;
    this.cx=x;this.cz=z;
    this.cameraUpdate();
  }
  cameraUpdate() {
    const cam=this.camera, s=this.ppu=this.scale*this.zoom;
    const {width:w,height:h,centerY:y,portrait}=this;
    const map=this.terrain||DEFAULT_MAP;
    if(map.scale===1) {
      this.cx=clamp(this.cx,-23*(1-1/this.zoom),23*(1-1/this.zoom));
      this.cz=clamp(this.cz,-15*(1-1/this.zoom),15*(1-1/this.zoom));
    } else {
      // Keep the classic unit scale, even when zoomed all the way out.
      // Stop short of the treeline while letting the outer lanes move
      // past the HUD. The world rotates 90 degrees in portrait.
      const halfW=w/(2*s);
      const halfH=Math.max(0,Math.min(y-this.playTop,this.playBottom-y))/(s*this.sine);
      const x=map.maxX-clamp((portrait?halfH:halfW)-4,0,23/this.zoom);
      const z=map.maxZ-clamp((portrait?halfW:halfH)-4,0,14/this.zoom);
      this.cx=clamp(this.cx,-x,x);
      this.cz=clamp(this.cz,-z,z);
    }
    cam.position.set(this.cx-(portrait?this.cosine*91:0),91*this.sine,this.cz+(portrait?0:this.cosine*91));
    cam.lookAt(this.cx,0,this.cz);
    Object.assign(cam,{left:-w/(2*s),right:w/(2*s),top:y/s,bottom:(y-h)/s});
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  screen(x,z,y=0) {
    const {cx,cz,portrait,ppu}=this;
    return [this.width/2+ppu*(portrait?z-cz:x-cx),
      this.centerY+ppu*((portrait?cx-x:z-cz)*this.sine-y*this.cosine)];
  }
  at(px,py) {
    const dx=(px-this.width/2)/this.ppu, dz=(py-this.centerY)/this.ppu/this.sine;
    return {x:this.cx+(this.portrait?-dz:dx),z:this.cz+(this.portrait?dx:dz)};
  }
  pickKeep(x,y,touch=false,modelOnly=false) {
    for (const castle of this.castles) {
      const keep=castle.pick(this,x,y,touch,modelOnly);
      if (keep) return keep;
    }
    return null;
  }
  pickPost(x,y,touch=false) {
    return this.crossings.pickPost(this,x,y,touch);
  }
  render(t,battle,showcase=false,people) {
    this.footwork(battle,people,t);
    this.groveClock.value=this.waterClock.value=this.reduceMotion.matches?0:t;
    this.lanterns(t,this.portrait,battle);
    this.castles.forEach(c=>c.animate(t,battle,this.portrait,showcase));
    this.crossings.animate(t,battle,this.portrait);
    // A static shadow map is cheap even on wide boards. Refresh on the
    // same frame as a reveal, loss of sight, upgrade, or collapsing keep.
    // Dynamic troops and spells have separate contact shadows.
    const previous=this.casters,shadowMap=this.renderer.shadowMap;
    let n=0;
    const collect=mesh=>{
      if(mesh.name==="threshold-glow") this.spill.get(mesh)?.();
      if(!mesh.castShadow) return;
      if(previous[n]!==mesh.id) shadowMap.needsUpdate=true;
      previous[n++]=mesh.id;
    };
    this.land.traverseVisible(collect);
    this.keeps.traverseVisible(collect);
    for(const keep of battle.keeps) {
      if(this.keepLevels[keep.side]!==keep.max) {
        this.keepLevels[keep.side]=keep.max;
        shadowMap.needsUpdate=true;
      }
    }
    // The last animation frame places the debris on the ground. It must
    // also invalidate the map, even if all the same pieces are visible.
    const falling=this.castles.some(c=>c.fall);
    const project=battle.research?.[battle.player];
    const rise=project?.type==="castle"?Math.ceil(project.remaining*8):0;
    if(n!==previous.length || falling || this.wasFalling ||
       this.lastKeeps!==battle.keeps || this.rise!==rise) shadowMap.needsUpdate=true;
    this.lastKeeps=battle.keeps;
    this.wasFalling=falling;
    this.rise=rise;
    previous.length=n;
    this.renderer.render(this.scene,this.camera);
  }
}
