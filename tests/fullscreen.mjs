// Drive real clicks in an isolated Firefox profile. A synthetic DOM click
// doesn't grant the user activation required by requestFullscreen().
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {pathToFileURL} from "node:url";
import WebSocket from "ws";

const firefox=process.env.FIREFOX_BIN || (process.platform==="darwin"?"/Applications/Firefox.app/Contents/MacOS/firefox":"firefox");
const profile=await mkdtemp(join(tmpdir(),"grove-fullscreen-"));
let child,ws,timer;

async function run() {
  await writeFile(join(profile,"user.js"),[
    'user_pref("browser.aboutwelcome.enabled",false);',
    'user_pref("browser.shell.checkDefaultBrowser",false);',
    'user_pref("browser.startup.homepage_override.mstone","ignore");',
    'user_pref("full-screen-api.transition-duration.enter","0 0");',
    'user_pref("full-screen-api.transition-duration.leave","0 0");'
  ].join("\n"));
  child=spawn(firefox,["-no-remote","-profile",profile,"--headless","--remote-debugging-port=0","about:blank"],{stdio:["ignore","pipe","pipe"]});
  const endpoint=await new Promise((resolve,reject)=>{
    const listen=data=>{
      const match=/WebDriver BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/.exec(data);
      if(match) resolve(match[1]);
    };
    child.stdout.on("data",listen);
    child.stderr.on("data",listen);
    child.once("error",reject);
    child.once("exit",()=>reject(Error("Firefox exited before starting WebDriver")));
  });
  ws=new WebSocket(endpoint+"/session");
  await once(ws,"open");
  let id=0;
  async function send(method,params={}) {
    ws.send(JSON.stringify({id:++id,method,params}));
    while(true) {
      const [data]=await once(ws,"message");
      const reply=JSON.parse(data);
      if(reply.id!==id) continue;
      if(reply.error) throw Error(method+": "+reply.message);
      return reply.result;
    }
  }
  await send("session.new",{capabilities:{}});
  // A new tab focuses the page instead of the first-run location bar.
  const {context}=await send("browsingContext.create",{type:"tab",background:false});
  const url=pathToFileURL("blog/assets/bloom-vs-gloam.html").href;
  await send("browsingContext.navigate",{context,url,wait:"complete"});
  await send("browsingContext.activate",{context});
  async function read(expression) {
    const r=await send("script.evaluate",{target:{context},expression:"JSON.stringify("+expression+")",awaitPromise:true});
    if(r.type!=="success") throw Error(r.exceptionDetails.text);
    return JSON.parse(r.result.value);
  }
  async function waitFor(condition) {
    for(let i=0;i<100;i++) {
      if(await read("!!("+condition+")")) return;
      await delay(50);
    }
    throw Error("Firefox timed out waiting for "+condition);
  }
  async function click(selector) {
    const [x,y,hit]=await read('(()=>{const el=document.querySelector('+JSON.stringify(selector)+
      '),r=el.getBoundingClientRect(),x=Math.floor(r.x+r.width/2),y=Math.floor(r.y+r.height/2);return [x,y,el.contains(document.elementFromPoint(x,y))]})()');
    assert.ok(hit,selector+" must remain clickable above the battlefield");
    await send("input.performActions",{context,actions:[{type:"pointer",id:"mouse",actions:[
      {type:"pointerMove",x,y,duration:0},{type:"pointerDown",button:0},{type:"pointerUp",button:0}
    ]}]});
  }
  await waitFor('document.hasFocus() && document.querySelector("#fullscreen")');
  await click("#realms [data-faction='2']");
  await click("#mapChoices [data-map='1']");
  await click("#fullscreen");
  await waitFor('document.fullscreenElement===document.documentElement && document.querySelector("#fullscreen .contract")');
  assert.equal(await read('document.querySelector("#realms .chosen").dataset.faction'),"2");
  assert.equal(await read('document.querySelector("#mapChoices .chosen").dataset.map'),"1");
  await click("#start");
  // WebDriver's Backspace and forward Delete key values. Press each twice
  // to check the no-selection case never falls through to pause or exit.
  for (const value of ["\uE003","\uE017"]) {
    await click("#all");
    await waitFor('!document.querySelector("#orders").hidden');
    for(let i=0;i<2;i++) {
      await send("input.performActions",{context,actions:[{type:"key",id:"keyboard",actions:[
        {type:"keyDown",value},{type:"keyUp",value}
      ]}]});
      await waitFor('document.querySelector("#orders").hidden');
      assert.ok(await read('document.fullscreenElement===document.documentElement && !document.querySelector("#menu").open'));
    }
  }
  console.log("Backspace and Delete cleared squads without exiting Firefox fullscreen.");
  await click("#pause");
  await click("[data-lang=it]");
  assert.equal(await read('document.querySelector("#fullscreen").innerText'),"Schermo intero");
  await click("#fullscreen");
  await waitFor('!document.fullscreenElement && document.querySelector("#fullscreen[aria-pressed=false]")');
  await click("#new");
  await click("#fullscreen");
  await waitFor('document.fullscreenElement===document.documentElement');
  await click("#back");
  assert.equal(await read('document.querySelector("#fullscreen").getAttribute("aria-pressed")'),"true");
  await send("script.evaluate",{target:{context},expression:"document.exitFullscreen()",awaitPromise:true});
  await waitFor('document.querySelector("#fullscreen[aria-pressed=false]")');
  await click("#resume");
  assert.equal(await read('document.querySelector("#menu").open'),false);
  console.log("Firefox fullscreen passed in setup, play, Italian settings and New battle, including external exit.");
}

try {
  await Promise.race([run(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error("Firefox timed out")),40000))]);
} finally {
  clearTimeout(timer);
  ws?.close();
  if(child?.pid && child.exitCode===null && child.signalCode===null) {
    const exited=once(child,"exit");
    child.kill();
    await exited;
  }
  await rm(profile,{recursive:true,force:true});
}
