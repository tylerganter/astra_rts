// Render fixed animation frames from the self-contained game. Useful for
// checking the cadence of the eddies independently of the host GPU's speed.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {launchChrome} from "./peer-browser.mjs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const dir="test-output";
await mkdir(dir,{recursive:true});
const errors=[];
const file=pathToFileURL(resolve(process.env.FILE || "index.html")).href;
const fps=24;
async function page(reduced=false){
  const p=await b.newPage({viewport:{width:1024,height:770},reducedMotion:reduced?"reduce":"no-preference"});
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error") errors.push(m.text().slice(0,640))});
  await p.addInitScript(fps=>{
    let q=[],t;
    window.requestAnimationFrame=fn=>q.push(fn);
    const canvas=document.createElement("canvas");
    canvas.width=656;canvas.height=528;
    const c=canvas.getContext("2d",{willReadFrequently:true});
    let last;
    window.renderFrame=(shot)=>{
      t=(t??performance.now())+1000/fps;
      const callbacks=q;q=[];
      for(const f of callbacks) f(t);
      c.drawImage(document.getElementById("world"),184,90,656,528,0,0,656,528);
      // Sample the central 80×60 patch away from foliage and bridge lights.
      const pixels=c.getImageData(294,245,80,60).data;
      let delta=0;
      if(last) for(let i=1;i<pixels.length;i+=4) delta+=Math.abs(pixels[i]-last[i]);
      delta/=pixels.length/4;
      last=pixels;
      c.drawImage(document.getElementById("field"),184,90,656,528,0,0,656,528);
      return {delta,image:shot?canvas.toDataURL("image/jpeg",.955).split(",")[1]:""};
    };
  },fps);
  await p.goto(file);
  await startSolo(p);
  await p.evaluate(()=>document.fonts.ready);
  await p.evaluate(()=>{document.getElementById("field").dispatchEvent(new WheelEvent("wheel",{clientX:512,clientY:255,deltaY:-750}))});
  return p;
}

try {
  const motion=process.env.RECORD==="1";
  const p=await page();
  const enc=motion?spawn("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","image2pipe","-framerate",String(fps),"-i","-","-vcodec","libx264","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",dir+"/river.mp4"],{stdio:["pipe","inherit","inherit"]}):null;
  const exit=enc?once(enc,"close"):null;
  const changes=[];
  try {
    for(let i=0;i<(motion?fps*11:fps*2);i++) {
      const {delta,image}=await p.evaluate(shot=>renderFrame(shot),motion || i%fps===0);
      if(i) changes.push(delta);
      if(image) {
        const frame=Buffer.from(image,"base64");
        if(enc && !enc.stdin.write(frame)) await once(enc.stdin,"drain");
        if(i%fps===0) await writeFile(dir+"/pool-"+i/fps+".jpg",frame);
      }
    }
  } finally {enc?.stdin.end()}
  if(exit) assert.equal((await exit)[0],0);
  await p.close();
  const r=await page(true);
  const reduced=await r.evaluate(()=>{renderFrame(false);return Array.from({length:10},()=>renderFrame(false).delta)});
  assert.deepEqual(errors,[]);
  const average=changes.reduce((sum,n)=>sum+n,0)/changes.length;
  console.log({average,peak:Math.max(...changes),reducedPeak:Math.max(...reduced)});
  assert.ok(average>.14,"Water must change visibly");
  assert.ok(Math.max(...changes)<14,"Sudden change in river graphics");
  assert.ok(Math.max(...reduced)<.08,"Water still moves with reduced motion on");
} finally {
  if(errors.length) console.error(errors.slice(0,3));
  await b.close();
}
