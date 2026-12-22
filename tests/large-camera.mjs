// Exercise map navigation through browser events. Camera controls must never
// issue an order, clear a squad selection or place an armed rally flag.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {MAPS} from "../src/maps.js";

const out="test-output/large-camera";
await mkdir(out,{recursive:true});

// Hold actual keys across several animation ticks. Measure displacement
// in screen pixels so a rotated board or a camera pitch change can't hide
// a direction error. The page's frame loop is disabled by the fixture.
async function keyboardPan(p,tag,scale,unchanged) {
  const {keyboard}=p;
  const advance=()=>p.evaluate(()=>{
    const {w}=game,before=w.screen(0,0);
    for(let i=0;i<6;i++) game.updateInput(1/60);
    return w.screen(0,0).map((v,i)=>before[i]-v);
  });
  async function move(keys,x,y) {
    for(const key of keys) await keyboard.down(key);
    const [dx,dy]=await advance(),len=scale*3.2/(Math.hypot(x,y)||1);
    for(const key of keys) await keyboard.up(key);
    assert.ok(Math.hypot(dx-x*len,dy-y*len)<.01,tag+" "+keys+" moved "+[dx,dy]);
    assert.deepEqual(await advance(),[0,0],tag+" drift on release");
  }
  await p.evaluate(()=>{game.w.focus(0,0,1);game.draw(0)});
  await move(["w"],0,-1);
  await p.evaluate(()=>window.addEventListener("keydown",e=>{
    document.body.dataset.consumed=String(e.defaultPrevented);
  }));
  await move(["ArrowDown"],0,1);
  const consumed=()=>p.evaluate(()=>document.body.dataset.consumed);
  assert.equal(await consumed(),"true",tag+" arrow consumed on field");
  await move(["Control","ArrowRight"],0,0);
  assert.equal(await consumed(),"false",tag+" browser shortcut");
  await move(["a","ArrowLeft"],-1,0);
  await move(["d"],1,0);
  await move(["ArrowRight","w"],1,-1);
  await move(["a","s"],-1,1);
  await move(["ArrowUp","s"],0,0);
  // Hold a pan key across a selection. Never slide the battlefield out
  // from under a held mouse button or require a second key press.
  await p.evaluate(()=>{game.w.focus(game.b.keeps[game.b.player].x,0,1);game.draw(0)});
  const sword=await p.evaluate(()=>{
    const m=game.overlay.markers.find(m=>m.u.type==="sword" && m.u.side===game.b.player);
    return [m.x,m.by];
  });
  await keyboard.press("g");
  await p.mouse.move(...sword);
  const panKey=await p.evaluate(()=>game.w.portrait?"s":"d");
  await keyboard.down(panKey);
  await p.mouse.down();
  assert.deepEqual(await advance(),[0,0],tag+" drift while selecting");
  await p.mouse.up();
  const delta=await advance();
  await keyboard.up(panKey);
  assert.ok(Math.hypot(...delta)>.1,tag+" camera stopped after selection");
  await unchanged("mouse selection while panning");
  await p.evaluate(()=>{game.w.focus(0,0,1);game.draw(0)});
  await keyboard.press("=");
  await move(["w","a"],-1,-1);
  assert.equal(await p.getAttribute("#all","aria-keyshortcuts"),"G");
  assert.equal(await p.textContent("#all kbd"),"G");
  await keyboard.press("g");
  assert.equal(await p.evaluate(()=>game.selected.size),0,tag+" deselect");
  await keyboard.press("g");
  await unchanged("keyboard pan");
  // No tick is delivered while a solo menu is open. A key held across
  // that gap must not move the camera after the menu closes.
  await keyboard.down("w");
  await keyboard.press("p");
  await p.locator("#menu[open]").waitFor();
  await keyboard.down("ArrowRight");
  assert.equal(await consumed(),"false",tag+" let dialogs scroll");
  await keyboard.press("Escape");
  await p.locator("#menu").waitFor({state:"hidden"});
  assert.deepEqual(await advance(),[0,0],tag+" menu");
  await keyboard.up("ArrowRight");
  await keyboard.up("w");
  for(const event of ["blur","visibilitychange"]) {
    await keyboard.down("d");
    await p.evaluate(name=>(name==="blur"?window:document).dispatchEvent(new Event(name)),event);
    await keyboard.down("d"); // repeat after focus returns
    assert.deepEqual(await advance(),[0,0],tag+" "+event);
    await keyboard.up("d");
  }
  await keyboard.down("s");
  await p.evaluate(()=>document.body.appendChild(document.createElement("input")).focus());
  const typing="waxg1";
  await keyboard.type(typing);
  await keyboard.down("ArrowLeft");
  assert.deepEqual(await advance(),[0,0],tag+" typing");
  assert.equal(await p.evaluate(()=>document.activeElement.value),typing);
  await keyboard.up("ArrowLeft");
  await keyboard.up("s");
  await p.evaluate(()=>document.activeElement.remove());
  await keyboard.press("r");
  const {width,height}=p.viewportSize();
  await p.mouse.move(width*.6,height*.42);
  await move(["d"],1,0);
  const state=await unchanged("camera with rally armed");
  assert.equal(state.aim,"rally");
  const pos=await p.evaluate(()=>game.w.screen(game.cursor.x,game.cursor.z));
  assert.ok(Math.hypot(pos[0]-width*.6,pos[1]-height*.42)<2,tag+" rally cursor "+pos);
  await keyboard.press("Escape");
  await keyboard.press("Home");
  assert.equal((await unchanged("keyboard Home")).zoom,1);
}

const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,map,faction] of [
    [1440,900,3,0],[1280,720,4,1],[1024,768,5,2],[768,1024,3,3],
    [390,844,4,2],[568,320,5,1],[320,568,5,3],[290,454,3,0]
  ]) {
    const tag=MAPS[map].slug+"-"+width, touch=width<=1024;
    const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
    p.setDefaultTimeout(6000);
    p.on("pageerror",e=>errors.push([tag,e.stack]));
    p.on("console",m=>{if(m.type()==="error") errors.push([tag,m.text()])});
    await p.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://camera.invalid/");
    await p.evaluate(()=>document.fonts.ready);
    const press=s=>p.locator(s)[touch?"tap":"click"]();
    const tap=([x,y])=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
    const session=await p.context().newCDPSession(p);
    const fingers=(type,...points)=>session.send("Input.dispatchTouchEvent",{
      type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))
    });
    const drag=async(a,b,button="left")=>{
      if(!touch) {
        await p.mouse.move(...a);
        await p.mouse.down({button});
        await p.mouse.move(...b,{steps:5});
        return p.mouse.up({button});
      }
      await fingers("touchStart",a);
      await fingers("touchMove",[(a[0]+b[0])/2,(a[1]+b[1])/2]);
      await fingers("touchMove",b);
      await fingers("touchEnd");
    };
    const read=async()=>p.evaluate(()=>{
      game.draw(0);
      const {b,w,selected,aim}=game,u=b.army(b.player)[0];
      const mini=game.overlay.map;
      return {cx:w.cx,cz:w.cz,zoom:w.zoom,scale:w.scale,portrait:w.portrait,
        rotated:mini.height>mini.width,selected:selected.has(u),started:b.started,aim,
        order:u.order,rally:b.rallies[b.player],enemy:b.keepVisible(b.player,b.keeps[b.enemy]),
        keep:w.screen(b.keeps[b.player].x,0),sword:w.screen(u.x,u.z),mid:w.centerY};
    });
    const unchanged=async label=>{
      const s=await read();
      assert.ok(s.selected && !s.started && !s.order && !s.rally && !s.enemy,tag+" "+label+" "+JSON.stringify(s));
      return s;
    };
    const classic=await p.evaluate(()=>game.w.scale);
    await press('#realms [data-faction="'+faction+'"]');
    await press('#mapSizes [data-scale="2"]');
    await press('#mapChoices [data-map="'+map+'"]');
    await press("#start");
    await press("#all");
    const home=await unchanged("start"),sign=faction%2?-1:1;
    const field=([x,y])=>x>0 && x<width && y>0 && y<height;
    assert.equal(home.zoom,1);
    assert.equal(home.scale,classic,tag+" retained unit scale");
    assert.equal(home.rotated,home.portrait);
    assert.ok(home.cx*sign<0 && field(home.keep) && field(home.sword),tag+" home");
    const {portrait}=home;
    if(width===1440 || width===768) await keyboardPan(p,tag,home.scale,unchanged);
    const overview=await p.locator("#mini").boundingBox();
    assert.ok(overview && overview.width>35 && overview.height>28);
    const mini=(x,z)=>{
      const u=.5+(portrait?z/76:x/112),v=.5+(portrait?-x/112:z/76);
      return [overview.x+overview.width*u,overview.y+overview.height*v];
    };
    // Drag on bare terrain with an army selected at minimum zoom.
    const start=await p.evaluate(coarse=>{
      const {w,overlay}=game;
      return [.5,.74,.26,.63,.37].map(u=>[innerWidth*u,w.centerY]).find(([x,y])=>{
        const {hit,site}=overlay.pick(x,y,coarse);
        return !hit && !site && document.elementFromPoint(x,y)===overlay.canvas;
      });
    },touch);
    assert.ok(start,tag+" needs a clear patch of ground");
    const end=portrait?[start[0],home.mid+sign*height*.16]:[start[0]-width*.15*sign,home.mid];
    await drag(start,end,"right");
    const pan=await unchanged("pan");
    assert.ok((pan.cx-home.cx)*sign>2,tag+" failed to pan");
    if(touch) {
      await fingers("touchStart",[start[0]-32,start[1]],[start[0]+32,start[1]]);
      await fingers("touchMove",[start[0]-50,start[1]+7],[start[0]+50,start[1]+7]);
      await fingers("touchEnd");
    } else {
      await p.mouse.move(...start);
      await p.mouse.wheel(0,-260);
      await p.waitForFunction(()=>game.w.zoom>1.1,null,{polling:20});
    }
    const zoomed=await unchanged("zoom");
    assert.ok(zoomed.zoom>1.1);
    await drag(mini(-sign*34,0),mini(sign*45,25));
    const far=await unchanged("overview drag");
    assert.ok(sign*far.cx>25 && far.cz>12,tag+" overview drag "+JSON.stringify(far));
    assert.equal(far.zoom,zoomed.zoom);
    if(touch) await press("#homeView");
    else await p.keyboard.press("Home");
    const returned=await unchanged("return home");
    assert.deepEqual([returned.cx,returned.cz,returned.zoom],[home.cx,home.cz,1]);
    await press("#supply");
    await press("#setRally");
    const target=[-sign*39,21];
    await tap(mini(...target));
    const placing=await unchanged("aim and pan");
    assert.equal(placing.aim,"rally");
    const screen=point=>p.evaluate(([x,z])=>game.w.screen(x,z).map(Math.round),point);
    const drop=await screen(target);
    assert.ok(field(drop),tag+" remote rally");
    await tap(drop);
    const placed=await read();
    assert.ok(placed.rally && Math.hypot(placed.rally.x-target[0],placed.rally.z-target[1])<.3,tag+" "+JSON.stringify(placed));
    assert.ok(!placed.started && !placed.order && placed.selected);
    const flag=MAPS[map].sites[faction%2];
    await tap(mini(flag.x,flag.z));
    await read();
    await tap(await screen([flag.x,flag.z]));
    const ordered=await read();
    assert.ok(ordered.started && ordered.selected);
    assert.deepEqual(ordered.order,{x:flag.x,z:flag.z},tag);
    await press("#homeView");
    assert.deepEqual((await read()).order,ordered.order);
    // Let the first squad walk to its flag without the bot contesting it.
    const captured=await p.evaluate(index=>{
      const {b}=game;
      b.pvp=true;
      for(let i=0;i<30*60 && b.towers[index].side===null;i++) b.step(1/30);
      game.updateUI();game.draw(0);
      return b.towers[index].side;
    },faction%2);
    assert.equal(captured,faction%2,tag+" flag capture after camera return");
    await tap(mini(flag.x,flag.z));
    await read();
    await p.screenshot({path:out+"/"+tag+".png"});
    await session.detach();await p.close();
    console.log(tag,"pan, zoom, overview, return, rally and remote capture passed");
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);
