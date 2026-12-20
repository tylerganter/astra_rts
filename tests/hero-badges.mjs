// Run after building. The camera and clock stay still between real pointer
// events. Use the painted model centers and badges, never the hit tester,
// to choose where to press.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {weapons} from "../src/icons.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

const roles=["briar","vesper","marina","khepri"];
const glyphs=roles.map(type=>weapons[type]);
assert.ok(glyphs.every(Boolean),"Missing hero badge");
assert.equal(new Set([...glyphs,weapons.sword]).size,5,"Each hero needs its own badge");

const out="test-output/hero-badges";
await mkdir(out,{recursive:true});
const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch] of [[1440,840,false],[390,844,true],[320,568,true],[844,390,true]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.stack||e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://hero-badges.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    const press=([x,y])=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    for(const zoom of [1,1.75]) for(const factions of [[0,1],[2,3],[3,2],[1,0]]) for(const side of [0,1]) {
      const name=[width,zoom,...factions,side].join("-");
      const {points,portrait}=await page.evaluate(({side,factions,zoom})=>{
        const b=new game.b.constructor(side,1,true,{map:0,factions});
        b.units.length=0;
        // Stage both rival heroes across the central bridge.
        for(const seat of [0,1]) {
          const x=seat?4.5:-4.5;
          const u=b.spawn(seat,["briar","vesper","marina","khepri"][factions[seat]],x,0);
          u.level=seat?5:3;
          u.hold=!!seat;
        }
        game.reset(b);
        game.dragHintShown=true;
        const {w,overlay}=game;
        w.focus(0,0,zoom);
        game.draw(.1);
        const point=(x,y)=>{
          x=Math.round(x);y=Math.round(y);
          if(document.elementFromPoint(x,y)!==overlay.canvas) throw Error("HUD covered "+[x,y]);
          return [x,y];
        };
        const points={};
        for(const m of overlay.markers) {
          if(m.u.type==="keep") continue;
          if(m.people?.length!==1) throw Error("Expected one "+m.u.type);
          const p=m.people[0];
          points[m.u.type]={
            body:point(...w.screen(p.x,p.renderZ,p.height)),badge:point(m.x,m.by),
            level:point(m.medal.x,m.medal.y),crown:point(m.x,m.by-1.36*m.r),
            health:point(m.bar.x,m.bar.y+m.bar.h*.5)
          };
          if(m.guard) points[m.u.type].hold=point(m.guard.x,m.guard.y);
        }
        return {points,portrait:w.portrait};
      },{side,factions,zoom});
      assert.equal(portrait,height>width,name+" camera");
      const hero=roles[factions[side]],enemy=roles[factions[1-side]];
      assert.deepEqual(Object.keys(points).sort(),[hero,enemy].sort(),name+" visible badges");
      for(const [part,point] of Object.entries(points[hero])) {
        await page.evaluate(()=>game.selected.clear());
        await press(point);
        const state=await page.evaluate(()=>({
          selected:[...game.selected].map(u=>u.type),started:game.b.started,
          ordered:game.b.units.some(u=>u.order)
        }));
        assert.deepEqual(state,{selected:[hero],started:false,ordered:false},name+" "+hero+" "+part);
      }
      if(zoom===1.75 && side===0 && factions[0]%2===0) {
        await page.evaluate(()=>game.draw(.1));
        await page.screenshot({path:out+"/"+name+".png"});
      }
      await press(points[enemy].level);
      const target=await page.evaluate(()=>[...game.selected][0]?.order?.target?.type);
      assert.equal(target,enemy,name+" enemy medal order");
    }
    await page.close();
    assert.deepEqual(errors,[]);
  }
  console.log("Checked hero bodies, crowns, badges, level disks and health bars with mouse and touch.");
} finally {await browser.close()}
