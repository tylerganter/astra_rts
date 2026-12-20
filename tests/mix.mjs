// Optional listening test. Run with node tests/mix.mjs, with FFmpeg on PATH.
// Levels are measured before normalization. Only the audition MP3 is boosted.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";
import {build} from "esbuild";

const seconds=26,sr=44100;
const output="test-output/mix.mp3";
const cues=[
  [.88,"select"],[1.29,"order"],[3.38,"spawn"],[3.92,"select"],[4.13,"order"],
  [5.14,"bow"],[5.42,"clash","clash"],[6.51,"clash"],[6.77,"bow"],[7.24,"trample","clash"],
  [7.91,"fall"],[8.22,"heal"],[8.43,"bow"],[8.66,"clash"],[9.28,"spawn"],
  [9.61,"select"],[9.91,"order","clash"],[10.17,"bow"],[10.71,"incoming"],
  [11.53,"meteor","fall","clash","bow"],[12.22,"impale"],[12.84,"hammer","clash"],
  [13.37,"bow"],[14.12,"capture"],[14.44,"order"],[15.18,"bow","clash"],
  [15.62,"alarm"],[16.39,"trample","fall"],[16.85,"bow"],[17.01,"clash"],
  [17.71,"spawn"],[18.03,"select"],[18.15,"order"],[18.68,"bow","clash"],
  [19.47,"lost"],[20.16,"clash"],[20.47,"bow"],[20.99,"impale","fall"],
  [21.42,"incoming"],[21.77,"alarm"],[22.24,"meteor","fall","bow"],
  [22.67,"clash"],[23.25,"heal"],[23.94,"bow"],[24.33,"clash"],[24.68,"capture"]
];
const js=await build({
  stdin:{contents:'import {Groove} from "./src/groove.js";import {Sound} from "./src/sound.js";Object.assign(window,{Groove,Sound})',resolveDir:process.cwd()},
  bundle:true,write:false,target:"es2020",format:"iife"
});

function ffmpeg(args,input) {
  const run=spawnSync("ffmpeg",["-hide_banner","-nostats","-y",...args],{input,encoding:"utf8"});
  if (run.error) throw run.error;
  assert.equal(run.status,0,run.stderr);
  return run.stderr;
}
const raw=["-f","f32le","-ar",String(sr),"-ac","2","-i","pipe:0"];
const target="loudnorm=I=-16:TP=-2:LRA=12";
function loudness(input) {
  const args=typeof input==="string"?["-i",input]:raw;
  const log=ffmpeg([...args,"-af",target+":print_format=json","-f","null","-"],typeof input==="string"?undefined:input);
  const report=JSON.parse(log.slice(log.lastIndexOf("{"),log.lastIndexOf("}")+1));
  return Object.fromEntries(Object.entries(report).map(([key,value])=>[key,Number(value)]));
}

async function render(page,schedule) {
  const stats=await page.evaluate(async({sr,seconds,schedule})=>{
    const context=new OfflineAudioContext(2,seconds*sr,sr);
    const groove=new window.Groove();
    groove.set(context,true);
    let time=0,voices=0,accepted=0;
    // Web Audio schedules the score in advance. Sound normally timestamps
    // cues at the current live playback position. Give it the same timeline
    // while keeping its real unlock, gain, cue throttling and synthesis paths.
    const clock=new Proxy(context,{
      get(ctx,key){
        if(key==="currentTime")return time;
        if(key==="state")return "running";
        const value=Reflect.get(ctx,key,ctx);
        if(key==="createBufferSource" || key==="createOscillator")return (...args)=>{voices++;return value.apply(ctx,args)};
        return typeof value==="function"?value.bind(ctx):value;
      }
    });
    const native=window.AudioContext,random=Math.random;
    let seed=562;
    try {
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      window.AudioContext=function(){return clock;};
      const fx=new window.Sound();
      fx.unlock();
      if(!fx.master || fx.ctx!==clock)throw Error("Effects did not initialize against the offline context");
      for(const [at,...kinds] of schedule) {
        time=at;
        for(const kind of kinds) {
          const before=voices,limited=at-fx.last[kind]<.085;
          fx.play(kind);
          if((voices===before)!==limited)throw Error("Unexpected cue output for "+kind+" at "+at);
          if(!limited) accepted++;
        }
      }
    } finally {
      Math.random=random;
      window.AudioContext=native;
    }
    const song=await context.startRendering();
    groove.set(context,false);
    const samples=window.samples=new Float32Array(song.length*2);
    let peak=0,energy=0,clipped=0;
    for(let channel=0;channel<2;channel++) {
      const data=song.getChannelData(channel);
      for(let i=0;i<song.length;i++) {
        const value=data[i];
        samples[2*i+channel]=value;
        peak=Math.max(peak,Math.abs(value));
        if(Math.abs(value)>=1)clipped++;
        energy+=value*value;
      }
    }
    return {samplePeak:peak,samplePeakDb:20*Math.log10(peak),rmsDb:10*Math.log10(energy/samples.length),clipped,accepted,voices};
  },{sr,seconds,schedule});
  const pcm=Buffer.alloc(sr*seconds*8);
  for(let i=0;i<pcm.length;i+=sr*8*4) {
    const encoded=await page.evaluate(([start,size])=>{
      const bytes=new Uint8Array(window.samples.buffer,start,size);
      let result="";
      for(let j=0;j<bytes.length;j+=16384)result+=String.fromCharCode(...bytes.subarray(j,j+16384));
      return btoa(result);
    },[i,Math.min(sr*8*4,pcm.length-i)]);
    Buffer.from(encoded,"base64").copy(pcm,i);
  }
  return {pcm,stats};
}
await mkdir("test-output",{recursive:true});
const browser=await launchChrome(["--mute-audio"]);
let score,battle;
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:js.outputFiles[0].text});
  score=await render(page,[]);
  battle=await render(page,cues);
} finally {await browser.close();}

const music=loudness(score.pcm),mix=loudness(battle.pcm);
const normalization=target+":measured_I="+mix.input_i+":measured_TP="+mix.input_tp+
  ":measured_LRA="+mix.input_lra+":measured_thresh="+mix.input_thresh+
  ":offset="+mix.target_offset+":linear=true";
ffmpeg([...raw,"-af",normalization+",afade=t=out:st="+(seconds-.35)+":d=0.35",
  "-ar",String(sr),"-c:a","libmp3lame","-b:a","224k",
  "-metadata","title=Bloom vs. Gloam — combat audition",output],battle.pcm);
const preview=loudness(output);
const levels=(analysis,stats)=>({lufs:analysis.input_i,truePeakDb:analysis.input_tp,rangeLU:analysis.input_lra,...stats});
const result={seconds,sr,music:levels(music,score.stats),combat:levels(mix,battle.stats),mp3:levels(preview)};
await writeFile("test-output/mix.json",JSON.stringify(result,null,2)+"\n");
console.table({music:result.music,combat:result.combat,mp3:result.mp3});
assert.ok(mix.input_i>music.input_i && battle.stats.accepted>40);
assert.ok(Number.isFinite(battle.stats.samplePeak) && battle.stats.clipped===0 && mix.input_tp<0,"Combat clips");
assert.ok(Math.abs(preview.input_i+16)<1.5 && preview.input_tp<0,"Check audition normalization");
console.log("Wrote "+output);
