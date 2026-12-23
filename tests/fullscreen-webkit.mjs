// Playwright's mobile WebKit emulation disables the Fullscreen API.
// Use real WebKit fullscreen with tablet dimensions and touch input.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {webkit} from "playwright-core";
import {holdStarter} from "./start-solo.mjs";

const url="https://fullscreen.test/game.html";
const html=await readFile("blog/assets/bloom-vs-gloam.html","utf8");
const browser=await webkit.launch();
try {
  const p=await browser.newPage({hasTouch:true,viewport:{width:1194,height:834}});
  const errors=[];
  p.on("pageerror",error=>errors.push(error.message));
  p.setDefaultTimeout(12000);
  await p.route("**/*",r=>r.request().url()===url?r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await p.goto(url);
  const tap=id=>p.tap("#"+id);
  async function toggle(enter,button) {
    await tap("fullscreen");
    await p.waitForFunction(on=>!!document.fullscreenElement===on,enter);
    await p.waitForSelector(enter?"#fullscreen .contract":"#fullscreen .expand");
    // An obscured dialog still reports open, visible and modal. Check the
    // actual target a tap would hit, then use the control below.
    await p.waitForFunction(id=>{
      const el=document.getElementById(id),r=el.getBoundingClientRect();
      return document.querySelector("#menu:modal") && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },button,{timeout:3000});
  }
  await p.tap('[data-faction="2"]');
  await p.tap('[data-map="1"]');
  await toggle(true,"start");
  assert.equal(await p.getAttribute("#realms .chosen","data-faction"),"2");
  assert.equal(await p.getAttribute("#mapChoices .chosen","data-map"),"1");
  await tap("start");
  await holdStarter(p,"tap");
  await p.waitForFunction(()=>document.getElementById("clock").textContent!=="00:00");
  await tap("pause");
  const clock=await p.innerText("#clock");
  await toggle(false,"resume");
  await p.tap('[data-lang="it"]');
  await toggle(true,"resume");
  await p.setViewportSize({width:834,height:1194});
  assert.equal(await p.innerText("#clock"),clock);
  await tap("resume");
  await p.waitForFunction(before=>document.getElementById("clock").textContent!==before,clock);
  await tap("pause");
  await p.evaluate(()=>document.exitFullscreen());
  await p.waitForSelector('#fullscreen[aria-pressed="false"]');
  await tap("new");
  await toggle(true,"start");
  await tap("back");
  await tap("resume");
  await tap("all");
  assert.ok(await p.isVisible("#orders"));
  assert.deepEqual(errors,[]);
  console.log("WebKit touch fullscreen passed in setup, Settings and New battle, including rotation and resumed play.");
} finally {await browser.close()}
