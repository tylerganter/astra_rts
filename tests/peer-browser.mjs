import {channel} from "node:diagnostics_channel";
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {ROSTER,UPGRADES} from "../src/battle.js";

export async function save(page,cost) {
  await page.waitForFunction(n=>Number(document.querySelector("#goldCount").textContent)>=n,cost,{timeout:90000});
}

export async function verifyLiveSettings(guest,host) {
  const locale=await host.getAttribute("html","lang");
  await guest.tap("#pause");
  assert.equal(await guest.locator("#friend").count(),0);
  assert.match(await guest.textContent(".gameState"),/Battle continues/);
  await guest.tap('#language [data-lang="it"]');
  assert.equal(await guest.getAttribute("html","lang"),"it");
  assert.equal(await guest.textContent("#prefTitle"),"Impostazioni");
  assert.match(await guest.textContent("#leave"),/Esci dal duello/);
  assert.match(await guest.textContent(".gameState"),/Senza pausa/);
  const before=await guest.evaluate(()=>[document.querySelector("#clock").textContent,Number(document.querySelector("#goldCount").textContent)]);
  await guest.waitForFunction(([time,gold])=>document.querySelector("#menu").open
    && document.querySelector("#clock").textContent!==time && +document.querySelector("#goldCount").textContent>gold,before,{timeout:7000});
  assert.equal(await host.getAttribute("html","lang"),locale);
  await guest.tap('#language [data-lang="en"]');
  assert.match(await guest.textContent("#leave"),/Leave duel/);
  await guest.tap("#resume");
  assert.equal(await guest.getAttribute("html","lang"),"en");
  assert.equal(await host.getAttribute("html","lang"),locale);
  console.log("Live Settings kept time and income running through local Italian and English changes.");
}

// Both transports use Gloam in a short landscape viewport for this player.
export async function setRallyAndRefund(guest,host) {
  await guest.tap("#supply");
  await guest.tap("#setRally");
  await guest.waitForSelector("#aim");
  const [x,y]=await guest.evaluate(()=>{
    const top=document.querySelector("nav").getBoundingClientRect().bottom;
    const foot=document.querySelector("#cards").getBoundingClientRect().top;
    const scale=Math.max(5,Math.min(innerWidth/62,innerHeight/33,(foot-top-37)/21.4));
    return [innerWidth/2+10*scale,(top+foot-35)/2+4*scale*.735];
  });
  await guest.touchscreen.tap(x,y);
  await guest.waitForSelector("#supply.rallied");
  assert.equal(await host.locator("#supply.rallied").count(),0);
  await guest.tap("#spore");
  await guest.waitForSelector("#spore.training");
  await guest.tap("#supply");
  const item=guest.locator("#trainingList [data-id]");
  const id=Number(await item.getAttribute("data-id"));
  assert.ok(id>0);
  const gold=Number(await guest.textContent("#armyGold"));
  await item.locator(".refund").tap();
  await item.waitFor({state:"detached"});
  assert.ok(Number(await guest.textContent("#armyGold"))>=gold+ROSTER.spore.cost);
  await guest.tap("#armyBack");
  assert.equal(await guest.textContent("#reserved"),"");
  assert.equal(await guest.textContent("#squadCount"),"1");
  return id;
}

export async function clearRally(page) {
  await page.tap("#supply");
  await page.tap("#clearRally");
  await page.waitForSelector("#supply:not(.rallied)");
  await page.tap("#armyBack");
}

// Play through the real economy and timed forge. A successful order returns
// to battle, so reopen the forge to check the level after research completes.
export async function research(page,type,level) {
  await save(page,UPGRADES[type].costs[level-1]);
  await page.tap("#upgrades");
  const pips='[data-row="'+type+'"] .full';
  assert.equal(await page.locator(pips).count(),level-1);
  await page.tap("#upgrade-"+type);
  await page.waitForFunction(()=>!document.querySelector("#menu").open);
  await page.waitForSelector('#upgrades.working[data-job="'+type+'"]');
  await page.tap("#upgrades");
  await page.waitForSelector('[data-row="'+type+'"] .pending');
  assert.equal(await page.locator(".upgradeRow button:not(:disabled)").count(),0);
  await page.waitForFunction(([selector,n])=>document.querySelectorAll(selector).length===n,[pips,level],{timeout:30000});
  assert.equal(await page.getAttribute("#upgrades","data-job"),"idle");
  assert.equal(await page.locator('[data-row="weapon"] .full').count(),0);
  await page.tap("#forgeBack");
}

// On macOS a detached Chrome helper can inherit a pipe after the headless
// browser exits. Node then delays the child's "close" event for minutes.
// Release only this launcher's pipes, only after its own process has exited.
export async function launchChrome(args) {
  const launches=channel("child_process");
  const observe=({process:child})=>child.once("spawn",()=>{
    if (!child.spawnargs.includes("--remote-debugging-pipe")) return;
    child.once("exit",()=>{
      const release=setTimeout(()=>child.stdio.forEach(pipe=>pipe?.destroy()),1000);
      release.unref();
      child.once("close",()=>clearTimeout(release));
    });
  });
  if (process.platform==="darwin") launches.subscribe(observe);
  try {
    return await chromium.launch({channel:process.env.CHROME_CHANNEL||"chrome",headless:true,args});
  } finally {
    if (process.platform==="darwin") launches.unsubscribe(observe);
  }
}
