// Exercise the secret through the actual game menu. Only the inert
// battle-state checks use the in-memory fixture, never the public build.
import assert from "node:assert/strict";
import {mkdir,readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

const browser=await launchChrome(["--enable-unsafe-swiftshader","--mute-audio"]);
const fixture=await gameFixture({duels:true});
const main="https://heroes.test/play";
const sheets=await Promise.all(["heroes","human-heroes"].map(async name=>
  (await readFile("assets/"+name+".webp")).toString("base64").slice(0,128)));
const problems=[],dir="test-output/wardrobe";
await mkdir(dir,{recursive:true});
async function verifySheet(p,selector,mode){
  const ok=await p.locator(selector).evaluateAll((elements,sheet)=>elements.length>0 &&
    elements.every(el=>getComputedStyle(el).backgroundImage.includes(sheet)),sheets[Number(mode)]);
  assert.ok(ok,selector+" should have "+(mode?"festival":"original")+" portraits");
}
async function testMenu({width,height,lang,index,local=false,denied=false}){
  const touch=width<1100;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
  p.setDefaultTimeout(7200);
  p.on("pageerror",e=>problems.push(e.message));
  p.on("console",m=>{if(m.type()==="error")problems.push(m.text())});
  p.on("websocket",()=>problems.push("unexpected network"));
  if(!local)await p.route("**/*",r=>r.request().url()===main?
    r.fulfill({contentType:"text/html",body:fixture}):r.abort());
  if(denied)await p.addInitScript(()=>Object.defineProperty(window,"localStorage",{
    get(){throw new DOMException("Storage disabled","SecurityError")}
  }));
  const use=selector=>p.locator(selector)[touch?"tap":"click"]();
  const label=lang==="it"?"Eroi umani":"Human heroes";
  await p.goto(local?pathToFileURL(resolve(local)).href:main);
  await p.waitForSelector("#setupSettings");
  await use("#realms [data-faction='"+index+"']");
  const type=["briar","vesper","marina","khepri"][index],thumb=".signature ."+type+"Art";
  await verifySheet(p,thumb,false);
  await use("#setupSettings");
  if(lang==="it")await use('[data-lang="it"]');
  assert.equal(await p.getAttribute("#humanCostumes","aria-label"),label);
  assert.equal(await p.getAttribute("#luce","aria-label"),lang==="it"?"Lascia Luce libera":"Let Luce roam");
  for(const id of ["#humanCostumes","#luce"]) {
    const button=p.locator(id);
    assert.equal(await button.innerText(),"");
    assert.ok(await button.locator("svg").isVisible());
    assert.ok(await button.evaluate(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      const text=document.createRange();
      text.selectNodeContents(document.getElementById("prefTitle"));
      return width>=40&&height>=40&&x+width<=text.getBoundingClientRect().left &&
        el.contains(document.elementFromPoint(x+width/2,y+height/2));
    }),id+" tap target should clear the title");
  }
  assert.equal(await p.getAttribute("#humanCostumes","aria-pressed"),"false");
  if(touch)await use("#humanCostumes");
  else await p.locator("#humanCostumes").press("Enter");
  assert.equal(await p.getAttribute("#humanCostumes","aria-pressed"),"true");
  assert.equal(await p.getAttribute("#luce","aria-pressed"),"false");
  await p.screenshot({path:dir+"/settings-"+width+"-"+lang+".png"});
  await use("#help");
  await verifySheet(p,".heroEntry .portrait",true);
  await use("#guideReturn");
  await use("#resume");
  await verifySheet(p,thumb,true);
  await startSolo(p);
  await verifySheet(p,"#"+type+" .portrait",true);
  if(!local){
    await p.evaluate(type=>{
      const {b,w}=game;
      b.heroes[0].xp=250;
      const hero=b.spawn(0,type,-12,.5);
      hero.hp-=47;
      hero.hold=true;
      game.select([hero]);w.focus(hero.x,hero.z,1.6);
      game.updateUI();game.draw(0);
    },type);
    const check=()=>p.evaluate(()=>{
      const {b,w,selected}=game;
      const [u]=selected;
      return {id:u?.id,hp:u?.hp,orders:u?.order,hold:u?.hold,level:u?.level,
        time:b.time,gold:b.gold,heroes:b.heroes,units:b.units.map(v=>v.type),
        human:w.actors.children.some(m=>m.name===u.type+"-forearm"&&m.count>0)};
    });
    await use("#pause");
    const state=await check();
    assert.ok(state.human&&state.id&&state.hold);
    await use("#humanCostumes");
    assert.deepEqual(await check(),{...state,human:false});
    await verifySheet(p,"#"+type+" .portrait",false);
    await use("#humanCostumes");
    assert.deepEqual(await check(),state);
    await use("#resume");
    await p.screenshot({path:dir+"/playing-"+type+".png"});
  }
  await p.reload();
  await p.waitForSelector("#setupSettings");
  await verifySheet(p,".signature .briarArt",!denied);
  await use("#setupSettings");
  if(!denied) {
    assert.equal(await p.getAttribute("#humanCostumes","aria-pressed"),"true");
    await use("#humanCostumes");
    await p.reload();
    await p.waitForSelector("#setupSettings");
    await verifySheet(p,".signature .briarArt",false);
  }
  console.log(width,height,lang,type,local?"standalone":"live switch",denied?"storage denied":"reload passed");
  await p.close();
}
try{
  await testMenu({width:1280,height:800,index:3,lang:"en",local:"index.html"});
  await testMenu({width:1366,height:860,index:0,lang:"en"});
  await testMenu({width:820,height:1180,index:1,lang:"it"});
  await testMenu({width:320,height:568,index:2,lang:"en"});
  await testMenu({width:844,height:390,index:3,lang:"it",denied:true});
  await testMenu({width:320,height:568,index:2,lang:"it",local:"index.html"});
  await testMenu({width:390,height:844,index:1,lang:"en",local:"blog/assets/bloom-vs-gloam.html"});
  assert.deepEqual(problems,[]);
}finally{await browser.close()}
