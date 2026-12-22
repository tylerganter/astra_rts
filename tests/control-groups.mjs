// Run after building. The fixture stops the clock so recall can be checked
// against live move, siege and hold orders without a combat tick in between.
import assert from "node:assert/strict";
import {POWER_TIERS} from "../src/battle.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [touch,sizes] of [
    [false,[[1440,900],[1024,768],[800,600],[675,450]]],
    [true,[[390,844],[290,454],[320,365],[320,568],[768,1024],[523,296],[568,320],[587,340],[844,390],[1024,768]]]
  ]) {
    const [width,height]=sizes[0];
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
    page.setDefaultTimeout(6000);
    page.on("pageerror",e=>errors.push(e.stack));
    await page.addInitScript(()=>{
      window.nextPaint=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language","en");
    });
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://groups.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    await check(page,touch,sizes);
    await page.close();
    console.log(touch?"Touch":"Desktop","group controls passed in both languages at",sizes.length,"sizes.");
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);

async function check(page,touch,sizes) {
  const press=selector=>page.locator(selector)[touch?"tap":"click"]();
  const key=code=>page.keyboard.press(code);
  const save=digit=>touch?press("#saveGroup"):key("Shift+Digit"+digit);
  const selected=()=>page.evaluate(()=>[...game.selected].map(u=>u.id).sort((a,b)=>a-b));
  const slots=()=>page.evaluate(()=>game.groups.slots.map(ids=>[...ids].sort((a,b)=>a-b)));
  const orders=()=>page.evaluate(()=>game.b.army(0).map(u=>
    [u.id,u.hold,u.order?.x,u.order?.z,u.order?.target?.id]));
  const capture=async state=>{
    if(process.env.SCREENSHOTS==="0") return;
    const original=page.viewportSize();
    for(const [width,height] of touch?[[390,844],[523,296]]:[sizes[0]]) {
      await page.setViewportSize({width,height});
      // Allow resize and compositing to finish without advancing the battle.
      await page.evaluate(()=>new Promise(done=>nextPaint(()=>{
        game.draw(0);
        nextPaint(()=>nextPaint(()=>done()));
      })));
      await page.screenshot({path:"test-output/control-groups/"+width+"x"+height+"-"+state+".png"});
    }
    await page.setViewportSize(original);
  };

  // The large map keeps the minimap on screen even on compact phones.
  const [sword,bow]=await page.evaluate(()=>{
    const b=new game.b.constructor(0,1,false,{map:3,layout:0});
    b.spawn(0,"bow",b.keeps[0].x+8,6);
    game.reset(b);
    return b.army(0).map(u=>u.id);
  });
  assert.ok(await page.isHidden("#controlGroups"));
  await press("#all");
  assert.match(await page.getAttribute("#saveGroup","aria-label"),/save group/i);
  await capture("save");
  await save(1);
  await press("#clear");
  await press("#group1");
  assert.deepEqual(await selected(),[sword,bow]);
  assert.equal(await page.evaluate(()=>game.b.started),false,"Group shortcuts must not start the battle");
  await press("#clear");

  const pike=await page.evaluate(points=>{
    const {b}=game,[sword,bow]=b.army(0);
    const pike=b.spawn(0,"pike",sword.x,-6);
    b.command([sword],{x:-18,z:3});
    b.command([bow],b.keeps[1],b.keeps[1]);
    b.command([pike],null,null,true);
    b.earn(0,points);
    for(const [name] of b.choices(0)) b.learn(0,name);
    game.processEvents();
    game.updateUI();
    game.draw(0);
    return pike.id;
  },POWER_TIERS.at(-1));
  const before=await orders(),groups=[[sword,bow],[sword,bow,pike],[bow],[sword,pike]];
  await press("#all");
  await save(2);
  await page.evaluate(()=>game.select(game.b.army(0).filter(u=>u.type==="bow")));
  await save(3);
  await page.evaluate(()=>game.select(game.b.army(0).filter(u=>u.type!=="bow")));
  await save(4);
  assert.deepEqual(await slots(),groups);
  assert.equal(await page.locator("#spells button").count(),4);
  for(const lang of ["en","it"]) {
    if(lang==="it") {
      await press("#pause");
      await key("1");
      await key("Backspace");
      await key("Delete");
      assert.deepEqual(await selected(),[sword,pike],"Settings should block group shortcuts");
      await press('#language [data-lang="it"]');
      await press("#resume");
    }
    for(const [i,digit] of [1,2,3,4].entries()) {
      const label=await page.getAttribute("#group"+digit,"aria-label");
      assert.match(label,lang==="it"?/gruppo/i:/group/i);
      assert.ok(label.includes(String(digit)) && label.includes(String(groups[i].length)),"Missing group number or size in "+label);
    }
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      const failures=await page.evaluate(checkLayout);
      assert.deepEqual(failures,[],lang+" "+width+"×"+height);
    }
    const [width,height]=sizes[0];
    await page.setViewportSize({width,height});
    for(const [i,digit] of [1,2,3,4].entries()) {
      await press("#group"+digit);
      assert.deepEqual(await selected(),groups[i]);
    }
    await capture("full-"+lang);
    assert.deepEqual(await orders(),before,"Saving and recalling must preserve every squad's orders");
  }
  if(!touch) {
    for(const [i,digit] of [1,2,3,4].entries()) {
      await key("Digit"+digit);
      assert.deepEqual(await selected(),groups[i]);
    }
    await save(4);
    assert.deepEqual(await slots(),groups,"Repeating a keyboard assignment should keep the group");
    assert.equal(await page.getAttribute("#clear","aria-keyshortcuts"),"Backspace Delete");
    await page.evaluate(()=>{
      const field=document.createElement("input");
      field.id="testEdit";
      field.value="ABC";
      document.body.append(field);
      field.focus();
      field.setSelectionRange(1,1);
    });
    await key("Backspace");
    await key("Delete");
    assert.equal(await page.inputValue("#testEdit"),"C");
    assert.deepEqual(await selected(),groups[3],"Editing must not clear a group");
    await page.locator("#testEdit").evaluate(el=>el.remove());
    await key("Equal");
    const zoom=await page.evaluate(()=>game.w.zoom);
    for(const clear of ["Backspace","Delete"]) {
      await key("Digit1");
      assert.deepEqual(await selected(),groups[0]);
      await key(clear);
      assert.deepEqual(await selected(),[]);
      await key(clear);
      assert.equal(await page.evaluate(()=>game.w.zoom),zoom);
      assert.ok(await page.isHidden("#menu"));
      assert.deepEqual(await slots(),groups);
    }
    await key("Digit3");
    await key("KeyR");
    assert.equal(await page.evaluate(()=>game.aim),"rally");
    await key("Delete");
    assert.equal(await page.evaluate(()=>game.aim),null);
    assert.deepEqual(await selected(),[]);
    await key("Home");

    // Lift the mouse after cancelling a box that encloses a live squad.
    await key("Digit3");
    const [x,y]=await page.evaluate(()=>{
      const u=game.b.army(0)[0];
      return game.w.screen(u.x,u.z,.85);
    });
    await page.mouse.move(x-32,y-32);
    await page.mouse.down();
    await page.mouse.move(x+32,y+32);
    assert.ok(await page.evaluate(()=>game.box));
    await key("Backspace");
    await page.mouse.up();
    assert.deepEqual(await selected(),[]);
    assert.deepEqual(await orders(),before);
  }

  // Remove the archer shared by three groups. Its solo slot is now
  // free, and a new archer of the same type must not inherit its places.
  await page.evaluate(()=>{
    const {b}=game,archer=b.army(0).find(u=>u.type==="bow");
    b.hurt(archer,archer.max);
    b.step(1/30);
    b.spawn(0,"bow",archer.x,archer.z);
    game.processEvents();
    game.updateUI();
  });
  assert.deepEqual(await slots(),[[sword],[sword,pike],[],[sword,pike]]);
  assert.match(await page.getAttribute("#group1","aria-label"),/1 squadra/);
  assert.ok(await page.isHidden("#group3"));
  await press("#group1");
  assert.deepEqual(await selected(),[sword]);
  await press("#group2");
  assert.deepEqual(await selected(),[sword,pike]);
  await press("#clear");
  await press("#all");
  assert.match(await page.getAttribute("#saveGroup","aria-label"),/salva gruppo/i);
  await press("#saveGroup");
  assert.deepEqual((await slots())[2],await selected());

  // Edit an occupied slot without recalling it. With no selection the
  // same gesture frees that slot without shifting the others.
  await page.evaluate(()=>game.select(game.b.army(0).filter(u=>u.type==="pike")));
  await editGroup(page,touch);
  assert.deepEqual(await slots(),[[sword],[sword,pike],[pike],[sword,pike]]);
  await press("#clear");
  await editGroup(page,touch);
  assert.deepEqual(await slots(),[[sword],[sword,pike],[],[sword,pike]]);
  assert.deepEqual(await selected(),[]);

  // A new battle reuses IDs starting at 1. No old membership may follow.
  await press("#pause");
  await press("#new");
  await press("#start");
  assert.deepEqual(await slots(),[[],[],[],[]]);
  assert.ok(await page.isHidden("#controlGroups"));
  await key("1");
  assert.deepEqual(await selected(),[]);
  await key("KeyG");
  assert.equal((await selected()).length,1);
  await key("KeyG");
  assert.deepEqual(await selected(),[]);
  const deck=await page.evaluate(()=>{
    const {b}=game;
    b.gold[0]=9999;
    b.upgrades[0].castle=2;
    b.heroes[0].unlocked=true;
    game.updateUI();
    return game.deck;
  });
  for(let i=1;i<=7;i++) await key("Digit"+i);
  assert.equal(await page.evaluate(()=>game.b.queues[0].length),0);
  assert.equal(await page.locator("#cards kbd").allTextContents().then(keys=>keys.join("")),"ZXCVBNM");
  for(const k of "ZXCVBNM") await key("Key"+k);
  assert.deepEqual(await page.evaluate(()=>game.b.queues[0].map(q=>q.type)),deck);
}

async function editGroup(page,touch) {
  const button=page.locator("#group3");
  if(!touch) return button.click({button:"right"});
  const session=await page.context().newCDPSession(page);
  try {
    const r=await button.boundingBox();
    const point={x:r.x+r.width/2,y:r.y+r.height/2,id:1};
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await page.waitForTimeout(650);
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  } finally {await session.detach()}
}

function checkLayout() {
  const failures=[];
  const hud=[...document.querySelectorAll("#resources,#upgrades,#powers,nav,#atlas,#zoom,#cards,#orders,#all,.spell")];
  for(const digit of [1,2,3,4]) {
    const button=document.getElementById("group"+digit),r=button.getBoundingClientRect();
    if(!r.width || !r.height || r.left<-.5 || r.top<-.5 || r.right>innerWidth+.5 || r.bottom>innerHeight+.5)
      failures.push(button.id+" outside viewport");
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!button.contains(hit)) failures.push(button.id+" covered by "+hit?.id);
    for(const el of hud) {
      const other=el.getBoundingClientRect();
      if(Math.max(r.x,other.x)<Math.min(r.right,other.right)-.5 &&
        Math.max(r.y,other.y)<Math.min(r.bottom,other.bottom)-.5) failures.push(button.id+" overlaps "+el.id);
    }
    hud.push(button);
  }
  return failures;
}
