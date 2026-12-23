// Render the real upgrade clock at accelerated speed. Set PAIR=tidal for Tide and Canta.
import {startSolo} from "./start-solo.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {UPGRADES} from "../src/battle.js";
import {build} from "esbuild";
import {readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {once} from "node:events";
import {spawn} from "node:child_process";
const src=await readFile("src/main.js","utf8");
const source=src.replace("new Game();","window.renderGame=new Game();window.Battle=Battle;");
const bundle=await build({bundle:true,minify:true,format:"iife",write:false,target:"es2020",
  define:{__DUELS__:"true",__STATIC__:"false"},stdin:{resolveDir:resolve("src"),contents:source}});
const html=(await readFile("index.html","utf8")).replace(/<script>[\s\S]*?<\/script>/,()=>"<script>"+bundle.outputFiles[0].text+"</script>");
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const fps=24,output=process.env.OUTPUT || "test-output/keep-growth";
try {
  const page=await browser.newPage({viewport:{width:1200,height:700}});
  page.on("pageerror",e=>console.error(e.message));
  await page.evaluate(()=>window.requestAnimationFrame=()=>{});
  await page.setContent(html);
  if(process.env.PAIR==="tidal") await page.evaluate(()=>{
    document.querySelector('#realms [data-faction="2"]').click();
    const opponent=document.querySelector("#rival");
    opponent.value="3";
    opponent.dispatchEvent(new Event("change"));
  });
  await startSolo(page);
  await page.evaluate(([first,second])=>{
    const {w,b}=window.renderGame;
    b.units=[]; window.renderGame.troops(b,0,0,new Set(),false);
    b.gold.fill(5000);
    const side=570, height=600;
    const board=document.createElement("canvas");board.width=2*side;board.height=height;
    const texture=board.getContext("2d",{alpha:false});
    w.renderer.setSize(side,height,false);w.renderer.setPixelRatio(1);
    w.width=side;w.height=height;w.portrait=false;
    w.sine=.735;w.cosine=Math.sqrt(1-w.sine*w.sine);
    w.centerY=height*.684;
    w.scale=side/15.2;
    const cam=w.camera;
    const setFrame=(x)=>{
      cam.position.set(x,91*w.sine,w.cosine*91);cam.lookAt(x,0,0);
      Object.assign(cam,{left:-side*.5/w.scale,right:side*.5/w.scale,top:w.centerY/w.scale,bottom:(w.centerY-height)/w.scale});
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
    };
    for(const t of b.keeps) b.upgrade(t.side,"castle");
    let last=0;
    window.renderKeeps=(t)=>{
      const now=first*Math.min(1,Math.max(0,(t-1)/2.2))+second*Math.min(1,Math.max(0,(t-4.4)/3.2));
      for(const k of b.keeps) {
        b.advanceResearch(k.side,now-last);
        if(!b.research[k.side] && b.upgrades[k.side].castle===1) b.upgrade(k.side,"castle");
        setFrame(k.x+(k.side?-.04:.07));
        // Record from each owner's point of view. Scouting a rival never
        // reveals its in-progress construction or research timer.
        b.player=k.side;
        w.render(t,b);
        texture.drawImage(w.renderer.domElement,k.side*side,0);
      }
      last=now;
      texture.fillStyle="#2e1842";texture.fillRect(side-2,0,4,height);
      return board.toDataURL("image/jpeg",.945).split(",")[1];
    }
  },UPGRADES.castle.times);
  const ffmpeg=spawn("ffmpeg",["-loglevel","error","-y","-f","image2pipe","-framerate",fps+"","-i","-","-an","-vcodec","libx264","-pix_fmt","yuv420p","-crf","17","-movflags","+faststart",output+".mp4"],{stdio:["pipe","inherit","inherit"]});
  const done=once(ffmpeg,"close");
  try {
    for(let i=0;i<fps*9;i++) {
      const pic=Buffer.from(await page.evaluate(t=>renderKeeps(t),i/fps),"base64");
      if(i%fps===0) await writeFile(output+"-"+i/fps+".jpg",pic);
      if(!ffmpeg.stdin.write(pic)) await once(ffmpeg.stdin,"drain");
    }
  } finally {ffmpeg.stdin.end()}
  if((await done)[0]) throw Error("ffmpeg failed");
} finally {await browser.close()}
