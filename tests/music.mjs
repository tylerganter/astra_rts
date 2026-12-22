import {startSolo} from "./start-solo.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mkdirSync,writeFileSync} from 'node:fs';

async function verifyControls(browser,asset,width,height) {
  const html=await readFile(asset,"utf8"),errors=[];
  const url="https://music.test/"+asset;
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(9000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>route.request().url()===url
    ? route.fulfill({contentType:"text/html",body:html})
    : route.abort());
  // Observe the actual built page. Its first direct output is the effects
  // gain. The running score has a separate, detachable output and one timer.
  await page.addInitScript(()=>{
    const timers=new Set(),outputs=new Map(),contexts=[];
    let concurrent=0;
    const begin=window.setInterval.bind(window),end=window.clearInterval.bind(window);
    window.setInterval=(...args)=>{
      const id=begin(...args);
      timers.add(id);
      concurrent=Math.max(concurrent,timers.size);
      return id;
    };
    window.clearInterval=id=>{timers.delete(id);end(id)};
    window.AudioContext=class extends AudioContext {
      constructor(...args) {super(...args);contexts.push(this)}
    };
    const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect;
    AudioNode.prototype.connect=function(destination,...args) {
      const result=connect.call(this,destination,...args);
      if (this instanceof GainNode && destination===this.context.destination) {
        const meter=this.context.createAnalyser();
        meter.fftSize=4096;
        connect.call(this,meter);
        outputs.set(this,meter);
      }
      return result;
    };
    AudioNode.prototype.disconnect=function(...args) {
      if(!args.length) outputs.delete(this);
      return disconnect.apply(this,args);
    };
    const samples=new Float32Array(4096);
    window.audioState=()=>{
      const [master,music]=outputs.keys();
      let peak=0;
      if (music) {
        outputs.get(music).getFloatTimeDomainData(samples);
        for (const sample of samples) peak=Math.max(peak,Math.abs(sample));
      }
      return {timers:timers.size,concurrent,contexts:contexts.length,outputs:outputs.size,
        master:master?.gain.value,peak,playing:localStorage.getItem("bloom-groove")};
    };
  });
  const tap=id=>page.tap("#"+id);
  const mute=async()=>{
    await tap("pause");
    await tap("toggle");
    await tap("resume");
  };
  const state=()=>page.evaluate(()=>window.audioState());
  async function check(on,muted=false) {
    const n=Number(on);
    await page.waitForFunction(n=>{
      const status=window.audioState();
      return status.timers===n && status.outputs===1+n && (!n || status.peak>.001);
    },n);
    const stats=await state();
    assert.equal(stats.contexts,1,"all cues and the score share one context");
    assert.ok(stats.concurrent<=1,"only one music scheduler may run");
    assert.ok(Math.abs(stats.master-(muted?0:.36))<1e-5);
  }
  const button=async(id,pressed)=>{
    assert.equal(await page.getAttribute("#"+id,"aria-pressed"),String(pressed));
  };
  try {
    await page.goto(url);
    await page.waitForSelector("#soloSetup #start");
    assert.equal(await page.locator("nav button:not(.time)").count(),1);
    assert.equal((await state()).contexts,0,"no audio on first load");
    assert.equal((await state()).timers,0);
    await startSolo(page);
    await tap("pause");
    await button("music",false);
    await check(false);
    await tap("music");
    await button("music",true);
    await check(false);
    await tap("resume");
    await check(true);
    await mute();
    await check(false,true);
    assert.equal((await state()).playing,"yes","mute preserves music preference");
    await tap("pause");
    await button("toggle",false);
    await button("music",false);
    assert.equal(await page.getAttribute("#music","title"),"Music muted");
    await tap("toggle");
    await button("toggle",true);
    await check(false);
    await tap("resume");
    await check(true);
    await tap("pause");
    await button("music",true);
    await tap("music");
    await button("music",false);
    await tap("resume");
    await check(false);
    await mute();
    await check(false,true);
    await tap("pause");
    await tap("music");
    await button("toggle",true);
    await button("music",true);
    await tap("resume");
    await check(true);
    await tap("all");
    await tap("hold");
    await page.waitForFunction(()=>document.querySelector("#clock").textContent!=="00:00");
    for(let i=0;i<5;i++) {
      await tap("pause");
      await check(false);
      await button("music",true);
      await tap("resume");
      await check(true);
    }
    await tap("upgrades");
    await check(false);
    await tap("forgeBack");
    await check(true);
    await page.reload();
    await page.waitForSelector("#soloSetup #start");
    assert.equal((await state()).contexts,0,"restoring opt-in still waits for a gesture");
    await startSolo(page);
    await tap("all");
    await check(true);
    await tap("pause");
    await button("music",true);
    await tap("music");
    await button("music",false);
    await tap("resume");
    await check(false);
    assert.equal((await state()).playing,"no");
    await tap("pause");
    await button("music",false);
    await tap("resume");
    assert.deepEqual(errors,[]);
    console.log(asset,width+"×"+height,"passed opt-in, mute, pause, resume, upgrades, saved preference, output level and timer checks");
  } catch(e) {
    console.error(asset,e.message,await state().catch(()=>null),errors);
    throw e;
  } finally {await page.close()}
}
async function verifyScore(browser) {
  mkdirSync("test-output",{recursive:true});
  const js=await build({stdin:{contents:`import {Groove} from "./src/groove.js";window.Groove=Groove;`,resolveDir:process.cwd(),loader:"js"},bundle:true,write:false,target:"es2020",format:"iife"});
  const p=await browser.newPage();
  p.on("console",e=>console.log(e.type(),e.text()));
  p.on('pageerror',e=>console.log(e.stack));
  await p.setContent('<button id="go">Audio</button>');
  await p.addScriptTag({content:js.outputFiles[0].text});
  const seconds=119,sr=44100,count=seconds*sr;
  const total=await p.evaluate(async([n,sr])=>{
    const g=new window.Groove(),c=new OfflineAudioContext(2,n,sr);
    g.set(undefined,false);
    g.set(c,true);
    const band=g.band;
    g.set(c,true);
    if(g.band!==band) throw Error("duplicated band");
    window.song=await c.startRendering();
    let peak=0,energy=0;
    for(let j=0;j<2;j++) {
      const row=song.getChannelData(j);
      for(let i=0;i<n;i++) {
        peak=Math.max(peak,Math.abs(row[i]));
        energy+=row[i]*row[i];
      }
    }
    g.set(c,false);g.set(c,false);
    return {peak,db:20*Math.log10(peak),rms:10*Math.log10(energy/(2*n))};
  },[count,sr]);
  console.log(total);
  if(!Number.isFinite(total.peak)||total.peak>.35||total.peak<.05) throw Error("Check the music mix");
  const wav=Buffer.alloc(44+4*count);
  wav.write("RIFF",0);wav.writeUInt32LE(36+4*count,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(4*count,40);
  for(let i=0;i<count;i+=sr*8) {
    const encoded=await p.evaluate(([i,n])=>{
      const l=window.song.getChannelData(0),r=window.song.getChannelData(1);
      const a=new Int16Array(n*2);for(let j=0;j<n;j++) {a[j*2]=l[i+j]*32767;a[j*2+1]=r[i+j]*32767;}
      const b=new Uint8Array(a.buffer);let s="";
      for(let k=0;k<b.length;k+=16384) s+=String.fromCharCode(...b.subarray(k,k+16384));
      return btoa(s);
    },[i,Math.min(sr*8,count-i)]);
    Buffer.from(encoded,'base64').copy(wav,44+4*i);
  }
  writeFileSync("test-output/groove.wav",wav);
  await p.evaluate(()=>{
    window.running=new Set();const begin=window.setInterval.bind(window),end=window.clearInterval.bind(window);
    window.setInterval=(...args)=>{let id=begin(...args);running.add(id);return id};window.clearInterval=(id)=>{running.delete(id);return end(id)};
    document.querySelector("button").onclick=()=>{window.c=new AudioContext();window.g=new window.Groove();g.set(c,true);c.resume()};
  });
  await p.click('button');
  console.log(await p.evaluate(async()=>{
    const count=n=>{if(window.running.size!==n)throw Error("Expected "+n+" timers, found "+running.size)};
    const wait=(n=100)=>new Promise(r=>setTimeout(r,n));
    await wait();
    count(1);
    let band=g.band;for(let i=0;i<1000;i++) g.set(c,true);count(1);
    g.set(c,false);count(0);await wait(190);
    if(band.voices.size) throw Error("initial voices remain "+band.voices.size);
    g.set(c,true);count(1);await c.suspend();await wait();count(0);await c.resume();await wait();count(1);
    for(let i=0;i<30;i++){g.set(c,false);g.set(c,true);}
    count(1);await wait();g.set(c,false);count(0);
    g.set(c,true);await c.close();await wait();count(0);g.set(null,false);
    return "Toggle, duplicate calls, suspension, resume and closure checks passed";
  }));
  await p.close();
}

const browser=await launchChrome(['--mute-audio','--enable-unsafe-swiftshader']);
try {
  if (!process.argv.includes("--controls")) await verifyScore(browser);
  await verifyControls(browser,"index.html",390,844);
  await verifyControls(browser,"blog/assets/bloom-vs-gloam.html",844,390);
} finally {await browser.close()}
