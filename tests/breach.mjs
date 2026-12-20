import {launchChrome} from "./peer-browser.mjs";
import {build} from "esbuild";

// Use a real site loss and the same effect queue as the game, without
// drawing the field underneath. A hidden collapse must leave zero pixels.
const {outputFiles}=await build({bundle:true,write:false,format:"iife",globalName:"fixture",
  stdin:{resolveDir:process.cwd(),contents:
    'export {Battle} from "./src/battle.js";export {Overlay} from "./src/overlay.js"'}});
const browser=await launchChrome([]);
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  await page.evaluate(()=>{
    const {Battle,Overlay}=fixture;
    const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
    const w={ppu:25,cosine:.67,sine:.735,screen:()=>[150,96],reduceMotion:{matches:false}};
    const overlay=Object.assign(Object.create(Overlay.prototype),{c,w,fx:[]});
    const empty=canvas.toDataURL();
    for(const kind of ["tower","checkpoint","grove"]) {
      const b=new Battle(0,1,true),site=b.towers.find(s=>!!s.grove===(kind==="grove"));
      b.units.length=0;
      const scout=b.spawn(0,"sword",site.x+1,site.z);
      const built=kind==="tower";
      Object.assign(site,{side:1,hp:1,built});
      b.hurt(site,2,true,true,0);
      const lost=b.events.find(e=>e.kind==="lost");
      if(lost?.built!==built)throw Error(kind+" loss type");
      const paint=f=>{
        c.clearRect(0,0,300,150);c.lineWidth=3;
        overlay.effects(f,b);
        if(!c.getTransform().isIdentity||c.lineWidth!==3)throw Error("Canvas state leak");
        return canvas.toDataURL();
      };
      overlay.push(lost,0);
      if(paint(.1)===empty || paint(.1)===paint(.34) || paint(1)!==empty)
        throw Error(kind+" motion or expiry");
      w.reduceMotion.matches=true;
      overlay.push(lost,0);
      if(paint(.07)!==paint(.11))throw Error(kind+" moved under reduced motion");
      w.reduceMotion.matches=false;
      b.units=[];
      if(paint(.18)!==empty||overlay.fx.length)throw Error(kind+" visible after scout retreat");
      b.units=[scout];
      if(paint(.21)!==empty)throw Error(kind+" replayed on rediscovery");
    }
  });
  console.log("Tower, checkpoint and grove breaches passed motion, expiry, fog and reduced motion.");
} finally {await browser.close()}
