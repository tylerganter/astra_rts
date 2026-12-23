// Verify that a struggling player gets a real, tappable hint exactly once.
// Only simulation time is accelerated. All actions use the normal controls.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {holdStarter} from "./start-solo.mjs";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
const html=await gameFixture(),out="test-output/tip";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
try {
  for(const [width,height,f,map,lang] of [
    [1366,768,0,0,"en"],[390,844,2,2,"it"],[290,454,3,1,"it"],
    [523,296,1,0,"en"],[568,320,2,2,"it"],[480,320,0,0,"it"],
    [1280,720,1,3,"it"],[1024,768,2,4,"en"],[768,1024,3,5,"it"],
    [390,844,1,4,"en"],[320,568,0,3,"it"],[568,320,3,5,"it"]
  ]) {
    const mobile=width<1000, act=mobile?"tap":"click";
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?"reduce":"no-preference"});
    p.setDefaultTimeout(7000);
    p.on("pageerror",e=>errors.push(String(e)));
    await p.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://coach.invalid/");
    await p.evaluate(()=>document.fonts.ready);
    const tap=id=>p.locator("#"+id)[act]();
    const advance=seconds=>p.evaluate(sec=>{
      for(let i=0;i<Math.round(30*sec);i++) game.b.step(1/30);
      game.now+=sec;
      game.processEvents();
      game.updateUI();
      game.draw(.05);
      return game.overlay.groveHint;
    },seconds);
    await tap('realms [data-faction="'+f+'"]');
    if(map>=3) await tap('mapSizes [data-scale="2"]');
    await tap('mapChoices [data-map="'+map+'"]');
    await tap("start");
    assert.match(await p.innerText("#toast.show"),map>=3?/minimap/:lang==="en"?/amber rings/:/funghi ambrati/);
    assert.equal(await p.innerText("#clock"),"00:00");
    // The toast passes pointer events through, so hit testing alone misses
    // text drawn over the squad count on narrow landscape screens.
    const covered=await p.locator("#toast.show").evaluate(toast=>{
      const t=toast.getBoundingClientRect();
      return [...document.querySelectorAll("#resources,#upgrades,#powers,nav,#all")].filter(el=>{
        const r=el.getBoundingClientRect();
        return Math.min(t.right,r.right)-Math.max(t.left,r.left)>1 &&
          Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>1;
      }).map(el=>el.id||el.localName);
    });
    assert.deepEqual(covered,[],`Opening hint overlaps controls at ${width}×${height} (${lang})`);
    // Inspecting a locked hero shows a safe first move without spending
    // gold, issuing orders or starting the clock. It survives a rematch.
    const hintHero=async()=>{
      const id=await p.evaluate(()=>game.b.heroType(game.b.player));
      await tap(id);
      assert.deepEqual(await p.evaluate(()=>{
        const g=game.overlay.groveHint;
        return [g?.grove,!!g?.hidden,g?.side,game.b.started,game.selected.size];
      }),[true,false,null,false,0]);
      assert.equal(await p.innerText("#goldCount"),"0");
      assert.match(await p.innerText("#toast.show"),/200/);
    };
    await hintHero();
    await holdStarter(p,act);
    await p.evaluate(()=>document.getElementById("toast").classList.remove("show"));
    assert.equal(await advance(13),null);
    const site=await advance(1.1);
    assert.ok(site?.grove && !site.hidden && site.side===null);
    assert.ok(site.x<0,"The closest neutral grove belongs on the left of a solo duel");
    assert.match(await p.innerText("#toast"),lang==="en"?/gold grove.*\+1\.5 gold/:/bosco.*\+1,5 oro/);
    const pos=await p.evaluate(arr=>{
      const [x,y]=game.w.screen(...arr).map(Math.round);
      const rect=document.getElementById("toast").getBoundingClientRect();
      return {x,y,element:document.elementFromPoint(x,y).id,covered:x>=rect.left && x<=rect.right && y>=rect.top && y<=rect.bottom};
    },[...siteAnchor(site,await p.evaluate(()=>game.w.portrait)),FRUIT_HEIGHT]);
    await p.screenshot({path:out+"/hint-"+map+"-"+width+".png"});
    assert.equal(pos.element,"field");
    assert.equal(pos.covered,false,"hint covers the grove at "+width);
    await tap("all");
    if(mobile) await p.touchscreen.tap(pos.x,pos.y);
    else await p.mouse.click(pos.x,pos.y);
    assert.equal(await advance(.2),null,"purposeful orders remove hint");
    if (await p.isVisible("#toast.show")) {
      // A movement order can reveal a nearby hidden site on the way out.
      assert.match(await p.textContent("#toast"),/Hidden grove found|Bosco nascosto scoperto/);
    }
    await advance(9);
    assert.equal(await p.innerText("#income"),lang==="en"?"+7.5/s":"+7,5/s","grove paid on "+width);
    await p.evaluate(()=>{
      const b=game.b;
      game.reset(new b.constructor(b.player,b.difficulty,false,{map:b.mapId,factions:b.factions}));
    });
    await hintHero();
    await holdStarter(p,act);
    await p.evaluate(()=>document.getElementById("toast").classList.remove("show"));
    assert.equal(await advance(15),null,"a rematch does not repeat the hint");
    await p.close();
    console.log(width+"px "+lang+" landmark, player order, income and rematch passed");
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
