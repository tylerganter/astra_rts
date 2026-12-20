// Run node tests/keep-picking.mjs. Compare the picker to a real WebGL
// silhouette, independently of the meshes or hit areas it chose to index.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";

const bundle=await build({write:false,bundle:true,target:"es2020",stdin:{
  resolveDir:process.cwd(),contents:`
    import * as T from "three";
    import {World} from "./src/world.js";
    import {Battle,BUFF,KEEP_RADIUS} from "./src/battle.js";
    const w=new World(document.querySelector("canvas"));
    // Paint solid geometry white, excluding the light rays and ground shadows.
    w.scene.background=new T.Color(0);
    w.scene.overrideMaterial=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
    w.scene.traverse(m=>{if(m.isMesh && !m.material.transparent) m.layers.enable(1)});
    w.camera.layers.set(1);
    Object.assign(window,{w,Battle,BUFF,KEEP_RADIUS});
  `
}});

function sample({side,rank,zoom}) {
  const {w,Battle,BUFF,KEEP_RADIUS}=window;
  const b=new Battle(side,0,true),keep=b.keeps[side],tier=Math.floor(rank);
  keep.hp=keep.max+=tier*BUFF.castle;
  if(rank>tier) b.research[side]={type:"castle",duration:1,remaining:1-(rank-tier)};
  w.resize();w.zoom=zoom;w.cx=keep.x;w.cameraUpdate();
  // Castle animation restores visibility only for the keep in sight.
  for(const o of w.scene.children) o.visible=false;
  w.render(.25,b);
  const {width,height,ppu}=w,[cx,cy]=w.screen(keep.x,0);
  const gl=w.renderer.getContext(),rgba=new Uint8Array(4*width*height);
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  const pixel=(x,y)=>rgba[4*(x+(height-1-y)*width)];
  // Leave the antialiased outline and a couple of pixels for finger taps.
  const pad=Math.ceil(ppu*.08+2.7);
  function clear(x,y) {
    for(let j=Math.max(y-pad,0);j<=Math.min(y+pad,height-1);j++)
      for(let i=Math.max(x-pad,0);i<=Math.min(x+pad,width-1);i++) if(pixel(i,j)) return false;
    return true;
  }
  const step=Math.max(1,Math.round(ppu/5)),counts={surface:0,footprint:0,ground:0};
  for(let j=Math.max(0,Math.floor(cy-12*ppu));j<Math.min(height,cy+7*ppu);j+=step) {
    for(let i=Math.max(0,Math.floor(cx-7*ppu));i<Math.min(width,cx+7*ppu);i+=step) {
      const x=i+.5,y=j+.5,p=w.at(x,y);
      const inside=Math.hypot(p.x-keep.x,p.z-keep.z)<=KEEP_RADIUS;
      const kind=pixel(i,j)>220?"surface":inside?"footprint":"ground";
      const ground=kind==="ground";
      if(ground && !clear(i,j)) continue;
      if(w.pickKeep(x,y,ground)!==(ground?null:keep)) throw Error(`Wrong ${kind} hit at ${x},${y}`);
      if(kind==="surface" && w.pickKeep(x,y,false,true)!==keep) throw Error(`Spell missed a wall at ${x},${y}`);
      if(kind==="footprint" && clear(i,j) && w.pickKeep(x,y,true,true)) throw Error(`Spell snapped through grass at ${x},${y}`);
      counts[kind]++;
    }
  }
  keep.hp=0;
  if(w.pickKeep(cx,cy,true)) throw Error("Ruined keep is selectable");
  keep.hp=keep.max;b.player=1-side;
  w.castles.animate(.3,b,w.portrait);
  if(w.pickKeep(cx,cy,true) || w.pickKeep(cx,cy-4*ppu)) throw Error("Hidden keep is selectable");
  return counts;
}

const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const page=await browser.newPage({deviceScaleFactor:1});
  await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;overflow:hidden}canvas{position:fixed;inset:0}</style>
    <nav style="height:7vh"></nav><canvas></canvas>
    <div id="cards" style="position:fixed;bottom:0;height:17vh"></div><div id="commandDeck" style="height:6vh"></div>`);
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const totals={surface:0,footprint:0,ground:0};
  for(const [width,height] of [[390,844],[844,390],[1439,832],[320,568]]) {
    await page.setViewportSize({width,height});
    for(const side of [0,1]) for(const rank of [0,1,1.54,2]) for(const zoom of [1,1.69]) {
      const label=`${width}×${height}, side ${side}, rank ${rank}, zoom ${zoom}`;
      const n=await page.evaluate(sample,{side,rank,zoom}).catch(e=>{throw Error(label+" "+e.message)});
      assert.ok(n.surface>100 && n.ground>100,"Empty mask or missing controls at "+label);
      for(const k of Object.keys(totals)) totals[k]+=n[k];
    }
  }
  assert.ok(totals.footprint>0);
  console.log("Castle silhouettes, footprints and open ground passed",totals);
} finally {await browser.close()}
