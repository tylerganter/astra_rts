import {channel} from "node:diagnostics_channel";
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {ROSTER,UPGRADES,BASE_INCOME} from "../src/battle.js";

export async function expectWelcome(page) {
  await page.waitForSelector("body.opening #menu[open] #soloSetup");
  for (const id of ["start","setupSettings","setupFriend"]) assert.ok(await page.isVisible("#"+id),id);
  assert.equal(await page.locator("#lobby, #menu[data-lobby]").count(),0);
  assert.equal(await page.textContent("#clock"),"00:00");
}

// A guest can back out before taking the seat. The invitation must be
// removed from the URL so Play a friend creates a fresh host room.
export async function cancelJoin(page,base,escape=false) {
  assert.ok(await page.isVisible("#lobby .mapReadout"));
  assert.equal(await page.locator("#soloSetup").count(),0);
  if (escape) await page.keyboard.press("Escape");
  else await page.tap("#lobbyExit");
  await expectWelcome(page);
  assert.equal(page.url(),base);
  // The lobby's Escape listener is detached. Game hotkeys should still be
  // inert until the visitor explicitly starts a solo game or joins a room.
  await page.keyboard.press("Escape");
  await page.keyboard.press("z");
  await expectWelcome(page);
  assert.equal(await page.textContent("#reserved"),"");
  await page.tap("#setupFriend");
  assert.equal(await page.locator("#lobby button[data-map]").count(),3);
  await page.tap("#lobbyExit");
  await expectWelcome(page);
}

export async function save(page,cost) {
  const timeout=30000+Math.ceil(cost/BASE_INCOME)*1000;
  await page.waitForFunction(n=>Number(document.querySelector("#goldCount").textContent)>=n,cost,{timeout});
}

export async function verifyLockedPowers(host,guest) {
  await Promise.all([host,guest].map(async(p,i)=>{
    assert.equal(await p.locator("#spells button").count(),0);
    await p.tap("#powers");
    assert.equal(await p.textContent("#combatPoints"),"0");
    assert.equal(await p.locator("#powerBook [data-tier]").count(),4);
    assert.equal(await p.locator("[data-learn]:disabled").count(),2);
    assert.ok(await p.locator('[data-learn="'+(i?"mirage":"heal")+'"]').isDisabled());
    await p.tap("#powerBack");
  }));
}

// Fight with the regular command buttons until both players earn their
// first power. No accelerated score, console commands or debug state.
export async function aimCombatPowers(host,guest,spells) {
  const pages=[host,guest];
  const limit=Date.now()+100000;
  let nextAttack=0;
  while (!(await Promise.all(pages.map(p=>p.isVisible("#powers.ready")))).every(Boolean)) {
    // Check for the unlock between orders so a wounded squad doesn't
    // fall in the time it takes us to issue another attack.
    if (Date.now()<nextAttack) {
      await guest.waitForTimeout(100);
      continue;
    }
    const scores=await Promise.all(pages.map(p=>p.textContent("#powerPoints")));
    assert.ok(Date.now()<limit,"Both sides should earn a power in combat, scores "+scores);
    await Promise.all(pages.map(async p=>{
      if (await p.isVisible("#closeSite")) await p.tap("#closeSite");
      if (+await p.textContent("#goldCount")>=ROSTER.bow.cost) await p.tap("#bow");
      if (+await p.textContent("#squadCount")===0) return;
      // In compact portrait the selected All button is intentionally
      // tucked away behind the active orders.
      if (!await p.locator("#all.selected").count()) {
        if (!await p.isVisible("#all") && await p.isVisible("#clear")) await p.tap("#clear");
        await p.tap("#all");
      }
      if (await p.isVisible("#attack")) await p.tap("#attack");
    }));
    nextAttack=Date.now()+2100;
  }
  await Promise.all(pages.map(async(p,i)=>{
    const id=spells[i];
    await p.tap("#powers");
    await p.tap('[data-learn="'+id+'"]');
    await p.tap("#"+id);
    await p.waitForSelector("#aim");
    assert.equal(await p.locator("#spells button").count(),1);
  }));
}

export async function verifyCast(p,id) {
  await p.waitForSelector("#"+id+".cooling");
  assert.ok(+await p.textContent("#"+id+" span")>0);
  assert.ok(await p.isHidden("#aim"));
}

// Both duels use the default camera, a portrait host and short landscape
// guest. Project their taps from the visible field, excluding the controls.
export async function tapGround(page,x,z) {
  const [px,py]=await page.evaluate(([x,z])=>{
    const top=document.querySelector("nav").getBoundingClientRect().bottom;
    const foot=document.querySelector("#cards").getBoundingClientRect().top;
    if (innerHeight>innerWidth) {
      const bottom=foot-document.querySelector("#commandDeck").offsetHeight-9;
      const scale=Math.max(5,Math.min(innerWidth/31,(bottom-top-18)/47.5));
      return [innerWidth/2+z*scale,(top+bottom)/2+4-x*scale*.81];
    }
    const scale=Math.max(5,Math.min(innerWidth/62,innerHeight/33,(foot-top-37)/21.4));
    return [innerWidth/2+x*scale,(top+foot-35)/2+z*scale*.735];
  },[x,z]);
  await page.touchscreen.tap(px,py);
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
  await tapGround(guest,10,4);
  await guest.waitForSelector("#supply.rallied");
  assert.equal(await host.locator("#supply.rallied").count(),0);
  await save(guest,ROSTER.horse.cost);
  await guest.tap("#horse");
  await guest.waitForSelector("#horse.training");
  await guest.tap("#supply");
  const item=guest.locator("#trainingList [data-id]");
  const id=Number(await item.getAttribute("data-id"));
  assert.ok(id>0);
  const gold=Number(await guest.textContent("#armyGold"));
  await item.locator(".refund").tap();
  await item.waitFor({state:"detached"});
  assert.ok(Number(await guest.textContent("#armyGold"))>=gold+ROSTER.horse.cost);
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
  assert.ok(await page.isVisible("#researchCurrent"));
  assert.ok(await page.isHidden("#refundUpgrade"));
  assert.equal(await page.locator(".upgradeRow button:not(:disabled)").count(),level===1?4:3);
  await page.waitForFunction(([selector,n])=>document.querySelectorAll(selector).length===n,[pips,level],{timeout:30000+UPGRADES[type].times[level-1]*1000});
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
