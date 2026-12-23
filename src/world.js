import * as T from "three";
import {meadows,water} from "./land.js";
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
    scene.background=new T.Color(0x18092d);
    this.camera=new T.OrthographicCamera(-35,35,25,-25,.5,230);
    const sky=new T.HemisphereLight(0xe1efff,0xffdfa6,1.92);
    const sun=new T.DirectionalLight(0xffebce,2.26);
    sun.position.set(-30,46,21);
    sun.castShadow=true;
    const shadow=this.shadow=sun.shadow;
    shadow.mapSize.set(2048,2048);
    Object.assign(shadow.camera,{left:-41,right:41,top:35,bottom:-35,near:.5,far:130});
    shadow.camera.updateProjectionMatrix();
    shadow.bias=-.0004; shadow.normalBias=.03; shadow.radius=1.6;
    scene.add(sky,sun,sun.target);
    this.reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
    this.zoom=1;this.cx=0;this.cz=0;
    this.resize();
  }
  setMap(map,factions=[0,1]) {
    const terrain=mapFor(map);
    const changed=this.terrain?.id!==terrain.id;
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
      this.forest=wilds(layer,ground.shade,terrain);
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
    this.renderer.shadowMap.needsUpdate=true;
  }
  resize() {
    const w=this.width=window.innerWidth,h=this.height=window.innerHeight;
    this.portrait=matchMedia("(max-aspect-ratio: 10/11),(max-width:600px) and (min-height:500px)").matches;
    this.forest?.(this.portrait);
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
    this.waterClock.value=this.reduceMotion.matches?0:t;
    this.lanterns(t,this.portrait,battle);
    this.castles.forEach(c=>c.animate(t,battle,this.portrait,showcase));
    this.crossings.animate(t,battle,this.portrait);
    this.renderer.render(this.scene,this.camera);
  }
}
