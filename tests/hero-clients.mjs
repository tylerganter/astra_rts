// A shared browser carries real guest orders and authoritative snapshots over
// BroadcastChannel. Keep this offline: no public signaling, accounts or peers.
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const url="https://hero.invalid/blog/assets/bloom-vs-gloam.html";
const html=await gameFixture({duels:true}),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const context=await browser.newContext({isMobile:true,hasTouch:true});
  await context.route("**/*",r=>r.request().url().split("#")[0]===url?
    r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await context.routeWebSocket("**/*",ws=>{
    ws.onMessage(data=>{if(JSON.parse(data).type!=="HEARTBEAT") errors.push("Unexpected signaling")});
    ws.send(JSON.stringify({type:"OPEN"}));
  });
  const page=async(width,height)=>{
    const p=await context.newPage();
    p.setDefaultTimeout(25000);
    p.on("pageerror",e=>errors.push(e.message));
    await p.setViewportSize({width,height});
    return p;
  };
  const host=await page(390,844),guest=await page(844,390);
  // Check the data as received, before the renderer gets a chance to hide it.
  await guest.addInitScript(()=>{
    window.framesSeen=0;window.heroEvents=[];
    window.BroadcastChannel=class extends BroadcastChannel {
      constructor(name){
        super(name);
        if(name.startsWith("bg-data-"))this.addEventListener("message",e=>{
          const f=JSON.parse(e.data);
          if(f.kind!=="frame")return;
          window.lastFrame=f;
          window.framesSeen++;
          for(const event of f.events)if(event.kind==="hero")window.heroEvents.push(event);
        });
      }
    };
  });
  await host.goto(url);
  await host.tap('#mapSizes [data-scale="3"]');
  await host.tap('[data-map="7"]');
  await host.tap('#realms [data-faction="3"]');
  await host.selectOption("#rival","3");
  await host.tap("#setupFriend");
  await host.tap("#lobbyGo");
  await host.waitForSelector("#inviteQR");
  await guest.goto(await host.inputValue("#inviteURL"));
  await guest.tap('#lobby [data-faction="2"]');
  await guest.tap("#lobbyGo");
  await host.waitForFunction(()=>/2 bots/.test(document.querySelector("#startBots")?.textContent));
  await host.tap("#startBots");
  await Promise.all([host,guest].map(p=>p.waitForFunction(()=>game.session && !game.menu.open && !game.blocked && game.b.time>0)));
  assert.deepEqual(await host.evaluate(()=>[game.b.player,authority.factions]),[3,[2,0,1,3]]);
  assert.equal(await guest.evaluate(()=>game.b.player),0);
  // Two peers can choose different local appearances during the same battle.
  await host.tap("#pause");
  await host.tap("#humanCostumes");
  await host.tap("#resume");
  assert.equal(await host.evaluate(()=>document.body.classList.contains("humanHeroes")),true);
  assert.equal(await guest.evaluate(()=>document.body.classList.contains("humanHeroes")),false);
  // Skip the early economy. Orders still go through the real touch UI.
  await host.evaluate(()=>{
    const b=authority;
    b.nextThink=Infinity;
    for(const s of [0,3]){
      b.gold[s]=5000;
      b.earn(s,200);
    }
  });
  for(const p of [guest,host])await p.waitForFunction(()=>game.b.heroes[game.b.player].unlocked);
  assert.ok(await guest.evaluate(()=>framesSeen>0));
  for(const [p,type] of [[guest,"marina"],[host,"khepri"]]){
    await p.tap("#cards #"+type);
    await p.waitForFunction(name=>game.b.queues[game.b.player][0]?.type===name,type);
  }
  // Check visible, independent clocks via the guest UI, including a refund
  // behind the active horse and summon while the host keeps simulating.
  await guest.tap("#cards #horse");
  await guest.tap("#cards #bow");
  await guest.waitForSelector("#cards #horse.training");
  await guest.waitForSelector("#cards #marina.training");
  await guest.tap("#supply");
  await guest.waitForSelector("#trainingList .trainItem:nth-child(3)");
  const labels=await guest.locator("#trainingList .trainLabel span").allTextContents();
  assert.match(labels[0],/^Summoning · [1-9]\d?s$/);
  assert.match(labels[1],/^Training · [1-6]s$/);
  assert.match(labels[2],/^#2 · Ready in (?:[1-9]|1[01])s$/);
  await guest.tap("#trainingList .trainItem:nth-child(3) .refund");
  await host.waitForFunction(()=>authority.queues[0].length===2 && authority.queues[0][1].type==="horse");
  await guest.tap("#armyBack");
  await host.evaluate(()=>authority.train(0,6));
  await guest.waitForFunction(()=>game.b.army(0).some(u=>u.type==="horse")&&game.b.queues[0].length===1);
  assert.equal(await guest.locator("#cards #marina.training").count(),1,"summon outlasts horse");
  assert.ok(!(await guest.evaluate(()=>game.b.army(0).some(u=>u.type==="bow"))));
  await host.evaluate(()=>{for(const s of [0,3])authority.train(s,60)});
  for(const [p,type] of [[guest,"marina"],[host,"khepri"]]){
    await p.waitForFunction(name=>game.b.army(game.b.player).some(u=>u.type===name),type);
    await p.tap("#cards #"+type);
    await p.waitForFunction(name=>game.selected.size===1&&[...game.selected][0].type===name,type);
  }
  assert.equal(await guest.evaluate(()=>heroEvents.filter(e=>e.action==="arrival" && e.name==="marina").length),1);
  assert.deepEqual(await guest.evaluate(()=>[game.b.units.some(u=>u.type==="khepri"),lastFrame.units.some(u=>u[2]==="khepri")]),[false,false]);
  assert.equal(await host.evaluate(()=>game.b.units.some(u=>u.type==="marina")),false);
  const hasHuman=(p,type)=>p.evaluate(name=>game.w.actors.children.some(
    m=>m.name===name+"-forearm" && m.count>0),type);
  assert.equal(await hasHuman(host,"khepri"),true);
  assert.equal(await hasHuman(guest,"marina"),false);
  assert.equal(await guest.evaluate(()=>JSON.stringify(lastFrame).includes("humanHeroes")),false);
  const levelUp=()=>host.evaluate(()=>{
    const b=authority,h=b.army(3).find(u=>u.type==="khepri"),rank=h.level;
    for(let i=0;i<15 && h.level===rank;i++){
      const v=b.spawn(1,"sword",h.x+.8,h.z);
      b.hurt(v,v.max,true,true,3);
    }
  });
  // Level up while completely hidden from the guest.
  await levelUp();
  await host.waitForFunction(()=>game.b.army(3).some(u=>u.type==="khepri"&&u.level>=2));
  const [rank,xp,at]=await host.evaluate(()=>[authority.army(3).find(u=>u.type==="khepri").level,authority.heroes[3].xp,authority.time]);
  assert.ok(xp>0);
  assert.equal(await host.evaluate(()=>game.b.heroes[3].xp),xp);
  await guest.waitForFunction(t=>lastFrame.time>t,at);
  assert.equal(await guest.evaluate(()=>heroEvents.some(e=>e.side===3)),false,"hidden rank effect leaked");
  assert.deepEqual(await guest.evaluate(()=>lastFrame.hero),[0,true,false]);
  // Briefly scout the other player's hero and then let the scout retreat.
  await host.evaluate(()=>{
    const scout=authority.army(0).find(u=>u.type==="sword"),h=authority.army(3).find(u=>u.type==="khepri");
    window.scoutStart={x:scout.x,z:scout.z};
    Object.assign(scout,{x:h.x-8,z:h.z+7,hold:true,order:null});
  });
  await guest.waitForFunction(level=>game.b.army(3).some(u=>u.type==="khepri" && u.level===level),rank);
  assert.deepEqual(await guest.evaluate(()=>[lastFrame.hero,game.b.heroes[3]?.xp||0,lastFrame.units.find(row=>row[2]==="khepri")[22]]),
    [[0,true,false],0,rank],"only the scouted hero’s rank should be shared");
  await levelUp();
  await guest.waitForFunction(level=>heroEvents.some(e=>e.name==="khepri"&&e.action==="rank"&&e.level>level),rank);
  assert.equal(await guest.evaluate(()=>heroEvents.some(e=>"xp" in e)),false);
  await host.evaluate(()=>{Object.assign(authority.army(0).find(u=>u.type==="sword"),scoutStart)});
  await guest.waitForFunction(()=>!game.b.units.some(u=>u.type==="khepri") && !lastFrame.units.some(u=>u[2]==="khepri"));
  await guest.waitForFunction(()=>!game.overlay.fx.some(e=>e.kind==="hero"&&e.name==="khepri"));
  assert.equal(await guest.evaluate(()=>game.b.heroes[3]?.xp||0),0,"enemy XP leaked on retreat");
  // Spectators observe the surviving armies but cannot buy units or inspect
  // the other commander's private experience and training ledger.
  await host.evaluate(()=>authority.hurt(authority.keeps[0],99999));
  await guest.waitForSelector("#spectator");
  await guest.waitForFunction(()=>game.b.units.some(u=>u.type==="khepri"));
  assert.equal(await guest.evaluate(()=>lastFrame.hero[0]),0);
  assert.equal(await guest.isVisible("#cards"),false);
  await guest.keyboard.press("m");
  assert.equal(await guest.evaluate(()=>game.selected.size),0);
  assert.equal(await guest.evaluate(()=>game.b.heroes[3]?.xp||0),0);
  assert.equal(await host.evaluate(()=>authority.queues[0].length),0);
  assert.deepEqual(errors,[]);
  console.log("Two touch clients passed parallel hero recruitment, refunds, arrival, rank visibility, fog, retreat and spectator privacy.");
}finally{await browser.close()}
