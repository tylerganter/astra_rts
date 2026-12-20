// Smoke-test the published post and the standalone game in a fresh browser.
// No multiplayer actions here. Only request first-party site assets.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";
const origin="https://tylerganter.com";
const url=origin+"/blog/2026/12/19/a-few-prompts-and-an-rts/";
const game=origin+"/blog/assets/bloom-vs-gloam.html";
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
    const post=await p.goto(url,{waitUntil:"domcontentloaded"});
    assert.equal(post.status(),200);
    assert.equal(await p.locator("h1.post-title").innerText(),"A Few Prompts and an RTS");
    const play=p.locator("a.bloom-play");
    const archive=origin+"/blog/assets/bloom-vs-gloam-v1.html";
    assert.equal(await p.locator("a.bloom-classic").evaluate(el=>el.href),archive);
    const v1=await p.context().newPage();
    assert.equal((await v1.goto(archive)).status(),200);
    await v1.locator("#sword").waitFor();
    assert.equal(await v1.locator("#powers").count(),0);
    assert.equal(await v1.locator("#income").innerText(),"+6/s");
    await v1.close();
    const previous=origin+"/blog/assets/bloom-vs-gloam-v2.html";
    assert.equal(await p.locator("a.bloom-v2").evaluate(el=>el.href),previous);
    const v2=await p.context().newPage();
    assert.equal((await v2.goto(previous)).status(),200);
    await v2.locator("#sword").waitFor();
    assert.equal(await v2.locator("#powers").count(),1);
    assert.equal(await v2.locator("#income").innerText(),"+8/s");
    await v2.close();
    await p.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    assert.deepEqual(await play.evaluate(el=>[el.href,el.innerText.trim(),getComputedStyle(el).backgroundColor,
      el.getBoundingClientRect().height>=44]),[game,"Play the full game","rgb(255, 242, 115)",true]);
    const frame=p.frameLocator(".bloom-game");
    const iframe=p.locator(".bloom-game");
    await frame.locator("#sword").waitFor();
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(250);
    await p.screenshot({path:"test-output/live-play-"+width+".png"});
    await iframe.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    assert.equal(await iframe.evaluate(el=>el.src),game);
    assert.equal(await frame.locator("#goldCount").innerText(),"180");
    const act=mobile?"tap":"click";
    await p.waitForTimeout(250);
    await p.screenshot({path:"test-output/live-post-"+width+".png"});
    await frame.locator("#supply")[act]();
    await frame.locator("#setRally").waitFor();
    await frame.locator("#armyBack")[act]();
    await frame.locator("#upgrades")[act]();
    assert.equal(await frame.locator(".upgradeRow").count(),4);
    await frame.locator("#upgrade-castle")[act]();
    assert.match(await frame.locator("#forgeMessage").innerText(),/Need 160 more gold/);
    await frame.locator("#forgeBack")[act]();
    assert.equal(await frame.locator("nav button:not(.time)").count(),1);
    await frame.locator("button.time")[act]();
    assert.match(await frame.locator("#toast").innerText(),/6 gold.*2 gold/);
    assert.equal(await frame.locator("#income").innerText(),"+6/s");
    await frame.locator("#treasure")[act]();
    assert.match(await frame.locator("#toast").innerText(),/recruit to start/);
    assert.equal(await frame.locator("#clock").innerText(),"00:00");
    await frame.locator("#setupBattle")[act]();
    assert.equal(await frame.locator("#mapChoices button").count(),3);
    assert.equal(await frame.locator("#realms button").count(),4);
    await frame.locator("#back")[act]();
    await frame.locator("#all")[act]();
    await frame.locator("#powers")[act]();
    assert.equal(await frame.locator(".powerPath button").count(),4);
    assert.ok(await frame.locator('[data-learn="heal"]').isDisabled());
    await frame.locator("#powerBook #dismiss")[act]();
    await frame.locator("#clear")[act]();
    await frame.locator("#pause")[act]();
    assert.equal(await frame.locator("#blogLink").innerText(),"Tyler’s blog");
    assert.equal(await frame.locator("#blogLink").getAttribute("href"),origin+"/blog/");
    assert.equal(await frame.locator("#blogLink").getAttribute("target"),"_blank");
    assert.ok(await frame.locator("#blogLink i").evaluate(async i=>{
      const icon=new Image();
      icon.src=getComputedStyle(i).backgroundImage.split('"')[1];
      await icon.decode();
      return icon.naturalWidth>0 && icon.src.startsWith("data:image/png");
    }));
    await iframe.screenshot({path:"test-output/live-settings-"+width+".png"});
    const [blog]=await Promise.all([p.context().waitForEvent("page"),frame.locator("#blogLink")[act]()]);
    await blog.waitForURL(origin+"/blog/",{waitUntil:"domcontentloaded"});
    assert.equal(await blog.evaluate(()=>window.opener===null),true);
    assert.ok(await blog.locator('a[href="/blog/2026/12/19/a-few-prompts-and-an-rts/"]').count());
    await blog.close();
    assert.equal(p.url(),url);
    assert.equal(await frame.locator("#prefTitle").innerText(),"Settings");
    await frame.locator('[data-lang="it"]')[act]();
    assert.equal(await frame.locator("#prefTitle").innerText(),"Impostazioni");
    assert.equal(await frame.locator("#blogLink").innerText(),"Blog di Tyler");
    assert.equal(await frame.locator("#luce").isVisible(),false);
    await frame.locator("#tracks")[act]();
    await frame.locator("#luce")[act]();
    await frame.locator("#resume")[act]();
    assert.equal(await frame.locator("#upgrades").innerText(),"Potenziamenti");
    assert.equal(await p.locator("figcaption em").innerText(),"Battle of Dawnford, nearly one-shot");
    const photo=p.locator(".dawnford-original img");
    await photo.scrollIntoViewIfNeeded();
    assert.deepEqual(await photo.evaluate(async el=>{
      await el.decode();return [el.naturalWidth,el.naturalHeight];
    }),[1440,900]);
    const [response]=await Promise.all([p.waitForResponse(game),play[act]()]);
    assert.equal(response.status(),200);
    await p.waitForSelector("#sword");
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
    for(const [x,y] of mobile?[[161,611],[201,551],[67,587]]:[[150,350],[211,226],[161,438]]) {
      if(mobile) await p.touchscreen.tap(x,y);
      else await p.mouse.click(x,y);
      await p.locator('#menu[open] [data-row="castle"].attention').waitFor({timeout:3000});
      await p.locator("#forgeBack")[act]();
      assert.equal(await p.locator("#orders").isVisible(),true,"Inspecting the castle should preserve selection");
      assert.equal(await p.locator("#goldCount").innerText(),"180","Only orders should start the game");
    }
    await p.locator("#clear")[act]();
    await p.locator("#bow")[act]();
    await p.locator("#bow.training").waitFor();
    await p.locator("#supply")[act]();
    await p.locator(".refund")[act]();
    assert.equal(await p.locator(".refund").count(),0);
    assert.ok(Number(await p.locator("#armyGold").innerText())>=180);
    await p.locator("#armyBack")[act]();
    // Change both army and world in a running match without reloading.
    // Exercise the real standalone bundle, with no simulation handles.
    for(const [f,m,rival,ally,beast,power] of [
      [2,1,3,"jelly","leviathan","current"],
      [3,2,3,"smith","phoenix","kindle"],
      [1,0,2,"spore","moth","mirage"]
    ]) {
      await p.locator("#pause")[act]();
      await p.locator("#new")[act]();
      await p.locator('#realms [data-faction="'+f+'"]')[act]();
      await p.locator('#mapChoices [data-map="'+m+'"]')[act]();
      await p.selectOption("#rival",String(rival));
      await p.locator("#start")[act]();
      await p.locator("#"+ally).waitFor();
      assert.deepEqual(await p.locator("#cards .card").evaluateAll(els=>els.map(el=>el.id)),
        ["sword","pike","horse","bow",ally,beast]);
      assert.equal(await p.getAttribute("body","data-faction"),String(f));
      assert.equal(await p.innerText("#income"),"+6/s");
      assert.equal(await p.innerText("#goldCount"),"180");
      assert.equal(await p.innerText("#squadCount"),"1");
      assert.ok(await p.locator("#"+beast+".locked > i.lock").isVisible());
      await p.locator("#all")[act]();
      await p.locator("#powers")[act]();
      assert.ok(await p.locator('[data-learn="'+power+'"]').isDisabled());
      await p.locator("#powerBack")[act]();
      await p.locator("#clear")[act]();
      await p.locator("#"+ally)[act]();
      await p.locator("#"+ally+".training").waitFor();
    }
    await context.close();
    console.log(width+"px published embed, first screenshot, standalone, castle selection, bilingual settings, Luce, training, refund and all four rosters across three maps passed.");
  }
  assert.deepEqual(errors,[]);
} finally {await b.close()}
