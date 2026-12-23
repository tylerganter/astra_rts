import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {launchChrome,save} from "./peer-browser.mjs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {mkdir} from "node:fs/promises";
import {ROSTER} from "../src/battle.js";
import {SEAT_COLORS} from "../src/team-colors.js";

const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
const dir="test-output";
await mkdir(dir,{recursive:true});
const file=pathToFileURL(resolve("index.html")).href;
async function setup(width,height,touch=false) {
  const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
  p.on("pageerror",e=>errors.push(e.stack));
  p.on("console",m=>{ if(m.type()==="error") errors.push(m.text()) });
  p.setDefaultTimeout(14000);
  await p.goto(file);
  await startSolo(p);
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForSelector("#sword");
  return p;
}
const shot=(p,name)=>p.screenshot({path:dir+"/"+name+".png"});
const waitForArmy=(p,count,queued=0)=>p.waitForFunction(([active,reserved])=>
  document.getElementById("squadCount").textContent===String(active) &&
  document.getElementById("reserved").textContent===(reserved?"+"+reserved:""),
  [count,queued],{timeout:45000});
const waitForTime=(p,seconds)=>p.waitForFunction(target=>{
  const [minutes,seconds]=document.getElementById("clock").textContent.split(":").map(Number);
  return 60*minutes+seconds>=target;
},seconds,{timeout:45000});
// The transparent overlay contains the actual unit markers and keep bars.
// Check it independently of the 3D scene, including the concealed keep.
async function visibleTeams(p,expected) {
  const visible=await p.locator("#field").evaluate((canvas,palette)=>{
    const {width,height}=canvas;
    const pixels=canvas.getContext("2d").getImageData(0,0,width,height).data;
    const colors=palette.map(hex=>parseInt(hex.slice(1),16)),teams=[0,0];
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i+3]!==255) continue;
      const team=colors.indexOf(pixels[i]<<16 | pixels[i+1]<<8 | pixels[i+2]);
      if(team!==-1) teams[team]++;
    }
    return teams.map(n=>n>20);
  },SEAT_COLORS.slice(0,2));
  assert.deepEqual(visible,expected,"Only teams in sight have markers");
}
async function openCastle(p,side) {
  await p.mouse.click(side?1159:207,325);
  await p.locator('.upgradeRow.attention[data-row="castle"]').waitFor();
  assert.equal(await p.locator("#treasury").innerText(),"0");
  const buy=p.locator("#upgrade-castle");
  await buy.click();
  assert.match(await p.locator("#forgeMessage").innerText(),/Need \d+ more gold/);
  assert.equal(await p.locator("#treasury").innerText(),"0");
  assert.equal(await p.locator('[data-row="castle"] strong').innerText(),"Castle I");
  assert.equal(await p.locator(".levels .full").count(),0);
  await p.locator("#forgeBack").click();
}
async function solo() {
  const p=await setup(1366,768);
  const click=s=>p.locator("#"+s).click();
  const val=s=>p.locator("#"+s).textContent();
  assert.equal(await val("clock"),"00:00");
  await waitForArmy(p,1);
  await visibleTeams(p,[true,false]);
  await openCastle(p,0);
  assert.equal(await p.innerText("#caption"),"Move your squad to earn gold");
  await p.keyboard.press("z");
  assert.match(await val("toast"),/Need 70 more gold.*Move your squad/);
  assert.equal(await val("reserved"),"");
  assert.equal(await val("clock"),"00:00");
  await click("all");
  await p.waitForSelector("#orders");
  await p.mouse.click(679,353);
  await p.waitForFunction(()=>document.getElementById("clock").textContent!=="00:00");
  await shot(p,"move");
  await click("pause");
  const frozen=await val("clock");
  await p.waitForTimeout(1100);
  assert.equal(await val("clock"),frozen);
  assert.equal(await p.locator("#music").getAttribute("aria-pressed"),"false");
  await click("music");
  assert.equal(await p.locator("#music").getAttribute("aria-pressed"),"true");
  await click("music");
  await click("help");
  await shot(p,"guide");
  await click("back");
  await click("new");
  await p.locator('#realms [data-faction="1"]').click();
  await p.locator("#level button").first().click();
  await shot(p,"new");
  await click("start");
  assert(await p.locator(".crest .faction1").count());
  await waitForArmy(p,1);
  await visibleTeams(p,[false,true]);
  await openCastle(p,0);
  await click("all");
  await p.waitForSelector("#orders");
  await shot(p,"hold-before");
  await click("hold");
  await shot(p,"hold-after");
  assert.equal(await val("toast"),"Holding position");
  await click("pause");
  await click("new");
  await p.locator("#realms button").first().click();
  await p.locator("#level button").first().click();
  await click("start");
  // A repeated portrait shows both the remaining time and the stack size.
  // Send the starter to the public grove. Training reinforcements no longer
  // gives free income. In V3 the player has to take this site on the map.
  await waitForArmy(p,1);
  await click("all");
  await p.mouse.click(466,165);
  await click("clear");
  await save(p,2*ROSTER.sword.cost);
  await click("sword");
  await p.keyboard.press("z");
  await waitForArmy(p,1,2);
  assert.match(await p.locator("#sword.training .queueTag").innerText(),/^\d+s ×2$/);
  await p.keyboard.press("z");
  assert.match(await val("toast"),/more gold/);
  await shot(p,"training");
  await waitForArmy(p,2,1);
  await waitForArmy(p,3);
  await p.waitForFunction(()=>document.querySelector("#income").innerText==="+7.5/s",null,{timeout:4500});
  await click("all");await click("attack");
  await shot(p,"charge");
  await save(p,ROSTER.bow.cost);
  await click("bow");
  await waitForTime(p,18);
  await visibleTeams(p,[true,true]);
  await p.keyboard.press("p");
  await p.locator("#powerBook").waitFor();
  assert.equal(await p.locator(".powerPath button").count(),4);
  await p.locator('[data-tier="3"]').click();
  assert.ok(await p.locator('[data-learn="solar"]').isDisabled());
  await click("powerBack");
  await waitForTime(p,20);
  await shot(p,"melee");
  await click("clear");
  await p.mouse.move(240,130);
  await p.mouse.down();
  await p.mouse.move(1220,510,{steps:5});
  await p.mouse.up();
  await p.waitForSelector("#orders");
  await click("attack");
  console.log("Single-player controls ✓");
  if(process.env.FULL) {
    const start=Date.now();
    // Regroup after the first push so fresh recruits can fight together.
    const mix=["sword","bow","pike","sword"],powers=["heal","meteor","stampede","solar"];
    let i=0,recruits=0,learned=0,marching=false;
    while(Date.now()-start<240000 && !await p.locator("dialog[open]").count()){
      console.log(await val("clock"),"squads",await val("squadCount"),"gold",await val("goldCount"));
      if(i===2) await shot(p,"full-battle");
      if(await p.locator("dialog[open]").count()) break;
      const next=mix[recruits%mix.length];
      if(+await val("goldCount")>=ROSTER[next].cost) {
        await click(next);
        recruits++;
      }
      const army=+await val("squadCount");
      if(army>=7) marching=true;
      if(army<=1) marching=false;
      if(marching) {
        if(await p.locator("#all span").textContent()==="Select all") await p.keyboard.press("g");
        await p.keyboard.press("f");
      }
      if(await p.locator("#powers.ready").count()) {
        await click("powers");
        await p.locator('[data-learn="'+powers[learned]+'"]').click();
        learned++;
      }
      for(const spell of powers.slice(0,learned)) {
        if(await p.locator("#"+spell+":not(.cooling)").count()) {
          await click(spell);
          await p.mouse.click(1070,338);
        }
      }
      i++;
      await p.waitForTimeout(3800);
    }
    await p.locator("dialog[open] #again").waitFor();
    console.log("Match result",await p.locator("dialog").innerText());
    await shot(p,"result");
    assert.equal(await p.locator("dialog h2").innerText(),"Victory");
    await click("again");
    assert.equal(await val("clock"),"00:00");
    await waitForArmy(p,1);
    await visibleTeams(p,[true,false]);
    assert.equal(await val("goldCount"),"0");
    assert.equal(await p.locator(".queued").count(),0);
    assert.equal(await p.locator("#spells button").count(),0);
    assert.equal(await val("powerPoints"),"0/200");
  }
  await p.close();
}
async function touch() {
  const p=await setup(390,844,true);
  const tap=s=>p.locator("#"+s).tap();
  await waitForArmy(p,1);
  await visibleTeams(p,[true,false]);
  await tap("all");
  await p.waitForSelector("#orders");
  await shot(p,"selected-phone");
  await p.touchscreen.tap(44,372);
  await tap("hold");
  await tap("clear");
  await save(p,ROSTER.bow.cost+ROSTER.sword.cost);
  await tap("bow");
  await tap("sword");
  await waitForArmy(p,1,2);
  assert.equal(await p.locator("#sword.queued .queueTag").innerText(),"#2");
  await shot(p,"training-phone");
  await waitForArmy(p,2,1);
  assert.ok(await p.locator("#sword.training").isVisible());
  await tap("all");
  await tap("attack");
  await tap("powers");
  await p.waitForSelector("#powerBook");
  assert.ok(await p.locator('[data-learn="heal"]').isDisabled());
  assert.ok(await p.locator('[data-learn="scout"]').isDisabled());
  await tap("powerBack");
  assert.equal(await p.locator("#spells button").count(),0);
  await shot(p,"melee-phone");
  await tap("pause");
  await tap("friend");
  await p.waitForSelector("#lobbyExit");
  assert.match(await p.locator("#lobby").innerText(),/npm start/);
  await tap("lobbyExit");
  if(await p.locator("dialog[open]").count()) await tap("resume");
  await p.setViewportSize({width:844,height:390});
  await p.waitForTimeout(400);
  await shot(p,"rotated");
  await p.close();
  console.log("Touch, powers, offline invite, orientation ✓");
}
try {
  await touch();
  await solo();
  assert.deepEqual(errors,[]);
  console.log("All browser checks passed.");
} finally {
  if(errors.length) console.error(errors.slice(0,3));
  await b.close();
}
