// Build first. Render the real menu and HUD without a running simulation.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {POWER_TIERS,powerChoices,REALMS} from "../src/battle.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const sizes=[[290,454],[320,568],[360,675],[390,844],[430,932],[768,1024],
  [523,296],[568,320],[640,360],[667,375],[672,448],[844,390],[852,586],[915,412],[1024,768],[1366,768]];
const out=process.env.SCREENSHOTS||"test-output/power-layout";
await mkdir(out,{recursive:true});
const html=await gameFixture(), browser=await launchChrome(["--enable-unsafe-swiftshader"]), errors=[];
try {
  for(const [lang,side] of [["en",0],["it",1]]) {
    const page=await browser.newPage({isMobile:true,hasTouch:true,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.stack));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(language=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",language);
    },lang);
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://powers.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    for(const faction of REALMS.keys()) for(const [width,height] of sizes) {
      const name=lang+"-"+REALMS[faction]+"-"+width+"x"+height;
      await page.setViewportSize({width,height});
      const failures=await page.evaluate(({side,faction,choices,score})=>{
        const g=window.game, b=new g.b.constructor(side,1,false,{factions:[faction,faction]});
        g.reset(b);
        const failures=new Set(), $=id=>document.getElementById(id);
        const check=()=>{
          const rects=[];
          for(const el of document.querySelectorAll("#resources,#upgrades,#powers,nav,#sitePanel,#title h1,#atlas,#zoom,#cards,#orders,#aim,#all,.spell")) {
            const r=el.getBoundingClientRect(),id=el.id||el.nodeName;
            if(!r.width||!r.height) continue;
            if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1) failures.add(id+" offscreen");
            for(const [key,other] of rects) {
              if(Math.max(r.x,other.x)<Math.min(r.right,other.right)-.5 &&
                 Math.max(r.y,other.y)<Math.min(r.bottom,other.bottom)-.5) failures.add(key+" overlaps "+id);
            }
            rects.push([id,r]);
          }
        };
        const book=()=>{
          const menu=g.menu, controls=menu.querySelectorAll("[data-learn]");
          if(controls.length!==2 || [...controls].some(el=>!el.innerText)) failures.add("Missing choice label");
          if(menu.scrollWidth>menu.clientWidth+1 || menu.scrollHeight>menu.clientHeight+2)
            failures.add("Book scrolls "+(menu.scrollWidth-menu.clientWidth)+"×"+(menu.scrollHeight-menu.clientHeight)+
              " for "+[...controls].map(el=>el.dataset.learn).join(" / "));
          const ids=[...document.querySelectorAll("[id]")].map(e=>e.id);
          if(new Set(ids).size!==ids.length) failures.add("Duplicate SVG or button IDs");
        };
        check();
        $("all").click();
        if(!$("powers").getBoundingClientRect().width) failures.add("Power book inaccessible after selecting swords");
        check();
        $("powers").click();
        for(const tier of g.menu.querySelectorAll("[data-tier]")) {
          tier.click();
          book();
          if(g.menu.querySelector("[data-learn]:enabled")) failures.add("Locked power appears ready");
        }
        $("dismiss").click();
        // With multiple tiers banked, choose each branch without advancing time.
        b.started=true;
        b.earn(side,score);
        b.spawn(side,"pike",side?16:-16,3);
        g.updateUI();
        for(const [i,id] of choices.entries()) {
          $("powers").click();
          book();
          g.menu.querySelector('[data-learn="'+id+'"]').click();
          if(!$(id)||$("spells").children.length!==i+1) failures.add("Missing "+id);
          g.select([]);check();
          g.all();check();
          g.select([b.army(side)[0]]);check();
          const site=b.towers[0];
          site.side=side;
          g.site.open(site);check();
          g.setAim(id);check();
          g.setAim(null);
        }
        g.select([]);
        g.draw(0);
        return [...failures];
      },{side,faction,choices:powerChoices(faction).map(pair=>pair[width%2]),score:POWER_TIERS.at(-1)});
      if(failures.length) errors.push([name,...failures]);
      if(process.env.SCREENSHOTS!=="0" && [290,390,844,1366].includes(width)) {
        const shot=suffix=>page.screenshot({path:out+"/"+name+"-"+suffix+".png"});
        await shot("deck");
        await page.evaluate(()=>{
          const g=window.game;
          g.b.powers[g.b.player].pop();
          g.updateUI();
          document.getElementById("powers").click();
        });
        await shot("book");
        await page.evaluate(()=>document.getElementById("dismiss").click());
      }
    }
    await page.close();
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);
console.log("All power tiers, four factions, both languages and four-slot decks fit",sizes.length,"screen sizes.");
