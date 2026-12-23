// Test the actual recruit buttons, hotkeys, soldier markers and effect queue.
// The fixture skips idle income and training, with no special public game API.
import assert from "node:assert/strict";
import {HEROES,REVIVAL_COST,REVIVAL_TIME} from "../src/heroes.js";
import {gameFixture} from "./game-fixture.mjs";
import {startSolo} from "./start-solo.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture(),errors=[];
const names=["briar","vesper","marina","khepri"];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);

async function setup(page,width,height,faction,lang){
  await page.setViewportSize({width,height});
  await page.waitForFunction(([width,height])=>game.w.width===width && game.w.height===height,[width,height],{polling:30});
  const info=await page.evaluate(faction=>{
    const b=new game.b.constructor(0,1,true,{factions:[faction,(faction+1)%4]});
    b.gold[0]=5000;
    game.reset(b);
    const hero=b.heroType(0);
    const heroCard=document.getElementById(hero);
    if(heroCard?.dataset.mode!=="locked" || !heroCard.dataset.tip.includes("200"))
      throw Error("Hero card missing unlock instructions");
    if(b.heroes[0].unlocked || b.recruit(0,hero))throw Error("Hero available on turn one");
    // Alternate the unlock path while keeping the same local player.
    if(faction%2){
      b.earn(0,200);
    }else{
      // Capture an actual neutral outpost with our starting sword. The
      // summon must stay unlocked after we subsequently lose the site.
      const site=b.towers.find(s=>s.grove&&!s.hidden&&s.x<0),[sword]=b.army(0);
      const {x,z}=sword;
      Object.assign(sword,{x:site.x,z:site.z});
      b.capture(8);
      if(site.side!==0 || !b.heroes[0].unlocked)throw Error("Capturing a grove did not unlock our hero");
      Object.assign(sword,{x,z});
      b.hurt(site,site.max,true,true,1);
    }
    if(!b.heroes[0].unlocked || b.recruitError(0,hero))throw Error("Hero still locked");
    b.events.length=0;
    game.updateUI();game.draw(0);
    const cards=Array.from(document.querySelectorAll("#cards button.card"));
    if(cards.length!==7)throw Error("Seven recruit cards expected, got "+cards.length);
    const last=cards.at(-1);
    if(last.dataset.mode!=="ready" || Number(last.querySelector(".price").textContent)!==b.price(0,hero))
      throw Error("Missed hero unlock or wrong price");
    const targets=cards.map(card=>{
      const {x,y,width,height,right,bottom}=card.getBoundingClientRect();
      const center=[x+width/2,y+height/2].map(Math.round);
      const clear=card.contains(document.elementFromPoint(...center));
      if(!clear || x<0 || y<0 || right>innerWidth+.5 || bottom>innerHeight+.5)
        throw Error("Clipped card "+card.id+" at "+innerWidth+"×"+innerHeight);
      return center;
    });
    return {type:last.id,model:b.heroType(0),hotkey:last.querySelector("kbd").textContent,
      label:last.getAttribute("aria-label"),tip:last.dataset.tip,center:targets[6],
      price:b.price(0,last.id),gold:b.gold[0],lang:document.documentElement.lang};
  },faction);
  assert.equal(info.model,names[faction]);
  assert.equal(info.type,info.model);
  assert.equal(info.lang,lang);
  assert.equal(info.hotkey,"M");
  assert.equal(info.price,HEROES[info.type].cost);
  assert.ok(info.label && info.tip && !/undefined|NaN/.test(info.label+info.tip));
  return info;
}

async function longPress(page,[x,y]){
  const touch=await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
  await page.waitForSelector("#toast.show");
  await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await touch.detach();
  assert.equal(await page.evaluate(()=>game.b.queues[0].length),0,"inspecting a hero bought one");
}

async function train(page,type,price,initial,activate){
  await activate();
  const order=await page.evaluate(type=>{
    const {b}=game,q=b.queues[0];
    const active=document.getElementById(type).classList.contains("training");
    return {types:q.map(o=>o.type),active,gold:b.gold[0],wait:q[0]?.remaining};
  },type);
  assert.deepEqual(order.types,[type]);
  assert.equal(order.gold,initial-price);
  assert.ok(order.active);
  assert.equal(order.wait,price===REVIVAL_COST?REVIVAL_TIME:HEROES[type].build);
  await activate();
  const state=await page.evaluate(type=>{
    const {b}=game,q=b.queues[0];
    const count=q.length,gold=b.gold[0];
    b.train(0,q[0].remaining);
    game.processEvents();game.updateUI();game.draw(0);
    const unit=b.army(0).find(u=>u.type===type);
    return {count,gold,level:unit?.level,xp:b.heroes[0].xp,id:unit?.id,
      arrival:game.overlay.fx.some(e=>e.kind==="hero"&&e.name===type&&e.action==="arrival"),
      toast:document.getElementById("toast").textContent,
      revive:game.overlay.fx.some(e=>e.kind==="hero"&&e.name===type&&e.action==="revive")};
  },type);
  if(price!==REVIVAL_COST){
    assert.ok(state.arrival,"first summon should show the hero crest");
    assert.match(state.toast,/portrait|ritratto/);
  }
  assert.equal(state.count,1,"duplicate queued hero");
  assert.equal(state.gold,initial-price,"duplicate charged twice");
  return state;
}

async function focus(page,type,activate){
  await page.evaluate(type=>{
    const {b,w}=game,h=b.army(0).find(u=>u.type===type);
    Object.assign(h,{x:-7,z:1,courtyard:false,hold:true,order:null});
    game.select(b.army(0).filter(u=>u!==h));
    w.focus(9,-3,2.1);game.draw(0);
  },type);
  await activate();
  const state=await page.evaluate(()=>{
    const {b,w}=game,[u]=game.selected;
    game.updateUI();game.draw(0);
    const card=document.querySelector("#cards .heroCard");
    if(card.dataset.mode!=="active"||!card.classList.contains("chosen") || Number(card.dataset.level)!==u?.level)
      throw Error("Hero card selection out of sync");
    const m=game.overlay.markers.find(m=>m.u===u);
    return {selected:[...game.selected].map(v=>v.type),queue:b.queues[0].length,
      offset:u?Math.hypot(w.cx-u.x,w.cz-u.z):Infinity,
      marker:!!m?.people?.length && !!m.medal,hold:u?.hold};
  });
  assert.deepEqual(state.selected,[type]);
  assert.ok(state.marker && state.offset<.2 && state.hold && !state.queue,type+" focus "+JSON.stringify(state));
}

async function promotion(page,type){
  const state=await page.evaluate(type=>{
    const {b}=game,h=b.army(0).find(u=>u.type===type);
    const kill=(x,z)=>{
      const victim=b.spawn(1,"sword",x,z);
      b.hurt(victim,victim.hp,true,true,0);
      b.step(1/30);
    };
    const first=b.heroes[0].xp;
    kill(16,7);
    const distant=b.heroes[0].xp;
    for(let i=0;i<30 && h.level<5;i++)kill(h.x+1,h.z);
    game.processEvents();game.updateUI();game.draw(0);
    const card=document.getElementById(type);
    if(card.dataset.level!=="5" || card.querySelector(".price").textContent!=="5" ||
       parseFloat(card.style.getPropertyValue("--experience"))!==100)throw Error("Max level display mismatch");
    return {first,distant,xp:b.heroes[0].xp,level:h.level,
      rank:game.overlay.fx.some(e=>e.kind==="hero"&&e.action==="rank"&&e.name===type)};
  },type);
  assert.equal(state.distant,state.first,"remote kills earned local hero XP");
  assert.ok(state.rank && state.xp>state.first && state.level===5,type+" XP "+JSON.stringify(state));
  return state;
}

// Use a short skirmish with no spell orders. The four heroes have different
// triggers. Vesper's level-five ability fires on lethal damage, once per life.
async function autoCast(page,type,action) {
  const result=await page.evaluate(({type,action})=>{
    const {b}=game,h=b.army(0).find(u=>u.type===type);
    const ally=b.spawn(0,"sword",h.x-1,h.z-1);
    Object.assign(ally,{hold:true,hp:42});
    const foes=[-1,0,1].map(i=>b.spawn(1,"horse",h.x+1.9,h.z+i*2));
    for(const a of foes)Object.assign(a,{hold:true,stun:60});
    if(type==="vesper" && action==="ultimate")b.hurt(h,99999,true,true,1);
    const matches=e=>e.kind==="hero" && e.name===type && e.action===action;
    for(let i=0;i<360 && !b.events.some(matches);i++)b.step(1/30);
    const event=b.events.find(matches);
    game.processEvents();game.updateUI();
    game.now+=.24;game.draw(.04);
    const visible=game.overlay.fx.some(matches);
    const effect=action==="skill" ? ({
      briar:ally.hp>65,vesper:foes.every(a=>a.hp<a.max),marina:foes.some(a=>a.hp<a.max),khepri:ally.veil>0
    })[type] : type==="vesper"?h.hp>0&&h.hp<h.max:foes.every(a=>a.hp<a.max);
    // Remove only the temporary skirmish so later XP checks are isolated.
    b.units=b.units.filter(a=>a!==ally&&!foes.includes(a));
    b.shots=[];h.target=null;
    return {level:event?.level,visible,effect};
  },{type,action});
  assert.deepEqual(result,{level:action==="skill"?1:5,visible:true,effect:true},type+" "+action);
}

async function lifecycle(page,info,activate){
  const {type,price,gold}=info;
  const one=await train(page,type,price,gold,activate);
  assert.equal(one.level,1);
  // Damage and recovery must update the portrait with XP held constant,
  // even when the hero is initially off screen.
  const wound=await page.evaluate(type=>{
    const h=game.b.army(0).find(u=>u.type===type),card=document.getElementById(type);
    h.hp=10;
    game.updateUI();
    const style=getComputedStyle(card,"::before");
    return [card.classList.contains("wounded"),style.backgroundImage!=="none",
      card.getAttribute("aria-label").includes("10/"+h.max),card.style.getPropertyValue("--experience")];
  },type);
  assert.deepEqual(wound.slice(0,3),[true,true,true]);
  await focus(page,type,activate);
  assert.match(await page.innerText("#toast.show"),/10\/\d+ (HP|PV)/);
  assert.deepEqual(await page.evaluate(type=>{
    const [h]=game.selected,card=document.getElementById(type);
    h.hp=h.max;
    game.updateUI();
    return [card.classList.contains("wounded"),card.classList.contains("chosen"),card.style.getPropertyValue("--experience")];
  },type),[false,true,wound[3]]);
  const badge=await page.evaluate(()=>{
    const [hero]=game.selected;
    game.select([]);game.draw(0);
    const mark=game.overlay.markers.find(m=>m.u===hero);
    return [mark.x,mark.by].map(Math.round);
  });
  const touch=await page.evaluate(()=>matchMedia("(pointer:coarse)").matches);
  if(touch)await page.touchscreen.tap(...badge);
  else await page.mouse.click(...badge);
  assert.deepEqual(await page.evaluate(()=>[...game.selected].map(u=>u.type)),[type],"hero badge unreachable");
  await autoCast(page,type,"skill");
  const earned=await promotion(page,type);
  const dead=await page.evaluate(type=>{
    const {b}=game,h=b.army(0).find(u=>u.type===type);
    b.hurt(h,99999,true,true,1);
    if(type==="vesper"){
      if(!h.hp || b.heroes[0].fallen)throw Error("Vesper missed second life");
      b.hurt(h,99999,true,true,1);
    }
    b.step(1/30);
    game.processEvents();game.updateUI();game.draw(0);
    const card=document.getElementById(type);
    if(card.classList.contains("wounded"))throw Error("Wound warning obscures revive state");
    if(card.dataset.mode!=="fallen" || Number(card.querySelector(".price").textContent)!==b.price(0,type))
      throw Error("Hero revival price mismatch");
    return {fallen:b.heroes[0].fallen,xp:b.heroes[0].xp,selected:game.selected.has(h),gold:b.gold[0],price:b.price(0,type)};
  },type);
  assert.ok(dead.fallen && !dead.selected);
  assert.equal(dead.price,REVIVAL_COST);
  assert.equal(dead.xp,earned.xp);
  // Check that a canceled revival refunds only what it cost and preserves XP.
  await activate();
  assert.deepEqual(await page.evaluate(()=>{
    const {b}=game,[item]=b.queues[0];
    if(!item || !b.cancelTraining(0,0,item.id))throw Error("Cannot cancel revival");
    game.processEvents();game.updateUI();
    return [b.gold[0],b.heroes[0].xp,b.heroes[0].fallen];
  }),[dead.gold,earned.xp,true]);
  const two=await train(page,type,dead.price,dead.gold,activate);
  assert.ok(two.revive && one.id!==two.id);
  assert.equal(await page.locator(".heroCard.wounded").count(),0);
  assert.equal(two.level,earned.level);
  assert.equal(two.xp,earned.xp);
  await focus(page,type,activate);
  await autoCast(page,type,"ultimate");
}

try{
  const labels=new Map();
  for(const [lang,touch,opening] of [["en",true,1],["it",true,3],["en",false,0]]){
    const p=await browser.newPage({hasTouch:touch,isMobile:touch});
    p.setDefaultTimeout(16000);
    p.on("pageerror",e=>errors.push(e.message));
    await p.addInitScript(lang=>{
      localStorage.setItem("bloom-language",lang);
      window.requestAnimationFrame=()=>0;
    },lang);
    await p.route("**/*",r=>r.fulfill({body:html,contentType:"text/html"}));
    await p.goto("https://heroes.invalid/");
    await p.locator('#realms [data-faction="'+opening+'"]')[touch?"tap":"click"]();
    await startSolo(p);await p.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await p.evaluate(()=>[game.b.player,document.querySelector("#cards .heroCard").id]),
      [0,names[opening]],"Solo hero must match the chosen faction on the left");
    const sizes=touch?[[320,568],[390,844],[844,390],[568,320]]:[[1440,900]];
    for(const [i,[width,height]] of sizes.entries()){
      const info=await setup(p,width,height,i,lang);
      if(lang==="it")assert.notEqual(labels.get(i),info.label+" "+info.tip,"untranslated hero controls");
      else labels.set(i,info.label+" "+info.tip);
      if(touch && i===1)await longPress(p,info.center);
      const activate=()=>touch?p.touchscreen.tap(...info.center):p.keyboard.press("m");
      await lifecycle(p,info,activate);
      console.log(info.type,lang,width+"×"+height,"passed.");
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
