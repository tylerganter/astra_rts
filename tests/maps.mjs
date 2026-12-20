// Exercise actual map changes in one renderer. In particular an undiscovered
// site must not be pickable, marked on the minimap or exposed by hover.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {MAPS} from "../src/maps.js";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
import {POWER_TIERS} from "../src/battle.js";

const html=await gameFixture(),out="test-output/maps";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
const sizes=[[1439,832],[390,844],[844,390],[290,454],[523,296],[320,568],[568,320],[768,1024],[1024,768]];
try {
  for(const [width,height] of sizes) {
    const touch=width<1000, lang=touch?"it":"en";
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.stack));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    page.setDefaultTimeout(7000);
    await page.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://crossings.invalid/");
    await page.evaluate(()=>document.fonts.ready);
    const choose=selector=>page.locator(selector)[touch?"tap":"click"]();
    for(const map of MAPS) {
      const tag=map.slug+"-"+width;
      const faction=[0,3,2][map.id];
      await choose("#setupBattle");
      await choose('#realms [data-faction="'+faction+'"]');
      await choose('#mapChoices [data-map="'+map.id+'"]');
      assert.equal(await page.textContent("#mapInfo"),lang==="it"?map.descriptionIt:map.description,tag);
      await choose("#start");
      const portrait=await page.evaluate(()=>game.w.portrait);
      const anchors=map.sites.map(s=>[...siteAnchor(s,portrait),s.grove?FRUIT_HEIGHT:2.5]);
      const initial=await page.evaluate(({anchors,touch})=>{
        const {w,b,overlay:o}=game;
        document.querySelector("#toast").classList.remove("show");
        game.draw(0);
        const points=anchors.map(xyz=>w.screen(...xyz).map(Math.round));
        const picks=points.map(pt=>b.towers.indexOf(o.pick(...pt,touch).site));
        return {identity:[b.map.id,w.terrain.id,w.factions[b.player]],picks,
          visible:o.postMarks.length,neutral:b.towers.every(s=>s.side===null),
          mini:!o.map.offsetWidth || o.backdrop===w.map};
      },{anchors,touch});
      assert.deepEqual(initial.identity,[map.id,map.id,faction],tag);
      assert.ok(initial.neutral && initial.mini,tag);
      assert.equal(initial.visible,4,tag);
      assert.deepEqual(initial.picks,[0,1,2,3,-1,-1],tag);
      await page.evaluate(async()=>{
        const art=getComputedStyle(document.querySelector("#cards .portrait")).backgroundImage;
        const src=art.match(/^url\("([^"]+)"\)$/)?.[1];
        if(src) {
          const image=new Image();
          image.src=src;
          await image.decode();
        }
      });
      await page.screenshot({path:out+"/"+tag+".png"});
      for(const index of [4,5]) {
        const found=await page.evaluate(({anchors,touch,points,index})=>{
          const {w,b,overlay:o}=game;
          const site=b.towers[index];
          b.pvp=true;
          if(index===4) {
            b.earn(b.player,points);
            b.learn(b.player,"scout");
            game.all();
          } else {
            b.cooldownsBySide[b.player].scout=0;
            game.overlay.fx=[];
          }
          b.cast("scout",site,b.player);
          b.capture(.1);
          game.draw(0);
          const pt=w.screen(...anchors[index]).map(Math.round);
          const ready=b.knownSite(site) && b.siteVisible(b.player,site) && w.pickPost(...pt,touch)===index;
          const all=b.towers.map((s,i)=>{
            const [x,y]=w.screen(...anchors[i]);
            const clear=(x,y)=>document.elementFromPoint(x,y)===o.canvas && o.pick(x,y,touch).site===s;
            return !b.knownSite(s) || clear(x,y) || clear(...w.screen(s.x,s.z,.25));
          });
          b.zones.length=0;
          const sample=()=>{
            game.draw(0);
            const mark=o.siteMarks.find(m=>m.site===site);
            if(!mark) return null;
            // Limit comparisons to the site. The selected squad's outline
            // elsewhere can differ slightly between GPU and CPU rasterization.
            const pixels=(el,x,y,r)=>el.getContext("2d").getImageData(x-r,y-r,2*r,2*r).data.join();
            const mask=pixels(o.canvas,mark.x,mark.y,Math.ceil(mark.r+2));
            const mini=o.map.offsetWidth?pixels(o.map,204+site.x*408/56,135+site.z*270/38,20):null;
            return {mask,mini};
          };
          game.draw(0);
          const neutral=sample();
          Object.assign(site,{side:b.enemy,contested:true,progress:.32});
          const captured=sample();
          const mark=o.siteMarks.find(m=>m.site===site);
          return {ready,all,remembered:!!mark && !b.siteVisible(b.player,site) && b.knownSite(site),
            private:!!neutral && neutral.mask===captured?.mask && neutral.mini===captured?.mini,
            press:mark && [mark.x,mark.y].map(Math.round)};
        },{anchors,touch,points:POWER_TIERS[0],index});
        if(!found.ready || !found.all.every(Boolean) || !found.remembered || !found.private) errors.push([tag,found]);
        if(found.press) {
          if(touch) await page.touchscreen.tap(...found.press);
          else await page.mouse.click(...found.press);
          const sent=await page.evaluate(index=>{
            const {b}=game,target=b.towers[index],order=b.army(b.player)[0].order;
            return target.x===order?.x && target.z===order?.z;
          },index);
          if(!sent) errors.push([tag,"unable to send to a remembered clearing",found.press]);
        }
      }
      // Rematch on this board so the next map switch exercises replacement,
      // including any old terrain texture and a previously discovered site.
      await page.evaluate(()=>{
        const {b}=game;
        game.reset(new b.constructor(b.player,1,false,{map:b.mapId,factions:b.factions}));
      });
    }
    await page.close();
  }
} finally { await browser.close() }
assert.deepEqual(errors,[]);
console.log("Map changes, six neutral sites, private scouting, minimap and orders passed on",sizes.length,"layouts.");
