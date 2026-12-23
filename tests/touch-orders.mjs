// Use projected badges and rendered soldiers as targets, independently
// of the picking code. Keep the battle still while sending real input.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";
import {POWER_TIERS} from "../src/battle.js";

const fingersFor=session=>(type,...points)=>session.send("Input.dispatchTouchEvent",{
  type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))
});
const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch,lang] of [
    [1024,768,true,"en"],[768,1024,true,"it"],[390,844,true,"en"],
    [844,390,true,"it"],[568,320,true,"it"],[1280,800,false,"en"]
  ]) {
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
    page.setDefaultTimeout(6000);
    page.on("pageerror",e=>errors.push(e.stack));
    await page.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await page.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://orders.invalid/");
    await startSolo(page);
    await page.evaluate(()=>document.fonts.ready);
    await check(page,touch,lang);
    await checkAim(page,touch);
    await page.close();
    console.log(width+"×"+height,lang,"attack, retarget, clustered selection, remote rally and spell aiming passed");
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);

async function checkAim(p,touch) {
  const press=id=>p.locator(id)[touch?"tap":"click"]();
  const session=touch?await p.context().newCDPSession(p):null;
  const fingers=fingersFor(session),{width,height}=p.viewportSize();
  const badge=await p.evaluate(points=>{
    const b=new game.b.constructor(0,1,true);
    game.reset(b);
    b.earn(0,points);b.learn(0,"heal");b.learn(0,"meteor");
    game.select([b.units[0]]);game.updateUI();game.draw(0);
    const m=game.overlay.markers.find(m=>m.u===b.units[0]);
    return [m.x,m.by].map(Math.round);
  },POWER_TIERS[1]);
  const state=()=>p.evaluate(()=>({
    aim:game.aim,selected:game.selected.has(game.b.units[0]),
    order:game.b.units[0].order,meteor:game.b.shots.find(s=>s.kind==="meteor")?.to??null
  }));
  const idle={aim:null,selected:true,order:null,meteor:null};
  if(touch && width===1024) {
    // The spell hotkey preempts a long press that began 440 ms earlier.
    await fingers("touchStart",badge);
    await p.keyboard.press("q");
    await p.waitForTimeout(510);
    await fingers("touchEnd");
    assert.deepEqual(await state(),{...idle,aim:"heal"});
  } else await press("#heal");
  if(touch) await p.touchscreen.tap(...badge);
  else await p.mouse.click(...badge);
  assert.deepEqual(await state(),{...idle,aim:"heal"},"A full-health squad leaves the heal armed");
  assert.equal(await p.evaluate(()=>game.b.cooldowns.heal),0);
  await p.evaluate(()=>{game.b.units[0].hp-=75});
  if(touch) await fingers("touchStart",badge);
  else {await p.mouse.move(...badge);await p.mouse.down()}
  // A formation may move while a finger rests on its badge. Stay inside
  // the preview but leave the terrain underneath the old badge out of range.
  const aimed=await p.evaluate(([x,y])=>{
    const u=game.b.units[0],point=game.cursor,ground=game.w.at(x,y);
    const centered=point.x===u.x && point.z===u.z;
    const len=Math.hypot(u.x-ground.x,u.z-ground.z);
    u.x+=(u.x-ground.x)*4.5/len;
    u.z+=(u.z-ground.z)*4.5/len;
    game.draw(0);
    return {centered,inside:Math.hypot(u.x-point.x,u.z-point.z)<5.5,
      outside:Math.hypot(u.x-ground.x,u.z-ground.z)>5.5};
  },badge);
  assert.deepEqual(aimed,{centered:true,inside:true,outside:true});
  if(touch) await fingers("touchEnd");
  else await p.mouse.up();
  await p.evaluate(()=>game.updateUI());
  assert.equal(await p.evaluate(()=>game.b.units[0].max-game.b.units[0].hp),15);
  assert.deepEqual(await state(),idle,"Casting on a friendly squad must not give it orders");
  assert.ok(await p.isVisible("#heal.cooling"));
  await press("#meteor");
  await press("#heal");
  assert.deepEqual(await state(),idle,"Trying an unavailable power must disarm the previous one");
  await press("#meteor");
  const cancel=await p.locator("#aim button").boundingBox();
  const x=cancel.x+cancel.width/2,y=cancel.y+cancel.height/2;
  if(touch) {
    await fingers("touchStart",badge);
    await fingers("touchMove",[x,y]);
    await fingers("touchEnd");
  } else {
    await p.mouse.move(...badge);await p.mouse.down();await p.mouse.move(x,y);await p.mouse.up();
  }
  assert.deepEqual(await state(),idle,"Sliding onto × must cancel the cast");
  await press("#meteor");
  if(touch) await p.touchscreen.tap(width<height?2:width-2,height/2);
  else {
    await p.mouse.move(...badge);await p.mouse.down();await p.mouse.move(width+60,height/2);await p.mouse.up();
  }
  const result=await state();
  assert.ok(result.meteor,"Edge targets are still legal");
  if(width===390) assert.equal(result.meteor.z,-15);
  if(width===844 || !touch) assert.equal(result.meteor.x,26);
  assert.deepEqual({...result,meteor:null},idle);
  await session?.detach();
}

async function check(p,touch,lang) {
  const press=id=>p.locator(id)[touch?"tap":"click"]();
  const tap=async([x,y])=>{
    assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),"field");
    return touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  };
  const setup=crowded=>p.evaluate(crowded=>{
    const b=new game.b.constructor(0,1,true,{map:3}),{w,overlay}=game;
    b.units.length=0;
    const a=b.spawn(0,"bow",13,0),bystander=b.spawn(0,"pike",crowded?19:13,crowded?0.45:6);
    const foe=b.spawn(1,"sword",21,0),other=b.spawn(1,"pike",21,5);
    window.party={a,bystander,foe,other};
    game.reset(b);
    w.focus(17,0,1);
    game.draw(.1);game.draw(0);
    const points={};
    for(const [name,u] of Object.entries(party)) {
      const m=overlay.markers.find(m=>m.u===u),body=m.people[0];
      points[name]=[m.x,m.by].map(Math.round);
      points[name+"Body"]=w.screen(body.x,body.renderZ,body.height).map(Math.round);
    }
    return points;
  },crowded);
  const status=()=>p.evaluate(()=>{
    const names=Object.keys(party);
    return {selected:names.filter(k=>game.selected.has(party[k])),
      orders:names.map(k=>names.find(t=>party[t]===party[k].order?.target)??null)};
  });
  const crosshairs=()=>p.evaluate(()=>{
    game.draw(0);
    return Object.keys(party).filter(k=>game.overlay.markers.some(m=>m.u===party[k] && m.targeted));
  });
  const hint=async pattern=>{
    const toast=p.locator("#toast.show");
    assert.match(await toast.innerText(),pattern);
    const clashes=await toast.evaluate(el=>{
      const a=el.getBoundingClientRect();
      return [...document.querySelectorAll("#resources,#upgrades,#powers,nav")].filter(button=>{
        const b=button.getBoundingClientRect();
        return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
      }).map(button=>button.id||button.tagName);
    });
    assert.deepEqual(clashes,[],"An attack hint covers the HUD");
  };
  let points=await setup(false);
  await tap(points.foe);
  assert.deepEqual(await status(),{selected:[],orders:[null,null,null,null]});
  assert.deepEqual(await crosshairs(),[]);
  if(touch) await hint(lang==="it"?/Spadaccini.*\d+ PV.*tua squadra/:/Swordsmen.*\d+ HP.*your squad/);
  // Opening hints and mid-battle hints occupy different slots.
  await p.evaluate(()=>game.b.started=true);
  await tap(points.a);
  if(touch) await hint(lang==="it"?/icona nemica/:/enemy badge/);
  await tap(points.foeBody);
  assert.deepEqual(await status(),{selected:["a"],orders:["foe",null,null,null]});
  assert.deepEqual(await crosshairs(),["foe"]);
  // It is natural to tap one's own squad again before re-targeting.
  await tap(points.a);
  await tap(points.other);
  assert.deepEqual(await status(),touch
    ? {selected:["a"],orders:["other",null,null,null]}
    : {selected:[],orders:["foe",null,null,null]});
  assert.deepEqual(await crosshairs(),touch?["other"]:[]);
  await p.evaluate(()=>Object.assign(party.other,{x:-40,z:28}));
  assert.deepEqual(await crosshairs(),[],"Never show a reticle in fog");
  points=await setup(true);
  await press("#all");
  await tap(points.foe);
  assert.deepEqual(await status(),{selected:["a","bystander"],orders:["foe","foe",null,null]});
  if(touch) {
    await tap(points.bystander);
    await tap(points.otherBody);
    assert.deepEqual(await status(),{selected:["a","bystander"],orders:["other","other",null,null]});
  }

  const camera=()=>p.evaluate(()=>[game.w.cx,game.w.cz,game.w.zoom]);
  const far=await camera(),before=await status();
  await press("#supply");
  await press("#setRally");
  assert.deepEqual(await camera(),far);
  const xy=await p.evaluate(()=>game.w.screen(17,-4).map(Math.round));
  await tap(xy);
  assert.ok(await p.evaluate(()=>{
    const r=game.b.rallies[game.b.player];
    return !game.aim && r && Math.hypot(r.x-17,r.z+4)<.2;
  }));
  assert.deepEqual(await camera(),far);
  assert.deepEqual(await status(),before);
  if(!touch) return;

  const session=await p.context().newCDPSession(p);
  const fingers=fingersFor(session);
  const rally=()=>p.evaluate(()=>game.b.rallies[game.b.player]);
  const old=await rally();
  await press("#supply");
  await press("#setRally");
  const [x,y]=await p.evaluate(()=>[innerWidth/2,game.w.centerY]);
  await fingers("touchStart",[x,y]);
  await fingers("touchMove",[x+53,y]);
  await fingers("touchEnd");
  assert.notDeepEqual(await camera(),far);
  assert.deepEqual(await rally(),old,"A one-finger pan must not move a rally flag");
  await fingers("touchStart",[x-30,y]);
  await fingers("touchMove",[x-48,y]);
  await fingers("touchStart",[x-48,y],[x+30,y]);
  await fingers("touchMove",[x-68,y],[x+50,y]);
  await fingers("touchEnd");
  assert.ok((await camera())[2]>1.1,"Pinch while placing a rally flag");
  await press("#mini");
  assert.deepEqual(await rally(),old);
  assert.deepEqual(await status(),before);
  assert.equal(await p.evaluate(()=>game.aim),"rally");
  await press("#aim button");
  assert.deepEqual(await rally(),old);
  assert.equal(await p.evaluate(()=>game.aim),null);
  await session.detach();
}
