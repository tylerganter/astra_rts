// Render the twelve *playable* constructions with the actual battlefield camera.
// Hold the projected world scale fixed so the footprint changes are visible.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {mkdir} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";

const bundle=await build({bundle:true,write:false,target:"es2020",format:"iife",stdin:{
  contents:`
  import * as T from "three";
  import {stage} from "./src/stages.js";
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene();
  scene.background=new T.Color(0x2d184b);
  const w=13.2,h=14.3,s=.735,c=Math.sqrt(1-s*s);
  const camera=new T.OrthographicCamera(-w*1.5,w*1.5,h*2,h*-2,.05,132);
  camera.position.set(0,70*s,70*c);
  camera.lookAt(0,0,0);
  renderer.setSize(1200,Math.round(1200*4*h/(3*w)));
  document.body.style.margin=0;
  document.body.appendChild(renderer.domElement);
  const cells=[];
  for(let side=0;side<=3;side++) for(let rank=0;rank<=2;rank++) {
    const root=new T.Group();
    root.rotation.y=side%2?-.257:.257;
    root.position.set((rank-1)*w,0,((side-1.5)*h+3.03)/s);
    scene.add(root);
    const draw=stage(root,side);
    draw(1.16,rank,false);
    cells.push({root,draw,side,rank});
  }
  renderer.render(scene,camera);
  window.compare=()=>{
    const out=[];
    for(const {root,draw,rank} of cells) {
      const count=()=>{let n=0;root.traverseVisible(m=>{if(m.isMesh)n+=m.geometry.getAttribute("position").count});return n};
      const done=count();
      draw(1,0,false);const start=count();
      draw(1,0,false,.4);const walls=count();
      draw(1,0,false,.6);const firstEngine=count();
      draw(1,0,false,.92);const body=count();
      draw(1,1,false,.54);root.updateMatrixWorld(true);
      const tip=()=>{let top=0;const box=new T.Box3();
        root.traverseVisible(m=>{if(m.isMesh && !m.material.transparent) {
          m.geometry.computeBoundingBox();
          const b=box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
          top=Math.max(top,b.max.y);
        }});return top};
      const low=tip();
      draw(1,1,false,.85);root.updateMatrixWorld(true);const lifting=tip();
      draw(1,2,false);root.updateMatrixWorld(true);const high=tip();
      const left=draw.muzzle(-1).clone(),right=draw.muzzle(1).clone();
      const separation=left.distanceTo(right);
      draw(1,rank,false);out.push({done,start,body,walls,firstEngine,low,lifting,high,separation});
    }
    renderer.render(scene,camera);
    return out;
  };`,
  loader:"js",resolveDir:process.cwd() }});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  await mkdir("test-output",{recursive:true});
  const p=await browser.newPage({viewport:{width:1200,height:890},reducedMotion:"no-preference"});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.addScriptTag({content:bundle.outputFiles[0].text});
  const cells=await p.evaluate(()=>window.compare());
  await p.locator("canvas").screenshot({path:"test-output/castles.png"});
  assert.deepEqual(errors,[]);
  for(const i of [0,3,6,9]) {
    assert.equal(cells[i].done,cells[i].start);
    assert.ok(cells[i].done<cells[i+1].done && cells[i+1].done<cells[i+2].done);
    const {start,body,walls,firstEngine,low,lifting,high,separation}=cells[i];
    assert.ok(start<walls && walls<firstEngine && firstEngine<body);
    assert.equal(body,cells[i+1].done);
    assert.ok(separation>6 && separation<9);
    assert.ok(high>low+2 && low<lifting && lifting<high,"The lookout should rise in stages, "+JSON.stringify(cells[i]));
  }
  console.log("All four castles add a new structure at each level. Saved test-output/castles.png");
} finally {await browser.close()}
