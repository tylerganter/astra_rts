// Exercise actual map changes in one renderer. In particular an undiscovered
// site must not be pickable, marked on the minimap or exposed by hover.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {MAPS,mapFor,mapLayouts} from "../src/maps.js";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
import {POWER_TIERS} from "../src/battle.js";

const duels=MAPS.filter(m=>m.players===2);
const html=await gameFixture(),out="test-output/maps";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
const sizes=[[1439,832],[390,844],[844,390],[290,454],[523,296],[320,568],[568,320],[768,1024],[1024,768]];
async function checkDial(page,tag) {
  const result=await page.evaluate(()=>{
    const {w,b,overlay:o}=game,site=b.towers[4];
    const sample=()=>{
      game.draw(0);
      const [x,y]=w.screen(0,-2.85,.08).map(Math.round);
      return o.c.getImageData(x-2,y-2,4,4).data.join();
    };
    const mark=side=>{
      site.discovered[side]=true;
      o.push({kind:"discover",x:site.x,z:site.z,side},game.now-.4);
      return sample();
    };
    const dark=sample(),remote=mark(b.enemy),lit=mark(b.player);
    const motion=o.c.getImageData(0,0,w.width,w.height).data;
    o.fx=[];
    const steady=sample(),still=o.c.getImageData(0,0,w.width,w.height).data;
    site.discovered=[false,false];
    return {local:dark===remote && remote!==lit && lit===steady,
      honorsMotion:w.reduceMotion.matches===motion.every((v,i)=>still[i]===v)};
  });
  assert.deepEqual(result,{local:true,honorsMotion:true},tag);
}
try {
  for(const [width,height] of sizes) {
    const touch=width<1000, lang=touch?"it":"en";
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:touch?"reduce":"no-preference"});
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
    const tested=new Set();
    for(const board of duels.flatMap(m=>Array(mapLayouts(m)).fill(m))) {
      const faction=[0,3,2,1,0,3][board.id];
      if(!tested.has(board.id)) {
        if(tested.size) {
          await choose("#pause");
          await choose("#new");
        }
        await choose('#realms [data-faction="'+faction+'"]');
        if(!await page.locator('[data-map="'+board.id+'"]').count())
          await choose('#mapSizes [data-scale="'+board.scale+'"]');
        await choose('#mapChoices [data-map="'+board.id+'"]');
        assert.equal(await page.textContent("#mapInfo"),lang==="it"?board.descriptionIt:board.description,board.slug);
        await choose("#start");
        tested.add(board.id);
      }
      const map=mapFor(board.id,await page.evaluate(()=>game.b.layout));
      const tag=map.slug+(map.layout?"-alt":"")+"-"+width;
      assert.ok(!tested.has(tag),"rematch should switch clearings on "+tag);
      tested.add(tag);
      const portrait=await page.evaluate(()=>game.w.portrait);
      const anchors=map.sites.map(s=>[...siteAnchor(s,portrait),s.grove?FRUIT_HEIGHT:2.5]);
      const initial=await page.evaluate(({anchors,touch})=>{
        const {w,b,overlay:o}=game;
        document.querySelector("#toast").classList.remove("show");
        game.draw(0);
        const {cx,cz}=w;
        const picks=anchors.map((xyz,i)=>{
          const s=b.towers[i];
          if(b.map.scale>1) { w.focus(s.x,s.z);game.draw(0); }
          const pt=w.screen(...xyz).map(Math.round);
          return b.towers.indexOf(o.pick(...pt,touch).site);
        });
        w.focus(cx,cz);game.draw(0);
        return {identity:[b.map.id,w.terrain.id,w.terrain.layout,w.factions[b.player]],picks,
          visible:o.postMarks.length,neutral:b.towers.every(s=>s.side===null),
          mini:o.map.offsetWidth?o.backdrop===w.map:b.map.scale===1};
      },{anchors,touch});
      assert.deepEqual(initial.identity,[map.id,map.id,map.layout,faction],tag);
      assert.ok(initial.neutral && initial.mini,tag);
      assert.equal(initial.visible,map.sites.filter(s=>!s.hidden).length,tag);
      assert.deepEqual(initial.picks,map.sites.map((s,i)=>s.hidden?-1:i),tag);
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
      if(map.slug==="isle") await checkDial(page,tag);
      for(const index of map.sites.keys()) {
        if(!map.sites[index].hidden) continue;
        const found=await page.evaluate(({anchors,touch,points,index})=>{
          const {w,b,overlay:o}=game;
          const site=b.towers[index],reveal=b.factions[b.player]===2?"watch":"scout";
          b.pvp=true;
          if(b.map.scale>1) w.focus(site.x,site.z);
          if(index===b.towers.findIndex(s=>s.hidden)) {
            b.earn(b.player,points);
            b.learn(b.player,reveal);
            game.all();
          } else {
            b.cooldownsBySide[b.player][reveal]=0;
            game.overlay.fx=[];
          }
          if(!b.cast(reveal,site,b.player)) throw Error("Cannot cast "+reveal);
          b.capture(.1);
          o.measureControls();
          game.draw(0);
          const pt=w.screen(...anchors[index]).map(Math.round);
          const ready=b.knownSite(site) && b.siteVisible(b.player,site) && w.pickPost(...pt,touch)===index;
          const all=b.towers.map((s,i)=>{
            if(b.map.scale>1) {w.focus(s.x,s.z);game.draw(0)}
            const [x,y]=w.screen(...anchors[i]);
            const clear=(x,y)=>document.elementFromPoint(x,y)===o.canvas && o.pick(x,y,touch).site===s;
            const pin=o.siteMarks.find(m=>m.site===s);
            return !b.knownSite(s) || clear(x,y) || clear(...w.screen(s.x,s.z,.25)) || !!pin && clear(pin.x,pin.y);
          });
          if(b.map.scale>1) w.focus(site.x,site.z);
          b.zones.length=0;
          b.jellies.length=0;
          const sample=()=>{
            game.draw(0);
            const mark=o.siteMarks.find(m=>m.site===site);
            if(!mark) return null;
            // Limit comparisons to the site. The selected squad's outline
            // elsewhere can differ slightly between GPU and CPU rasterization.
            const pixels=(el,x,y,r)=>el.getContext("2d").getImageData(x-r,y-r,2*r,2*r).data.join();
            const mask=pixels(o.canvas,mark.x,mark.y,Math.ceil(mark.r+2));
            const a=site.x*408/(56*b.map.scale),d=site.z*270/(38*b.map.scale);
            const pos=w.portrait && b.map.scale>1?[135+d,204-a]:[204+a,135+d];
            const mini=o.map.offsetWidth?pixels(o.map,...pos,20):null;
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
        if(index===map.sites.length-1) await page.screenshot({path:out+"/"+tag+"-memory.png"});
        if(found.press) {
          if(touch) await page.touchscreen.tap(...found.press);
          else await page.mouse.click(...found.press);
          const sent=await page.evaluate(index=>{
            const {b}=game,target=b.towers[index],order=b.army(b.player)[0].order;
            return target.x===order?.x && target.z===order?.z;
          },index);
          assert.ok(sent,JSON.stringify([tag,"unable to send to a remembered clearing",found.press]));
        }
      }
      // Exercise the real rematch handler and verify a new placement needs
      // neither a terrain rebuild nor a new minimap background.
      await page.evaluate(()=>{
        window.oldGround=game.w.map;
        game.b.started=true;
        game.b.winner=game.b.player;
        game.endTime=-1;
        game.frame(performance.now());
      });
      await choose("#again");
      assert.ok(await page.evaluate(()=>window.oldGround===game.w.map),tag);
    }
    await page.close();
  }
} finally { await browser.close() }
assert.deepEqual(errors,[]);
console.log(duels.length,"duel maps, neutral sites, private scouting, minimap and orders passed on",sizes.length,"screen sizes.");
