// From the project root: node tests/hero-public.mjs [path/to/bloom-vs-gloam.html | https://…]
// Real time, no fixture, script injection, intercepted requests, clock overrides or game state.
// HERO_SHOTS=1 saves a small JPEG of the first promotion and the match result per viewport.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";

const asset=process.argv[2] || "blog/assets/bloom-vs-gloam.html";
const url=/^(https?|file):/.test(asset)?asset:pathToFileURL(asset).href;
const shots=!!Number(process.env.HERO_SHOTS);
const output="test-output/hero-play-public";
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const views=[
  {width:390,height:844,grove:[94,436],flag:[23,365],bridge:[195,377],enemy:[195,218]},
  {width:1366,height:768,grove:[466,165],flag:[688,482],bridge:[683,340],enemy:[1010,347]}
];
async function run({width,height,grove,flag,bridge,enemy}){
  const touch=width<600,act=touch?"tap":"click";
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,locale:"en-US"});
  const errors=[];
  p.setDefaultTimeout(7000);
  p.on("websocket",ws=>errors.push("Unexpected solo connection to "+ws.url()));
  p.on("pageerror",e=>errors.push(e.message));
  const ui=s=>p.locator(s),read=s=>ui(s).innerText();
  const press=s=>ui(s)[act]();
  const land=([x,y])=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  const log=async msg=>console.log(width,await read("#clock"),msg);
  const when=async(s,timeout=30000)=>ui(s).waitFor({timeout});
  const shot=async name=>{if(shots)await p.screenshot({path:output+"/"+name+"-"+width+".jpg",type:"jpeg",quality:72})};
  const hero=ui("#briar");
  const callHero=()=>touch?press("#briar"):p.keyboard.press("m");
  const over=()=>ui("#menu[open] #again").isVisible();
  const selectAll=async()=>{
    if(await ui("#all.selected").count())return;
    if(!await ui("#all").isVisible() && await ui("#clear").isVisible())await press("#clear");
    await press("#all");
  };
  try{
    const response=await p.goto(url,{waitUntil:"domcontentloaded",timeout:45000});
    assert.ok(response?.ok(),"Cannot load "+url);
    await when("#soloSetup #start");
    await press('#realms [data-faction="0"]');
    await press('#mapChoices [data-map="0"]');
    await ui("#level button").filter({hasText:"Easy"})[act]();
    await p.selectOption("#rival","1");
    await press("#start");
    await when("#briar.locked i.lock");
    assert.equal(await read("#clock"),"00:00");
    assert.equal(await read("#income"),"+6/s");
    assert.equal(await read("#goldCount"),"0");
    assert.equal(await read("#squadCount"),"1");
    await callHero();
    assert.match(await read("#toast.show"),/Capture.*200/);
    assert.equal(await read("#clock"),"00:00");
    await selectAll();
    await land(grove);
    await when("#briar:not(.locked)");
    assert.equal(await read("#income"),"+7.5/s");
    assert.equal(await read("#powerPoints"),"0/200");
    assert.equal(await read("#briar .price"),"420");
    await log("Grove secured, hero unlocked before combat");
    await land(flag);
    await press("#clear");
    await when("#briar:not(.poor)",95000);
    await callHero();
    await when("#briar.training");
    assert.match(await read("#briar .queueTag"),/^\d+s/);
    await log("Briar training, income "+await read("#income"));
    // A contested flag can change hands while we save. Train troops
    // during the long summon and watch the two actual card timers.
    for(const card of ["#bow","#sword"]){
      await when(card+":not(.poor)");
      await press(card);
      await when(card+".training");
      assert.ok(await ui("#briar.training").isVisible());
      await when(card+":not(.training)");
    }
    await when('#briar[data-mode="active"]',50000);
    await callHero();
    await when(".heroCard.chosen");
    assert.match(await hero.getAttribute("aria-label"),/Level 1.*XP/);
    assert.equal(await read("#briar .price"),"1");
    await log("Selected "+await hero.getAttribute("aria-label"));
    await press("#clear");
    let n=0,marched=false,best=1,last="",spells=0;
    const mix=["bow","sword","bow","pike","bow","sword"];
    const until=Date.now()+270000;
    // A final hit can end the battle in between reading the HUD and
    // pressing the next control, including while the powers menu opens.
    try {
      while(!await over()){
        assert.ok(Date.now()<until,"Match stalled at "+await read("#clock"));
        const army=+await read("#squadCount");
        const level=Number(await hero.getAttribute("data-level"));
        const mode=await hero.getAttribute("data-mode");
        if(last!==mode || level>best){
          await log(mode+" L"+level+", "+army+" squads, "+await read("#income"));
          if(level>best && best===1)await shot("promotion");
          last=mode;best=Math.max(best,level);
        }
        if(await ui("#powers.ready").isVisible()){
          await press("#powers");
          if(await over())break;
          const name=["heal","meteor","stampede","solar"][spells];
          await press('[data-learn="'+name+'"]');spells++;
          await press("#"+name);
          await when("#aim");
          await land(spells===1?bridge:enemy);
          // Healing an undamaged army leaves the spell armed. The lead
          // squad can reach the bridge before the first enemy volley.
          if(name==="heal") {
            for(let i=0;i<12 && await ui("#aim").isVisible() && !await over();i++) {
              assert.match(await read("#aim"),/wounded allies/i);
              await p.waitForTimeout(550);
              if(!await ui("#aim").isVisible() || await over())break;
              const t=(i%4)/3;
              await land(bridge.map((a,j)=>Math.round(a+(enemy[j]-a)*t)));
            }
          }
          await when("#"+name+".cooling",4000);
          await log("Cast "+name);
        }
        if(await over())break;
        if(mode==="fallen"){
          if(await ui("#briar:not(.queued,.poor)").isVisible())await callHero();
        }else{
          const next="#"+mix[n%mix.length];
          if(await ui(next+":not(.poor)").isVisible()){
            await press(next);n++;
          }
        }
        if(army>=4 || (marched && army>0)){
          await selectAll();
          if(await ui("#attack").isVisible())await press("#attack");
          if(!marched)await log("Attack keep with "+army+" squads");
          marched=true;
        }
        await p.waitForTimeout(1600);
      }
    }catch(error){
      if(error.name!=="TimeoutError" || !await over())throw error;
      await log("Battle ended during a command");
    }
    await shot("result");
    const outcome=await read("#menu h2"),stats=await read("#menu .dim");
    await log(outcome+" · "+stats+" · Briar L"+best+" · "+spells+" powers");
    assert.ok(marched && best>=2,"Hero should earn a promotion in combat");
    assert.ok(spells>0,"No spell earned and used");
    assert.match(stats,/\b[1-9]\d* enemy squads? defeated/);
    assert.match(outcome,/^(Victory|Defeat|Draw)$/);
    await press("#again");
    await when("#briar.locked i.lock");
    assert.equal(await read("#clock"),"00:00");
    assert.equal(await read("#goldCount"),"0");
    assert.equal(await read("#squadCount"),"1");
    assert.equal(await read("#income"),"+6/s");
    assert.equal(await read("#powerPoints"),"0/200");
    assert.deepEqual(errors,[]);
    console.log(width+"px rematch reset passed");
  }catch(error){
    console.error(width,"browser errors",errors);
    await shot("failure");
    throw error;
  }finally{await p.close()}
}
try{
  if(shots)await mkdir(output,{recursive:true});
  const results=await Promise.allSettled(views.map(run));
  for(const r of results)if(r.status==="rejected")throw r.reason;
}finally{await browser.close()}
