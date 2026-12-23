// Drive the real render loop from fixed poses. This covers the link from
// the simulation to Three, the overlay and the native result dialog.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";
import {gameFixture} from "./game-fixture.mjs";
import {startSolo} from "./start-solo.mjs";
import {webkit} from "playwright-core";
import {DRAW} from "../src/battle.js";

const out="test-output/identity";
await mkdir(out,{recursive:true});
const html=await gameFixture(),errors=[];
const browser=process.env.WEBKIT?await webkit.launch():await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,still] of [[1200,740,false],[375,812,true]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:still,isMobile:still,
      reducedMotion:still?"reduce":"no-preference"});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://factions.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    await page.evaluate(still=>{
      const {w,overlay}=game;
      const expect=(ok,msg)=>{if(!ok) throw new Error(msg)};
      const tick=(seconds=.1)=>{
        game.b.time+=seconds;game.now+=seconds;game.draw(seconds);
        const batch=w.actors.getObjectByName("Footwork");
        if(!batch?.visible) return [];
        const g=batch.geometry,n=g.drawRange.count/6;
        expect(g.attributes.position.array.subarray(0,n*12).every(Number.isFinite),"Finite ground poses");
        return Array.from({length:n},(_,i)=>Math.floor(g.attributes.uv.getX(i*4)*4));
      };
      function stage(faction,type) {
        const b=new game.b.constructor(0,1,true,{map:0,factions:[faction,faction]});
        b.units=[];b.started=true;
        game.reset(b);
        const u=b.spawn(0,type,-12,0);
        b.events.length=0;u.hp=u.max*.68;
        tick();
        return u;
      }
      let u=stage(0,"sword");
      u.hp+=30;u.max+=30;
      expect(!tick().length,"An armor upgrade must not trigger flowers");
      u.hp+=.4;tick();
      expect(tick(.32).includes(0),"Health gain should blossom");
      u.hp-=1;
      expect(!tick().length,"Damage should stop the bloom");
      u.hp+=.4;tick();tick(.3);
      w.focus(20,-14,4);
      expect(!tick().length,"No effect off camera");
      w.home(game.b);
      u.hp+=1;
      expect(!tick().length,"No phantom healing after reacquisition");

      u=stage(2,"horse");u.moving=true;
      expect(tick().join()==="1,2,1,2,1,2","Each visible rider needs a wake and curling crest");
      u.moving=false;
      expect(!tick(.5).length,"Wakes settle on stopping");
      u=stage(3,"sword");u.moving=true;u.walk+=1.5;
      expect(tick().includes(3)!==still,"Only normal motion should kick up dust");

      for(let id=0;id<4;id++) {
        u=stage(id,"sword");
        u.hp*=.41;tick();
        expect(overlay.fx.filter(e=>e.single).length===1,"One visual accent for a multi-member hit");
        tick(.6);
        game.b.hurt(u,999);game.b.units.length=0;game.processEvents();tick(.17);
        expect(overlay.fx.some(e=>e.kind==="fall" && !e.single),"Full loss plays once");
        expect(overlay.c.globalAlpha===1,"Never dim the HUD after an effect");
        tick(.96);
        expect(!overlay.fx.some(e=>e.kind==="fall"),"Expired loss survived");
      }
      // Stress the one shared buffer with the maximum number of riders.
      // Put every seat within the camera and the player's vision.
      const crowd=new game.b.constructor(0,1,true,{map:7,factions:[2,2,2,2]});
      crowd.units=[];
      game.reset(crowd);w.focus(0,0);
      for(const side of crowd.seats) for(let j=0;j<10;j++) {
        const rider=crowd.spawn(side,"horse",side*2-3,j-4);
        rider.moving=true;
      }
      expect(tick().length===40*6,"No clipped surf from four full cavalry armies");
      stage(3,"sword");
      const b=game.b;
      const enemy=b.spawn(1,"sword",11,0),scout=b.spawn(0,"sword",12,0);
      tick();enemy.hp*=.4;tick();
      expect(overlay.fx.some(e=>e.single),"Visible enemy can shed a fighter");
      scout.x=-26;tick();
      expect(!overlay.fx.some(e=>e.single),"Loss must stop on retreat");
    },still);
    for(const [faction,winner,teams] of [[0,0],[1,0],[2,0],[3,0],[2,2,true],[1,1],[0,DRAW]]) {
      const result=await page.evaluate(({faction,winner,teams})=>{
        const options=teams?{map:7,teams,factions:[faction,3,0,1]}:{map:0,factions:[faction,(faction+1)%4]};
        const b=new game.b.constructor(0,1,true,options);
        game.reset(b);b.started=true;b.winner=winner;
        game.endTime=game.now-.01;
        game.frame(game.last);
        const panel=game.menu,art=panel.querySelector(".triumph");
        const visible=art?.getBoundingClientRect();
        const animations=art?.getAnimations({subtree:true})??[];
        animations.forEach(a=>a.finish());
        return {won:panel.querySelector("h2")?.textContent==="Victory",art:!!art,animated:animations.length>0,
          correct:!!panel.querySelector(".medallion .faction"+faction),
          fits:!visible || visible.left>=0 && visible.right<=innerWidth && panel.scrollWidth<=panel.clientWidth+1};
      },{faction,winner,teams});
      const won=winner===0 || !!teams;
      assert.equal(result.won,won);
      assert.equal(result.art,won);
      assert.equal(result.animated,won && !still);
      assert.ok(result.fits && (!won || result.correct),"A victory shows our own crest and fits the screen");
      if(won && !teams) await page.locator("#menu").screenshot({path:out+"/victory-"+width+"-"+faction+".png"});
    }
    await page.close();
    console.log(width+"px, "+(still?"reduced":"full")+" motion, all four factions and team celebrations passed.");
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
