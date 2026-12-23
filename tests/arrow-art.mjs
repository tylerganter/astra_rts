// Run independently of the build with node tests/arrow-art.mjs.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {Color} from "three";
import {REALMS} from "../src/battle.js";
import {creature,equip} from "../src/creatures.js";
import {launchChrome} from "./peer-browser.mjs";

// The nocked arrow points down local +Z. Read only the equipped triangles,
// since each joint also stores all the other ranks in its vertex buffer.
const tips=[];
for(const faction of REALMS.keys()) for(const side of [0,1]) {
  // The second seat wears a different team color in a mirror match.
  const {weapon}=creature(side,"bow",faction,(faction+side)%REALMS.length);
  const {position,color}=weapon.attributes;
  const colors=[];
  const heads=[0,1,2].map(rank=>{
    equip(weapon,rank);
    let tip=0,radius=0,point;
    for(const i of weapon.index.array.subarray(0,weapon.drawRange.count)) {
      const z=position.getZ(i);
      assert.ok(Math.abs(position.getY(i))<.89 && Math.abs(position.getX(i))<.11 && z>-.47,
        REALMS[faction]+" bow stays within its original silhouette");
      if(z<.5) continue;
      if(z>tip) {tip=z;point=i;}
      radius=Math.max(radius,Math.abs(position.getX(i)));
    }
    if(rank) colors.push(new Color().fromBufferAttribute(color,point).getHex());
    return {tip,radius};
  });
  assert.ok(heads[0].tip>.5 && heads[0].tip<.89 && heads[0].radius>0 && heads[0].radius<.085);
  for(const head of heads.slice(1)) assert.deepEqual(head,heads[0],REALMS[faction]+" arrow proportions");
  if(!side) tips.push(colors);
  else assert.deepEqual(colors,tips[faction],REALMS[faction]+" keeps its own upgrades in a mirror match");
}
assert.equal(new Set(tips.flat()).size,2*REALMS.length,"each bow tier has a distinctive arrowhead");

// Measure the painted salvo at the top of its arc in both orientations.
// Exclude translucent glow and allow a few pixels for sparks and drips.
const {outputFiles}=await build({entryPoints:["src/missiles.js"],globalName:"shots",
  bundle:true,write:false,format:"iife",target:"es2020"});
const browser=await launchChrome();
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  const samples=await page.evaluate(tips=>{
    const c=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
    c.canvas.width=c.canvas.height=160;
    const rows=[];
    for(const faction of tips.keys()) for(const portrait of [false,true]) for(const ppu of [12,22,39]) {
      const w={ppu,portrait,cosine:.68,screen:x=>portrait?[80,80-x*ppu]:[80+x*ppu,80]};
      const shot={kind:"arrows",side:0,from:{x:-4,z:0},to:{type:"sword",x:4,z:0},start:0};
      const sizes=[0,1,2].map(arrow=>{
        c.clearRect(0,0,160,160);
        shots.projectile(c,w,{...shot,arrow},.5,.25,faction);
        const pixels=c.getImageData(0,0,160,160).data;
        let left=160,right=0,top=160,bottom=0,match=false;
        for(let i=0;i<pixels.length;i+=4) {
          if(pixels[i+3]<128) continue;
          if(arrow && (pixels[i]<<16 | pixels[i+1]<<8 | pixels[i+2])===tips[faction][arrow-1]) match=true;
          const x=i/4%160,y=Math.floor(i/640);
          left=Math.min(left,x);right=Math.max(right,x);
          top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        if(arrow && ppu===39 && !match) throw Error("Missing held arrow color in flight for faction "+faction+", rank "+arrow);
        return [right-left+1,bottom-top+1];
      });
      rows.push({faction,portrait,ppu,sizes});
      if(faction===2) {
        for(const effect of ["arc","impact"]) {
          c.clearRect(0,0,160,160);
          if(effect==="arc") shots.projectile(c,w,{...shot,kind:"arc"},.5,.25,faction);
          else shots.impact(c,w,{source:"arc",x:1,z:0,side:0},80,80,.35,2,faction);
          if(!c.getImageData(0,0,160,160).data.some((v,i)=>i%4===3 && v>127))
            throw Error("Invisible Tide "+effect);
        }
      }
    }
    return rows;
  },tips);
  for(const {faction,portrait,ppu,sizes} of samples) {
    const [base,...upgraded]=sizes;
    for(const size of upgraded) for(const axis of [0,1]) {
      assert.ok(base[axis]>0 && size[axis]>0);
      assert.ok(Math.abs(size[axis]-base[axis])<=Math.ceil(ppu*.16),
        JSON.stringify({faction:REALMS[faction],portrait,ppu,base,size}));
    }
  }
  console.log("Arrow proportions, faction colors, volley bounds and Tide arcs passed in both cameras at three scales.");
} finally {await browser.close()}
