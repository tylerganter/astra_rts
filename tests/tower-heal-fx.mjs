// Isolate the visible-marker layer. Clock time and a public healing
// flag are enough to render, even for a remote commander.
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";

const {outputFiles}=await build({entryPoints:["src/tower-heal-fx.js"],bundle:true,write:false,
  format:"iife",globalName:"healing"});
const browser=await launchChrome([]);
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=320;canvas.height=175;
    const c=canvas.getContext("2d"),empty=canvas.toDataURL();
    const w={width:320,ppu:14,screen:()=>[160,56],reduceMotion:{matches:false}};
    const s={side:0,x:0,z:0,built:true};
    const b={time:0,player:0,towers:[s],siteInSight:()=>true};
    const u={side:0,id:1,x:-4,z:.5},v={...u,id:2,x:4};
    const left={x:79,y:101,u},right={x:240,y:101,u:v};
    const draw=healing.towerHealEffects();
    function render(t,marks=[left]){
      c.clearRect(0,0,320,175);
      c.lineWidth=7;c.globalAlpha=.8;c.fillStyle="#345678";
      b.time=t;draw(c,w,b,marks);
      if(c.lineWidth!==7||c.globalAlpha!==.8||c.fillStyle!=="#345678"||!c.getTransform().isIdentity)
        throw Error("Recovery icons leaked their drawing state");
      return canvas.toDataURL();
    }
    const tower=()=>c.getImageData(125,0,70,75).data.some(n=>n);
    if(render(0)!==empty)throw Error("Idle squads show first aid");
    u.recovering=true;
    const first=render(.4);
    if(!tower()||first===empty||render(.4)!==first)throw Error("First pulse missing or unstable");
    if(render(.88)===first)throw Error("Stationary pulse");
    v.recovering=true;
    render(1.7,[left,right]);
    if(tower())throw Error("Arrival of another squad repeated tower pulse");
    u.recovering=v.recovering=false;
    if(render(2,[left,right])!==empty)throw Error("Aid outlived recovery");
    u.recovering=true;
    if(render(3,[])!==empty)throw Error("Hidden unit disclosed a source");
    b.siteInSight=()=>false;
    if(render(3.1)===empty||tower())throw Error("Source under fog");
    w.reduceMotion.matches=true;
    if(render(3.2)!==render(4.8))throw Error("Rising icons with reduced motion");
    b.siteInSight=()=>true;
    s.contested=true;render(5);
    if(tower())throw Error("Contested tower pulse");
    s.contested=false;s.built=false;render(5.1);
    if(tower())throw Error("Unbuilt tower pulse");
    s.built=true;s.side=1;render(5.2);
    if(tower())throw Error("Rival tower pulse");
    s.side=0;u.x=7;render(5.3);
    if(tower())throw Error("Out-of-range tower pulse");
  });
  console.log("Watchtower healing signals passed timing, fog, control, and reduced motion checks.");
} finally {await browser.close()}
