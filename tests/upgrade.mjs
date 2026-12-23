// Exercise the single-file build as a player. Run "node tests/upgrade.mjs"
// after building. Set SCREENSHOTS to an output directory for visual checks.
import {HERO_TYPES} from "../src/heroes.js";
import {arrowStats} from "../src/arrows.js";
import {SEAT_COLORS} from "../src/team-colors.js";
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launchChrome} from "./peer-browser.mjs";
import {UPGRADES,ROSTER,TOWER,BASE_INCOME,SITE_INCOME,POWER_TIERS,squadTrainingTime} from "../src/battle.js";

const file=pathToFileURL(resolve(process.env.FILE || "index.html")).href;
const output=process.env.SCREENSHOTS;
if(output) await mkdir(output,{recursive:true});
const shot=(page,name)=>output && page.screenshot({path:resolve(output,name+".png")});
const factions=[
  {name:"Bloom",stage:"Thornsong Keep",beast:"dragon",unit:"Sun dragon",support:"sage",hint:/Toad sage.*heals/i},
  {name:"Gloam",stage:"Roseglass Hall",beast:"moth",unit:"Moon moth",support:"spore",hint:/Sporeling.*spores/i},
  {name:"Tide",stage:"Pearlspire",beast:"leviathan",unit:"Leviathan",support:"jelly",hint:/Bell jelly.*lightning/i},
  {name:"Canta",stage:"Sunstone Mesa",beast:"smith",unit:"Mesa Titan",support:"phoenix",hint:/Sunbird.*ablaze/i}
];
const arrows=[
  ["Thorn arrows","Venom arrows"],["Moon arrows","Hex arrows"],
  ["Static arrows","Lightning arrows"],["Ember arrows","Fire arrows"]
];
const errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const text=(page,id)=>page.locator("#"+id).innerText();
const button=(page,id)=>page.locator("#"+id).click();
const key=(page,name)=>page.keyboard.press(name);
const amount=async p=>Number(await text(p,"goldCount"));
const advance=(p,seconds)=>p.evaluate(n=>window.advanceFrames(n),Math.round(seconds*5));
async function save(p,gold) {
  // Read the rendered HUD so enemy raids and bridge income count.
  const saved=await p.evaluate(({goal,frames})=>{
    const wallet=document.querySelector("#goldCount");
    for(let i=0;i<frames && Number(wallet.textContent)<goal;i++) window.advanceFrames(1);
    return Number(wallet.textContent);
  },{goal:gold,frames:Math.ceil((gold/BASE_INCOME+10)*5)});
  assert.ok(saved>=gold,"Only earned "+saved+" of "+gold+" gold");
}
async function training(p,active,...queue) {
  if(active!==null) assert.equal(await text(p,"squadCount"),String(active));
  assert.equal(await text(p,"reserved"),queue.length?"+"+queue.length:"");
  assert.equal(await p.locator("#cards .queued").count(),queue.length);
  for(const [index,id] of queue.entries()){
    const card=p.locator("#"+id+".queued");
    assert.equal(await card.count(),1);
    assert.equal(await card.evaluate(el=>el.classList.contains("training")),index===0);
    const tag=await card.locator(".queueTag").textContent();
    if(index===0) assert.match(tag,/^\d+s$/);
    else assert.equal(tag,"#"+(index+1));
  }
}
async function open(mobile=false) {
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1366,height:768},
    hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror",e=>errors.push(e.stack));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  // The game consumes at most 200ms per frame and runs fixed 30 Hz ticks.
  // Drive those same frames on demand. Browser input, rendering, real-time
  // touch gestures and the game itself are unchanged.
  await page.addInitScript(()=>{
    let pending=[],time=0;
    window.requestAnimationFrame=callback=>pending.push(callback);
    window.advanceFrames=n=>{
      for(let i=0;i<n;i++) {
        const current=pending;
        pending=[];
        time=(time||performance.now())+200;
        for(const callback of current) callback(time);
      }
    };
  });
  await page.goto(file);
  await startSolo(page);
  await page.locator("#sword").waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await advance(page,.2);
  return page;
}

async function newBattle(p,faction,mobile=false) {
  const {stage,beast,support}=factions[faction];
  const action=mobile?"tap":"click";
  if(mobile) await p.tap("#pause");
  else await key(p,"Space");
  await p.locator("#new")[action]();
  await p.locator("#realms button").nth(faction)[action]();
  assert.ok((await text(p,"stageInfo")).includes(stage));
  await p.locator("#level button").first()[action]();
  await p.locator("#start")[action]();
  assert.equal(await text(p,"clock"),"00:00");
  await training(p,1);
  assert.equal(await amount(p),0);
  assert.equal(await text(p,"income"),"+"+BASE_INCOME+"/s");
  assert.equal(await p.locator("body").getAttribute("data-faction"),String(faction));
  assert.deepEqual(await p.locator("#cards button").evaluateAll(cards=>cards.map(c=>c.id)),
    ["sword","pike","bow","horse",support,beast,HERO_TYPES[faction]]);
  assert.ok(await p.locator("#"+HERO_TYPES[faction]+".locked > i.lock").isVisible());
  assert.ok(await p.locator("#"+beast+" > .lock").isVisible());
}

async function startSaving(p,mobile=false) {
  if(mobile) { await p.tap("#all"); await p.tap("#hold"); }
  else { await key(p,"g"); await key(p,"h"); }
  assert.match(await text(p,"toast"),/holding position/i);
}

// Keep a small garrison at the castle while saving for expensive projects.
async function defend(p,mobile=false) {
  for(let i=0;i<2;i++){
    await save(p,ROSTER.bow.cost);
    if(mobile) await p.tap("#bow");
    else await button(p,"bow");
  }
}

async function buy(p,id,tier,mobile=false) {
  const spec=UPGRADES[id],cost=spec.costs[tier-1],duration=spec.times[tier-1];
  const wallet=await amount(p);
  const row=p.locator('[data-row="'+id+'"]');
  const select=row.locator("button");
  // Both tiers of every faction use distinct equipment and castle artwork.
  const preview=await row.locator(".sigil").evaluate(el=>{
    const css=getComputedStyle(el);
    return {faction:Number(document.body.dataset.faction),size:css.backgroundSize,
      x:parseFloat(css.backgroundPositionX),y:parseFloat(css.backgroundPositionY)};
  });
  assert.equal(preview.size,"800% 400%");
  assert.ok(Math.abs(preview.x-(preview.faction*2+tier-1)*100/7)<.001,"Wrong faction or tier");
  assert.ok(Math.abs(preview.y-["weapon","arrow","armor","castle"].indexOf(id)*100/3)<.001,"Wrong equipment row");
  assert.equal(await row.locator(".full").count(),tier-1);
  if(id==="castle") assert.ok((await row.innerText()).includes("Squad training time −"+tier*10+"%"));
  assert.match(await select.getAttribute("aria-label"),new RegExp(cost+" gold in "+duration+" seconds"));
  assert.equal(await select.locator("small").innerText(),duration+"s");
  if(mobile) await select.tap();
  else await select.click();
  assert.ok(await p.locator("#menu").isHidden());
  assert.equal(await amount(p),wallet-cost);
  assert.equal(await p.locator("#upgrades").getAttribute("data-job"),id);
  assert.match(await text(p,"upgrades"),new RegExp(duration+"s"));
}

async function checkBusy(p,id) {
  const time=await text(p,"clock"),wallet=await amount(p);
  assert.equal(await p.locator('[data-row="'+id+'"] .pending').count(),1);
  assert.equal(await p.locator(".upgradeRow button:disabled").count(),0);
  assert.match(await text(p,"forgeMessage"),/queue one upgrade/i);
  assert.equal(await text(p,"researchCurrent"),UPGRADES[id].name+" I");
  assert.equal(await p.locator('[data-row="'+id+'"] strong').innerText(),UPGRADES[id].name+" II");
  assert.equal(await p.locator("#upgrade-"+id+" small").innerText(),UPGRADES[id].times[1]+"s");
  assert.ok(await p.locator("#refundUpgrade").isHidden());
  const label=await text(p,"researchTime");
  await advance(p,2);
  assert.equal(await text(p,"researchTime"),label);
  assert.equal(await text(p,"clock"),time);
  assert.equal(await amount(p),wallet);
  await button(p,"forgeBack");
}

// Earning enough to pay for both ranks also lets us test switching the
// queued project without touching the active project or its deadline.
async function queuedProjects(p) {
  await newBattle(p,0);
  await startSaving(p);
  await defend(p);
  const {costs,times}=UPGRADES.arrow,total=costs[0]+costs[1];
  const [first,second]=arrows[0];
  await save(p,total);
  const wallet=await amount(p);
  await button(p,"upgrades");
  await buy(p,"arrow",1);
  await button(p,"upgrades");
  assert.equal(await text(p,"researchCurrent"),first);
  assert.equal(await p.locator('[data-row="arrow"] strong').innerText(),second);
  assert.match(await p.locator("#upgrade-arrow").getAttribute("aria-label"),new RegExp("Queue "+second+" for "+costs[1]+" gold"));
  await shot(p,"queue-open");
  for(const [id,name,cost,duration] of [
    ["arrow",second,costs[1],times[1]],["armor","Armor I",UPGRADES.armor.costs[0],UPGRADES.armor.times[0]]
  ]) {
    await button(p,"upgrade-"+id);
    assert.ok(await p.locator("#menu").isHidden());
    assert.equal(await amount(p),wallet-costs[0]-cost);
    assert.match(await text(p,"upgrades"),/\+1/);
    await button(p,"upgrades");
    assert.equal(await text(p,"treasury"),String(wallet-costs[0]-cost));
    assert.equal(await text(p,"researchCurrent"),first);
    assert.equal(await text(p,"researchNext"),name);
    assert.ok((await p.locator("#upgrades").getAttribute("data-tip")).includes(first+" in progress · Up next · "+name));
    assert.equal(await text(p,"researchETA"),"Ready in "+(times[0]+duration)+"s");
    assert.equal(await p.locator(".upgradeRow button:disabled").count(),4);
    assert.equal(await p.locator('[data-row="'+id+'"] .levels .waiting').count(),1);
    assert.equal(await p.locator("#refundUpgrade").getAttribute("aria-label"),"Cancel "+name+" and refund "+cost+" gold");
    await shot(p,"queue-"+id);
    await button(p,"refundUpgrade");
    assert.ok(await p.locator("#refundUpgrade").isHidden());
    assert.equal(await amount(p),wallet-costs[0]);
    assert.equal(await text(p,"researchTime"),times[0]+"s");
  }
  await button(p,"upgrade-arrow");
  await advance(p,times[0]+.2);
  assert.equal(await text(p,"toast"),first+" equipped!");
  assert.doesNotMatch(await text(p,"upgrades"),/\+1/);
  await button(p,"upgrades");
  assert.equal(await text(p,"researchCurrent"),second);
  assert.ok(await p.locator("#refundUpgrade").isHidden());
  assert.ok(await p.locator("#upgrade-arrow").isDisabled());
  assert.equal(await p.locator(".upgradeRow button:disabled").count(),1);
  assert.equal(await p.locator('[data-row="arrow"] .full').count(),1);
  await button(p,"forgeBack");
  await advance(p,times[1]);
  assert.equal(await text(p,"toast"),second+" equipped!");
  assert.equal(await p.locator("#upgrades").getAttribute("data-job"),"idle");
  console.log("Queued upgrade prices, countdowns, refunds and automatic promotion passed.");
}

// Inspect the lock before funding a castle. The upgrade and recruit both
// take time, and a second champion must be blocked throughout training.
async function champion(p,faction,mobile=false) {
  const {name,stage,beast,unit,support}=factions[faction];
  const press=id=>mobile ? p.tap("#"+id) : button(p,id);
  if(!mobile) await newBattle(p,faction);
  assert.ok(await p.locator("#"+support+" > .lock").isVisible());
  assert.match(await p.locator("#"+support).getAttribute("data-tip"),/Requires Castle I ·/);
  assert.match(await p.locator("#"+beast).getAttribute("data-tip"),/Requires Castle II ·/);
  await press(beast);
  assert.equal(await p.locator('.upgradeRow.attention[data-row="castle"]').count(),1);
  assert.ok((await text(p,"menu")).includes(stage));
  assert.equal(await text(p,"treasury"),"0");
  await press("upgrade-castle");
  assert.match(await text(p,"forgeMessage"),/need 440 more gold.*move your squad to earn gold/i);
  assert.equal(await text(p,"treasury"),"0");
  await shot(p,beast+(mobile?"-locked-touch":"-locked"));
  await press("forgeBack");
  await startSaving(p,mobile);
  await defend(p,mobile);
  await save(p,UPGRADES.castle.costs[0]);
  if(mobile) await press(beast);
  else await key(p,"n");
  await buy(p,"castle",1,mobile);
  await advance(p,UPGRADES.castle.times[0]-1);
  assert.ok(await p.locator("#"+beast+" > .lock").isVisible());
  assert.match(await text(p,"upgrades"),/Castle [12]s/);
  if(!mobile) {
    await button(p,beast);
    await checkBusy(p,"castle");
  }
  await advance(p,1.2);
  assert.ok(await p.locator("#"+support+" > .lock").isHidden());
  assert.ok((await text(p,"toast")).includes(ROSTER[support].name+" unlocked!"));
  assert.match(await p.locator("#horse").getAttribute("data-tip"),/5\.4s to train/);
  assert.match(await text(p,"toast"),/−10%/);
  assert.ok(await p.locator("#"+beast+" > .lock").isVisible());
  await save(p,UPGRADES.castle.costs[1]);
  await press(beast);
  assert.ok((await text(p,"menu")).includes(unit));
  await buy(p,"castle",2,mobile);
  await advance(p,UPGRADES.castle.times[1]-1);
  assert.ok(await p.locator("#"+beast+" > .lock").isVisible());
  await advance(p,1.2);
  assert.ok(await p.locator("#"+beast+" > .lock").isHidden());
  assert.equal(await p.locator("#upgrades").getAttribute("data-job"),"idle");
  assert.ok((await text(p,"toast")).includes(unit+" unlocked!"));
  assert.match(await p.locator("#horse").getAttribute("aria-label"),/4\.8s to train/);
  assert.match(await text(p,"toast"),/−20% total/);
  await save(p,ROSTER[beast].cost);
  const wallet=await amount(p);
  if(mobile) await press(beast);
  else await key(p,"n");
  assert.equal(await amount(p),wallet-ROSTER[beast].cost);
  // The starting swords can fall while saving for the beast.
  await training(p,null,beast);
  assert.ok(await p.locator("#"+beast+" .meter").isVisible());
  await press(beast);
  assert.match(await text(p,"toast"),/already training/i);
  await advance(p,squadTrainingTime(beast,2)-1);
  await training(p,null,beast);
  await shot(p,beast+(mobile?"-training-touch":"-training"));
  await advance(p,1.2);
  await training(p,null);
  assert.ok(Number(await text(p,"squadCount"))>=1);
  if(output) {
    await p.locator("#toast.show").waitFor({state:"hidden"});
    if(!mobile) {
      // Center the keep's gate and the newly deployed champion.
      await p.mouse.move(206,325);
      await p.mouse.wheel(0,-525);
      await p.mouse.move(1220,200);
    }
    await advance(p,.4);
    await shot(p,beast+(mobile?"-touch":""));
    if(!mobile) {
      await key(p,"g");
      await key(p,"f");
      await advance(p,2);
      await shot(p,beast+"-advance");
    }
  }
  await press(beast);
  assert.match(await text(p,"toast"),/one champion/i);
  console.log(name+" "+(mobile?"touch":"desktop")+" castle, "+unit+" and one-champion limit passed.");
}

// At 1366×768 the player starts on the left. The lower crossing is
// opposite the bot's opening scout, regardless of the player's faction.
const quietCrossing=[683,539];

async function claimTower(p,faction) {
  await newBattle(p,faction);
  const [x,y]=quietCrossing;
  await p.mouse.click(x,y);
  assert.match(await text(p,"toast"),/flag.*3s.*gold/i);
  await key(p,"g");
  await p.mouse.click(x,y);
  await advance(p,12);
  assert.equal(await text(p,"income"),"+"+(BASE_INCOME+SITE_INCOME)+"/s");
  assert.match(await text(p,"siteName"),/flag claimed/i);
  assert.equal(await text(p,"towerPrice"),String(TOWER.cost));
  await save(p,TOWER.cost);
  const before=await amount(p);
  await button(p,"buildTower");
  assert.ok(await p.locator("#sitePanel").isHidden());
  assert.equal(await amount(p),before-TOWER.cost);
  // Use the elevated flag hitbox, away from the squad on the bridge.
  await p.mouse.click(x,y-68);
  assert.match(await text(p,"siteName"),/Building.*8s/);
  assert.ok(await p.locator("#buildTower").isHidden());
  await advance(p,7);
  assert.match(await text(p,"siteName"),/Building/);
  await advance(p,1.2);
  assert.equal(await text(p,"siteName"),"Watchtower");
  assert.equal(await text(p,"income"),"+"+(BASE_INCOME+SITE_INCOME)+"/s");
  assert.match(await text(p,"toast"),/watchtower ready/i);
  await shot(p,factions[faction].beast+"-tower");
  await button(p,"closeSite");
  console.log(factions[faction].name+" bridge capture, income and timed watchtower construction passed.");
}

async function upgrades(p,faction) {
  const {name,support}=factions[faction];
  await newBattle(p,faction);
  // Check the full forge at base income with a defensive garrison.
  // claimTower separately covers bridge control and interrupted income.
  await startSaving(p);
  await defend(p);
  await save(p,UPGRADES.castle.costs[0]);
  await key(p,"b");
  await buy(p,"castle",1);
  await advance(p,UPGRADES.castle.times[0]+.2);
  await save(p,UPGRADES.weapon.costs[0]+ROSTER[support].cost);
  await key(p,"u");
  await buy(p,"weapon",1);
  await key(p,"b");
  await training(p,null,support);
  // Sample between whole seconds so a single 30 Hz tick cannot change
  // the rounded countdown.
  const elapsed=3.2,duration=UPGRADES.weapon.times[0],trainingTime=squadTrainingTime(support,1);
  await advance(p,elapsed);
  await training(p,null,support);
  assert.equal(await text(p,"upgrades"),"Melee "+Math.ceil(duration-elapsed)+"s");
  const research=await p.locator("#upgrades").evaluate(el=>parseFloat(el.style.getPropertyValue("--done")));
  const trainingProgress=await p.locator("#"+support+" .meter span").evaluate(el=>new DOMMatrix(el.style.transform).a);
  assert.ok(Math.abs(research-100*elapsed/duration)<1);
  assert.ok(Math.abs(trainingProgress-elapsed/trainingTime)<.01);
  await button(p,"upgrades");
  await checkBusy(p,"weapon");
  await shot(p,support+"-parallel");
  await advance(p,Math.max(duration,trainingTime)-elapsed+.2);
  await training(p,null);
  assert.equal(await p.locator("#upgrades").getAttribute("data-job"),"idle");
  await save(p,UPGRADES.armor.costs[0]);
  await key(p,"u");
  assert.equal(await p.locator('[data-row="weapon"] strong').innerText(),"Melee II");
  assert.equal(await p.locator('[data-row="weapon"] .full').count(),1);
  await buy(p,"armor",1);
  await advance(p,UPGRADES.armor.times[0]+.2);
  await button(p,"upgrades");
  assert.equal(await p.locator(".levels .full").count(),3);
  assert.equal(await p.locator('[data-row="armor"] strong').innerText(),"Armor II");
  await key(p,"Escape");
  assert.ok(await p.locator("#menu").isHidden());

  await newBattle(p,faction);
  await startSaving(p);
  await defend(p);
  for(const [i,label] of arrows[faction].entries()) {
    await save(p,UPGRADES.arrow.costs[i]);
    await button(p,"upgrades");
    assert.equal(await p.locator('[data-row="arrow"] strong').innerText(),label);
    const info=await p.locator('[data-row="arrow"] p').innerText(),a=arrowStats(faction,i+1);
    const effects=[
      ["Poison",a.poison+" HP/s",a.venomTime+"s"],
      [a.weakness+"% less damage",a.hexTime+"s"],
      ["second squad",a.reach+" tiles",a.arc+" damage"],
      ["+"+(a.bonus+a.structure)+"% vs buildings",a.burn+" HP/s",a.burnTime+"s"]
    ];
    assert.ok(info.startsWith("+"+a.bonus+(i?"% total archer damage":"% archer damage")),info);
    for(const term of effects[faction]) assert.ok(info.includes(term),info+" missing "+term);
    await buy(p,"arrow",i+1);
    assert.ok((await p.locator("#upgrades").getAttribute("aria-label")).includes(label+" in progress"));
    await advance(p,UPGRADES.arrow.times[i]+.2);
    assert.equal(await text(p,"toast"),label+" equipped!");
    assert.equal(await p.locator("#upgrades").getAttribute("data-job"),"idle");
  }
  await button(p,"upgrades");
  assert.equal(await p.locator('[data-row="arrow"] .full').count(),2);
  assert.equal(await p.locator('[data-row="weapon"] .full').count(),0);
  assert.ok(await p.locator("#upgrade-arrow").isDisabled());
  await shot(p,support+"-arrows");
  await button(p,"forgeBack");
  await save(p,ROSTER.bow.cost);
  await button(p,"bow");
  await training(p,null,"bow");
  console.log(name+" armor, melee, both arrow tiers and parallel training passed.");
}

async function orders(p,faction) {
  await newBattle(p,faction);
  // Fund the entire keyboard queue from the quiet outer crossing. A squad
  // holding the castle alone can fall to the first raid while saving.
  await key(p,"g");
  await p.mouse.click(...quietCrossing);
  await advance(p,12);
  assert.equal(await text(p,"income"),"+"+(BASE_INCOME+SITE_INCOME)+"/s");
  const queue=["sword","pike","bow","horse"];
  await save(p,queue.reduce((sum,type)=>sum+ROSTER[type].cost,0));
  for(const letter of "zxcv") await key(p,letter);
  await training(p,1,...queue);
  await shot(p,factions[faction].support+"-queue");
  for(const [i,id] of queue.entries()) {
    await advance(p,ROSTER[id].build+(i===0 ? .2 : 0));
    await training(p,null,...queue.slice(i+1));
  }
  assert.ok(Number(await text(p,"squadCount"))>=4);
  await key(p,"g");
  await key(p,"h");
  assert.match(await text(p,"toast"),/holding position/i);
  await key(p,"f");
  assert.equal(await p.locator("#hold.active").count(),0);
  // Use the regular economy and the advancing army to earn the first
  // two tiers. Q/E open the unlearned tier, then aim its chosen spell.
  for (const [i,id] of [faction===2?"watch":"scout","meteor"].entries()) {
    for(let wave=0;wave<12 && !await p.isVisible("#powers.ready");wave++) {
      if (await amount(p)>=ROSTER.bow.cost) await key(p,"c");
      if (!await p.isVisible("#all.selected")) await key(p,"g");
      await key(p,"f");
      await advance(p,5);
    }
    assert.ok(await p.isVisible("#powers.ready"),"combat points required for "+id);
    await key(p,i?"e":"q");
    assert.ok(Number(await text(p,"combatPoints"))>=POWER_TIERS[i]);
    await p.locator('[data-learn="'+id+'"]').click();
    assert.ok(await p.isVisible("#"+id));
  }
  await key(p,"q");
  assert.match(await text(p,"aim"),faction===2?/Watch Jelly/i:/Lantern Sight/i);
  await key(p,"Escape");
  assert.ok(await p.locator("#aim").isHidden());
  await key(p,"e");
  assert.match(await text(p,"aim"),/meteor/i);
  await p.mouse.click(5,350);
  await advance(p,.2);
  assert.match(await p.locator("#meteor span").innerText(),/^\d+$/);
  console.log(factions[faction].name+" recruitment queue and order shortcuts passed.");
}

// Only the friendly swords are in sight at the start. Measure the spacing
// of their marker and the friendly castle bar on the rendered overlay.
async function friendlySpan(p,faction) {
  const rgb=SEAT_COLORS[faction].slice(1).match(/../g).map(hex=>parseInt(hex,16));
  return p.locator("#field").evaluate((canvas,[r,g,b])=>{
    const {width,height}=canvas;
    const pixels=canvas.getContext("2d").getImageData(0,0,width,height).data;
    let top=height,bottom=-1;
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i]!==r || pixels[i+1]!==g || pixels[i+2]!==b) continue;
      const y=Math.floor(i/(4*width));
      top=Math.min(top,y);
      bottom=Math.max(bottom,y);
    }
    return bottom-top;
  },rgb);
}

async function touch(p,faction) {
  const {name,support,beast}=factions[faction];
  await newBattle(p,faction,true);
  const session=await p.context().newCDPSession(p);
  const gesture=(type,touchPoints=[])=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  const card=await p.locator("#"+support).boundingBox();
  await gesture("touchStart",[{x:card.x+card.width/2,y:card.y+card.height/2,id:1}]);
  const hint=factions[faction].hint;
  await p.locator("#toast.show").filter({hasText:hint}).waitFor();
  await gesture("touchEnd");
  await training(p,1);
  assert.equal(await amount(p),0);
  await shot(p,support+"-inspect");

  const before=await friendlySpan(p,faction);
  assert.ok(before>50,"Friendly keep and starting squad are both visible");
  // The left keep appears at the bottom in portrait orientation.
  const fingers=d=>[{x:195-d,y:520,id:1},{x:195+d,y:520,id:2}];
  await gesture("touchStart",fingers(45));
  for(const d of [46,54,67,80,95,109]) await gesture("touchMove",fingers(d));
  await gesture("touchEnd");
  await advance(p,.4);
  const after=await friendlySpan(p,faction);
  assert.ok(after>before*1.5,"Pinch expands the friendly side ("+before+" to "+after+")");
  assert.equal(await text(p,"clock"),"00:00");
  await shot(p,beast+"-pinch");
  await session.detach();
  console.log(name+" touch inspection and pinch zoom passed.");
  await champion(p,faction,true);
}

try {
  const desktop=await open();
  await queuedProjects(desktop);
  for (const faction of factions.keys()) {
    await champion(desktop,faction);
    await claimTower(desktop,faction);
    await upgrades(desktop,faction);
    await orders(desktop,faction);
  }
  await desktop.close();
  const phone=await open(true);
  for (const faction of factions.keys()) await touch(phone,faction);
  await phone.close();
  assert.deepEqual(errors,[]);
} catch(error) {
  const p=browser.contexts().at(-1)?.pages().at(-1);
  if(p) await shot(p,"upgrade-failure");
  if(errors.length) console.error(errors.slice(0,3));
  throw error;
} finally {
  await browser.close();
}
