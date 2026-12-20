// Enter the default solo match through the same controls as a new player.
// Starting opens the field. The first order still starts the battle clock.
export async function startSolo(page) {
  const act=await page.evaluate(()=>matchMedia("(pointer:coarse)").matches?"tap":"click");
  await page.locator("#menu[open] #soloSetup #start")[act]();
  await page.locator("#menu").waitFor({state:"hidden"});
}
