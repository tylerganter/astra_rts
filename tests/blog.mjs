import assert from "node:assert/strict";
import {launchChrome} from "./peer-browser.mjs";
import {readFile,mkdir} from "node:fs/promises";
import {join} from "node:path";

// Pass an optional Jekyll output directory with a 2026-12-19-a-few-prompts-and-an-rts
// fixture post to exercise a full site build without hosting it on the Internet.
const site=process.argv[2];
const base="http://localhost:4000/blog/";
const gameURL=base+"assets/bloom-vs-gloam.html";
const postURL=base+"2026/12/19/a-few-prompts-and-an-rts/";
const classicURL=base+"assets/bloom-vs-gloam-v1.html";
const beforeURL=base+"assets/images/battle-of-dawnford-original.jpg";
const game=await readFile("blog/assets/bloom-vs-gloam.html");
if(site) assert.ok(game.equals(await readFile(join(site,"assets/bloom-vs-gloam.html"))),"Jekyll game file differs from the latest build");
const embed=(await readFile("blog/embed.md","utf8")).replaceAll("{{ '/assets/bloom-vs-gloam.html' | relative_url }}","/blog/assets/bloom-vs-gloam.html")
  .replaceAll("{{ '/assets/bloom-vs-gloam-v2.html' | relative_url }}","/blog/assets/bloom-vs-gloam-v2.html")
  .replaceAll("{{ '/assets/bloom-vs-gloam-v1.html' | relative_url }}","/blog/assets/bloom-vs-gloam-v1.html");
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
      const url=route.request().url();
      if(url===gameURL) return route.fulfill({contentType:"text/html",body:game});
      if(site && url===beforeURL) return route.fulfill({path:join(site,"assets/images/battle-of-dawnford-original.jpg")});
      if(url===postURL) return route.fulfill(site?{path:join(site,"2026/12/19/a-few-prompts-and-an-rts/index.html")}:{body:fixture,contentType:"text/html"});
      if(site && url===base+"assets/main.css") return route.fulfill({path:join(site,"assets/main.css")});
      if(url.endsWith("glightbox.min.js")) return route.fulfill({body:"function GLightbox(){}"});
      if (url.includes("/lan") || url.includes("/match") || url.includes("peerjs") || route.request().frame().url()===gameURL) errors.push(url);
      return route.abort();
    });
    await p.goto(postURL);
    const play=p.locator("a.bloom-play");
    const classic=p.locator("a.bloom-classic");
    assert.equal(await classic.evaluate(el=>el.href),classicURL);
    assert.equal(await classic.innerText(),"Play V1");
    assert.equal(await p.locator("a.bloom-v2").evaluate(el=>el.href),base+"assets/bloom-vs-gloam-v2.html");
    await play.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    assert.deepEqual(await play.evaluate(el=>[el.href,el.innerText.trim(),getComputedStyle(el).backgroundColor,
      getComputedStyle(el).color,el.getBoundingClientRect().height>=44,el.getBoundingClientRect().right<=innerWidth]),
      [gameURL,"Play the full game","rgb(255, 242, 115)","rgb(29, 11, 56)",true,true]);
    await p.screenshot({path:"test-output/button-"+width+".png"});
    const frame=p.frameLocator("iframe");
    await p.locator("iframe").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await frame.locator("#sword").waitFor();
    await p.waitForTimeout(450);
    console.log("embed",width,await p.locator("iframe").boundingBox());
    const visible=await p.locator("iframe").evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return rect.y>=-1 && rect.bottom<=innerHeight+1 &&
        document.elementFromPoint(rect.x+26,rect.y+12)===el;
    });
    assert.ok(visible,"Game must fit below any sticky header at "+width);
    await p.screenshot({path:"test-output/blog-"+width+".png"});
    assert.equal(await frame.locator("nav button:not(.time)").count(),1);
    assert.equal(await frame.locator("#pause").getAttribute("aria-label"),"Settings");
    assert.equal(await frame.locator("#income").innerText(),"+6/s");
    await frame.locator("#setupBattle")[click]();
    assert.equal(await frame.locator("#mapChoices button").count(),3);
    assert.equal(await frame.locator("#realms button").count(),4);
    await frame.locator("#back")[click]();
    await frame.locator("#all")[click]();
    await frame.locator("#powers")[click]();
    assert.ok(await frame.locator('[data-learn="heal"]').isDisabled());
    await frame.locator("#powerBook #dismiss")[click]();
    await frame.locator("#clear")[click]();
    await frame.locator("#upgrades")[click]();
    assert.equal(await frame.locator(".upgradeRow").count(),4);
    await frame.locator("#upgrade-arrow")[click]();
    assert.equal(await frame.locator('[data-row="arrow"] strong').innerText(),"Spark arrows");
    assert.match(await frame.locator("#forgeMessage").innerText(),/Need \d+ more gold/);
    assert.equal(await frame.locator(".levels .full").count(),0);
    await frame.locator("#forgeBack")[click]();
    await frame.locator("#bow")[click]();
    assert.equal(await frame.locator("#squadCount").innerText(),"1");
    assert.equal(await frame.locator("#reserved").innerText(),"+1");
    await frame.locator("#bow.training").waitFor();
    await frame.locator("#squadCount").filter({hasText:"2"}).waitFor();
    assert.equal(await frame.locator("#reserved").innerText(),"");
    await frame.locator("#all")[click]();
    await frame.locator("#attack")[click]();
    await frame.locator("#pause")[click]();
    assert.equal(await frame.locator("#friend").count(),1);
    assert.equal(await frame.locator("#blogLink").getAttribute("href"),"https://tylerganter.com/blog/");
    assert.equal(await frame.locator("#blogLink").getAttribute("target"),"_blank");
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
    await p.locator('a[href="/blog/assets/bloom-vs-gloam.html"]')[click]();
    await p.waitForURL(gameURL);
    await p.locator("#horse")[click]();
    assert.equal(await p.title(),"AI is getting ridiculous!");
    assert.equal(await p.locator("#squadCount").innerText(),"1");
    await p.locator("#horse.training").waitFor();
    assert.equal(await p.locator("#reserved").innerText(),"+1");
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log("Blog edition passed standalone and embedded controls, five screen sizes, no LAN requests.");
} finally {
  if(errors.length) console.error(errors.slice(0,3));
  await b.close();
}
