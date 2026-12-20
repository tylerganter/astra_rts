// Capture the very first published game from its untouched source HTML.
// git -C ~/code/tylerganter/blog show 09199de:assets/battle-of-dawnford.html > test-output/archive/first-playable.html
import {launchChrome} from "./peer-browser.mjs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
import assert from "node:assert/strict";

await mkdir("blog/assets/images",{recursive:true});
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  await p.route(/^https?:/,r=>r.abort());
  p.on("pageerror",e=>console.error(e.message.slice(0,160)));
  await p.goto(pathToFileURL(resolve("test-output/archive/first-playable.html")).href);
  await p.evaluate(()=>document.fonts.ready);
  await p.locator("#cards button").first().waitFor({timeout:9000});
  assert.equal(await p.title(),"Battle of Dawnford");
  await p.waitForTimeout(500);
  await p.screenshot({type:"jpeg",quality:92,path:"blog/assets/images/battle-of-dawnford-original.jpg"});
  console.log("Original opening frame captured",await p.locator("#clock").textContent());
} finally {
  await b.close();
}
