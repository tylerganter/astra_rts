import assert from "node:assert/strict";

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
