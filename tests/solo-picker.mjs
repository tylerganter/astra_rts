// After npm run build, run node tests/solo-picker.mjs. The fixture only
// exposes state to inspect the results of actual touch and pointer actions.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {REALMS} from "../src/battle.js";
import {MAPS} from "../src/maps.js";
import {SEAT_COLORS,teamLights} from "../src/team-colors.js";

const html=await gameFixture({duels:true}),out="test-output/first-order";
const sizes=[[290,454],[523,296],[320,568],[568,320],[390,844],[844,390],[360,640],[667,375],[675,450]];
const viewports=[[290,454],[523,296],[360,675],[672,366],[345,534],[622,351],[675,450],[672,448],[330,512],[595,336],[1280,720],[1440,900],[1024,768],[430,932],[375,667],[320,568],[360,740],[640,335],[568,320],[360,711],[768,1024],[1024,690]];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const errors=[];
// Count the actual visible geometry, including any upgrade-only walls or spires.
const castleSizes=()=>game.w.keeps.children.map(keep=>{
  let vertices=0;
  keep.traverseVisible(m=>{if(m.isMesh) vertices+=m.geometry.attributes.position.count});
  return vertices;
});
await mkdir(out,{recursive:true});
try {
  for(const lang of ["en","it"]) {
    const page=await browser.newPage({hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(5000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(lang=>localStorage.setItem("bloom-language",lang),lang);
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    for(const [i,[width,height]] of sizes.entries()) {
      const tag=lang+"-"+width+"x"+height;
      const shot=label=>page.screenshot({path:out+"/"+tag+"-"+label+".png"});
      try {
        await page.setViewportSize({width,height});
        await page.goto("https://first-order.invalid/");
        await page.evaluate(()=>document.fonts.ready);
        assert.ok(await page.isVisible("#menu[open] #soloSetup"));
        assert.equal(await page.locator("#soloSetup #back,#menu .dismiss").count(),0);
        assert.equal(await page.locator("#sword").isVisible(),false);
        assert.equal(await page.locator("#field").isVisible(),false);
        await page.keyboard.press("Escape");
        await page.keyboard.press("z");
        assert.ok(await page.isVisible("#menu[open] #soloSetup"));
        assert.deepEqual(await page.evaluate(()=>[game.b.started,game.b.time,game.b.gold[0],game.b.units.length]),[false,0,0,2]);
        assert.equal(await page.getAttribute('#realms [data-faction="0"]',"aria-pressed"),"true");
        assert.equal(await page.getAttribute('#mapChoices [data-map="0"]',"aria-pressed"),"true");
        const court=[3,2,1,0,2,3,0,1,3][i],map=[1,2,0][i%3];
        await page.tap('#realms [data-faction="'+court+'"]');
        const choices=await page.evaluate(()=>{
          const menu=document.querySelector("#menu"),scroller=document.querySelector(".setupScroll");
          const read=el=>{
            const r=el.getBoundingClientRect(),d=menu.getBoundingClientRect();
            return r.top>=d.top && r.bottom<=d.bottom && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          };
          const names=[...document.querySelectorAll("#realms strong")].map(el=>{
            const b=el.parentElement.getBoundingClientRect(),r=el.getBoundingClientRect();
            return read(el) && r.left>=b.left-.5 && r.right<=b.right+.5 ? el.innerText : null;
          });
          return {names,settings:read(document.querySelector("#setupSettings")),friend:read(document.querySelector("#setupFriend")),start:read(document.querySelector("#start")),scroll:scroller.scrollHeight-scroller.clientHeight};
        });
        await shot("picker");
        assert.deepEqual(choices.names,REALMS);
        assert.ok(choices.settings && choices.friend,"settings or friend inaccessible on picker open");
        assert.ok(choices.start,"start inaccessible on picker open");
        await page.tap('#mapChoices [data-map="'+map+'"]');
        await page.selectOption("#rival",String(court));
        await page.tap("#level button:nth-child(3)");
        await page.tap("#setupSettings");
        await page.tap("#resume");
        assert.equal(await page.getAttribute("#realms .chosen","data-faction"),String(court));
        assert.equal(await page.getAttribute("#mapChoices .chosen","data-map"),String(map));
        assert.equal(await page.inputValue("#rival"),String(court));
        assert.ok(await page.locator("#level button:nth-child(3).chosen").isVisible());
        await shot("opponent");
        // The landscape picker redraws the backdrop for both sides. These
        // mirror matches exercise all four faction models before and after Start.
        const preview=width>height && await page.evaluate(castleSizes);
        const tints=await page.evaluate(()=>{
          const setup=document.querySelector("#soloSetup"),map=setup.querySelector("#mapChoices .chosen");
          return ["--accent","--start-0","--start-1"].map(name=>getComputedStyle(map).getPropertyValue(name).trim());
        });
        assert.deepEqual(tints,["#66ffcf",...teamLights({factions:[court,court]})]);
        await page.tap("#start");
        await page.waitForFunction(()=>!game.menu.open);
        const spawn=await page.evaluate(()=>{
          const b=game.b,u=b.army(b.player)[0],mark=game.overlay.markers.find(m=>m.u===u);
          return {factions:b.factions,color:document.querySelector("#homeView").style.getPropertyValue("--army"),map:b.mapId,difficulty:b.difficulty,started:b.started,
            badge:[mark.x,mark.by].map(Math.round),target:game.w.screen(0,0).map(Math.round)};
        });
        assert.deepEqual(spawn.factions,[court,court]);
        assert.equal(spawn.color,SEAT_COLORS[court],"Solo mirrors keep the local player's faction color");
        if(preview) {
          const base=(await page.evaluate(castleSizes)).find(Boolean);
          assert.deepEqual(preview,[base,base],REALMS[court]+" should preview two starting keeps");
        }
        assert.deepEqual([spawn.map,spawn.difficulty,spawn.started],[map,2,false]);
        await shot("spawn");
        await page.tap("#sword");
        assert.match(await page.innerText("#toast.show"),lang==="it"?/70 monete.*Muovi la squadra per guadagnare oro/:/Need 70 more gold.*Move your squad to earn gold/);
        assert.equal(await page.textContent("#reserved"),"");
        assert.equal(await page.textContent("#goldCount"),"0");
        await page.touchscreen.tap(...spawn.badge);
        assert.deepEqual(await page.evaluate(()=>[game.selected.size,game.b.started]),[1,false],"first tap should select only");
        assert.ok(await page.isVisible("#powers"));
        assert.ok(!await page.isVisible("#setupBattle"));
        await shot("selected");
        await page.touchscreen.tap(...spawn.target);
        await page.waitForFunction(()=>game.b.started && game.b.army(game.b.player)[0].moving,null,{timeout:1800});
        await page.waitForFunction(()=>Number(document.getElementById("goldCount").textContent)>0);
        await page.tap("#pause");
        const resume=await page.locator("#resume").evaluate(el=>getComputedStyle(el).backgroundColor);
        assert.equal(resume,"rgb(102, 255, 207)","Settings keep their mint accent for every army");
        await page.tap("#new");
        await page.tap("#back");
        assert.ok(await page.isVisible("#resume"),"back from settings should return to settings");
        await page.tap("#resume");
        assert.ok(await page.evaluate(()=>game.b.started && game.selected.size===1));
        console.log(tag,"pass",choices.scroll?"scroll +"+choices.scroll:"no scroll");
      } catch(err) {
        errors.push([tag,err.message.slice(0,250)]);
        await shot("failure");
      }
    }
    // Check every choice in both languages across phones, small windows and desktops.
    await page.goto("https://first-order.invalid/");
    await page.evaluate(()=>document.fonts.ready);
    for(const [width,height] of viewports) {
      await page.setViewportSize({width,height});
      const report=await page.evaluate(()=>{
        const menu=document.querySelector("#menu"),scroll=menu.querySelector(".setupScroll");
        const clips=new Set();
        for(const faction of menu.querySelectorAll("#realms button")) {
          faction.click();
          for(const size of menu.querySelectorAll("#mapSizes button")) {
            size.click();
            for(const map of menu.querySelectorAll("#mapChoices button")) {
              map.click();
              // Echo Basin adds the team selector. Other maps remove it.
              const buttons=menu.querySelectorAll("button,select");
              for(const level of menu.querySelectorAll("#level button")) {
                level.click();
                if(scroll.scrollHeight>scroll.clientHeight+1) clips.add("map "+map.dataset.map+" vertical overflow "+(scroll.scrollHeight-scroll.clientHeight));
                for(const el of buttons) {
                  const r=el.getBoundingClientRect();
                  if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) || el.scrollWidth>el.clientWidth+1)
                    clips.add(el.id||el.innerText);
                }
              }
            }
          }
        }
        return [...clips];
      });
      if(report.length) errors.push([lang,width,height,report]);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log("All",viewports.length*2*REALMS.length*MAPS.length*3,"start screen combinations fit without scrolling.");
} finally {await browser.close()}
