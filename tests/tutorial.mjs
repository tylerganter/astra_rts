// Drive the normal frame loop with a manual clock. Every selection, recruit,
// construction and attack goes through the same UI as a player.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
import {ROSTER} from "../src/battle.js";

const local=await gameFixture(),blog=await gameFixture({duels:true}),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch,lang] of [
    [1280,800,false,"en"],[768,1024,true,"en"],[390,844,true,"it"],
    [844,390,true,"it"],[523,296,true,"en"],[523,296,true,"it"],[290,454,true,"it"]
  ]) {
    const tag=width+"x"+height+"-"+lang;
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    page.setDefaultTimeout(6000);
    page.on("pageerror",e=>errors.push([tag,e.stack]));
    await page.addInitScript(language=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",language);
    },lang==="en"?"it":"en");
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:touch?blog:local}));
    const shot=name=>page.screenshot({path:"test-output/tutorial/"+tag+"-"+name+".png"});
    try {
      await page.goto("https://tutorial.invalid/");
      await page.evaluate(()=>document.fonts.ready);
      await play(page,touch,lang,tag,shot);
      console.log(tag,"completed the tutorial, restored setup and entered a normal battle.");
    } catch(error) {
      errors.push([tag,error.stack]);
      await shot("failure");
    } finally {await page.close()}
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);

async function play(page,touch,lang,tag,shot) {
  const press=selector=>page.locator(selector)[touch?"tap":"click"]();
  const capture=name=>process.env.SCREENSHOTS!=="0" && shot(name);
  const advance=(seconds,step)=>page.evaluate(({seconds,step})=>{
    // Game.frame caps elapsed time at 200 ms. Stop on the first frame of
    // each objective so the bridge's temporary build panel stays open.
    for(let i=0;i<Math.ceil(seconds*5);i++) {
      game.frame(game.last+200);
      if(game.menu.open || (step && document.getElementById("objective").dataset.step===step+"/8")) break;
    }
  },{seconds,step});
  const inspect=async name=>{
    // A touch hold briefly shares the objective's space with a count.
    await page.locator("#objective").waitFor({state:"visible"});
    const {current,text,issues}=await page.evaluate(inspectObjective);
    assert.ok(text.trim(),tag+" empty objective at "+name);
    const target={"step-3":"bow",save:"saveGroup",
      "step-6":"buildTower",clear:"clear",recall:"group1","step-8":"attack"}[name];
    if(target && !await page.isVisible("#"+target+".lessonTarget")) issues.push("Missing highlight on "+target);
    if(issues.length) errors.push([tag,name,...issues]);
    await capture(name);
    return {current,text};
  };
  const step=async(n,timeout=1)=>{
    await advance(timeout,n);
    const {current,text}=await inspect("step-"+n);
    assert.equal(current,n+"/8",tag+" expected step "+n+" while showing "+text);
    if(n===4) assert.match(text,touch?/hold|tieni premuto/i:/shift|maiusc/i);
  };
  const checkButtons=async(...ids)=>{
    const clipped=await page.evaluate(ids=>{
      const dialog=document.getElementById("menu").getBoundingClientRect();
      return ids.filter(id=>{
        const button=document.getElementById(id),r=button.getBoundingClientRect();
        return r.left<dialog.left-1 || r.right>dialog.right+1 || r.top<dialog.top-1 || r.bottom>dialog.bottom+1 ||
          !button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
    },ids);
    if(clipped.length) errors.push([tag,"Dialog actions clipped or obscured",...clipped]);
  };
  const setup=()=>page.evaluate(()=>({
    faction:document.querySelector("#realms .chosen").dataset.faction,
    map:document.querySelector("#mapChoices .chosen").dataset.map,
    rival:document.querySelector("#rival").value,
    level:[...document.querySelectorAll("#level button")].findIndex(b=>b.classList.contains("chosen"))
  }));
  const fresh=async()=>{
    await step(1);
    assert.deepEqual(await page.evaluate(()=>{
      const {b}=game;
      return [b.mapId,b.layout,b.player,b.factions,b.bots,b.army(0).map(u=>u.type),
        b.army(1).length,game.selected.size,game.groups.slots,b.winner];
    }),[0,0,0,[0,1],[],["sword"],0,0,[[],[],[],[]],null]);
  };
  const field=async(name,position)=>{
    // Read the painted badge positions independently of the game's picker.
    const {point,hit,covered}=await page.evaluate(({name,position})=>{
      const scout=name==="scout";
      const m=game.overlay.markers.find(m=>m.u.side===(scout?1:0) && m.u.type===(scout?"sword":name));
      if(!position && !m) throw Error("No visible badge for "+name);
      const [x,y]=(position?game.w.screen(...position):[m.x,m.by]).map(Math.round);
      const r=document.getElementById("objective").getBoundingClientRect();
      return {point:[x,y],hit:document.elementFromPoint(x,y)?.id,
        covered:x>=r.left && x<=r.right && y>=r.top && y<=r.bottom};
    },{name,position});
    assert.equal(hit,"field",tag+" inaccessible "+name+" at "+point);
    if(covered) errors.push([tag,"Objective covers "+name+" at "+point]);
    if(name==="bow") {
      if(touch) return holdArcher(page,point);
      await page.keyboard.down("Shift");
      try {await page.mouse.click(...point)} finally {await page.keyboard.up("Shift")}
    } else if(touch) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
  };

  // Choose a setup unlike the practice battle, including a different map
  // category. It should survive settings, restarts and finishing the lesson.
  await checkButtons("tutorial","start");
  await press('#realms [data-faction="3"]');
  await press('#mapSizes [data-scale="2"]');
  await press('#mapChoices [data-map="4"]');
  await page.selectOption("#rival","2");
  await press("#level button:nth-child(3)");
  const draft=await setup();
  assert.deepEqual(draft,{faction:"3",map:"4",rival:"2",level:2});
  await press("#tutorial");
  await fresh();
  const original=await page.innerText("#objective");
  await press("#pause");
  await press('#language [data-lang="'+lang+'"]');
  await press("#resume");
  await advance(.2);
  assert.equal(await page.getAttribute("html","lang"),lang);
  assert.notEqual(await page.innerText("#objective"),original,"The objective should follow the language setting");
  await field("sword");
  await step(2);
  await press("#pause");
  await press("#tutorialRestart");
  await fresh();

  await field("sword");
  await step(2);
  const [grove,portrait]=await page.evaluate(()=>[
    game.b.towers.find(s=>s.grove && !s.hidden && s.x<0),game.w.portrait]);
  await field("grove",[...siteAnchor(grove,portrait),FRUIT_HEIGHT]);
  await step(3,12);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>s.grove && s.x<0 && s.side===0)));
  await press("#bow");
  await advance(ROSTER.bow.build);
  await step(4);
  assert.deepEqual(await page.evaluate(()=>game.b.army(0).map(u=>u.type)),["sword","bow"]);
  await field("bow");
  await advance(.2);
  assert.equal(await page.evaluate(()=>game.selected.size),2);
  await inspect("save");
  await press("#saveGroup");
  await step(5);
  assert.equal(await page.evaluate(()=>game.groups.slots[0].length),2);
  await field("flag",[0,-11.6,.24]);
  await step(6,16);
  await press("#buildTower");
  await advance(.2);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>!s.grove && s.z<0 && s.remaining>0)));
  await inspect("clear");
  await press("#clear");
  await advance(.2);
  await inspect("recall");
  await press("#group1");
  assert.equal(await page.evaluate(()=>game.selected.size),2);
  await step(7,12);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>!s.grove && s.z<0 && s.built)));
  await field("scout");
  assert.ok(await page.evaluate(()=>{
    const [scout]=game.b.army(1);
    return scout && game.b.army(0).some(u=>u.order?.target===scout);
  }));
  await step(8,18);
  assert.equal(await page.evaluate(()=>game.b.army(1).length),0);
  await press("#attack");
  assert.ok(await page.evaluate(()=>game.b.army(0).some(u=>u.order?.target===game.b.keeps[1])));
  await advance(24);
  assert.equal(await page.evaluate(()=>game.b.winner),0);
  assert.ok(await page.isVisible("#menu[open] #tutorialExit"));
  await checkButtons("tutorialExit","tutorialRestart");
  await capture("victory");

  // Cover both routes out of practice and both ways to replay it.
  if(!touch) {
    await press("#tutorialRestart");
    await fresh();
    await press("#pause");
  }
  await press("#tutorialExit");
  assert.ok(await page.isVisible("#soloSetup"));
  assert.deepEqual(await setup(),draft);
  assert.equal(await page.getAttribute("html","lang"),lang);
  await checkButtons("tutorial","start");
  await capture("setup");
  await press("#start");
  await advance(.2);
  assert.ok(await page.isHidden("#objective"));
  assert.equal(await page.locator(".lessonTarget").count(),0);
  assert.deepEqual(await page.evaluate(()=>{
    const {b}=game;
    return [b.mapId,b.player,b.factions,b.difficulty,b.bots,b.started,b.army(0).length];
  }),[4,1,[2,3],2,[0],false,1]);
}

async function holdArcher(page,[x,y]) {
  const session=await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
    await page.waitForFunction(()=>game.selected.size===2,null,{polling:25,timeout:1800});
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  } finally {await session.detach()}
}

function inspectObjective() {
  const objective=document.getElementById("objective"),r=objective.getBoundingClientRect();
  const issues=[];
  if(!r.width || !r.height || r.left<-.5 || r.top<-.5 || r.right>innerWidth+.5 || r.bottom>innerHeight+.5)
    issues.push("Objective hidden or outside viewport");
  if(objective.scrollWidth>objective.clientWidth+1 || objective.scrollHeight>objective.clientHeight+1)
    issues.push("Objective text overflows");
  for(const el of document.querySelectorAll("#resources,#upgrades,#powers,nav,#sitePanel,#atlas,#zoom,#cards,#orders,#all,#controlGroups")) {
    const other=el.getBoundingClientRect();
    if(Math.max(r.x,other.x)<Math.min(r.right,other.right)-1 &&
      Math.max(r.y,other.y)<Math.min(r.bottom,other.bottom)-1) issues.push("Objective overlaps "+(el.id||el.nodeName));
  }
  for(const button of document.querySelectorAll("button.lessonTarget")) {
    const b=button.getBoundingClientRect();
    if(!button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
      issues.push("Highlighted button inaccessible "+button.id);
  }
  return {current:objective.dataset.step,text:objective.innerText,issues};
}
