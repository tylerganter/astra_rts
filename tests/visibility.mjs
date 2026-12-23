// Exercise the actual game, including the WebGL model, hit region, fog and
// minimap. The only test hook controls frame timing, never game state.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {KEEP_X,STAGES,direction} from "../src/battle.js";
import {launchChrome} from "./peer-browser.mjs";

const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
const file=pathToFileURL(resolve(process.env.FILE || "index.html")).href;
async function run(mobile) {
  const viewport=mobile?{width:390,height:844}:{width:1366,height:768};
  const {width,height}=viewport;
  const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:"reduce"});
  p.setDefaultTimeout(8000);
  p.on("pageerror",e=>errors.push(e.stack));
  p.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text())});
  await p.addInitScript(italian=>{
    if(italian) localStorage.setItem("bloom-language","it");
    let pending=[],time=0;
    window.requestAnimationFrame=callback=>pending.push(callback);
    window.advanceFrames=n=>{
      for(let i=0;i<n;i++) {
        const current=pending;
        pending=[];
        time=(time||performance.now())+200;
        for(const callback of current) callback(time);
      }
    };
  },mobile);
  await p.goto(file);
  await startSolo(p);
  await p.locator("#sword,.loading-error").first().waitFor({timeout:20000});
  assert.deepEqual(errors,[]);
  await p.evaluate(()=>document.fonts.ready);
  const key=name=>p.keyboard.press(name);
  const action=mobile?"tap":"click";
  const order=(selector,shortcut)=>mobile?p.tap("#"+selector):key(shortcut);
  const advance=n=>p.evaluate(n=>window.advanceFrames(n),n);
  await advance(1);
  for(const faction of [0,1]) {
    const sign=direction(0),stage=(mobile?["Rocca di Thornsong","Sala di Roseglass"]:STAGES)[1-faction];
    await order("pause","Space");
    await p[action]("#new");
    await p.locator("#realms button").nth(faction)[action]();
    await p.locator("#level button").first()[action]();
    await p[action]("#start");
    const atlas=await p.locator("#mini").boundingBox();
    const zoom=()=>p.mouse.click(atlas.x+atlas.width*(.5+sign*KEEP_X/56),atlas.y+atlas.height/2);
    const {scale,center}=await p.evaluate(mobile=>{
      const top=document.querySelector("nav").getBoundingClientRect().bottom;
      const foot=document.querySelector("#cards").getBoundingClientRect().top;
      if(mobile) {
        const bottom=foot-document.querySelector("#commandDeck").offsetHeight-9;
        return {scale:Math.min(innerWidth/31,(bottom-top-18)/47.5),center:(top+bottom)/2+4};
      }
      const scale=Math.min(innerWidth/62,innerHeight/33);
      return {scale,center:Math.min(innerHeight*.461,foot-46-scale*10)};
    },mobile);
    async function check(phase,zoomed) {
      const seen=phase==="scouted",mag=zoomed?1.62:1;
      const cx=mobile?width/2:width/2+sign*(KEEP_X*mag-23*(mag-1))*scale;
      const cy=mobile?center-sign*KEEP_X*scale*.81:center;
      const stats=await p.evaluate(({cx,cy,s,keep,sign})=>{
        // Sample at render time before Chrome discards the WebGL buffer.
        window.advanceFrames(1);
        const field=document.querySelector("#field").getContext("2d");
        const map=document.querySelector("#mini").getContext("2d");
        const tile=document.createElement("canvas");
        tile.width=tile.height=128;
        const ctx=tile.getContext("2d");
        ctx.drawImage(document.querySelector("#world"),cx-s*3,cy-s*5,6*s,6*s,0,0,128,128);
        const pixels=ctx.getImageData(0,0,128,128).data;
        let bright=0,icon=0;
        for(let i=0;i<pixels.length;i+=4)
          if(pixels[i+1]>183 || pixels[i]>212) bright++;
        const mini=map.getImageData(204+sign*keep*408/56-19,116,38,38).data;
        for(let i=0;i<mini.length;i+=4)
          if(mini[i]===255 && mini[i+1]===240 && mini[i+2]===191) icon++;
        return {bright,icon,fog:field.getImageData(cx,cy,1,1).data[3]};
      },{cx,cy,s:scale*mag,keep:KEEP_X,sign});
      const label=[stage,phase,zoomed?"zoom":"overview",JSON.stringify(stats)].join(" ");
      assert.equal(stats.bright>800,seen,"castle model and lights "+label);
      if(!mobile) assert.equal(stats.icon>80,seen,"minimap icon "+label);
      assert.ok(seen ? stats.fog<76 : stats.fog>=122,"fog "+label);
      if(mobile) await p.touchscreen.tap(cx,cy-1.5*scale);
      else await p.mouse.click(cx,cy-2.5*scale*mag);
      const toast=await p.locator("#toast").textContent();
      if(seen) assert.ok(toast.includes(stage) && toast.includes(mobile?"PV":"HP"),label+" "+toast);
      else assert.match(toast,mobile?/Scegli una squadra/i:/Select a .*squad/i,label+" "+toast);
      if(!mobile) assert.equal(await p.locator("#field").evaluate(c=>c.style.cursor==="pointer"),seen,"cursor "+label);
    }
    await check("hidden",false);
    if(!mobile) {
      await zoom();
      await check("hidden",true);
    }
    // The fixed attack objective remains usable before the enemy is seen.
    await order("all","g");
    await order("attack","f");
    await order("clear","Escape");
    await advance(40);
    if(!mobile) {
      await check("scouted",true);
      await key("Escape");
    }
    await check("scouted",false);
    await order("all","g");
    if(mobile) await p.touchscreen.tap(width/2,center+sign*12*.81*scale);
    else await p.mouse.click(width/2-sign*12*scale,center,{button:"right"});
    await order("clear","Escape");
    await advance(20);
    await check("withdrawn",false);
    if(!mobile) {
      await zoom();
      await check("withdrawn",true);
      await key("Escape");
    }
    console.log(stage+" stayed hidden until scouted and disappeared after retreat "+(mobile?"on a phone.":"at both zoom levels."));
  }
  await p.close();
  assert.deepEqual(errors,[]);
}
try {
  await run(false);
  await run(true);
} finally {
  await browser.close();
}
