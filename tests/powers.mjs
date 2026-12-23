// Build first, then run node tests/powers.mjs. Only the in-memory bundle
// exposes the renderer and duel authority. No public signaling is contacted.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {gameFixture} from "./game-fixture.mjs";
import {BASE_INCOME,DRAW,MAGIC,POWER_TIERS,SIEGE_BONUS,powerChoices,REALMS} from "../src/battle.js";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture({duels:true});
const folder=process.env.SCREENSHOTS||"test-output/powers",url="https://powers.invalid/play";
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
  if(link===url) await startSolo(page);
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
const hud=["#resources",".time","#pause","#upgrades","#powers"];
const draw=(b,loss)=>{
  // A real simultaneous loss on the next simulation tick. Do not assign
  // winner, open the dialog, or call the rematch handler directly.
  for(const k of b.keeps) {
    b.hurt(k,k.hp-loss);
    b.shots.push({kind:"arrows",to:k,side:1-k.side,from:{x:0,z:0},damage:loss,start:b.time,end:b.time+1/30});
  }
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
    b.time=179.9;
    b.hurt(b.keeps[side],10);
    game.damaged=true;
    game.updateUI();
    game.frame(game.last);
  },+it);
  assert.equal(await text(p,"#clock"),"02:59");
  assert.equal(await text(p,"#income"),"+"+BASE_INCOME+"/s");
  await p.evaluate(()=>game.frame(game.last+175));
  assert.equal(await text(p,"#clock"),"03:00");
  assert.equal(await p.locator("#spells button").count(),0);
  assert.ok(!await p.isVisible("#toast.show"));
  await press(p,".time");
  assert.match(await text(p,"#toast.show"),it?/6 oro.*1,5 oro/:/6 gold.*1\.5 gold/);
  await inspect(p,tag+"-tip",hud);
  await press(p,"#pause");
  await press(p,"#help");
  const guide=await text(p,"#menu");
  assert.ok(guide.includes(SIEGE_BONUS+"%") && guide.includes(POWER_TIERS.join(" / ")));
  assert.match(guide,it?/sei siti sono neutrali.*boschi d’oro sono nascosti/:/six sites start neutral.*groves are hidden/);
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
  assert.equal(loss,0);
  await p.screenshot({path:resolve(folder,tag+"-loss.png")});
  await p.evaluate(()=>{
    game.b.kills=[0,0];
    window.triggerDraw(game.b,30);
  });
  await finish(p,it,false,tag);
  await press(p,"#settings");
  assert.equal(await text(p,"#resume"),it?"Risultati":"Results");
  await press(p,"#resume");
  assert.equal(await text(p,"#menu h2"),it?"Pareggio":"Draw");
  await press(p,"#again");
  assert.deepEqual(await p.evaluate(()=>[game.b.player,game.b.difficulty,game.b.started,game.b.winner,game.menu.open]),[+it,2,false,null,false]);
  assert.equal(await text(p,"#clock"),"00:00");
  assert.ok(!await p.isVisible("#toast.show"));
  assert.equal(await p.locator("#setupBattle").count(),0);
  assert.ok(await p.isVisible("#powers") && !await p.isVisible("#orders"));
  await press(p,"#all");
  assert.ok(await p.isVisible("#powers") && await p.isVisible("#orders"));
  assert.equal(await text(p,"#goldCount"),"0");
  await press(p,"#hold");
  await press(p,"#clear");
  await p.evaluate(()=>{
    for(let tick=0;tick<30*17;tick++) game.b.step(1/30);
    game.updateUI();
  });
  await press(p,"#bow");
  await p.evaluate(()=>game.frame(game.last+150));
  assert.ok(await p.isVisible("#bow.training"));
  console.log(tag+" economy, guide, casualty, siege draw and replay passed");
}
async function effects(page,side,mobile,faction) {
  const w=mobile?390:1366, h=mobile?844:768;
  const tag=w+"-"+(side?"it":"en")+"-"+faction;
  await page.setViewportSize({width:w,height:h});
  await wait(page,width=>game.w.width===width,w);
  await page.emulateMedia({reducedMotion:"no-preference"});
  const earn=points=>page.evaluate(points=>{
    game.b.earn(game.b.player,points);
    game.updateUI();
  },points);
  // Exercise the shared spells once per language. Tide's Watch Jelly has
  // its own targeting and destruction checks in watch-jelly.mjs.
  for (let path=0;path<(faction===side?2:1);path++) {
    await page.evaluate(({side,faction})=>{
      const b=new game.b.constructor(side,1,true,{factions:[faction,faction]});
      game.reset(b);
      b.started=true;
      game.frame(game.last+150);
    },{side,faction});
    // Bank all points for the shared spells. Check each faction spell
    // one point short and again at its exact unlock threshold.
    if(path) await earn(POWER_TIERS.at(-1));
    for (const [tier,options] of powerChoices(faction).entries()) {
      const id=options[path],threshold=POWER_TIERS[tier];
      if(!path) {
        await earn(threshold-(POWER_TIERS[tier-1]??0)-1);
        assert.equal(await text(page,"#powerPoints"),(threshold-1)+"/"+threshold);
        assert.ok(!await page.isVisible("#powers.ready"));
      }
      if(mobile) await press(page,"#powers");
      else await page.keyboard.press("p");
      if(!path) {
        assert.equal(await page.locator("[data-learn]:disabled").count(),2);
        await earn(1);
        assert.equal(await text(page,"#combatPoints"),String(threshold));
      }
      assert.ok(await page.locator('[data-learn="'+id+'"]').isEnabled());
      await press(page,'[data-learn="'+id+'"]');
      assert.equal(await page.locator("#spells button").count(),tier+1);
      const hotkey="QETY"[tier];
      assert.equal(await page.getAttribute("#"+id,"aria-keyshortcuts"),hotkey);
      assert.equal(await page.textContent("#"+id+" kbd"),hotkey);
      if(mobile) await press(page,"#"+id);
      else await page.keyboard.press(hotkey.toLowerCase());
      assert.equal(await page.evaluate(()=>game.aim),id);
      const targeted=["buff","curse","instant"].includes(MAGIC[id].kind);
      const tap=([x,y])=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
      // Bring living formations into the preview. The two rows neither
      // auto-attack nor wander away between setting up and releasing the cast.
      const points=await page.evaluate(({id,targeted})=>{
        const {b,w}=game;
        b.units=[];
        for(const s of b.seats) for (const z of [-1.6,1.6]) {
          const u=b.spawn(s,z<0?"sword":"pike",s?3:-3,z);
          Object.assign(u,{hold:true,cooldown:100,lastHurt:b.time,hp:u.max-80});
        }
        game.draw(0);
        const side=id==="mirage"?1-b.player:b.player;
        const mark=game.overlay.markers.find(m=>m.u.type==="sword"&&m.u.side===side);
        return {miss:w.screen(11,5),target:targeted?[mark.x,mark.by]:w.screen(0,0)};
      },{id,targeted});
      if(targeted) {
        await tap(points.miss);
        assert.ok(await page.evaluate(id=>game.aim===id && game.b.cooldowns[id]===0,id),id+" lost on an empty cast");
      }
      if(!mobile) await page.mouse.move(...points.target);
      await page.evaluate(()=>game.draw(0));
      await tap(points.target);
      await page.evaluate(id=>{
        for(let i=0;i<(id==="heal"?2:id==="stampede"?6:4);i++)game.frame(game.last+190);
      },id);
      assert.equal(await page.evaluate(()=>game.aim),null);
      assert.ok(Number(await text(page,"#"+id+" span"))>0);
      const active=await page.evaluate(({id,targeted})=>{
        const b=game.b;
        if(id==="meteor") return b.shots.some(s=>s.kind===id);
        if(!targeted) return b.zones.some(z=>z.name===id);
        const recipients=b.units.filter(u=>u.effects?.[id]>b.time);
        return b.zones.length===0 && recipients.length===2 && recipients.every(u=>
          (u.side===b.player)===(id!=="mirage") && (id!=="heal" || u.hp===u.max-20));
      },{id,targeted});
      assert.ok(active,id+" wasn't active in the match");
      if(!path || !side) await page.screenshot({path:resolve(folder,tag+"-"+id+".png")});
      await page.evaluate(duration=>{
        for(let i=0;i<=duration*30;i++)game.b.step(1/30);
        game.frame(game.last+150);
      },MAGIC[id].duration??MAGIC[id].flash);
      assert.equal(await page.evaluate(()=>game.b.zones.length),0);
      assert.ok(await page.evaluate(()=>game.b.units.every(u=>!u.effects)));
      assert.deepEqual(issues,[]);
    }
    assert.deepEqual(await page.evaluate(()=>game.b.powers[game.b.player]),powerChoices(faction).map(pair=>pair[path]));
  }
  console.log(tag+" power choices, targeting, live effects and recharge passed");
}
async function duel() {
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  const host=await load(context,"en");
  await press(host,"#pause");
  await press(host,"#friend");
  await press(host,'#lobby button[data-faction="2"]');
  await press(host,'#lobby button[data-map="1"]');
  await press(host,'#lobby button[data-seat="1"]');
  await press(host,"#lobbyGo");
  const join=await host.inputValue("#inviteURL");
  assert.ok(join.startsWith(url+"#join="));
  const guest=await load(context,"it",join);
  await guest.setViewportSize({width:844,height:390});
  await press(guest,'#lobby button[data-faction="3"]');
  await press(guest,"#lobbyGo");
  const both=fn=>Promise.all([host,guest].map(fn));
  await both(p=>wait(p,()=>game.session && game.b.started && !game.menu.open));
  let expectedLayout=await host.evaluate(()=>authority.layout);
  assert.ok([0,1].includes(expectedLayout));
  const verifySetup=(p,index)=>p.evaluate(()=>[game.b.player,game.b.mapId,game.b.layout,...game.b.factions])
    .then(observed=>assert.deepEqual(observed,[1-index,1,expectedLayout,3,2]));
  await both(verifySetup);
  await host.evaluate(({start,loss})=>{
    authority.time=start;
    window.triggerDraw(authority,loss);
  },{start:180,loss:30});
  await both(p=>wait(p,()=>game.b.winner!==null));
  await both((p,i)=>finish(p,!!i,true,i?"duel-it":"duel-en"));
  await press(host,"#again");
  assert.equal(await text(host,"#lobby h2"),"Rematch");
  assert.equal(await host.locator("#lobby .rivals .faction2, #lobby .rivals .faction3").count(),2);
  await wait(guest,()=>document.getElementById("again").textContent==="Accetta la rivincita");
  await press(guest,"#again");
  await both(p=>wait(p,()=>!game.menu.open && game.b.winner===null && game.session?.countdown>0));
  await both(p=>wait(p,()=>game.b.started && game.b.time>0));
  expectedLayout=1-expectedLayout;
  await both(verifySetup);
  for(const p of [host,guest]) {
    await p.evaluate(()=>game.frame(game.last+150));
    assert.equal(await text(p,"#squadCount"),"1");
    assert.ok(!await p.isVisible("#duel"));
  }
  await context.close();
  console.log("Both players saw a draw and voted into a fresh duel in their own language");
}
try {
  for(const mobile of [true,false]) for(const lang of ["en","it"]) {
    const context=await browser.newContext({hasTouch:mobile,isMobile:mobile,reducedMotion:"reduce"});
    const page=await load(context,lang);
    for(const [w,h] of mobile?[[320,568],[568,320],[290,454],[523,296],[480,320]]:[[1280,800]]) await solo(page,lang==="it",w,h);
    for(const faction of REALMS.keys()) await effects(page,+(lang==="it"),mobile,faction);
    await context.close();
  }
  await duel();
  assert.deepEqual(issues,[]);
  assert.deepEqual(layout,[]);
} finally {await browser.close()}
