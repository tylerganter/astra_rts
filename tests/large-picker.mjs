// Exercise both sizes on the actual title screen, host dialog and an invite.
// No room is opened or announced to a pairing service.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {MAPS} from "../src/maps.js";
import {DUEL_VERSION} from "../src/network.js";

const out="test-output/maps32",html=await gameFixture({duels:true});
const base="https://map-picker.invalid/",browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const sizes=[[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568],[568,320],[675,450],[290,454],[523,296]];
const errors=[];
await mkdir(out,{recursive:true});
try {
  for(const lang of ["en","it"]) {
    const page=await browser.newPage({hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(6500);
    page.on("pageerror",e=>errors.push(e.stack));
    await page.addInitScript(lang=>localStorage.setItem("bloom-language",lang),lang);
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    const open=async url=>{
      await page.goto(url);
      await page.evaluate(()=>document.fonts.ready);
    };
    const chosen=()=>page.getAttribute("#mapChoices [aria-pressed=true]","data-map");
    const sizeButton=scale=>'#mapSizes [data-scale="'+scale+'"]';
    const mapButton=id=>'#mapChoices [data-map="'+id+'"]';
    async function inspect(kind) {
      for(const [width,height] of sizes) {
        const tag=[lang,kind,width,height].join("-");
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
        const report=await page.evaluate(kind=>{
          const issues=[],menu=document.querySelector("#menu");
          const scroll=menu.querySelector(".setupScroll")||menu;
          const wideEnough=innerWidth>600 && innerHeight>510;
          if(menu.scrollWidth>menu.clientWidth+1 || scroll.scrollWidth>scroll.clientWidth+1) issues.push("horizontal overflow");
          const requireFit=innerWidth>=480 || innerHeight>=568 || kind==="start";
          if(requireFit && scroll.scrollHeight>scroll.clientHeight+1) issues.push("vertical overflow "+(scroll.scrollHeight-scroll.clientHeight));
          if(!menu.querySelector("#matchMode") && !!menu.querySelector(".mapHint").offsetWidth===wideEnough) issues.push("screen recommendation");
          for(const el of menu.querySelectorAll("button,select")) {
            const r=el.getBoundingClientRect(),label=el.id||el.innerText;
            if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1) issues.push(label+" clipped");
            if(requireFit && !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) issues.push(label+" inaccessible");
          }
          return issues;
        },kind);
        if(report.length) errors.push([tag,report]);
        await page.screenshot({path:out+"/"+tag+".png"});
      }
    }
    await open(base);
    assert.equal(await chosen(),"0");
    await page.tap(mapButton(1));
    await page.focus(sizeButton(2));
    await page.keyboard.press("Enter");
    assert.equal(await chosen(),"3");
    for(const {id,name,it,description,descriptionIt} of MAPS.filter(m=>m.scale===2 && m.players===2)) {
      await page.tap(mapButton(id));
      assert.equal(await chosen(),String(id));
      assert.equal(await page.textContent(mapButton(id)+" strong"),lang==="it"?it:name);
      assert.equal(await page.textContent("#mapInfo"),lang==="it"?descriptionIt:description);
      assert.equal(await page.evaluate(()=>game.opening.map),id);
    }
    await page.tap(sizeButton(1));
    assert.equal(await chosen(),"1");
    assert.equal(await page.isVisible(".mapHint"),false);
    await page.tap(sizeButton(2));
    assert.equal(await chosen(),"5");
    await page.tap('#realms [data-faction="3"]');
    await page.tap("#setupSettings");
    await page.tap("#resume");
    assert.equal(await chosen(),"5");
    await inspect("start");
    await page.tap("#setupFriend");
    assert.equal(await chosen(),"5");
    await page.tap(mapButton(4));
    await inspect("host");
    await page.tap("#lobbyExit");
    assert.equal(await chosen(),"5");
    await page.tap("#start");
    assert.equal(await page.evaluate(()=>game.b.mapId),5);
    await page.tap("#pause");
    await page.tap("#new");
    assert.equal(await chosen(),"5");
    await page.tap(sizeButton(1));
    await page.tap(mapButton(2));
    await page.tap("#start");
    assert.equal(await page.evaluate(()=>game.b.mapId),2);
    await open(base+"invited/#join="+"a".repeat(48)+"&v="+DUEL_VERSION+"&map=3");
    assert.equal(await page.locator("#mapChoices, #mapSizes").count(),0);
    assert.ok((await page.textContent(".mapReadout")).includes(lang==="it"?MAPS[3].it:MAPS[3].name));
    await inspect("guest");
    await open(base);
    await page.tap(sizeButton(3));
    await page.tap(mapButton(7));
    await page.tap('[data-teams="1"]');
    await inspect("team-start");
    await page.tap("#setupFriend");
    await inspect("team-host");
    await open(base+"invited/#join="+"a".repeat(48)+"&v="+DUEL_VERSION+"&map=7&teams=1");
    await inspect("team-guest");
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log("Large map choices, keyboard, invites, size hints and returns passed in both languages.");
} finally {await browser.close()}
