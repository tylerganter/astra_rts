// Exercise the bundled static lobby in a disposable Firefox profile. The
// temporary profile has WebRTC disabled, just like a restrictive VPN extension.
// This tests the availability check without changing a real browser setting.
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {once} from "node:events";
import {mkdir,mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import assert from "node:assert/strict";
import {build} from "esbuild";
const work=await mkdtemp(join(tmpdir(),"grove-firefox-"));
const app=process.env.FIREFOX_BIN || (process.platform==="darwin"?"/Applications/Firefox.app/Contents/MacOS/firefox":"firefox");
const web=await readFile("blog/assets/bloom-vs-gloam.html","utf8");
const css=web.match(/<style>([\s\S]*?)<\/style>/)[1];
const built=await build({
  stdin:{contents:`
    import {Battle} from "./src/battle.js";
    import {battleSetup} from "./src/menus.js";
    import {getLanguage,setLanguage} from "./src/i18n.js";
    const m=document.getElementById("menu");
    // Load the actual welcome screen and lobby without needing WebGL in
    // headless Firefox. A room error should leave the solo draft intact.
    const game={
      b:new Battle(),menu:m,w:{portrait:true},opening:{map:0,faction:0,opponent:1,difficulty:1},
      reset(b,session,opening){this.b=b;this.session=session;this.opening=opening;m.close()}
    };
    const cases=[];
    let attempts=0,chosen,restored=false;
    function enter() {
      attempts=0;
      battleSetup(game);
      for (const [name,value] of [["map",1],["faction",3]])
        m.querySelector("button[data-"+name+"='"+value+"']").click();
      m.querySelector("#setupFriend").click();
      m.querySelector("button[data-seat='1']").click();
      chosen=["map","faction","seat"].map(name=>m.querySelector("button[data-"+name+"][aria-pressed=true]").innerText);
      m.querySelector("#lobbyGo").click();
    }
    new MutationObserver(()=>{
      const alert=m.querySelector('[role="alert"]');
      if(!alert || cases.length===2) return;
      if(++attempts===1) return m.querySelector("#lobbyGo").click();
      cases.push({
        lang:getLanguage(),title:m.querySelector("h2").textContent,chosen,
        message:alert.textContent,attempts,back:m.querySelector("#lobbyExit")?.textContent,
        retry:m.querySelector("#lobbyGo")?.textContent
      });
      if(cases.length===1) {
        m.querySelector("#lobbyExit").click();
        restored=m.open && !game.lobby && !!m.querySelector("#setupFriend") &&
          !!m.querySelector("#soloSetup [data-map='1'][aria-pressed=true]") &&
          !!m.querySelector("#soloSetup [data-faction='3'][aria-pressed=true]");
        setLanguage("it");
        return enter();
      }
      fetch("/report",{method:"POST",body:JSON.stringify({
        secure:isSecureContext,webrtc:typeof RTCPeerConnection,cases,restored
      })});
    }).observe(m,{subtree:true,childList:true});
    if(typeof RTCPeerConnection==="undefined") enter();
    else fetch("/report",{method:"POST",body:"{}"});
  `,resolveDir:process.cwd()},
  define:{__STATIC__:"true",__DUELS__:"true"},format:"iife",write:false,bundle:true,minify:true
});
let done;
const result=new Promise(yes=>done=yes);
const server=createServer((req,res)=>{
  if(req.url==="/report") {
    let text="";
    req.on("data",chunk=>text+=chunk);
    req.on("end",()=>{res.end("ok");done(JSON.parse(text))});
    return;
  }
  if(req.url!=="/"){res.writeHead(404);res.end();return}
  res.setHeader("Content-Type","text/html; charset=UTF-8");
  res.end('<!doctype html><meta charset="utf-8"><title>QR test</title><style>'+css+'</style><body class="opening"><div id="tip" hidden></div><dialog id="menu"></dialog><script>'+built.outputFiles[0].text+'</script>');
});
let timer,child;
try {
  await writeFile(join(work,"user.js"),'user_pref("media.peerconnection.enabled", false);\nuser_pref("browser.shell.checkDefaultBrowser", false);\n');
  await mkdir("test-output",{recursive:true});
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  child=spawn(app,["-no-remote","-profile",work,"--headless","--window-size","980,660","--screenshot",resolve("test-output/firefox-lobby.png"),"http://127.0.0.1:"+server.address().port+"/"],{stdio:["ignore","ignore","inherit"]});
  const exited=once(child,"exit");
  const timeout=new Promise((_,reject)=>timer=setTimeout(()=>reject(Error("Firefox check timed out")),24000));
  const [report,[code]]=await Promise.race([Promise.all([result,exited]),timeout]);
  console.log(report);
  assert.equal(code,0);
  assert.equal(report.secure,true);
  assert.equal(report.webrtc,"undefined");
  assert.equal(report.restored,true);
  assert.deepEqual(report.cases.map(c=>c.lang),["en","it"]);
  for (const c of report.cases) {
    assert.equal(c.attempts,2);
    assert.match(c.message,/vpn/i);
    assert.match(c.message,/webrtc/i);
    assert.match(c.message,/privacy/i);
  }
  const [en,it]=report.cases;
  assert.deepEqual(en.chosen,["Split Falls","Cinder","Right"]);
  assert.deepEqual(it.chosen,["Cascate gemelle","Cinder","Destra"]);
  assert.deepEqual([en.title,en.retry,en.back],["Room unavailable","Try again","Back"]);
  assert.deepEqual([it.title,it.retry,it.back],["Stanza non disponibile","Riprova","Indietro"]);
  assert.match(it.message,/non è disponibile/);
} finally {
  clearTimeout(timer);
  server.closeAllConnections();server.close();
  if(child?.exitCode===null)child.kill();
  // Only the blank test profile created above.
  await rm(work,{force:true,recursive:true,maxRetries:3});
}
