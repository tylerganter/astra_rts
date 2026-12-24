import {checkAttribution,checkGameRedirects,checkPreview,enterGame} from "./game-link.mjs";
import assert from "node:assert/strict";
import {launchChrome,save} from "./peer-browser.mjs";
import {holdStarter} from "./start-solo.mjs";
import {ROSTER} from "../src/battle.js";
import {readFile,mkdir} from "node:fs/promises";
import {join} from "node:path";

// Pass an optional Jekyll output directory with a 2026-12-19-a-few-prompts-and-an-rts
// fixture post to exercise a full site build without hosting it on the Internet.
const site=process.argv[2];
const base="http://localhost:4000/blog/";
const gameURL=base+"assets/astra-rts.html";
const postURL=base+"2026/12/19/a-few-prompts-and-an-rts/";
const beforeURL=base+"assets/images/battle-of-dawnford-original.jpg";
const previewPath="assets/images/bloom-vs-gloam-battle.webp";
const game=await readFile("blog/assets/astra-rts.html");
if(site) assert.ok(game.equals(await readFile(join(site,"assets/astra-rts.html"))),"Jekyll game file differs from the latest build");
const embed=(await readFile("blog/embed.md","utf8"))
  .replaceAll("{{ '/assets/images/bloom-vs-gloam-battle.webp' | relative_url }}","/blog/"+previewPath)
  .replaceAll("{{ '/assets/astra-rts.html' | relative_url }}","/blog/assets/astra-rts.html");
const fixture='<meta name="viewport" content="width=device-width"><article style="margin:auto;max-width:720px">'+embed+"</article>";
const errors=[];
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
await mkdir("test-output",{recursive:true});
try {
  for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390],[568,320]]) {
    const mobile=width<900;
    const p=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    const click=mobile?"tap":"click";
    p.setDefaultTimeout(12500);
    p.on("pageerror",e=>errors.push(e.message));
    // Serve only local fixture files. Block analytics and external dependencies.
    p.on("websocket",socket=>errors.push(socket.url()));
    await p.route("**/*",async route=>{
      const url=route.request().url().split(/[?#]/)[0];
      if(site && [base+"assets/bloom-vs-gloam.html",base+"assets/battle-of-dawnford.html"].includes(url))
        return route.fulfill({path:join(site,url.slice(base.length)),contentType:"text/html"});
      if(url===base+previewPath) return route.fulfill({path:join(site||"blog",previewPath)});
      if(url===gameURL) return route.fulfill({contentType:"text/html",body:game});
      if(site && url===beforeURL) return route.fulfill({path:join(site,"assets/images/battle-of-dawnford-original.jpg")});
      if(url===postURL) return route.fulfill(site?{path:join(site,"2026/12/19/a-few-prompts-and-an-rts/index.html")}:{body:fixture,contentType:"text/html"});
      if(site && url===base+"assets/main.css") return route.fulfill({path:join(site,"assets/main.css")});
      if(url.endsWith("glightbox.min.js")) return route.fulfill({body:"function GLightbox(){}"});
      if (url.includes("/lan") || url.includes("/match") || url.includes("peerjs") || route.request().frame().url()===gameURL) errors.push(url);
      return route.abort();
    });
    if(site && width===1440) await checkGameRedirects(p,gameURL);
    await p.goto(postURL);
    const source=p.getByRole("link",{name:"Source on GitHub"});
    assert.equal(await source.getAttribute("href"),"https://github.com/tylerganter/astra_rts");
    assert.ok(await source.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1));
    if(site) {
      await checkAttribution(p);
      assert.equal(await p.locator("h1.post-title").innerText(),"An RTS in a Few Prompts?");
      const intro=await p.locator(".post-content").innerText();
      // First published Battle of Dawnford HTML, blog commit 09199de.
      const originalSize=(1644340/1e6).toFixed(1)+" MB";
      assert.ok(intro.includes(originalSize),"The post should keep the original download size");
      const size=(game.length/1e6).toFixed(1)+" MB HTML file";
      for(const term of ["Three.js","Web Audio","WebRTC",size]) assert.ok(intro.includes(term),term);
    }
    const play=p.locator("a.bloom-play");
    await play.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    assert.deepEqual(await play.evaluate(el=>[el.href,el.innerText.trim(),getComputedStyle(el).backgroundColor,
      getComputedStyle(el).color,el.getBoundingClientRect().height>=44,el.getBoundingClientRect().right<=innerWidth]),
      [gameURL,"Play the full game","rgb(255, 242, 115)","rgb(29, 11, 56)",true,true]);
    await p.screenshot({path:"test-output/button-"+width+".png"});
    const preview=await checkPreview(p,gameURL,width,"blog");
    if(site) {
      const before=p.locator(".dawnford-original img");
      await before.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      const dimensions=await before.evaluate(async el=>{
        await el.decode();
        return [el.currentSrc,el.naturalWidth,el.naturalHeight,el.getBoundingClientRect().right<=innerWidth+1];
      });
      assert.deepEqual(dimensions,[beforeURL,1440,900,true]);
      assert.equal(await p.locator("figcaption").innerText(),"The first version, Battle of Dawnford, nearly one-shot");
      assert.equal(await p.locator("figcaption em").innerText(),"Battle of Dawnford, nearly one-shot");
      await p.screenshot({path:"test-output/before-"+width+".png"});
    }
    await enterGame(p,preview,gameURL,click);
    assert.equal(await p.locator("#pause").getAttribute("aria-label"),"Settings");
    assert.equal(await p.locator("#income").innerText(),"+6/s");
    await p.locator("#all")[click]();
    await p.locator("#powers")[click]();
    assert.ok(await p.locator('[data-learn="heal"]').isDisabled());
    await p.locator("#powerBook #dismiss")[click]();
    await p.locator("#clear")[click]();
    await p.locator("#upgrades")[click]();
    assert.equal(await p.locator(".upgradeRow").count(),4);
    await p.locator("#upgrade-arrow")[click]();
    assert.equal(await p.locator('[data-row="arrow"] strong').innerText(),"Thorn arrows");
    assert.match(await p.locator('[data-row="arrow"] p').innerText(),/Poison/);
    assert.match(await p.locator("#forgeMessage").innerText(),/Need \d+ more gold/);
    assert.equal(await p.locator(".levels .full").count(),0);
    await p.locator("#forgeBack")[click]();
    await holdStarter(p,click);
    await save(p,ROSTER.bow.cost);
    await p.locator("#bow")[click]();
    assert.equal(await p.locator("#squadCount").innerText(),"1");
    assert.equal(await p.locator("#reserved").innerText(),"+1");
    await p.locator("#bow.training").waitFor();
    await p.locator("#squadCount").filter({hasText:"2"}).waitFor();
    assert.equal(await p.locator("#reserved").innerText(),"");
    await p.locator("#all")[click]();
    await p.locator("#attack")[click]();
    await p.locator("#pause")[click]();
    assert.equal(await p.locator("#friend").count(),1);
    assert.equal(await p.locator("#blogLink").getAttribute("href"),"https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/");
    assert.equal(await p.locator("#blogLink").getAttribute("target"),"_blank");
    await p.goto(postURL);
    await enterGame(p,play,gameURL,click);
    await holdStarter(p,click);
    await save(p,ROSTER.horse.cost);
    await p.locator("#horse")[click]();
    assert.equal(await p.title(),"AI is getting ridiculous!");
    assert.equal(await p.locator("#squadCount").innerText(),"1");
    await p.locator("#horse.training").waitFor();
    assert.equal(await p.locator("#reserved").innerText(),"+1");
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log("Blog edition passed static preview and both game links at five screen sizes, no LAN requests.");
} finally {
  if(errors.length) console.error(errors.slice(0,3));
  await b.close();
}
