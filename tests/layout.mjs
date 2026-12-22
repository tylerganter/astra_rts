// Check touch targets across phones, split-screen windows and desktop.
import {startSolo,holdStarter} from "./start-solo.mjs";
import {launchChrome,save} from "./peer-browser.mjs";
import {ROSTER} from "../src/battle.js";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const dir="test-output";
await mkdir(dir,{recursive:true});
const sizes=["390x844","844x390","290x454","523x296","675x448","320x568","568x320","852x586","1440x900"];
const it=process.env.LANG_TEST==="it";
const file=pathToFileURL(resolve(process.env.FILE||"blog/assets/bloom-vs-gloam.html")).href;
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
try {
  const p=await b.newPage({hasTouch:true,isMobile:true});
  p.setDefaultTimeout(5500);
  p.on("pageerror",e=>errors.push(e.message));
  if(it) await p.addInitScript(()=>localStorage.setItem("bloom-language","it"));
  await p.goto(file);
  await startSolo(p);
  await p.evaluate(()=>document.fonts.ready);
  await p.locator("#sword").waitFor();
  const shot=async(name,size)=>{
    const issues=await p.evaluate(()=>{
      const dialog=document.querySelector("dialog");
      const root=dialog.open?dialog:document.querySelector("#game");
      const issues=[];
      if(!dialog.open) {
        const deck=root.querySelectorAll("#cards .card");
        if(deck.length!==7) issues.push("Expected seven recruit cards");
        for(const card of deck) {
          const r=card.getBoundingClientRect(),price=card.querySelector(".price").getBoundingClientRect();
          if(r.width<36 || r.height<44) issues.push(card.id+" touch target too small");
          if(price.left<r.left-.5 || price.right>r.right+.5) issues.push(card.id+" price clipped");
        }
      }
      for(const el of root.querySelectorAll("button")) {
        const rect=el.getBoundingClientRect();
        if(!rect.width || !rect.height) continue;
        const who=el.id||el.className;
        if(rect.x<-.5 || rect.right>innerWidth+.5) issues.push(who+" exceeds window");
        if(rect.top<0 || rect.bottom>innerHeight) {
          if(!dialog.open) issues.push(who+" outside window");
          continue;
        }
        const at=document.elementFromPoint(rect.x+rect.width*.5,rect.y+rect.height*.5);
        if(!el.contains(at) && (!dialog.open || dialog.contains(at))) issues.push(who+" behind "+(at?.id||at?.className));
        if(el.scrollWidth>el.clientWidth+3 && !el.classList.contains("card") && !el.classList.contains("spell")) issues.push(who+" overflow "+(el.scrollWidth-el.clientWidth));
      }
      if(dialog.open && dialog.scrollWidth>dialog.clientWidth+1) issues.push("dialog horizontal overflow");
      if(dialog.open && dialog.querySelector("#lobbySetup") && innerWidth>=500 && dialog.scrollHeight>dialog.clientHeight+1)
        issues.push("lobby controls clipped by "+(dialog.scrollHeight-dialog.clientHeight)+"px");
      return issues;
    });
    if(issues.length) errors.push({name,size,issues});
    if(process.env.SCREENSHOTS!=="0") await p.screenshot({path:dir+(it?"/it-":"/")+name+"-"+size+".png"});
  };
  const sizesFor=async name=>{
    for(const size of sizes) {
      const [width,height]=size.split("x").map(Number);
      await p.setViewportSize({width,height});
      await p.waitForTimeout(150);
      await shot(name,size);
    }
  };
  await sizesFor("opening");
  await p.tap("#pause");
  await p.tap("#new");
  await p.tap('#soloSetup button[data-faction="2"]');
  await p.tap('#soloSetup button[data-map="1"]');
  await sizesFor("battle-setup");
  await p.tap("#back");
  await p.tap("#friend");
  if (await p.isVisible("#lobbyGo")) {
    await p.tap('#lobby button[data-faction="3"]');
    await p.tap('#lobby button[data-map="2"]');
  } else assert.match(await p.innerText("#lobby"),/npm start/);
  await sizesFor("host-setup");
  await p.tap("#lobbyExit");
  await p.tap("#resume");
  await p.tap("#supply");
  await p.tap("#setRally");
  await p.touchscreen.tap(0.5*p.viewportSize().width,0.4*p.viewportSize().height);
  await holdStarter(p,"tap");
  await save(p,ROSTER.bow.cost+ROSTER.sword.cost);
  await p.tap("#bow");
  await p.tap("#sword");
  await p.tap("#supply");
  assert.equal(await p.locator("#trainingList [data-id]").count(),2);
  await sizesFor("training-menu");
  await p.tap("#armyBack");
  await p.tap("#upgrades");
  await sizesFor("gear-menu");
  await p.tap("#forgeBack");await p.tap("#all");
  await sizesFor("active");
  assert.deepEqual(errors,[]);
  console.log(it?"IT":"EN","Opening, setup, lobby, training, upgrades and battlefield controls passed at",sizes.join(", "));
} finally {await b.close()}
