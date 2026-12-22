// Run after building. Resolve known painted landmarks and dispatch real pointer
// events there. Never use the hit test itself to pick a passing coordinate.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {postZ} from "../src/sites.js";
import {REALMS,TOWER} from "../src/battle.js";
import {DEFAULT_MAP} from "../src/maps.js";

const html=await gameFixture();
const flags=DEFAULT_MAP.sites.filter(site=>!site.grove);
const out=process.env.SCREENSHOTS||"test-output/selection";
await mkdir(out,{recursive:true});
const errors=[],browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch] of [[1439,832,false],[390,844,true]]) {
    const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
    p.on("pageerror",e=>errors.push(e.stack||e.message));
    p.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await p.addInitScript(()=>{
      localStorage.setItem("bloom-language","it");
      // Keep both orders and camera still between a press and the assertions.
      window.requestAnimationFrame=()=>0;
    });
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://selection.invalid/");
    await startSolo(p);
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.getAttribute("html","lang"),"it");
    const session=touch?await p.context().newCDPSession(p):null;
    const dispatch=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
    const input={
      async down([x,y]) {
        if(touch) return dispatch("touchStart",[{x,y,id:1}]);
        await p.mouse.move(x,y);
        await p.mouse.down();
      },
      up:()=>touch?dispatch("touchEnd",[]):p.mouse.up(),
      async order(from,[x,y],kind) {
        if(!touch) return p.mouse.click(x,y,{button:"right"});
        await this.down(from);
        await dispatch("touchMove",[{x,y,id:1}]);
        await p.waitForFunction(k=>game.gesture?.kind===k,kind,{polling:12,timeout:1000});
        await this.up();
      }
    };
    for(const faction of REALMS.keys()) await check(p,input,faction,width,touch);
    await session?.detach();
    await p.close();
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);

async function check(p,input,faction,width,touch) {
  const side=faction%2;
  const name=width+"-"+REALMS[faction].toLowerCase(),start=errors.length;
  const click=async xy=>{await input.down(xy);await input.up()};
  const shot=async label=>{
    await p.evaluate(()=>game.draw(0));
    await p.screenshot({path:resolve(out,name+"-"+label+".png")});
  };
  const press=async selector=>click(await p.locator(selector).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)];
  }));
  const state=()=>p.evaluate(()=>{
    const {b,selected}=game;
    return {
      selected:[...selected].map(u=>u.type).sort(),
      started:b.started,
      orders:Object.fromEntries(b.army(b.player).map(u=>[u.type,u.hold?"hold":
        u.order?.target?u.order.target.id:u.order?[u.order.x,u.order.z]:null]))
    };
  });
  const points=await p.evaluate(({side,posts,faction,towerCost})=>{
    const {w,overlay}=game,sign=1-2*side;
    const b=new game.b.constructor(side,1,false,{factions:[faction-side,faction-side+1]});
    b.gold[side]=towerCost;
    const own=b.units[side],enemy=b.units[1-side];
    Object.assign(enemy,{x:-sign,z:0});
    const bow=b.spawn(side,"bow",-8*sign,6);
    b.spawn(side,"pike",11*sign,5.5); // scout the other castle
    Object.assign(b.towers[0],{side,progress:sign});
    game.reset(b);
    game.dragHintShown=true;
    game.draw(.1);
    const marker=u=>overlay.markers.find(m=>m.u===u);
    const badge=u=>[marker(u).x,marker(u).by].map(Math.round);
    const home=marker(b.keeps[side]),foe=marker(b.keeps[1-side]);
    const hp=m=>[m.bar.x+m.bar.w*.28,m.bar.y+m.bar.h/2].map(Math.round);
    // Offsets from the keep's projected center, in map units. Sample the
    // upper pavilion and side walls, including the outer silhouette.
    const offset=(x,y)=>[home.x+w.ppu*x,home.y+w.ppu*y].map(Math.round);
    // The starting fort has no high lookout yet. Use the actual projected
    // dome or rock position, including the foreground keep's portrait shift.
    const root=w.keeps.children[side].children[0];
    const summit=root.localToWorld(root.position.clone().set(0,faction===3?6.5:4.2,-.42));
    const roof=w.screen(summit.x,summit.z,summit.y).map(Math.round);
    const wall=w.portrait ? side?offset(2.62,.9):offset(-2.7,2.46)
      : side?offset(2.65,-.1):offset(-2.6,1.42);
    const at=(x,z,h=0)=>w.screen(x,z,h).map(Math.round);
    // The old (-8,-7) target is now inside a gold grove.
    const ground=at(-9*sign,-4.25);
    const plus=overlay.siteMarks.find(m=>m.z===b.towers[0].z);
    return {castle:{wall,roof,badge:[home.bx-home.r,home.by+home.bar.h/2].map(Math.round),health:hp(home)},
      sword:badge(own),bow:badge(bow),ground,groundAt:w.at(...ground),
      enemy:badge(enemy),enemyId:enemy.id,enemyKeep:hp(foe),keepId:foe.u.id,
      plus:[plus.x,plus.y].map(Math.round),flag:at(0,posts[0],2.5),tower:at(0,posts[0],1.6),
      neutral:at(0,posts[1],2.5),hostile:at(0,posts[1],3.5),site:b.towers[1].z};
  },{side,faction,towerCost:TOWER.cost,posts:flags.map(s=>postZ(s.z,touch))});

  async function field(xy) {
    const exposed=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)===game.overlay.canvas,xy);
    assert.ok(exposed,name+" HUD covered "+xy);
    await click(xy);
  }
  async function castle(key) {
    const xy=points.castle[key],before=await state();
    await field(xy);
    const opened=await p.isVisible('#menu[open][data-forge] .attention[data-row="castle"] #upgrade-castle');
    const after=await state();
    if(!opened || JSON.stringify(before)!==JSON.stringify(after)) {
      errors.push({name,key,xy,opened,before,after});
    }
    if(await p.isVisible("#menu")) {
      if(key==="roof") await shot("castle");
      await press("#forgeBack");
      assert.equal(await p.isVisible("#menu"),false);
      assert.deepEqual(await state(),before);
    }
  }
  async function site(key,claimed=true) {
    const before=await state();
    await field(points[key]);
    assert.equal(await p.isVisible("#sitePanel"),true,name+" "+key);
    assert.equal(await p.evaluate(()=>game.site.index),0);
    assert.equal(await p.isVisible("#buildTower"),claimed);
    assert.deepEqual(await state(),before);
  }
  await site("plus");
  await press("#closeSite");
  await field(points.sword);
  assert.deepEqual((await state()).selected,["sword"]);
  await shot("selected");
  await castle("health"); // even an unstarted match must stay unstarted
  await field(points.ground);
  const {x,z}=points.groundAt,move=(await state()).orders.sword;
  assert.ok(Math.hypot(move[0]-x,move[1]-z)<.1,"Ground click moves to the chosen point");
  for(const key of ["wall","roof","badge","health"]) await castle(key);
  await field(points.bow);
  assert.deepEqual((await state()).selected,["bow"],"Clicking an ally changes the selection");

  await field(points.neutral);
  assert.deepEqual((await state()).orders.bow,[0,points.site],"Neutral flag snaps to its capture circle");
  await field(points.enemy);
  assert.equal((await state()).orders.bow,points.enemyId,"Visible rival remains attackable");
  await site("flag");
  await press("#closeSite");
  await site("plus");
  await shot("claimed");
  await press("#buildTower");
  assert.equal(await p.evaluate(()=>game.b.towers[0].remaining),TOWER.build);
  await p.evaluate(dt=>{
    game.b.capture(dt);
    game.processEvents();
    const {b}=game;
    Object.assign(b.towers[1],{side:b.enemy,progress:b.enemy?-1:1,built:true});
    game.updateUI();game.draw(0);
  },TOWER.build);
  await site("tower",false);
  await shot("tower");
  await press("#closeSite");
  await field(points.hostile);
  assert.equal((await state()).orders.bow,await p.evaluate(()=>game.b.towers[1].id),"Enemy tower issues an attack and claim order");
  await field(points.enemyKeep);
  assert.equal((await state()).orders.bow,points.keepId,"Scouted rival castle issues a siege order");
  await castle("wall");

  // Right-clicks and explicit drags are still deliberate orders.
  await input.order(points.bow,points.castle.badge,"regroup");
  assert.deepEqual((await state()).orders.bow,await p.evaluate(()=>[game.b.keeps[game.b.player].x*.74,0]));
  await input.order(points.bow,points.tower,"move");
  assert.deepEqual((await state()).orders.bow,[flags[0].x,flags[0].z]);
  assert.equal(await p.isVisible("#sitePanel"),false);
  await field(points.enemyKeep);
  const siege=await state();
  // The disappearing target must not be replaced with an unrelated move.
  await input.down(points.enemy);
  await p.evaluate(()=>{
    const {b}=game;
    Object.assign(b.army(b.enemy)[0],{x:b.player?-24:24,z:-14});
    game.draw(.1);
  });
  await input.up();
  assert.deepEqual(await state(),siege,"A rival slipped into fog before release");
  await press("#all");
  assert.deepEqual((await state()).selected,["bow","pike","sword"]);
  await press("#hold");
  await castle("badge");
  await site("tower",false);
  await press("#closeSite");
  const holding=await state();
  assert.deepEqual(holding.orders,{sword:"hold",bow:"hold",pike:"hold"});
  await input.down(points.tower);
  await p.evaluate(()=>{
    Object.assign(game.b.towers[0],{side:null,built:false,progress:0});
    game.updateUI();game.draw(0);
  });
  await input.up();
  assert.deepEqual(await state(),holding,"Losing an owned site mid-press must not order a recapture");
  assert.equal(await p.isVisible("#sitePanel"),false);
  await press("#clear");
  assert.deepEqual((await state()).selected,[]);
  await castle("health");

  // Exchange the two formations during a press, with another living ally
  // directly under the release point. The originally pressed squad wins.
  await input.down(points.sword);
  const moved=await p.evaluate(()=>{
    const [a,b]=game.b.army(game.b.player);
    [a.x,b.x]=[b.x,a.x];
    [a.z,b.z]=[b.z,a.z];
    game.draw(.1);game.draw(0);
    const marker=game.overlay.markers.find(m=>m.u===b);
    return [marker.x,marker.by];
  });
  assert.ok(Math.hypot(moved[0]-points.sword[0],moved[1]-points.sword[1])<2);
  await input.up();
  assert.deepEqual((await state()).selected,["sword"],"The pressed ally stays selected even after moving");
  console.log(name,(errors.length-start)+" structure failures",JSON.stringify(points.castle));
}
