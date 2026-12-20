// A promotion used to hide the north crossing on Prism Crossing.
// Exercise the actual tower button with its panel open, then closed.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture(),b=await launchChrome(["--enable-unsafe-swiftshader"]);
try{
  const p=await b.newPage({reducedMotion:"reduce"});
  const sizes=[[851,580],[1024,600],[1136,640],[1280,720],[1366,768],[1440,900],[1920,1080]];
  await p.route("**/*",r=>r.fulfill({body:html,contentType:"text/html"}));
  await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await p.goto("https://toast.invalid/");
  await p.click("#start");
  await p.evaluate(()=>document.fonts.ready);
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    const issues=await p.evaluate(()=>{
      const {b,w,overlay}=game;
      w.resize();overlay.resize();
      const site=b.towers.find(s=>!s.grove && s.z<0);
      const toast=document.getElementById("toast"),problems=[];
      const check=message=>{
        game.notify(message);
        const r=toast.getBoundingClientRect();
        for(const el of document.querySelectorAll("#resources,#upgrades,#powers,nav,#sitePanel")){
          const t=el.getBoundingClientRect();
          if(t.width && t.right>r.left && t.left<r.right && t.bottom>r.top && t.top<r.bottom)
            problems.push(el.id||el.tagName);
        }
        if(!overlay.siteMarks.some(m=>m.site===site && m.y-m.r>r.bottom))
          problems.push("covered the tower button with "+message);
      };
      Object.assign(site,{side:b.player,hp:100,max:100});
      game.site.close();
      for(const inspect of [false,true]){
        if(inspect)game.site.open(site);
        game.draw(0);
        check("Guado del prisma · Cerca l’oro nei cerchi di funghi ambrati");
        check("Briar · Level 2");
      }
      game.site.close();
      toast.classList.remove("show");
      if(!+getComputedStyle(document.getElementById("title")).opacity)problems.push("title did not return");
      return problems;
    });
    assert.deepEqual(issues,[],width+"×"+height+": "+issues.join(", "));
  }
  console.log("Desktop notices leave the north crossing clear at "+sizes.length+" sizes.");
}finally{await b.close()}
