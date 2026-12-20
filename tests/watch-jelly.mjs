import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";
const html=await gameFixture(),errors=[],out="test-output/watch";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,side,touch] of [[1440,840,0,false],[390,844,1,true]]) {
    const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    p.on("pageerror",err=>errors.push(err.stack));
    await p.addInitScript(it=>{window.requestAnimationFrame=()=>0;localStorage.setItem("bloom-language",it?"it":"en")},side);
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://watch.invalid");
    await startSolo(p);
    await p.evaluate(()=>document.fonts.ready);
    const press=([x,y])=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
    const button=selector=>p.locator(selector).evaluate(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return [x+width/2,y+height/2];
    }).then(press);
    const point=await p.evaluate(side=>{
      const b=new game.b.constructor(side,1,true,{factions:[2,2]});
      b.started=true;
      b.units=[];
      b.earn(side,200);
      game.reset(b);
      game.w.focus(0,0,1.5);
      game.draw(.033);
      return game.w.screen(0,-5.2);
    },side);
    await button("#powers");
    assert.ok(await p.isVisible('[data-learn="watch"]'));
    assert.match(await p.textContent("#powerPair"),side?/120 PV/:/120 HP/);
    await p.screenshot({path:out+"/"+width+"-spell.png"});
    await button('[data-learn="watch"]');
    await button("#watch");
    await press(point);
    const badge=await p.evaluate(()=>{
      game.frame(game.last+120);
      const m=game.overlay.markers.find(m=>m.u.type==="watch");
      return [m.x,m.by];
    });
    await p.screenshot({path:out+"/"+width+"-watch.png"});
    await press(badge);
    assert.equal(await p.evaluate(()=>game.selected.size),0);
    assert.match(await p.textContent("#toast"),side?/Rievocala/:/Recast/);
    for(const part of ["badge","body"]) {
      const pos=await p.evaluate(({side,part})=>{
        const b=new game.b.constructor(side,1,true,{factions:[2,2]});
        b.started=true;
        b.units=[];
        b.earn(1-side,200);
        b.learn(1-side,"watch");
        b.cast("watch",{x:0,z:-5.2},1-side);
        const archer=b.spawn(side,"bow",5.5,-5.2);
        game.reset(b);
        game.w.focus(0,0,1.5);
        game.select([archer]);
        game.draw(.033);
        const m=game.overlay.markers.find(m=>m.u.type==="watch");
        return part==="badge"?[m.x,m.by]:[m.anchor,m.y];
      },{side,part});
      await press(pos);
      assert.equal(await p.evaluate(()=>game.b.units[0].order?.target?.type),"watch");
      await p.evaluate(()=>{
        for(let i=0;i<390;i++) game.b.step(1/30);
        game.draw(.033);
      });
      assert.ok(await p.evaluate(()=>!game.b.jellies.length && !game.overlay.markers.some(m=>m.u.type==="watch")));
    }
    assert.deepEqual(errors,[]);
    console.log(width+" Watch Jelly cast, inspect, attack by badge or body and destruction passed");
    await p.close();
  }
} finally {await browser.close()}
