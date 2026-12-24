// Smoke-test the published post and the standalone game in a fresh browser.
// No multiplayer actions here. Only request first-party site assets.
import {HERO_TYPES} from "../src/heroes.js";
import {checkAttribution,checkGameRedirects,checkPreview,enterGame} from "./game-link.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {launchChrome,save} from "./peer-browser.mjs";
import {holdStarter} from "./start-solo.mjs";
import {ROSTER} from "../src/battle.js";
const origin="https://tylerganter.com";
const url=origin+"/blog/2026/12/19/a-few-prompts-and-an-rts/";
const game=origin+"/blog/assets/astra-rts.html";
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
try {
  await mkdir("test-output",{recursive:true});
  for(const [width,height] of [[390,844],[1366,768]]) {
    const mobile=width<600;
    const context=await b.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
    const p=await context.newPage();
    p.setDefaultTimeout(22000);
    p.on("websocket",ws=>errors.push("unexpected connection "+ws.url()));
    p.on("pageerror",e=>errors.push(e.message));
    await p.context().route("**/*",route=>{
      const u=new URL(route.request().url());
      if(u.pathname.endsWith("glightbox.min.js") && u.origin!==origin) return route.fulfill({body:"function GLightbox(){}",contentType:"application/javascript"});
      return u.origin===origin && !u.pathname.includes("analytics")?route.continue():route.abort();
    });
    if(mobile) await checkGameRedirects(p,game);
    const post=await p.goto(url,{waitUntil:"domcontentloaded"});
    assert.equal(post.status(),200);
    await checkAttribution(p);
    assert.equal(await p.locator("h1.post-title").innerText(),"An RTS in a Few Prompts?");
    assert.equal(await p.getByRole("link",{name:"Source on GitHub"}).getAttribute("href"),"https://github.com/tylerganter/astra_rts");
    const play=p.locator("a.bloom-play");
    await p.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    assert.deepEqual(await play.evaluate(el=>[el.href,el.innerText.trim(),getComputedStyle(el).backgroundColor,
      el.getBoundingClientRect().height>=44]),[game,"Play the full game","rgb(255, 242, 115)",true]);
    const act=mobile?"tap":"click";
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:"test-output/live-play-"+width+".png"});
    const preview=await checkPreview(p,game,width,"live");
    assert.equal(await p.locator("figcaption em").innerText(),"Battle of Dawnford, nearly one-shot");
    const photo=p.locator(".dawnford-original img");
    // Leave native lazy loading intact. Scrolling can replace an in-flight
    // request while Chromium is decoding it. Wait for the painted image.
    await photo.scrollIntoViewIfNeeded();
    await p.waitForFunction(async()=>{
      const img=document.querySelector(".dawnford-original img");
      if(!img?.complete || !img.naturalWidth)return false;
      try { await img.decode();return img.isConnected; }
      catch { return false; }
    });
    assert.deepEqual(await photo.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[1440,900]);
    await enterGame(p,preview,game,act);
    await p.locator("#supply")[act]();
    await p.locator("#setRally").waitFor();
    await p.locator("#armyBack")[act]();
    await p.locator("#upgrades")[act]();
    assert.equal(await p.locator(".upgradeRow").count(),4);
    await p.locator("#upgrade-castle")[act]();
    assert.match(await p.locator("#forgeMessage").innerText(),/Need 440 more gold.*Move your squad/);
    await p.locator("#forgeBack")[act]();
    assert.equal(await p.locator("nav button:not(.time)").count(),1);
    await p.locator("button.time")[act]();
    assert.match(await p.locator("#toast").innerText(),/6 gold.*1\.5 gold/);
    assert.equal(await p.locator("#income").innerText(),"+6/s");
    await p.locator("#treasure")[act]();
    assert.match(await p.locator("#toast").innerText(),/Move your squad to earn gold/);
    assert.equal(await p.locator("#clock").innerText(),"00:00");
    await p.locator("#all")[act]();
    await p.locator("#powers")[act]();
    assert.equal(await p.locator(".powerPath button").count(),4);
    assert.ok(await p.locator('[data-learn="heal"]').isDisabled());
    await p.locator("#powerBook #dismiss")[act]();
    await p.locator("#clear")[act]();
    await p.locator("#pause")[act]();
    assert.equal(await p.locator("#blogLink").innerText(),"Tyler’s blog");
    assert.equal(await p.locator("#blogLink").getAttribute("href"),url);
    assert.equal(await p.locator("#blogLink").getAttribute("target"),"_blank");
    assert.ok(await p.locator("#blogLink i").evaluate(async i=>{
      const icon=new Image();
      icon.src=getComputedStyle(i).backgroundImage.split('"')[1];
      await icon.decode();
      return icon.naturalWidth>0 && icon.src.startsWith("data:image/png");
    }));
    await p.screenshot({path:"test-output/live-settings-"+width+".png"});
    const [blog]=await Promise.all([p.context().waitForEvent("page"),p.locator("#blogLink")[act]()]);
    await blog.waitForURL(url,{waitUntil:"domcontentloaded"});
    assert.equal(await blog.evaluate(()=>window.opener===null),true);
    assert.equal(await blog.locator("h1.post-title").innerText(),"An RTS in a Few Prompts?");
    assert.equal(await blog.locator("a.bloom-play").getAttribute("href"),new URL(game).pathname);
    await blog.close();
    assert.equal(p.url(),game);
    assert.equal(await p.locator("#prefTitle").innerText(),"Settings");
    await p.locator('[data-lang="it"]')[act]();
    assert.equal(await p.locator("#prefTitle").innerText(),"Impostazioni");
    assert.equal(await p.locator("#blogLink").innerText(),"Blog di Tyler");
    assert.equal(await p.locator("#luce").isVisible(),true);
    assert.equal(await p.getAttribute("#humanCostumes","aria-pressed"),"false");
    await p.locator("#luce")[act]();
    await p.locator("#resume")[act]();
    assert.equal(await p.locator("#upgrades").innerText(),"Potenziamenti");
    await p.goto(url,{waitUntil:"domcontentloaded"});
    await enterGame(p,play,game,act);
    assert.equal(await p.title(),"L’IA sta esagerando!");
    await p.locator("#pause")[act]();
    assert.equal(await p.getAttribute("#luce","aria-pressed"),"true");
    await p.locator('[data-lang="en"]')[act]();
    assert.equal(await p.title(),"AI is getting ridiculous!");
    await p.locator("#resume")[act]();
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:"test-output/live-game-"+width+".png"});
    // Check the exact deployed build with the initial sword selected. The
    // roof is well above the ground footprint, the left wall inside it.
    await p.locator("#all")[act]();
    for(const [x,y] of mobile?[[161,611],[195,573],[67,587]]:[[150,350],[207,275],[161,438]]) {
      console.log("Checking castle inspection",width,x,y);
      if(mobile) await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
      await p.locator('#menu[open] [data-row="castle"].attention').waitFor({timeout:3000});
      await p.locator("#forgeBack")[act]();
      assert.equal(await p.locator("#orders").isVisible(),true,"Inspecting the castle should preserve selection");
      assert.equal(await p.locator("#goldCount").innerText(),"0","Only orders should start the game");
    }
    await p.locator("#clear")[act]();
    await p.locator("#bow")[act]();
    assert.match(await p.innerText("#toast.show"),/Need 100 more gold.*Move your squad/);
    assert.equal(await p.innerText("#reserved"),"");
    await holdStarter(p,act);
    await save(p,ROSTER.bow.cost);
    await p.locator("#bow")[act]();
    await p.locator("#bow.training").waitFor();
    await p.locator("#supply")[act]();
    const balance=Number(await p.innerText("#armyGold"));
    await p.locator(".refund")[act]();
    assert.equal(await p.locator(".refund").count(),0);
    assert.equal(Number(await p.locator("#armyGold").innerText()),balance+ROSTER.bow.cost);
    await p.locator("#armyBack")[act]();
    // Change both army and world in a running match without reloading.
    // Exercise the real standalone bundle, with no simulation handles.
    for(const [f,m,rival,ally,beast,power] of [
      [2,1,3,"jelly","leviathan","current"],
      [3,2,3,"phoenix","smith","kindle"],
      [1,0,2,"spore","moth","mirage"],
      [0,3,1,"sage","dragon","heal"],
      [2,4,3,"jelly","leviathan","current"],
      [3,5,2,"phoenix","smith","kindle"],
      [2,6,2,"jelly","leviathan","current"],
      [3,7,3,"phoenix","smith","kindle"]
    ]) {
      await p.locator("#pause")[act]();
      await p.locator("#new")[act]();
      await p.locator('#realms [data-faction="'+f+'"]')[act]();
      if(!await p.locator('#mapChoices [data-map="'+m+'"]').count())
        await p.locator('#mapSizes [data-scale="'+(m>=6?3:m>=3?2:1)+'"]')[act]();
      await p.locator('#mapChoices [data-map="'+m+'"]')[act]();
      await p.selectOption("#rival",String(rival));
      await p.locator("#start")[act]();
      await p.locator("#"+ally).waitFor();
      assert.deepEqual(await p.locator("#cards .card").evaluateAll(els=>els.map(el=>el.id)),
        ["sword","pike","bow","horse",ally,beast,HERO_TYPES[f]]);
      assert.ok(await p.locator("#"+HERO_TYPES[f]+".locked > i.lock").isVisible());
      assert.equal(await p.getAttribute("body","data-faction"),String(f));
      assert.equal(await p.innerText("#income"),"+6/s");
      if(m>=3) {
        assert.ok(await p.locator("body.largeMap #mini").isVisible());
        await p.locator("#mini")[act]();
        await p.locator("#homeView")[act]();
        assert.equal(await p.innerText("#clock"),"00:00");
      }
      assert.equal(await p.innerText("#goldCount"),"0");
      assert.equal(await p.innerText("#squadCount"),"1");
      assert.ok(await p.locator("#"+beast+".locked > i.lock").isVisible());
      await p.locator("#all")[act]();
      await p.locator("#powers")[act]();
      assert.ok(await p.locator('[data-learn="'+power+'"]').isDisabled());
      await p.locator("#powerBack")[act]();
      if(m>=6) {
        await p.locator("#attack")[act]();
        assert.equal(await p.locator("#fronts [data-front]").count(),m===7?3:2);
        await p.locator("#cancelFront")[act]();
        await p.screenshot({path:"test-output/live-"+m+"-"+width+".png"});
      }
      await p.locator("#clear")[act]();
      assert.ok(await p.locator("#"+ally+".locked > i.lock").isVisible());
      await p.locator("#"+ally)[act]();
      await p.locator('.upgradeRow.attention[data-row="castle"]').waitFor();
      await p.locator("#forgeBack")[act]();
      await holdStarter(p,act);
      await save(p,ROSTER.bow.cost);
      await p.locator("#bow")[act]();
      await p.locator("#bow.training").waitFor();
    }
    // Keep the free-for-all check above. Return to the same battlefield in
    // team mode, without opening any external connection.
    await p.locator("#pause")[act]();
    await p.locator("#new")[act]();
    await p.locator('[data-teams="1"]')[act]();
    await p.selectOption("#rival","3");
    await p.locator("#start")[act]();
    await p.locator("#allyView")[act]();
    assert.equal(await p.innerText("#goldCount"),"0");
    await p.locator("#all")[act]();
    await p.locator("#attack")[act]();
    assert.deepEqual(await p.locator("#fronts [data-front]").evaluateAll(list=>list.map(el=>el.dataset.front)),["0","2"]);
    await p.locator("#cancelFront")[act]();
    await p.screenshot({path:"test-output/live-team-"+width+".png"});
    await context.close();
    console.log(width+"px published preview, both links, original screenshot, castle selection, bilingual settings, Luce, training, refund and all four rosters across eight maps and 2v2 passed.");
  }
  assert.deepEqual(errors,[]);
} finally {await b.close()}
