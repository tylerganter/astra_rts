import assert from "node:assert/strict";
import {MAPS,supportsTeams} from "../src/maps.js";
import {invitationParams} from "../src/network.js";

// A saved link should open the setup screen, and a shared QR should
// still offer the same room without sending its code to the server.
export async function checkGameRedirects(page,game) {
  const invite=invitationParams("a".repeat(48),MAPS.findIndex(supportsTeams),true);
  for(const [old,suffix,selector] of [
    ["battle-of-dawnford.html","","#soloSetup"],
    ["bloom-vs-gloam.html","?source=qr#"+invite,"#lobby #teamPreference"]
  ]) {
    await page.goto(new URL(old,game).href+suffix,{waitUntil:"commit"});
    await page.waitForURL(game+suffix);
    await page.locator(selector).waitFor();
    assert.equal(page.url(),game+suffix);
  }
}

// The prompt is the author's. Preserve the blog's AI disclosure and text
// color even when the site theme overrides emphasis and bold text.
export async function checkAttribution(page) {
  const article=page.locator(".post-content");
  const disclaimer=article.locator("> p:first-child em");
  assert.match(await disclaimer.innerText(),/Disclaimer: This post was AI-generated\./);
  const color=await disclaimer.locator("span").evaluate(el=>getComputedStyle(el).color);
  assert.equal(color,"rgb(184, 212, 178)");
  const quote=article.locator("> p").filter({hasText:"Using HTML and Three.js"});
  assert.notEqual(await quote.evaluate(el=>getComputedStyle(el).color),color);
  const copy=article.locator(".bloom-copy");
  assert.doesNotMatch(await copy.innerText(),/\b(I|me|my|mine|we|our)\b/i);
  assert.ok(await copy.locator("p, em, strong").evaluateAll((els,c)=>
    els.length>=2 && els.every(el=>getComputedStyle(el).color===c),color));
}

// The post must stay a light, static article until the reader decides to play.
export async function checkPreview(page,game,width,label) {
  const preview=page.locator("a.bloom-preview"),shot=preview.locator("img");
  assert.equal(await page.locator("iframe").count(),0);
  assert.equal(await page.locator('a[href*="bloom-vs-gloam-v"]').count(),0,"The blog should only offer the current game");
  assert.equal(await preview.evaluate(el=>el.href),game);
  const image=new URL("images/bloom-vs-gloam-battle.webp",game).href;
  await preview.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  assert.deepEqual(await shot.evaluate(async el=>{
    await el.decode();
    const rect=el.getBoundingClientRect();
    return [el.currentSrc,el.naturalWidth,el.naturalHeight,rect.left>=0 && rect.right<=innerWidth+1,
      rect.width>innerWidth*.35,el.alt.length>0,getComputedStyle(el).cursor];
  }),[image,1920,1033,true,true,true,"pointer"]);
  assert.equal(await page.evaluate(url=>performance.getEntriesByName(url).length,game),0,"Post downloaded game on its own");
  await page.screenshot({path:"test-output/"+label+"-post-"+width+".png"});
  return preview;
}

export async function enterGame(page,control,game,act) {
  await control[act]();
  await page.waitForURL(game);
  await page.locator("#menu[open] #start").waitFor();
  assert.equal(await page.locator("#mapChoices button").count(),3);
  assert.equal(await page.locator("#realms button").count(),4);
  assert.equal(await page.locator("#sword").isVisible(),false);
  await page.locator("#start")[act]();
  await page.locator("#sword").waitFor();
}
