// Run after building. The camera and clock stay still between real pointer
// events. Use the painted model centers and badges, never the hit tester,
// to choose where to press.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {weapons} from "../src/icons.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

const roles=["jelly","leviathan","phoenix","smith"];
const glyphs=roles.map(type=>weapons[type]);
assert.ok(glyphs.every(Boolean),"Missing specialist badge");
assert.equal(new Set([...glyphs,weapons.sword]).size,5,"Each specialist needs its own badge");

const out="test-output/champions";
await mkdir(out,{recursive:true});
const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch] of [[1440,840,false],[390,844,true]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.stack||e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://champions.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    const press=([x,y])=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    for(const zoom of [1,1.75]) for(const factions of [[2,3],[3,2]]) for(const side of [0,1]) {
      const name=[width,zoom,...factions,side].join("-");
      const {points,water,portrait}=await page.evaluate(({side,factions,zoom})=>{
        const b=new game.b.constructor(side,1,true,{map:0,factions});
        b.units.length=0;
        // All four specialists are within sight across Prism Crossing.
        for(const seat of [0,1]) {
          const x=seat?5.25:-5.25;
          b.spawn(seat,factions[seat]===2?"jelly":"phoenix",x,4.2);
          b.spawn(seat,factions[seat]===2?"leviathan":"smith",x,-3.25);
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
          points[m.u.type]={body:point(...w.screen(p.x,p.renderZ,p.height)),badge:point(m.x,m.by)};
        }
        return {points,water:point(...w.screen(0,-6.5)),portrait:w.portrait};
      },{side,factions,zoom});
      assert.equal(portrait,touch,name+" camera");
      assert.deepEqual(Object.keys(points).sort(),[...roles].sort(),name+" visible models and badges");
      const tide=factions[side]===2;
      const pair=tide?["jelly","leviathan"]:["phoenix","smith"];
      for(const part of ["body","badge"]) for(const type of pair) {
        await press(points[type][part]);
        const state=await page.evaluate(()=>({
          selected:[...game.selected].map(u=>u.type),started:game.b.started,
          ordered:game.b.units.some(u=>u.order)
        }));
        assert.deepEqual(state,{selected:[type],started:false,ordered:false},name+" "+type+" "+part);
      }

      // Give the same open-water order to both champions. The Titan must
      // route to dry ground, while the Leviathan swims between two bridges.
      await press(water);
      const result=await page.evaluate(([x,y])=>{
        const {b,w}=game,[u]=game.selected;
        const goal=w.at(x,y),order=u?.order;
        if(!b.nav.inWater(goal) || !order || order.target) throw Error("Expected a move into the channel");
        const waterOrder=b.nav.inWater(order);
        const dest=waterOrder?goal:b.nav.groundPoint(goal.x,goal.z);
        if(Math.hypot(order.x-dest.x,order.z-dest.z)>.2) throw Error("Unexpected move destination");
        for(let i=0;i<75 && u.order;i++) b.step(1/30);
        game.draw(.1);
        const p=game.overlay.markers.find(m=>m.u===u).people[0];
        return {waterOrder,inWater:b.nav.inWater(u),renderedInWater:b.nav.inWater({x:p.x,z:p.renderZ}),
          arrived:Math.hypot(u.x-goal.x,u.z-goal.z)<.75};
      },water);
      assert.deepEqual(result,{waterOrder:tide,inWater:tide,renderedInWater:tide,arrived:tide},
        name+" off-bridge order");
      if(factions[0]===2) await page.screenshot({path:out+"/"+name+".png"});
    }
    await page.close();
    assert.deepEqual(errors,[]);
  }
  console.log("Four specialist bodies and badges passed on both sides at two zooms with mouse and touch.");
} finally {await browser.close()}
