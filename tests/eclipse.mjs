// Build first, then run node tests/eclipse.mjs. Only the in-memory bundle
// exposes the renderer and duel authority. No public signaling is contacted.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {gameFixture} from "./game-fixture.mjs";
import {DRAW,ECLIPSE} from "../src/battle.js";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture({duels:true});
const folder=process.env.SCREENSHOTS||"test-output/eclipse",url="https://eclipse.invalid/play";
await mkdir(folder,{recursive:true});
const issues=[],layout=[],browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const text=async(p,s)=>(await p.textContent(s)).trim();
const wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{polling:25,timeout:10000});
async function load(context,lang,link=url) {
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror",err=>issues.push(err.stack||err.message));
  page.on("console",m=>{if(m.type()==="error") issues.push(m.text())});
  await page.route("**/*",r=>r.request().url()===url?r.fulfill({contentType:"text/html",body:html}):r.abort());
  // The host only needs the local PeerJS OPEN acknowledgement to display its
  // invite. The two tabs transfer real projected states via BroadcastChannel.
  await page.routeWebSocket("**/*",socket=>{
    socket.onMessage(data=>{
      if(JSON.parse(data).type!=="HEARTBEAT") issues.push("Unexpected external signaling");
    });
    socket.send(JSON.stringify({type:"OPEN"}));
  });
  await page.addInitScript(value=>{
    localStorage.setItem("bloom-language",value);
    // The test drives Game.frame directly so screenshots never race the clock.
    window.requestAnimationFrame=()=>0;
  },lang);
  await page.addInitScript("window.triggerDraw="+draw.toString());
  await page.goto(link);
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.getAttribute("html","lang"),lang);
  assert.deepEqual(issues,[]);
  return page;
}
async function press(p,selector) {
  const [x,y,touch]=await p.locator(selector).evaluate(el=>{
    el.scrollIntoView({block:"nearest",inline:"nearest"});
    const {left,top,width,height}=el.getBoundingClientRect();
    const x=left+width/2,y=top+height/2;
    if(!width || !height || !el.contains(document.elementFromPoint(x,y))) throw Error("Covered control "+el.outerHTML.slice(0,90));
    return [x,y,navigator.maxTouchPoints>0];
  });
  if(touch) await p.touchscreen.tap(x,y);
  else await p.mouse.click(x,y);
}
async function inspect(page,tag,selectors) {
  const errors=await page.evaluate(selectors=>{
    const errors=[],boxes=[];
    const m=document.querySelector("#menu");
    if(m.open && m.scrollWidth>m.clientWidth+1) errors.push("horizontal dialog overflow");
    for(const s of selectors) {
      const el=document.querySelector(s);
      let r=el?.getBoundingClientRect();
      if(!r?.width||!r.height) {errors.push(s+" is hidden");continue}
      // A heading occupies a full row but its centered text can share the
      // row with Back. Measure the glyphs instead of the empty margins.
      if(el.matches("h2")) {
        const range=document.createRange();
        range.selectNodeContents(el);
        r=range.getBoundingClientRect();
      }
      if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5) errors.push(s+" outside viewport");
      if(el.matches("#settings,#again,#leave")) {
        const dialog=m.getBoundingClientRect();
        if(r.bottom>dialog.bottom || r.height<40) errors.push(s+" clipped or too short");
      }
      // The upgrade button's intentional diamond badge overhangs its edge.
      if(s!=="#upgrades" && el.scrollWidth>el.clientWidth+2) errors.push(s+" text overflow");
      for(const [other,o] of boxes) {
        const dx=Math.min(r.right,o.right)-Math.max(r.left,o.left);
        const dy=Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top);
        if(dx>1 && dy>1) errors.push(s+" overlaps "+other+" by "+Math.ceil(dx)+"×"+Math.ceil(dy));
      }
      boxes.push([s,r]);
    }
    return errors;
  },selectors);
  for(const error of errors) layout.push(tag+" "+error);
  await page.screenshot({path:resolve(folder,tag+".png")});
}
const hud=["#resources",".time","#pause","#upgrades","#toast"];
const draw=(b,loss)=>{
  // A real simultaneous loss on the next simulation tick. Do not assign
  // winner, open the dialog, or call the rematch handler directly.
  for(const k of b.keeps) b.hurt(k,k.hp-loss);
  for(const u of b.units) {u.hp=.1;u.acid=1}
};
async function finish(p,it,duel,tag) {
  await p.evaluate(()=>{
    for(let i=0;i<8;i++) game.frame(game.last+200);
  });
  assert.equal(await p.evaluate(()=>game.b.winner),DRAW);
  assert.equal(await text(p,"#menu h2"),it?"Pareggio":"Draw");
  assert.equal(await text(p,"#menu p"),it?"I due castelli sono caduti insieme.":"Both castles fell together.");
  assert.equal(await text(p,"#again"),duel?(it?"Rivincita":"Rematch"):(it?"Gioca ancora":"Play again"));
  assert.match(await text(p,"#menu .dim"),it?/1 squadra nemica sconfitta$/:/1 enemy squad defeated$/);
  await inspect(p,tag+"-draw",["#menu h2","#menu p","#menu .dim","#again",duel?"#leave":"#settings"]);
}
async function solo(p,it,width,height) {
  const tag=width+"-"+(it?"it":"en");
  await p.setViewportSize({width,height});
  await wait(p,w=>game.w.width===w,width);
  await p.evaluate(side=>{
    const b=new game.b.constructor(side,2);
    game.reset(b);
    b.started=true;b.nextThink=Infinity;
    while(b.time<164.94) b.step(1/30);
    game.updateUI();
    game.frame(game.last);
  },+it);
  assert.equal(await text(p,"#clock"),"02:44");
  assert.ok(!await p.isVisible(".time.soon,.time.night,#toast.show"));
  await p.evaluate(()=>game.frame(game.last+125));
  assert.equal(await text(p,"#clock"),"02:45");
  assert.ok(await p.isVisible(".time.soon"));
  assert.match(await text(p,"#toast.show"),it?/Eclissi tra 15s.*castello/:/Eclipse in 15s.*castle/);
  await inspect(p,tag+"-warning",hud);
  await p.evaluate(()=>{
    const b=game.b;
    while(b.time<179.80) b.step(1/30);
    b.hurt(b.keeps[b.player],120);
    game.frame(game.last+125);
  });
  assert.equal(await text(p,"#clock"),"02:59");
  assert.ok(await p.isVisible(".time.soon"));
  await p.evaluate(()=>game.frame(game.last+125));
  assert.equal(await text(p,"#clock"),"03:00");
  assert.ok(await p.isVisible(".time.night"));
  assert.equal(await p.isVisible(".time .hourglass"),false);
  if(width>=320) assert.ok(await p.isVisible(".time .eclipse"));
  const damage=ECLIPSE.loss+(it?" PV":" HP");
  assert.ok((await text(p,"#toast.show")).includes(damage));
  await inspect(p,tag+"-eclipse",hud);
  assert.ok(await p.isVisible("button.time"));
  if(width>=1000) {
    await p.focus("button.time");
    await p.keyboard.press("Enter");
  } else await press(p,"button.time");
  const help=await text(p,"#toast.show");
  assert.equal(help,await p.getAttribute(".time","data-tip"));
  assert.equal(help,await p.getAttribute(".time","aria-description"));
  assert.ok(help.includes(damage) && help.includes("3:00"));
  assert.match(help,it?/castello danneggiato/:/damaged castle/);
  await inspect(p,tag+"-tip",hud);
  await press(p,"#pause");
  await press(p,"#help");
  const guide=await text(p,"#menu");
  assert.ok(guide.includes("3:00") && guide.includes(damage));
  assert.match(guide,it?/castelli intatti.*pareggio/:/Undamaged castles.*draw/);
  await inspect(p,tag+"-guide",["#menu h2","#back"]);
  await press(p,"#back");
  await press(p,"#resume");
  const loss=await p.evaluate(()=>{
    const b=game.b,k=b.keeps[b.player],prev=k.hp;
    const u=b.spawn(b.player,"bow",0,0);
    u.hp=.1;u.acid=1;
    game.frame(game.last+125);
    return prev-k.hp;
  });
  assert.equal(loss,ECLIPSE.loss);
  await p.screenshot({path:resolve(folder,tag+"-loss.png")});
  await p.evaluate(amount=>window.triggerDraw(game.b,amount),ECLIPSE.loss);
  await finish(p,it,false,tag);
  await press(p,"#settings");
  assert.equal(await text(p,"#resume"),it?"Risultati":"Results");
  await press(p,"#resume");
  assert.equal(await text(p,"#menu h2"),it?"Pareggio":"Draw");
  await press(p,"#again");
  assert.deepEqual(await p.evaluate(()=>[game.b.player,game.b.difficulty,game.b.started,game.b.winner,game.menu.open]),[+it,2,false,null,false]);
  assert.equal(await text(p,"#clock"),"00:00");
  assert.ok(!await p.isVisible(".time.soon,.time.night,#toast.show"));
  await press(p,"#bow");
  await p.evaluate(()=>game.frame(game.last+150));
  assert.ok(await p.isVisible("#bow.training"));
  console.log(tag+" warning, Eclipse, help, casualty, draw and replay passed");
}
async function duel() {
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  const host=await load(context,"en");
  await press(host,"#pause");
  await press(host,"#friend");
  await press(host,"#lobbyGo");
  const join=await host.inputValue("#inviteURL");
  assert.ok(join.startsWith(url+"#join="));
  const guest=await load(context,"it",join);
  await guest.setViewportSize({width:844,height:390});
  await press(guest,"#lobbyGo");
  const both=fn=>Promise.all([host,guest].map(fn));
  await both(p=>wait(p,()=>game.session && game.b.started && !game.menu.open));
  await host.evaluate(({start,loss})=>{
    authority.time=start;
    window.triggerDraw(authority,loss);
  },ECLIPSE);
  await both(p=>wait(p,()=>game.b.winner!==null));
  await both((p,i)=>finish(p,!!i,true,i?"duel-it":"duel-en"));
  await press(host,"#again");
  assert.equal(await text(host,"#lobby h2"),"Rematch");
  await wait(guest,()=>document.getElementById("again").textContent==="Accetta la rivincita");
  await press(guest,"#again");
  await both(p=>wait(p,()=>!game.menu.open && game.b.winner===null && game.session?.countdown>0));
  await both(p=>wait(p,()=>game.b.started && game.b.time>0));
  for(const p of [host,guest]) {
    await p.evaluate(()=>game.frame(game.last+150));
    assert.equal(await text(p,"#squadCount"),"1");
    assert.ok(!await p.isVisible(".time.night,#duel"));
  }
  await context.close();
  console.log("Both players saw a draw and voted into a fresh duel in their own language");
}
try {
  for(const mobile of [true,false]) for(const lang of ["en","it"]) {
    const context=await browser.newContext({hasTouch:mobile,isMobile:mobile,reducedMotion:"reduce"});
    const page=await load(context,lang);
    for(const [w,h] of mobile?[[320,568],[568,320],[290,454],[523,296],[480,320]]:[[1280,800]]) await solo(page,lang==="it",w,h);
    await context.close();
  }
  await duel();
  assert.deepEqual(issues,[]);
  assert.deepEqual(layout,[]);
} finally {await browser.close()}
