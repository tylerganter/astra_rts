// Check every hero's canvas effects alone. HERO_PREVIEW=1 also writes a small
// 390px contact sheet, with two rows each for skills, ultimates, ranks and returns.
import {build} from "esbuild";
import {mkdir} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";

const {outputFiles}=await build({entryPoints:["src/hero-fx.js"],bundle:true,format:"iife",globalName:"effects",write:false});
const browser=await launchChrome([]);
try {
  const page=await browser.newPage({viewport:{width:390,height:944},hasTouch:true,isMobile:true});
  await page.setContent('<meta name="viewport" content="width=device-width"><style>body{margin:0;background:#3f2361}canvas{display:block}</style><canvas width="390" height="944"></canvas>');
  await page.addScriptTag({content:outputFiles[0].text});
  await page.evaluate(()=>{
    const preview=document.querySelector("canvas").getContext("2d");
    const canvas=document.createElement("canvas");
    canvas.width=195;canvas.height=118;
    const c=canvas.getContext("2d",{willReadFrequently:true});
    const w={width:195,height:118,ppu:11.5,sine:.81,reduceMotion:{matches:false},screen:()=>[97,72]};
    const names=["briar","vesper","marina","khepri"];
    const actions=["skill","ultimate","rank","revive"];
    for(const [row,action] of actions.entries()){
      w.screen=()=>[97,row<2?72:100];
      const images=new Set();
      for(const [side,name] of names.entries()){
        const event={kind:"hero",x:2,z:5,name,side,action,level:side+2,radius:4.8};
        const draw=f=>{
          c.clearRect(0,0,canvas.width,canvas.height);
          c.globalAlpha=.75;c.lineWidth=3;c.lineCap="square";c.fillStyle="#cc44cc";
          effects.heroEffect(c,w,event,f);
          if(!c.getTransform().isIdentity||c.lineWidth!==3||c.lineCap!=="square"||c.globalAlpha!==.75||c.fillStyle!=="#cc44cc")
            throw Error(name+" "+action+" changed subsequent canvas drawing");
        };
        const pixels=f=>{draw(f);return canvas.toDataURL()};
        c.clearRect(0,0,195,118);
        const empty=canvas.toDataURL();
        const sample=pixels(.48);
        if(sample===empty || images.has(sample) || pixels(1)!==empty)throw Error(name+" "+action+" missing, repeated or persistent");
        images.add(sample);
        if(pixels(.23)===pixels(.68))throw Error(name+" "+action+" did not animate");
        w.reduceMotion.matches=true;
        if(pixels(.23)!==pixels(.68))throw Error(name+" "+action+" moved with reduced motion");
        w.reduceMotion.matches=false;
        for(const ppu of [5,13,32,66]){
          w.ppu=ppu;
          for(const f of [0,.001,.16,.37,.6,.94,.999,1])draw(f);
        }
        w.ppu=11.5;
        draw(.48);
        preview.drawImage(canvas,(side%2)*195,(row*2+Math.floor(side/2))*118);
      }
    }
  });
  if(process.env.HERO_PREVIEW==="1"){
    await mkdir("test-output/heroes",{recursive:true});
    await page.screenshot({path:"test-output/heroes/effects-390.png"});
  }
  console.log("All four heroes passed skill, ultimate, rank and revival effects at four zooms, including reduced motion.");
} finally {await browser.close()}
