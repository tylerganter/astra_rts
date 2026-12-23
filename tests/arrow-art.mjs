// Run independently of the build with node tests/arrow-art.mjs.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {REALMS} from "../src/battle.js";
import {creature,equip} from "../src/creatures.js";
import {launchChrome} from "./peer-browser.mjs";

// The nocked arrow points down local +Z. Read only the equipped triangles,
// since each joint also stores all the other ranks in its vertex buffer.
for(const faction of REALMS.keys()) for(const side of [0,1]) {
  const {weapon}=creature(side,"bow",faction);
  const {position}=weapon.attributes;
  const heads=[0,1,2].map(rank=>{
    equip(weapon,rank);
    let tip=0,radius=0;
    for(const i of weapon.index.array.subarray(0,weapon.drawRange.count)) {
      const z=position.getZ(i);
      if(z<.5) continue;
      tip=Math.max(tip,z);
      radius=Math.max(radius,Math.abs(position.getX(i)));
    }
    return {tip,radius};
  });
  assert.ok(heads[0].tip>.5 && heads[0].radius>0);
  for(const head of heads.slice(1)) assert.deepEqual(head,heads[0],REALMS[faction]+" arrow proportions");
}

// Measure the painted salvo at the top of its arc in both orientations.
// Exclude translucent glow and allow a few pixels for sparks and drips.
const {outputFiles}=await build({entryPoints:["src/missiles.js"],globalName:"shots",
  bundle:true,write:false,format:"iife",target:"es2020"});
const browser=await launchChrome();
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  const samples=await page.evaluate(()=>{
    const c=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
    c.canvas.width=c.canvas.height=160;
    const rows=[];
    for(const portrait of [false,true]) for(const ppu of [12,22,39]) {
      const w={ppu,portrait,cosine:.68,screen:x=>portrait?[80,80-x*ppu]:[80+x*ppu,80]};
      const shot={kind:"arrows",from:{x:-4,z:0},to:{type:"sword",x:4,z:0},start:0};
      const sizes=[0,1,2].map(arrow=>{
        c.clearRect(0,0,160,160);
        shots.projectile(c,w,{...shot,arrow},.5,.25);
        const pixels=c.getImageData(0,0,160,160).data;
        let left=160,right=0,top=160,bottom=0;
        for(let i=0;i<pixels.length;i+=4) {
          if(pixels[i+3]<128) continue;
          const x=i/4%160,y=Math.floor(i/640);
          left=Math.min(left,x);right=Math.max(right,x);
          top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        return [right-left+1,bottom-top+1];
      });
      rows.push({portrait,ppu,sizes});
    }
    return rows;
  });
  for(const {portrait,ppu,sizes} of samples) {
    const [base,...upgraded]=sizes;
    for(const size of upgraded) for(const axis of [0,1]) {
      assert.ok(base[axis]>0 && size[axis]>0);
      assert.ok(Math.abs(size[axis]-base[axis])<=Math.ceil(ppu*.16),
        JSON.stringify({portrait,ppu,base,size}));
    }
  }
  console.log("Arrow proportions and volley bounds passed across four factions, both cameras and three scales.");
} finally {await browser.close()}
