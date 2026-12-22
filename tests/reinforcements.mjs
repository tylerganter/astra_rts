// Run after building. Test the standalone game through the same controls a player uses.
import {startSolo,holdStarter} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launchChrome} from "./peer-browser.mjs";
import {BASE_INCOME,ROSTER,SITE_INCOME} from "../src/battle.js";
import {SEAT_COLORS} from "../src/team-colors.js";

const url=pathToFileURL(resolve(process.env.FILE||"index.html")).href;
const output=process.env.SCREENSHOTS;
if(output) await mkdir(output,{recursive:true});
const errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const mobile of [false,true]) await check(mobile);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}

async function check(mobile) {
  const mode=mobile?"touch":"desktop",action=mobile?"tap":"click";
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,
    viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
  page.setDefaultTimeout(8000);
  page.on("pageerror",e=>errors.push(e.stack));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  // Drive only frame time, so real clicks and taps can target exact points in training.
  await page.addInitScript(()=>{
    let pending=[],time=0;
    window.requestAnimationFrame=cb=>pending.push(cb);
    window.advanceFrames=n=>{
      for(let i=0;i<n;i++) {
        time=(time||performance.now())+200;
        for(const cb of pending.splice(0)) cb(time);
      }
    };
  });
  const advance=seconds=>page.evaluate(n=>window.advanceFrames(n),Math.round(seconds*5));
  const press=selector=>page.locator(selector)[action]();
  const text=selector=>page.locator(selector).textContent();
  const gold=async(selector="#goldCount")=>Number(await text(selector));
  const shot=name=>output && page.screenshot({path:resolve(output,mode+"-"+name+".png")});
  const rows=page.locator("#trainingList [data-id]");
  const ids=()=>rows.evaluateAll(list=>list.map(row=>row.dataset.id));
  const refund=i=>rows.nth(i).locator(".refund")[action]();
  const progress=()=>page.locator("#sword .meter span").evaluate(el=>new DOMMatrix(el.style.transform).a);
  async function open(forge=false) {
    if(forge) await press("#upgrades");
    await press(forge?"#manageArmy":"#supply");
    assert.equal(await text("#menu h2"),"Reinforcements");
  }
  async function place([x,y]) {
    assert.ok(await page.locator("#menu").isHidden());
    assert.ok(await page.locator("#aim").isVisible());
    if(mobile) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await advance(1.4);
    assert.ok(await page.locator("#aim").isHidden());
    assert.equal(await page.locator("#supply.rallied").count(),1);
  }
  // Look for the player's opaque rally flag after the temporary order cue fades.
  const tint=SEAT_COLORS[0].slice(1).match(/../g).map(hex=>parseInt(hex,16));
  const flag=point=>page.locator("#field").evaluate((canvas,[[x,y],rgb])=>{
    const pixels=canvas.getContext("2d").getImageData(x-4,y-36,34,40).data;
    let matches=0;
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i+3]>230 && rgb.every((v,k)=>Math.abs(pixels[i+k]-v)<5)) matches++;
    }
    return matches>20;
  },[point,tint]);
  await page.goto(url);
  await startSolo(page);
  await page.locator("#sword").waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await advance(.2);
  const first=mobile?[262,470]:[460,435],second=mobile?[124,469]:[472,263];
  await open();
  assert.ok(await page.locator("#clearRally").isHidden());
  await press("#setRally");
  await place(first);
  assert.ok(await flag(first));
  await open(true);
  await press("#setRally");
  await place(second);
  assert.ok(!await flag(first) && await flag(second));
  await open();
  await press("#setRally");
  if(mobile) await press("#aim button");
  else await page.keyboard.press("Escape");
  await advance(.2);
  assert.ok(await page.locator("#aim").isHidden() && await flag(second));
  await open();
  await press("#clearRally");
  assert.ok(await page.locator("#clearRally").isHidden());
  await press("#armyBack");
  await advance(1);
  assert.ok(!await flag(second));
  assert.equal(await page.locator("#supply.rallied").count(),0);

  // Placing a rally by itself doesn't start the battle. The initial squad
  // holds position while the castle funds both recruits.
  if(mobile) {await open();await press("#setRally")}
  else await page.keyboard.press("r");
  await place(mobile?[341,372]:[683,539]);
  assert.equal(await text("#clock"),"00:00");
  assert.equal(await gold(),0);
  await holdStarter(page,action);
  await advance(30);
  assert.equal(await gold(),30*BASE_INCOME);
  await press("#sword");
  await press("#bow");
  const remaining=30*BASE_INCOME-ROSTER.sword.cost-ROSTER.bow.cost;
  assert.equal(await gold(),remaining);
  assert.equal(await text("#reserved"),"+2");
  await advance(1.2);
  const partial=await progress();
  assert.ok(partial>.35 && partial<.45);
  await open();
  const [sword,bow]=await ids();
  assert.ok(sword && bow && sword!==bow);
  assert.deepEqual(await rows.locator("strong").allTextContents(),[ROSTER.sword.name,ROSTER.bow.name]);
  await shot("reinforcements");
  const balance=await gold("#armyGold");
  assert.equal(balance,remaining+Math.floor(1.2*BASE_INCOME));
  await advance(3);
  assert.equal(await gold("#armyGold"),balance);
  await refund(1);
  assert.deepEqual(await ids(),[sword]);
  assert.equal(await gold("#armyGold"),balance+ROSTER.bow.cost);
  await press("#armyBack");
  assert.equal(await gold(),balance+ROSTER.bow.cost);
  assert.equal(await progress(),partial);
  assert.equal(await text("#reserved"),"+1");

  // Cancel a partly trained squad with another of the very same type waiting.
  await press("#sword");
  await open();
  const [old,fresh]=await ids();
  assert.equal(old,sword);
  assert.ok(fresh && fresh!==old);
  const before=await gold("#armyGold");
  assert.equal(before,balance+ROSTER.bow.cost-ROSTER.sword.cost);
  await refund(0);
  assert.deepEqual(await ids(),[fresh]);
  await press("#armyBack");
  assert.equal(await gold(),before+ROSTER.sword.cost);
  assert.equal(await progress(),0);
  await advance(ROSTER.sword.build-.2);
  assert.equal(await text("#squadCount"),"1");
  await advance(.4);
  assert.equal(await text("#squadCount"),"2");
  assert.equal(await text("#reserved"),"");
  await advance(13);
  assert.equal(await text("#income"),"+"+(BASE_INCOME+SITE_INCOME)+"/s");
  assert.match(await text("#siteName"),/flag claimed/i);
  await shot("rally-capture");

  await press("#bow");
  assert.equal(await text("#reserved"),"+1");
  for(const selector of ["#pause","#new","#start"]) await press(selector);
  await advance(1);
  assert.equal(await text("#clock"),"00:00");
  assert.equal(await gold(),0);
  assert.equal(await text("#squadCount"),"1");
  assert.equal(await text("#reserved"),"");
  assert.equal(await page.locator("#supply.rallied").count(),0);
  await open();
  assert.deepEqual(await ids(),[]);
  assert.ok(await page.locator("#clearRally").isHidden());
  // A shortfall notice follows the same displayed balance as the card.
  // Buy a 140-gold rider, then try to buy a 70-gold sword squad.
  await press("#armyBack");
  await holdStarter(page,action);
  await advance(30);
  await press("#horse");
  await press("#sword");
  assert.equal(await text("#toast"),"Need 30 more gold");
  await advance(3.6);
  assert.equal(await text("#toast"),"Need "+(ROSTER.sword.cost-await gold())+" more gold");
  await advance(30/BASE_INCOME-3.6+.2);
  assert.ok(await gold()>=ROSTER.sword.cost);
  assert.equal(await page.locator("#toast.show").count(),0);
  await page.close();
  console.log(mode+" rally placement, queue refunds, automatic bridge capture and game reset passed.");
}
