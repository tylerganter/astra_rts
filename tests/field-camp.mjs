// Use the normal HUD with a stopped clock so a touch can straddle deployment.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {CAMP,ROSTER} from "../src/battle.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

const html=await gameFixture(),folder="test-output/field-camp";
await mkdir(folder,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
try {
  for(const [width,height,lang] of [[1440,830,"en"],[1024,768,"it"],[390,844,"en"],[844,390,"it"],
    [768,1024,"it"],[568,320,"en"],[320,568,"it"],[290,454,"it"]]) {
    const touch=width<1100,tag=width+"-"+lang;
    const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    p.on("pageerror",e=>errors.push(e.stack));
    await p.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://camp.invalid/");
    await startSolo(p);
    await p.evaluate(async()=>{
      await document.fonts.ready;
      const b=new game.b.constructor(0,1,true);
      b.gold[0]=1000;
      b.towers[2].side=0;
      b.capture(0);
      game.reset(b);
      game.all();game.hold();game.site.open(b.towers[2]);
      game.updateUI();game.draw(0);
    });
    const press=()=>p.locator("#campAction")[touch?"tap":"click"]({timeout:3000});
    const snapshot=async stage=>{
      const ui=await p.evaluate(()=>{
        const el=id=>document.getElementById(id);
        const panel=el("sitePanel"),button=el("campAction");
        const rect=panel.getBoundingClientRect(),r=button.getBoundingClientRect();
        return {action:button.dataset.action,price:!el("campPrice").parentNode.hidden,
          visible:!panel.hidden && rect.left>=-1 && rect.right<=innerWidth+1 && rect.top>=0 &&
            rect.bottom<=innerHeight && panel.scrollWidth<=panel.clientWidth+1 &&
            button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
          width:[rect.width,panel.scrollWidth],held:[...game.selected][0]?.hold};
      });
      await p.screenshot({path:folder+"/"+tag+"-"+stage+".png"});
      assert.ok(ui.visible && ui.held,tag+" "+stage+" "+JSON.stringify(ui));
      assert.equal(ui.price,stage==="build");
      return ui.action;
    };
    assert.equal(await snapshot("build"),"build");
    await press();
    assert.equal(await p.evaluate(()=>game.b.gold[0]),1000-CAMP.cost);
    await p.evaluate(seconds=>{
      const {b}=game;
      b.capture(seconds);
      game.processEvents();game.updateUI();game.draw(0);
    },CAMP.build);
    assert.equal(await snapshot("ready"),"pause");
    await press();
    assert.equal(await p.evaluate(()=>game.b.towers[2].campPaused),true);
    assert.equal(await snapshot("paused"),"resume");
    await press();
    assert.equal(await p.evaluate(()=>game.b.towers[2].campPaused),false);
    assert.deepEqual(await p.evaluate(()=>{
      const {b}=game,s=b.towers[2];
      const job=b.recruit(0,"pike");b.train(0,job.remaining);
      const u=b.army(0).at(-1);
      return [s.camp,u.x===s.x && u.z===s.z];
    }),[CAMP.charges-1,true]);
    // Let the last deployment land after pointer-down but before click.
    // A stale “Use castle” tap must never buy the next camp for 180 gold.
    const wallet=await p.evaluate(()=>{
      const {b}=game;
      b.towers[2].camp=1;
      game.updateUI();
      document.querySelector("#campAction").addEventListener("pointerdown",()=>{
        const job=b.recruit(0,"sword");
        b.train(0,job.remaining);
        game.updateUI();
      },{once:true});
      return b.gold[0];
    });
    await press();
    assert.deepEqual(await p.evaluate(()=>[game.b.towers[2].camp,game.b.gold[0]]),[0,wallet-ROSTER.sword.cost]);
    await p.close();
    console.log(tag,"camp purchase, pause, resume, deployment and interrupted tap passed");
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
