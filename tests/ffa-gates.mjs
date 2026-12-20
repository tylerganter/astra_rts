// Run after building. The opening sword, castle and home grove can overlap in
// projection at phone scale, particularly on Delta's north approach.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {MAPS} from "../src/maps.js";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";

const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const page=await browser.newPage({hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  page.on("pageerror",e=>errors.push(e.stack));
  // Freeze simulation only. All selection and orders go through touch events.
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
  await page.goto("https://gates.invalid/");
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height] of [[844,390],[568,320],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>game.w.width===w,width,{polling:25});
    for(const map of MAPS.filter(m=>m.players>2)) for(const side of map.starts.keys()) {
      const tag=map.name+" seat "+(side+1)+" "+width+"×"+height;
      const {badge,keep,fruit,goal}=await page.evaluate(({map,side,factions,fruitAt})=>{
        const b=new game.b.constructor(side,1,false,{map,factions});
        game.reset(b);
        game.overlay.measureControls();
        game.draw(0);
        const s=game.overlay.markers.find(m=>m.u.type==="sword" && m.u.side===side);
        const {x,z}=b.towers.find(t=>t.home===side),k=b.keeps[side];
        return {badge:[s.x,s.by],keep:game.w.screen(k.x,k.z,2),goal:{x,z},
          fruit:game.w.screen(...fruitAt[Number(game.w.portrait)])};
      },{map:map.id,side,factions:[...map.starts.keys()],
        fruitAt:[false,true].map(portrait=>[...siteAnchor(map.sites.find(s=>s.home===side),portrait),FRUIT_HEIGHT])});
      async function tap(point,what) {
        const xy=point.map(Math.round);
        assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,xy),
          "field",tag+" "+what+" is covered by the HUD at "+xy);
        await page.touchscreen.tap(...xy);
      }
      await tap(badge,"sword badge");
      assert.ok(await page.evaluate(()=>game.selected.has(game.b.army(game.b.player)[0])),tag+" select sword");
      await page.evaluate(()=>game.draw(0));
      await tap(keep,"castle");
      assert.ok(await page.isVisible("#forgeBack"),tag+" tap castle while selected at "+keep.map(Math.round));
      await page.tap("#forgeBack");
      assert.equal(await page.evaluate(()=>game.b.started),false,tag+" inspection sent an order");
      await tap(fruit,"home grove");
      assert.deepEqual(await page.evaluate(()=>game.b.army(game.b.player)[0].order),goal,tag+" capture grove");
    }
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
console.log("Castle, sword and home grove taps passed at every FFA start on four phone sizes.");
