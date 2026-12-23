import {startSolo,holdStarter} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir,readFile} from "node:fs/promises";
import {launchChrome,save} from "./peer-browser.mjs";
import {ROSTER} from "../src/battle.js";

const dir="test-output", url="https://settings.test/play";
const html=await readFile("blog/assets/bloom-vs-gloam.html","utf8");
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
await mkdir(dir,{recursive:true});

const label=async(p,id)=>p.locator("#"+id).innerText();
async function watch(p) {
  p.setDefaultTimeout(12000);
  p.on("pageerror",e=>errors.push(e.stack));
  p.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  p.on("websocket",ws=>errors.push("Unexpected connection to "+ws.url()));
  await p.route("**/*",r=>r.request().url()===url?r.fulfill({contentType:"text/html",body:html}):r.abort());
  await p.goto(url);
  await startSolo(p);
  await p.locator("#sword").waitFor();
  await p.evaluate(()=>document.fonts.ready);
}
async function inspect(p,tag) {
  const issues=await p.evaluate(()=>{
    const dialog=document.querySelector("#menu");
    const root=dialog.open?dialog:document.querySelector("#game");
    const issues=[];
    if(dialog.open && dialog.scrollWidth>dialog.clientWidth+1) issues.push("Horizontal scroll");
    if(dialog.open && dialog.querySelector("#preferences") && dialog.scrollHeight>dialog.clientHeight+1)
      issues.push("Vertical scroll "+(dialog.scrollHeight-dialog.clientHeight));
    for(const el of root.querySelectorAll("button,a")) {
      const {top,bottom,left,right,width,height}=el.getBoundingClientRect();
      if(!width || !height) continue;
      const name=el.id||el.dataset.lang||el.textContent;
      if(left<-.6 || right>innerWidth+.6) issues.push(name+" beyond page");
      if(el.scrollWidth>el.clientWidth+3 && !el.matches(".card,.spell")) issues.push(name+" overflow "+(el.scrollWidth-el.clientWidth));
      if(top>=0 && bottom<=innerHeight) {
        const hit=document.elementFromPoint(left+width/2,top+height/2);
        if(!el.contains(hit) && (!dialog.open || root.contains(hit))) issues.push(name+" covered by "+(hit?.id||hit?.className));
      }
    }
    return issues;
  });
  if(issues.length) errors.push({tag,issues});
  await p.screenshot({path:dir+"/"+tag+".png"});
}

try {
  const p=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  await watch(p);
  const tap=sel=>p.tap(sel);
  assert.equal(await p.locator("nav button:not(.time)").count(),1);
  assert.equal(await p.getAttribute("#pause","aria-label"),"Settings");
  assert.equal(await p.locator("#setupBattle").count(),0);
  assert.ok(await p.isVisible("#powers") && !await p.isVisible("#orders"));
  await tap("#all");
  assert.ok(await p.isVisible("#powers") && await p.isVisible("#orders"));
  await tap("#clear");
  assert.ok(await p.isVisible("#powers") && !await p.isVisible("#orders"));
  assert.equal(await p.locator("#luce,#toggle,#music,#friend,#help").count(),0);
  await tap("#pause");
  await inspect(p,"prefs-en");
  // A browser can advertise fullscreen and still reject a request.
  await p.evaluate(()=>{
    document.documentElement.requestFullscreen=()=>Promise.reject(new TypeError("Blocked"));
  });
  await tap("#fullscreen");
  assert.match(await p.innerText(".fullscreenError[role=status]"),/Fullscreen blocked/);
  assert.equal(await p.getAttribute("#fullscreen","aria-pressed"),"false");
  assert.equal(await label(p,"blogLink"),"Tyler’s blog");
  assert.equal(await p.getAttribute("#blogLink","href"),"https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/");
  assert.equal(await p.getAttribute("#blogLink","target"),"_blank");
  assert.ok(await p.locator("#blogLink i").evaluate(i=>getComputedStyle(i).backgroundImage.includes("data:image/png")));

  assert.equal(await label(p,"prefTitle"),"Settings");
  assert.equal(await p.isVisible("#luce"),true);
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"false");
  await tap("#luce");
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"true");
  assert.equal(await p.getAttribute("#humanCostumes","aria-pressed"),"false");
  await tap('[data-lang="it"]');
  assert.equal(await p.getAttribute("html","lang"),"it");
  assert.equal(await label(p,"prefTitle"),"Impostazioni");
  assert.equal(await label(p,"resume"),"Riprendi");
  assert.equal(await label(p,"friend"),"Sfida un amico");
  assert.equal(await label(p,"blogLink"),"Blog di Tyler");
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"true");
  assert.equal(await p.getAttribute("#language [lang=it]","aria-pressed"),"true");
  assert.match(await p.getAttribute("#pike","data-tip"),/Picchieri/);
  assert.match(await p.getAttribute("#sword","aria-label"),/Recluta Spadaccini/);
  for(const [width,height] of [[390,844],[320,568],[290,454],[523,296],[568,320],[675,448],[844,390],[1440,900]]) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(120);
    await inspect(p,"prefs-it-"+width);
  }
  await p.setViewportSize({width:390,height:844});
  await tap("#resume");
  await p.waitForTimeout(240);
  await inspect(p,"luce-field-it");
  assert.equal(await label(p,"clock"),"00:00");
  assert.equal(await label(p,"squadCount"),"1");
  assert.equal(await label(p,"goldCount"),"0");
  await tap("#bow");
  assert.match(await label(p,"toast"),/Ti mancano 100 monete.*Muovi la squadra/);
  assert.equal(await label(p,"reserved"),"");
  await holdStarter(p,"tap");
  await save(p,ROSTER.bow.cost);
  await tap("#bow");
  await p.waitForSelector("#powers");
  assert.equal(await label(p,"reserved"),"+1");
  await tap("#all");
  await tap("#pause");
  const clock=await label(p,"clock"),gold=await label(p,"goldCount");
  const queue=await p.locator("#bow .queueTag").innerText();
  await tap('[data-lang="en"]');
  await tap("#friend");
  await p.waitForSelector("#lobbyGo");
  assert.equal(await label(p,"lobbyGo"),"Create room");
  assert.deepEqual(await p.locator("#lobby [data-seat]").allInnerTexts(),["Bottom","Top"]);
  assert.equal(await p.locator("#lobby #realms button").count(),4);
  assert.equal(await p.locator("#lobby #mapChoices button").count(),3);
  await tap('#lobby button[data-faction="3"]');
  await tap('#lobby button[data-map="1"]');
  await tap('#lobby button[data-seat="1"]');
  assert.match(await label(p,"stageInfo"),/Sunbird.*Mesa Titan/);
  await inspect(p,"lobby-setup-en");
  await tap("#lobbyExit");
  await tap('[data-lang="it"]');
  await tap("#help");
  await inspect(p,"guide-it");
  const checkGuide=async(width,height)=>{
    await p.setViewportSize({width,height});
    const guide=await p.evaluate(()=>{
      const dialog=document.querySelector("#menu"),article=document.querySelector("#fieldGuide");
      article.scrollTop=article.scrollHeight;
      const {top,bottom}=article.querySelector("h2").getBoundingClientRect();
      const back=document.querySelector("#back"),r=back.getBoundingClientRect();
      return [dialog.offsetWidth,article.scrollWidth<=article.clientWidth,article.scrollTop>0,
        top>=0 && bottom<=innerHeight,back.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];
    });
    assert.deepEqual(guide,[Math.round(Math.min(704,.94*width)),true,true,true,true]);
  };
  for(const size of [[320,568],[844,390],[1024,768],[1440,900],[390,844]]) await checkGuide(...size);
  await tap("#back");
  await tap("#new");
  assert.equal(await p.getAttribute('#soloSetup button[data-faction="0"]',"aria-pressed"),"true");
  assert.equal(await p.getAttribute('#soloSetup button[data-map="0"]',"aria-pressed"),"true");
  await tap('#soloSetup button[data-faction="2"]');
  await tap('#soloSetup button[data-map="2"]');
  assert.match(await label(p,"stageInfo"),/Leviatano/);
  assert.match(await label(p,"mapChoices"),/Isola lunare/);
  await inspect(p,"new-it");
  await tap("#back");
  assert.equal(await label(p,"clock"),clock);
  assert.equal(await label(p,"goldCount"),gold);
  assert.equal(await p.textContent("#bow .queueTag"),queue);
  await tap("#resume");
  assert.equal(await p.isVisible("#orders"),true);
  await inspect(p,"orders-it");
  await tap("#powers");
  assert.match(await label(p,"powerBook"),/Poteri Bloom/);
  assert.equal(await p.locator("[data-learn]:disabled").count(),2);
  await tap('[data-tier="1"]');
  assert.match(await label(p,"powerBook"),/Meteora/);
  assert.ok(await p.locator('[data-learn="meteor"]').isDisabled());
  await tap('[data-tier="1"]');
  assert.equal(await p.locator("[data-learn]:disabled").count(),2);
  await tap("#powerBack");
  // Rally is available immediately and retains its targeting mode when
  // the player pauses and changes the language.
  await tap("#supply");
  await tap("#setRally");
  assert.match(await label(p,"aim"),/punto di raduno/);
  await tap("#pause");
  await tap('[data-lang="en"]');
  await tap("#resume");
  assert.match(await label(p,"aim"),/Tap where/);
  await tap("#aim button");
  await tap("#pause");
  await tap('[data-lang="it"]');
  await tap("#new");
  await tap('#realms button[data-faction="1"]');
  await tap("#level button:last-child");
  await tap("#start");
  await inspect(p,"luce-gloam-it");
  assert.match(await p.getAttribute("#moth","aria-label"),/Falena lunare/);
  await p.reload();
  await startSolo(p);
  await p.waitForSelector("#sword");
  assert.equal(await p.getAttribute("html","lang"),"it");
  await tap("#pause");
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"true");
  await tap("#luce");
  await tap('[data-lang="en"]');
  await tap("#resume");
  await p.reload();
  await startSolo(p);
  await p.waitForSelector("#sword");
  await tap("#pause");
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"false");
  assert.equal(await label(p,"prefTitle"),"Settings");
  await p.close();
  // A privacy setting or restricted embed may deny access to all persistent storage.
  const d=await b.newPage({viewport:{width:1366,height:768}});
  await d.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw new DOMException("No storage","SecurityError")}}));
  await d.addInitScript(()=>Object.defineProperty(document,"fullscreenEnabled",{value:false}));
  await watch(d);
  await d.keyboard.press("Space");
  assert.equal(await d.locator("#fullscreen").count(),0);
  await d.click("#new");
  assert.equal(await d.locator("#fullscreen").count(),0);
  await d.click("#back");
  await d.click("[data-lang=it]");
  await d.click("#luce");
  await inspect(d,"desktop-prefs-it");
  await d.keyboard.press("Escape");
  assert.equal(await d.getAttribute("html","lang"),"it");
  await d.waitForTimeout(100);
  await inspect(d,"desktop-luce");
  await d.keyboard.press("KeyP");
  assert.match(await label(d,"powerBook"),/Poteri Bloom/);
  await d.keyboard.press("Escape");
  await d.keyboard.press("Space");
  assert.equal(await d.getAttribute("#luce","aria-pressed"),"true");
  await d.close();
  assert.deepEqual(errors,[]);
  console.log("Settings, language, Luce, pausing, QR navigation, gear, reloads, blocked storage and responsive layouts passed.");
} finally {
  if(errors.length) console.error(errors);
  await b.close();
}
