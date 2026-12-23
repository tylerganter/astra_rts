// After building, run node tests/touch.mjs. Bundle current input code in memory.
// Only this test bundle exposes the game. All gestures go through Chrome's touch pipeline.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture();
const output=process.env.SCREENSHOTS||"test-output";
await mkdir(output,{recursive:true});
const errors=[],browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:1});
  page.on("pageerror",e=>errors.push(e.stack));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  // Freeze simulation frames while a finger is down. Pointer timestamps and
  // real long presses continue to run normally.
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
  await page.goto("https://touch.invalid/");
  await startSolo(page);
  await page.evaluate(()=>document.fonts.ready);
  assert.deepEqual(errors,[]);
  const session=await page.context().newCDPSession(page);
  for(const [width,height] of [[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>game.w.width===w,width,{polling:25,timeout:2000});
    await check(page,session,width);
  }
  await session.detach();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}

async function check(page,session,width) {
  const dispatch=(type,...points)=>session.send("Input.dispatchTouchEvent",{
    type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))
  });
  const down=(...points)=>dispatch("touchStart",...points);
  const move=(...points)=>dispatch("touchMove",...points);
  const up=()=>dispatch("touchEnd");
  const tap=async p=>{await down(p);await up()};
  const preview=kind=>page.waitForFunction(k=>game.gesture?.kind===k,kind,{polling:12,timeout:800});
  const shot=async name=>{
    await page.evaluate(()=>game.draw(0));
    await page.screenshot({path:resolve(output,`touch-${width}-${name}.png`)});
  };
  async function setup(selected="",zoom=1) {
    return page.evaluate(({selected,zoom})=>{
      const b=new game.b.constructor(0,1,true),{w}=game;
      b.units.length=0;
      // All groves start neutral. Exercise the enemy-owned case below.
      Object.assign(b.towers[3],{side:1,progress:-1});
      const units=window.units={
        a:b.spawn(0,"sword",-10,-7),b:b.spawn(0,"sword",-10,7),
        c:b.spawn(0,"bow",-14,0),foe:b.spawn(1,"pike",2,0)
      };
      game.reset(b);
      game.select([...selected].map(k=>units[k]));
      w.zoom=zoom;w.cameraUpdate();
      game.draw(.1);
      const points={};
      for(const [key,u] of Object.entries(units)) {
        const m=game.overlay.markers.find(m=>m.u===u),p=m.people[0];
        points[key]=w.screen(p.x,p.renderZ,p.height).map(Math.round);
        points[key+"Badge"]=[Math.round(m.x),Math.round(m.by)];
      }
      points.site=w.screen(b.towers[1].x,b.towers[1].z).map(Math.round);
      const fruit=game.overlay.postMarks[3];
      points.grove=[fruit.x,fruit.y].map(Math.round);
      for(const [x,z] of [[-6,-12],[-6,12],[-5,0],[0,0],[4.7,6]]) {
        const xy=w.screen(x,z).map(Math.round),{hit,site}=game.overlay.pick(...xy,true);
        if(!hit && !site && document.elementFromPoint(...xy)===game.overlay.canvas) {
          points.ground=xy;break;
        }
      }
      if(!points.ground) throw Error("No exposed ground");
      return points;
    },{selected,zoom});
  }
  const pick=xy=>page.evaluate(xy=>{
    const {hit,site}=game.overlay.pick(...xy,true);
    if(document.elementFromPoint(...xy)!==game.overlay.canvas) return "HUD";
    return Object.keys(units).find(k=>units[k]===hit)??(site?"site":null);
  },xy);
  const state=()=>page.evaluate(()=>({
    selected:Object.keys(units).filter(k=>game.selected.has(units[k])).join(""),
    orders:Object.keys(units).filter(k=>units[k].order).join(""),
    started:game.b.started,gesture:game.gesture?.kind??null,zoom:game.w.zoom,
    camera:[game.w.cx,game.w.cz],attacking:units.a.order?.target===units.foe
  }));
  async function verify(selected,orders="") {
    const s=await state();
    assert.equal(s.selected,selected,"Selection at "+width+"px");
    assert.equal(s.orders,orders,"Orders at "+width+"px");
    assert.equal(s.gesture,null,"Gesture cleared on release");
    assert.equal(s.started,!!orders,"Only orders start the match");
    return s;
  }
  const groundOrder=async xy=>{
    const s=await verify("a","a");
    assert.ok(!s.attacking);
    assert.ok(await page.evaluate(([x,y])=>{
      const at=game.w.at(x,y),dest=units.a.order;
      return !dest.target && Math.hypot(dest.x-at.x,dest.z-at.z)<.22;
    },xy),"Move must land at the indicated map point");
  };

  // The squad actually under the finger changes while the touch is active.
  for(const point of ["a","aBadge"]) {
    const xy=(await setup())[point];
    assert.equal(await pick(xy),"a");
    await down(xy);
    await page.evaluate(()=>{
      const {a,b}=units;
      [a.z,b.z]=[b.z,a.z];
      game.draw(.1); // let the rendered soldiers catch up to their new positions
      game.draw(0);
    });
    assert.equal(await pick(xy),"b");
    await up();
    await verify("a");
  }
  let p=await setup("c");
  await down(p.aBadge);
  await page.evaluate(()=>{
    game.b.hurt(units.a,units.a.max);
    game.b.units=game.b.units.filter(u=>u.hp>0);
    game.processEvents();game.draw(0);
  });
  await up();
  await verify("c");
  p=await setup("a");
  await down(p.ground);
  await page.evaluate(xy=>{
    Object.assign(units.b,game.w.at(...xy));
    game.draw(.1);game.draw(0);
  },p.ground);
  assert.equal(await pick(p.ground),"b");
  await up();
  await groundOrder(p.ground);

  p=await setup();
  const [x,y]=p.aBadge;
  await down([x-9,y]);await move([x-16,y]);await up();
  await verify("a");
  p=await setup();
  await tap(p.a);await tap(p.a);
  await verify("ab");
  for(const [key,expected] of [["c","abc"],["b","ac"]]) {
    await down(p[key+"Badge"]);
    await page.waitForFunction(([k,selected])=>game.selected.has(units[k])===selected,
      [key,expected.includes(key)],{polling:25,timeout:1600});
    await up();
    await verify(expected);
  }

  p=await setup("a");
  await down(p.aBadge,p.bBadge);
  // Pull apart along the actual axis. Rotating the field or moving a
  // badge clear of the grove can put the first finger on the right.
  const delta=p.bBadge.map((n,i)=>n-p.aBadge[i]);
  for(const d of [.03,.09,.17]) await move(
    p.aBadge.map((n,i)=>n-d*delta[i]),p.bBadge.map((n,i)=>n+d*delta[i]));
  await up();
  assert.ok((await verify("a")).zoom>1.15,"Pinch should zoom without sending an order");
  p=await setup("a",1.65);
  const before=(await state()).camera;
  await down(p.ground);await move([p.ground[0]+46,p.ground[1]-28]);await up();
  assert.notDeepEqual((await verify("a")).camera,before,"Dragging empty space should pan");

  for(const [from,to,kind] of [["a","b","move"],["aBadge","foe","attack"],["a","foeBadge","cancel"]]) {
    p=await setup("a");
    assert.equal(await pick(p[from]),"a");
    assert.equal(await pick(p[to]),to==="b"?"b":"foe");
    await down(p[from]);await move(p[to]);
    if(kind==="cancel") {await preview("attack");await move(p[from])}
    await preview(kind);
    assert.equal((await state()).gesture,kind);
    await shot(kind);
    await up();
    if(kind==="move") await groundOrder(p[to]);
    if(kind==="attack") assert.ok((await verify("a","a")).attacking);
    if(kind==="cancel") await verify("a");
  }

  // Emulate a device that delivers the release position without an intervening
  // pointermove. Confirm the preview was still Attack at the instant of release.
  p=await setup("a");
  await down(p.aBadge);await move(p.foe);await preview("attack");
  await page.evaluate(()=>{
    const canvas=game.overlay.canvas;
    const skip=e=>e.stopImmediatePropagation();
    canvas.addEventListener("pointermove",skip,true);
    canvas.addEventListener("pointerup",e=>{
      window.release=[game.gesture?.kind,Math.round(e.clientX),Math.round(e.clientY)];
      canvas.removeEventListener("pointermove",skip,true);
    },{capture:true,once:true});
  });
  await move(p.aBadge);await up();
  assert.deepEqual(await page.evaluate(()=>window.release),["attack",...p.aBadge]);
  await verify("a");

  // If an enemy slips into the fog between drawing and release, leave all
  // previous orders alone. A canceled system gesture must have the same effect.
  p=await setup("a");
  await down(p.a);await move(p.foeBadge);await preview("attack");
  assert.equal(await page.evaluate(()=>{
    Object.assign(units.foe,{x:22,z:11});
    game.draw(.1);
    return game.b.visible(0,units.foe);
  }),false);
  await up();await verify("a");
  p=await setup("a");
  await down(p.aBadge);await move(p.bBadge);await preview("move");
  await dispatch("touchCancel");
  await verify("a");

  p=await setup("a");
  assert.equal(await pick(p.site),"site");
  await down(p.aBadge);await move(p.site);await preview("capture");
  await shot("capture");
  await up();await verify("a","a");
  assert.ok(await page.evaluate(()=>{
    const {x,z,target}=units.a.order,site=game.b.towers[1];
    return !target && x===site.x && z===site.z;
  }),"Drag onto a neutral flag should snap to its capture point");

  p=await setup("a");
  assert.equal(await pick(p.grove),"site");
  await down(p.aBadge);await move(p.grove);await preview("dismantle");
  await up();await verify("a","a");
  assert.ok(await page.evaluate(()=>{
    const {x,z,target}=units.a.order,site=game.b.towers[3];
    return target===site && x===site.x && z===site.z;
  }),"Drag onto an enemy grove should attack its guard, then claim the clearing");

  p=await setup("ac");
  await down(p.a);await move(p.bBadge);await preview("move");
  await up();await verify("ac","ac");

  // On Split Falls and Moonlit Isle the flag may be off-center. Start
  // Canta in the left seat to decouple the army's identity from its color.
  for(const map of [1,2]) {
    const {smith,foe,flag}=await page.evaluate(map=>{
      const b=new game.b.constructor(0,1,true,{factions:[3,1],map});
      b.units.length=0;
      window.units={a:b.spawn(0,"smith",-14,0),foe:b.spawn(1,"moth",-4,0)};
      game.reset(b);game.select([units.a]);game.draw(.1);
      const badge=u=>{
        const m=game.overlay.markers.find(m=>m.u===u);
        return [m.x,m.by].map(Math.round);
      };
      const site=b.towers[1];
      return {smith:badge(units.a),foe:badge(units.foe),flag:game.w.screen(site.x,site.z).map(Math.round)};
    },map);
    assert.equal(await pick(smith),"a");
    assert.equal(await pick(foe),"foe");
    assert.equal(await pick(flag),"site");
    await tap(foe);
    await verify("a");
    assert.match(await page.locator("#toast.show").innerText({timeout:750}),/flier|flying/i,
      "Ground-only Titans should get guidance instead of silently dropping an attack");
    await down(smith);await move(flag);await preview("capture");
    await up();await verify("a","a");
    assert.ok(await page.evaluate(()=>{
      const {x,z,target}=units.a.order,site=game.b.towers[1];
      return !target && x===site.x && z===site.z;
    }),"Capture should snap to the chosen crossing on map "+map);

    // A mixed selection still has a valid attack. Only those capable of
    // reaching the flying enemy should leave their previous orders.
    await page.evaluate(()=>{
      units.b=game.b.spawn(0,"bow",-13,-5);
      game.select([units.a,units.b]);game.draw(.1);
    });
    assert.equal(await pick(foe),"foe");
    await tap(foe);
    await verify("ab","ab");
    assert.ok(await page.evaluate(()=>{
      const {x,z,target}=units.a.order,site=game.b.towers[1];
      return !target && x===site.x && z===site.z && units.b.order.target===units.foe;
    }),"Titans should keep marching while the archers target a flier");
  }
  console.log(width+"px moving taps, death, drift, double tap, hold, pinch, pan and orders on every map passed");
}
