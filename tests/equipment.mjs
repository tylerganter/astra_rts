// Regenerate the transparent forge atlas after changing a model.
// Run from the project root with `node tests/equipment.mjs`.
import {mkdir,writeFile} from "node:fs/promises";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";

const bundle=await build({
  stdin:{contents:`
    import * as T from "three";
    import {Battle} from "./src/battle.js";
    import {troops} from "./src/troops.js";
    import {stage} from "./src/stages.js";
    import {makeArchitectural} from "./src/ink.js";
    window.models={T,Battle,troops,stage,makeArchitectural};
  `,loader:"js",resolveDir:process.cwd()},
  bundle:true,write:false,target:"es2020",format:"iife"
});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const page=await browser.newPage({reducedMotion:"no-preference"});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const {atlas,preview}=await page.evaluate(async()=>{
    const {T,Battle,troops,stage,makeArchitectural}=window.models;
    const cell=160,pad=6,source=cell*6;
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(source,source,false);
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,120);
    const soldiers=new T.Scene(),pose=troops(soldiers);
    const keeps=[0,1,2,3].map(faction=>{
      const scene=new T.Scene(),root=new T.Group();
      scene.add(root);root.rotation.y=faction%2?-.257:.257;
      const sky=new T.HemisphereLight(0xb7c8ff,0xd5baf2,1.82);
      const key=new T.DirectionalLight(0xf7e6ff,3.2);
      key.position.set(-42,50,-27);
      scene.add(sky,key,key.target);
      return {scene,pose:stage(root,faction),light:makeArchitectural(root,faction)};
    });
    function canvas(width,height=width) {
      const surface=document.createElement("canvas");
      surface.width=width;surface.height=height;
      return surface.getContext("2d",{willReadFrequently:true});
    }
    const width=8*cell,height=4*cell,sheet=canvas(width,height),sample=canvas(source);
    sheet.imageSmoothingQuality="high";
    // Frame each posed model by its visible pixels, not the bounding box of
    // the combined mesh, which includes all unequipped gear and hidden tiers.
    function bounds() {
      sample.clearRect(0,0,source,source);
      sample.drawImage(renderer.domElement,0,0);
      const pixels=sample.getImageData(0,0,source,source).data;
      let l=source,r=0,t=source,b=0;
      for(let y=0;y<source;y++) for(let x=0;x<source;x++) {
        if(pixels[4*(x+y*source)+3]<8) continue;
        l=Math.min(l,x);r=Math.max(r,x+1);
        t=Math.min(t,y);b=Math.max(b,y+1);
      }
      if(l>=r || t>=b) throw Error("Missing model in the equipment atlas");
      if(!l || !t || r===source || b===source) throw Error("Model clipped before framing");
      return {l,t,width:r-l,height:b-t};
    }
    function render(scene,row,col) {
      const castle=row===3,span=castle?9.5:4.3,focus=castle?3.2:.9;
      const sine=[.587,.586,.612,.735][row];
      camera.left=camera.bottom=-span;camera.right=camera.top=span;
      camera.position.set(0,focus+40*sine,40*Math.sqrt(1-sine*sine));
      camera.lookAt(0,focus,0);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      const {l,t,width,height}=bounds();
      const ratio=(cell-2*pad)/Math.max(width,height);
      const w=Math.round(width*ratio),h=Math.round(height*ratio);
      const x=cell*col+Math.floor((cell-w)/2),y=cell*row+Math.floor((cell-h)/2);
      sheet.drawImage(sample.canvas,l,t,width,height,x,y,w,h);
    }
    // Rows are Melee, Arrows, Armor and Castle. Columns are the two ranks
    // for each faction in order, Bloom, Gloam, Tide, Canta.
    for(let col=0;col<8;col++) {
      const faction=col>>1,side=faction%2,level=col%2+1;
      for(const [row,branch] of ["weapon","arrow","armor"].entries()) {
        // Mirror rivals wear alternate colors. Each portrait should show
        // the faction's regular palette, including the right-handed poses.
        const b=new Battle(side,1,false,{factions:side?[0,faction]:[faction,1]});
        b.units.length=0;
        b.upgrades[side][branch]=level;
        const u=b.spawn(side,["sword","bow","pike"][row],0,0);
        u.hp=1; // Show one member, still using the game's actual formation pose.
        // Keep the cut of the bow limbs and both quiver flights in profile.
        u.id=4+row;u.angle=(side?-1:1)*[1.153,1.365,.127][row];
        pose(b,2.25,.1,new Set());
        // Ground rings and shadows belong to the map, not the transparent icon.
        for(const mesh of soldiers.children) {
          if(!mesh.instanceColor) mesh.visible=false;
          // The one-member crop should show the armor at full strength.
          mesh.geometry.attributes.fury?.setX(0,0);
        }
        render(soldiers,row,col);
      }
      const keep=keeps[faction];
      keep.pose(1.44,level,false);
      keep.light(level,false,0,0,1.44);
      // Suppress additive stage lights intended for the dark map background.
      keep.scene.traverse(o=>{if(o.isSprite || o.material?.blending===T.AdditiveBlending) o.visible=false});
      render(keep.scene,3,col);
    }
    renderer.dispose();
    const atlas=sheet.canvas.toDataURL("image/webp",.925);
    if(!atlas.startsWith("data:image/webp;")) throw Error("WebP encoder unavailable");
    const image=new Image();image.src=atlas;await image.decode();
    sheet.clearRect(0,0,width,height);
    sheet.drawImage(image,0,0);
    const alpha=sheet.getImageData(0,0,width,height).data;
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const dx=x%cell,dy=y%cell;
      if(Math.min(dx,dy,cell-1-dx,cell-1-dy)<pad && alpha[4*(x+y*width)+3]!==0)
        throw Error("Icon crossed the transparent padding");
    }
    sheet.fillStyle="#32194e";sheet.fillRect(0,0,width,height);sheet.drawImage(image,0,0);
    return {atlas,preview:sheet.canvas.toDataURL()};
  });
  await mkdir("test-output",{recursive:true});
  const data=url=>Buffer.from(url.slice(url.indexOf(",")+1),"base64");
  await writeFile("assets/equipment.webp",data(atlas));
  await writeFile("test-output/equipment-preview.png",data(preview));
  console.log("Saved 32 equipment portraits in assets/equipment.webp ("+data(atlas).length+" bytes)");
} finally {
  await browser.close();
}
