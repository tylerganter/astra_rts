// Drive the normal frame loop with a manual clock. Every selection, recruit,
// construction and attack goes through the same UI as a player.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
import {CAMP,ROSTER} from "../src/battle.js";

const local=await gameFixture(),blog=await gameFixture({duels:true}),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch,lang] of [
    [1280,800,false,"en"],[768,1024,true,"en"],[390,844,true,"it"],
    [844,390,true,"it"],[523,296,true,"en"],[523,296,true,"it"],[290,454,true,"it"],
    [320,365,true,"en"],[1024,768,false,"it"]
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
    // each objective, including brief pauses for training or construction.
    for(let i=0;i<Math.ceil(seconds*5);i++) {
      game.frame(game.last+200);
      if(game.menu.open || (step && document.getElementById("objective").dataset.step===step+"/23")) break;
    }
  },{seconds,step});
  const inspect=async name=>{
    await page.locator("#objective").waitFor({state:"visible"});
    const {current,text,issues}=await page.evaluate(inspectObjective);
    assert.ok(text.trim(),tag+" empty objective at "+name);
    const target={"step-3":"bow","step-5":"saveGroup","step-8":"buildTower","step-9":"clear",
      "step-10":"group1","step-12":"horse","step-17":"campAction","step-18":"pike",
      "step-21":"hold","step-22":"all","step-23":"attack"}[name];
    if(target && !await page.isVisible("#"+target+".lessonTarget")) issues.push("Missing highlight on "+target);
    if(issues.length) errors.push([tag,name,...issues]);
    await capture(name);
    return {current,text};
  };
  const step=async(n,timeout=1)=>{
    await advance(timeout,n);
    const {current,text}=await inspect("step-"+n);
    assert.equal(current,n+"/23",tag+" expected step "+n+" while showing "+text);
    if(n===4) assert.match(text,touch?/hold|tieni premut/i:/shift|maiusc/i);
    const {keep,marker,cards}=await page.evaluate(()=>{
      const enemy=game.b.keeps[1];
      const cards=[...document.querySelectorAll("#cards button")].filter(el=>{
        if(!el.getClientRects().length || el.closest(":disabled,[hidden],[inert],[aria-disabled=true]")) return false;
        const css=getComputedStyle(el);
        return css.visibility==="visible" && css.pointerEvents!=="none";
      }).map(el=>el.id);
      return {keep:game.b.keepVisible(0,enemy),marker:game.overlay.markers.some(m=>m.u===enemy),cards};
    });
    assert.equal(keep,n>=22,tag+" enemy keep visibility at step "+n);
    if(n<22) assert.ok(!marker,tag+" early enemy keep badge at step "+n);
    assert.deepEqual(cards,n===3?["bow"]:n===12?["horse"]:n===18?["pike"]:[],tag+" active recruits at step "+n);
    if(n<18) assert.ok(await page.isHidden("#pike"),tag+" early pike card at step "+n);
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
    assert.equal(await page.textContent("#goldCount"),"180");
    assert.deepEqual(await page.evaluate(()=>{
      const {b}=game;
      return [b.mapId,b.layout,b.player,b.factions,b.bots,b.army(0).map(u=>u.type),
        b.army(1).length,game.selected.size,game.groups.slots,b.winner];
    }),[0,0,0,[0,1],[],["sword"],0,0,[[],[],[],[]],null]);
  };
  const field=async(name,position)=>{
    // Read the painted badge positions independently of the game's picker.
    const {point,hit,covered}=await page.evaluate(({name,position})=>{
      const scout=name==="scout" || name==="guard";
      const m=game.overlay.markers.find(m=>m.u.side===(scout?1:0) && m.u.type===(scout?"sword":name));
      const pin=game.overlay.siteMarks.find(({site:s})=>name==="far"?s.grove && !s.hidden && s.x>0:name==="plus"
        ? !s.grove && s.z<0 && s.side===0 : name==="grove" && s.grove && s.x<0);
      if(!position && !pin && !m) throw Error("No visible badge for "+name);
      const [x,y]=(pin?[pin.x,pin.y]:position?game.w.screen(...position):[m.x,m.by]).map(Math.round);
      const r=document.getElementById("objective").getBoundingClientRect();
      return {point:[x,y],hit:document.elementFromPoint(x,y)?.id,
        covered:x>=r.left && x<=r.right && y>=r.top && y<=r.bottom};
    },{name,position});
    assert.equal(hit,"field",tag+" inaccessible "+name+" at "+point);
    if(covered) errors.push([tag,"Objective covers "+name+" at "+point]);
    if(name==="bow") {
      if(touch) await page.touchscreen.tap(...point);
      else await page.mouse.click(...point);
      assert.deepEqual(await selected(),["sword"],tag+" a short press replaced the group");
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

  // Trying to recruit or issue an attack out of sequence must not start
  // the clock, overwrite the selected squad, save a group or pan the map.
  const camera=()=>page.evaluate(()=>[game.w.cx,game.w.cz,game.w.zoom]);
  const wheel=()=>page.locator("#field").evaluate(canvas=>canvas.dispatchEvent(new WheelEvent("wheel",{
    clientX:innerWidth/2,clientY:innerHeight/2,deltaY:-300,bubbles:true,cancelable:true
  })));
  const selected=()=>page.evaluate(()=>[...game.selected].map(u=>u.type));
  const queued=()=>page.evaluate(()=>game.b.queues[game.b.player].map(q=>q.type));
  const start=await camera();
  await wheel();
  await page.keyboard.press("Equal");
  await page.keyboard.down("KeyD");
  await advance(.4);
  await page.keyboard.up("KeyD");
  assert.deepEqual(await camera(),start,tag+" camera moved during lesson");
  await field("sword");
  await step(2);
  await field("wrong bridge",[0,0,0]);
  for(const key of ["KeyZ","KeyV","Digit1","Shift+Digit2","KeyF","KeyR","KeyG","Backspace","Delete"]) await page.keyboard.press(key);
  await advance(.2);
  assert.deepEqual(await selected(),["sword"]);
  assert.deepEqual(await queued(),[]);
  assert.deepEqual(await page.evaluate(()=>game.groups.slots),[[],[],[],[]]);
  assert.ok(await page.evaluate(()=>!game.b.started && !game.aim && !game.menu.open && !game.b.army(0)[0].order));
  const [grove,portrait]=await page.evaluate(()=>[
    game.b.towers.find(s=>s.grove && !s.hidden && s.x<0),game.w.portrait]);
  await field("grove",[...siteAnchor(grove,portrait),FRUIT_HEIGHT]);
  await step(3,12);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>s.grove && s.x<0 && s.side===0)));
  await page.keyboard.press("KeyV");
  assert.deepEqual(await queued(),[]);
  if(touch) await press("#bow"); else await page.keyboard.press("KeyC");
  await page.keyboard.press("KeyC");
  await advance(.2);
  assert.deepEqual(await queued(),["bow"],tag+" only one archer squad should train");
  await step(4,ROSTER.bow.build+1);
  assert.deepEqual(await page.evaluate(()=>game.b.army(0).map(u=>u.type)),["sword","bow"]);
  await field("bow");
  await step(5);
  assert.deepEqual(await selected(),["sword","bow"]);
  if(touch) await press("#saveGroup"); else await page.keyboard.press("Shift+Digit1");
  await step(6);
  assert.deepEqual(await page.evaluate(()=>game.groups.slots.map(ids=>ids.length)),[2,0,0,0]);
  await field("flag",[0,-11.6,.24]);
  await step(7,16);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>!s.grove && s.z<0 && s.side===0 && !s.built)));
  assert.ok(await page.isHidden("#sitePanel"));
  await field("plus");
  await step(8);
  if(!touch) await advance(11);
  await press("#buildTower");
  await step(9);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>!s.grove && s.z<0 && s.remaining>0)));
  if(touch) await press("#clear"); else await page.keyboard.press("Backspace");
  await step(10);
  assert.deepEqual(await selected(),[]);
  if(touch) await press("#group1"); else await page.keyboard.press("Digit1");
  assert.deepEqual(await selected(),["sword","bow"]);
  await step(11,12);
  assert.ok(await page.evaluate(()=>game.b.towers.some(s=>!s.grove && s.z<0 && s.built)));
  await field("scout");
  assert.ok(await page.evaluate(()=>{
    const [scout]=game.b.army(1);
    return scout && game.b.army(0).some(u=>u.order?.target===scout);
  }));
  await step(12,18);
  assert.equal(await page.evaluate(()=>game.b.army(1).length),0);
  if(touch) await press("#horse"); else await page.keyboard.press("KeyV");
  await page.keyboard.press("KeyV");
  await advance(.2);
  assert.deepEqual(await queued(),["horse"],tag+" only one cavalry squad should train");
  await step(13,ROSTER.horse.build+1);
  if(!touch) await page.keyboard.down("Shift");
  try {await field("horse")} finally {if(!touch) await page.keyboard.up("Shift")}
  await step(14);
  assert.deepEqual(await selected(),["horse"]);
  // Tapping the guard would cause a direct attack instead of a ride-through.
  await field("guard");
  await advance(.2);
  assert.ok(await page.evaluate(()=>{
    const [rider]=game.selected;
    return rider?.type==="horse" && (!rider.order || rider.order.rally);
  }),tag+" accepted direct attack in the charge lesson");
  await field("beyond the guard",[0,0,0]);
  const crossed=await page.evaluate(()=>{
    const rider=game.b.army(0).find(u=>u.type==="horse"),[guard]=game.b.army(1);
    for(let i=0;i<50;i++) {
      game.frame(game.last+100);
      if(rider.x>guard.x && guard.knockdown>0 && guard.hp>0 && guard.hp<guard.max) return true;
    }
    return false;
  });
  assert.ok(crossed,tag+" cavalry should pass a fallen, surviving guard");
  await step(15,6);
  const far=await page.evaluate(()=>game.b.towers.find(s=>s.grove && !s.hidden && s.x>0));
  assert.equal(far.side,null);
  await field("far",[...siteAnchor(far,portrait),FRUIT_HEIGHT]);
  await step(16,13);
  await field("far",[...siteAnchor(far,portrait),FRUIT_HEIGHT]);
  await step(17);
  if(!touch) await advance(11);
  assert.equal(await page.getAttribute("#campAction","data-action"),"build");
  assert.equal(await page.textContent("#campPrice"),String(CAMP.cost));
  await press("#campAction");
  assert.ok(await page.isHidden("#sitePanel"));
  await page.keyboard.press("KeyX");
  await advance(.2);
  assert.deepEqual(await queued(),[]);
  await inspect("building-camp");
  await step(18,CAMP.build+1);
  if(touch) await press("#pike"); else await page.keyboard.press("KeyX");
  await page.keyboard.press("KeyX");
  await advance(.2);
  assert.deepEqual(await queued(),["pike"]);
  await inspect("training-pikes");
  await step(19,ROSTER.pike.build+1);
  assert.ok(await page.evaluate(charges=>{
    const camp=game.b.campFor(0),pikes=game.b.army(0).find(u=>u.type==="pike");
    return camp.x>0 && camp.camp===charges-1 && Math.hypot(pikes.x-camp.x,pikes.z-camp.z)<1;
  },CAMP.charges),tag+" pikes should deploy at the new camp");
  if(touch) await advance(5);
  await field("pike");
  await step(20);
  assert.deepEqual(await selected(),["pike"]);
  await page.keyboard.press("KeyH");
  assert.equal(await page.evaluate(()=>[...game.selected][0].hold),false);
  const post=await page.evaluate(()=>game.tutorial.defense.post);
  await field("defend the camp",[post.x,post.z,.24]);
  await step(21,7);
  await advance(3);
  assert.equal(await page.evaluate(()=>game.tutorial.defense.enemy.hold),true);
  if(touch) await press("#hold"); else await page.keyboard.press("KeyH");
  await advance(.3);
  await inspect("countercharge");
  const stopped=await page.evaluate(()=>{
    const {pikes,enemy}=game.tutorial.defense;
    for(let i=0;i<35;i++) {
      game.frame(game.last+100);
      if(enemy.stun>0 && pikes.brace>0 && pikes.hold && !pikes.knockdown && enemy.hp>0) return true;
    }
    return false;
  });
  assert.ok(stopped,tag+" braced pikes should stun the charging riders");
  await advance(.2);
  await inspect("charge-stopped");
  await step(22,10);
  if(touch) await press("#all"); else await page.keyboard.press("KeyG");
  await step(23);
  assert.deepEqual(await selected(),["sword","bow","horse","pike"]);
  if(touch) await press("#attack"); else await page.keyboard.press("KeyF");
  assert.ok(await page.evaluate(()=>game.b.army(0).every(u=>u.order?.target===game.b.keeps[1])));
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
  }),[4,0,[3,2],2,[1],false,1]);
  await press("#pause");
  assert.ok(await page.isHidden("#tutorialRestart"));
  await press("#resume");
  const normal=await camera();
  await wheel();
  await advance(.2);
  assert.ok((await camera())[2]>normal[2],tag+" wheel zoom still blocked after tutorial");
  await page.keyboard.press("KeyG");
  await page.keyboard.press("Shift+Digit2");
  await page.keyboard.press("KeyG");
  assert.deepEqual(await selected(),[]);
  await page.keyboard.press("Digit2");
  assert.deepEqual(await selected(),["sword"],tag+" groups still blocked after tutorial");
  assert.equal(await page.textContent("#goldCount"),"0");
  await page.keyboard.press("KeyZ");
  assert.deepEqual(await queued(),[],tag+" tutorial funds carried over");
  await page.keyboard.press("KeyH");
  await advance(12);
  await page.keyboard.press("KeyZ");
  assert.deepEqual(await queued(),["sword"],tag+" recruitment still blocked after tutorial");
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
  if(objective.classList.contains("farBank") && !objective.classList.contains("finale")) {
    const gold=document.getElementById("goldCount").getBoundingClientRect();
    if(!gold.width || gold.top<0 || gold.bottom>innerHeight) issues.push("Gold counter missing on the far bank");
  }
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
