// Check the interactive HUD rather than just counting its buttons. These
// include the narrowest actual blog embed and the 3:2 desktop embed.
import {launchChrome} from "./peer-browser.mjs";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const dir="test-output";
await mkdir(dir,{recursive:true});
const sizes=["390x844","844x390","290x454","523x296","675x448","320x568","1440x900"];
const it=process.env.LANG_TEST==="it";
const file=pathToFileURL(resolve(process.env.FILE||"index.html")).href;
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
try {
  const p=await b.newPage({hasTouch:true,isMobile:true});
  p.setDefaultTimeout(5500);
  p.on("pageerror",e=>errors.push(e.message));
  if(it) await p.addInitScript(()=>localStorage.setItem("bloom-language","it"));
  await p.goto(file);
  await p.evaluate(()=>document.fonts.ready);
  await p.locator("#sword").waitFor();
  const shot=async(name,size)=>{
    const issues=await p.evaluate(()=>{
      const dialog=document.querySelector("dialog");
      const root=dialog.open?dialog:document.querySelector("#game");
      const issues=[];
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
      return issues;
    });
    if(issues.length) errors.push({name,size,issues});
    await p.screenshot({path:dir+(it?"/it-":"/")+name+"-"+size+".png"});
  };
  await p.tap("#supply");
  await p.tap("#setRally");
  await p.touchscreen.tap(0.5*p.viewportSize().width,0.4*p.viewportSize().height);
  await p.tap("#bow");
  await p.tap("#sword");
  await p.tap("#supply");
  for(const size of sizes) {
    const [width,height]=size.split("x").map(Number);
    await p.setViewportSize({width,height});
    await p.waitForTimeout(150);
    await shot("training-menu",size);
  }
  await p.tap("#armyBack");
  await p.tap("#upgrades");
  for(const size of sizes) {
    const [width,height]=size.split("x").map(Number);
    await p.setViewportSize({width,height});
    await p.waitForTimeout(150);
    await shot("gear-menu",size);
  }
  await p.tap("#forgeBack");await p.tap("#all");
  for(const size of sizes) {
    const [width,height]=size.split("x").map(Number);
    await p.setViewportSize({width,height});
    await p.waitForTimeout(150);
    await shot("active",size);
  }
  assert.deepEqual(errors,[]);
  console.log("Training, upgrades and battlefield controls passed at",sizes.join(", "));
} finally {await b.close()}
