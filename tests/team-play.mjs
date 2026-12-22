// Exercise the shipped controls with a private local room. The fixture exposes
// the host battle so castle losses can be triggered without scripting a siege.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const url="https://bloom-game.test/blog/assets/bloom-vs-gloam.html";
const html=await gameFixture({duels:true});
const out="test-output/teams",errors=[];
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
async function context() {
  const ctx=await browser.newContext({hasTouch:true,isMobile:true});
  await ctx.route("**/*",r=>r.request().url().split("#")[0]===url?
    r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await ctx.routeWebSocket("**/*",ws=>{
    ws.onMessage(data=>{if(JSON.parse(data).type!=="HEARTBEAT") errors.push("Unexpected external signaling")});
    ws.send(JSON.stringify({type:"OPEN"}));
  });
  return ctx;
}
async function open(ctx,width,height,invite=url) {
  const page=await ctx.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  await page.setViewportSize({width,height});
  await page.goto(invite);
  return page;
}
const shot=(p,name)=>p.screenshot({path:out+"/"+name+".png"});
async function basin(p) {
  assert.ok(await p.isHidden("#matchMode"));
  await p.tap('#mapSizes [data-scale="3"]');
  assert.ok(await p.isHidden("#matchMode"));
  await p.tap('[data-map="7"]');
  assert.equal(await p.getAttribute('[data-teams="0"]',"aria-pressed"),"true");
  await p.tap('[data-teams="1"]');
  assert.equal(await p.getAttribute('[data-teams="1"]',"aria-pressed"),"true");
}
const play=players=>Promise.all(players.map(p=>p.waitForFunction(()=>
  window.game?.session && !game.menu.open && game.b.started && game.b.teams && !game.blocked && game.b.time>0)));
async function room(host) {
  await basin(host);
  await host.selectOption("#rival","3");
  await host.tap("#setupFriend");
  assert.equal(await host.getAttribute('#lobby [data-teams="1"]',"aria-pressed"),"true");
  assert.equal(await host.getAttribute('#lobby [data-seat="3"]',"aria-pressed"),"true");
  await host.tap("#lobbyGo");
  await host.waitForSelector("#inviteQR");
  const link=await host.inputValue("#inviteURL");
  assert.equal(new URLSearchParams(new URL(link).hash.slice(1)).get("teams"),"1");
  assert.equal(await host.locator("#roster .teamName").count(),4);
  return link;
}
try {
  {
    const ctx=await context(),p=await open(ctx,1180,820);
    await basin(p);
    await p.selectOption("#rival","2");
    await shot(p,"setup");
    await p.tap("#start");
    await p.waitForSelector("#allyView");
    assert.deepEqual(await p.evaluate(()=>[game.b.teams,game.b.player,game.b.bots,game.b.gold,game.b.started]),
      [true,2,[0,1,3],[0,0,0,0],false]);
    await p.tap("#sword");
    assert.equal(await p.evaluate(()=>game.b.started),false);
    await p.tap("#all");
    await p.tap("#attack");
    assert.deepEqual(await p.locator("#fronts [data-front]").evaluateAll(nodes=>nodes.map(n=>+n.dataset.front)),[1,3]);
    await p.tap("#cancelFront");
    await p.tap("#allyView");
    await p.waitForFunction(()=>game.w.cz>0 && game.w.cx<0);
    await shot(p,"partner");
    // A teammate's badge is both visible and tappable. Sending help keeps
    // the selection, and is a movement order without an attack target.
    const {x,y}=await p.evaluate(()=>{
      const m=game.overlay.markers.find(m=>m.u.side===0 && m.u.type==="sword");
      return {x:m.x,y:m.by};
    });
    await p.touchscreen.tap(x,y);
    assert.deepEqual(await p.evaluate(()=>{
      const s=game.b.army(2)[0];
      return [game.selected.has(s),game.b.started,!!s.order,!!s.order?.target];
    }),[true,true,true,false]);
    await p.evaluate(()=>game.b.hurt(game.b.keeps[1],99999));
    await p.waitForFunction(()=>game.b.eliminated[1]);
    await p.tap("#attack");
    assert.equal(await p.evaluate(()=>game.b.army(2)[0].order?.target?.side),3);
    await p.evaluate(()=>game.b.hurt(game.b.keeps[3],99999));
    await p.waitForSelector("#again");
    assert.equal(await p.textContent("#menu h2"),"Victory");
    await p.tap("#again");
    assert.ok(await p.evaluate(()=>game.b.teams && !game.b.started && game.b.gold.every(n=>n===0)));
    // A zero-gold purchase explains how to start. Keep the hint clear of
    // both rows of controls, including the 2v2 ally shortcut.
    for(const [width,height] of [[320,568],[390,844],[480,360],[568,320],[852,605],[1024,768]]) {
      await p.setViewportSize({width,height});
      await p.tap("#bow");
      assert.match(await p.innerText("#toast.show"),/Move your squad/);
      const overlaps=await p.evaluate(()=>{
        const a=document.querySelector("#toast").getBoundingClientRect();
        return ["allyView","upgrades","powers","resources","pause"].filter(id=>{
          const b=document.getElementById(id).getBoundingClientRect();
          return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
        });
      });
      assert.deepEqual(overlaps,[],"Opening hint covers controls at "+width+"×"+height);
    }
    await ctx.close();
    console.log("Solo team setup, zero gold, ally orders, enemy-only targeting, victory and rematch passed.");
  }
  {
    const ctx=await context(),host=await open(ctx,390,844);
    const link=await room(host);
    const guest=await open(ctx,844,390,link);
    await shot(guest,"join");
    await guest.tap('[data-preference="ally"]');
    await guest.tap("#lobbyGo");
    await guest.waitForSelector("#roster");
    await host.waitForFunction(()=>/2 bots/.test(document.querySelector("#startBots")?.textContent));
    await shot(host,"roster");
    await host.tap("#startBots");
    await play([host,guest]);
    assert.deepEqual(await host.evaluate(()=>[game.b.player,authority.bots]),[3,[0,2]]);
    assert.equal(await guest.evaluate(()=>game.b.player),1);
    assert.equal(guest.url(),url);
    assert.ok(await guest.evaluate(()=>game.b.army(3).length===1 && !game.b.rivals(1).length));
    await shot(host,"phone");
    await shot(guest,"landscape");
    await host.evaluate(()=>authority.hurt(authority.keeps[1],99999));
    await guest.waitForSelector("#spectator");
    assert.equal(await guest.locator("#spectator [data-front]").count(),1);
    assert.ok(await guest.isVisible('#spectator [data-front="3"]'));
    assert.equal(await guest.isVisible("#allyView"),false);
    await host.evaluate(()=>{for(const i of [0,2]) authority.hurt(authority.keeps[i],99999)});
    for(const p of [host,guest]) {
      await p.waitForSelector("#again");
      assert.equal(await p.textContent("#menu h2"),"Victory");
      assert.match(await p.textContent("#menu p"),/Team B wins/);
    }
    await shot(guest,"victory");
    await guest.tap("#again");
    await guest.waitForSelector("#roster");
    await host.tap("#again");
    await play([host,guest]);
    assert.deepEqual(await guest.evaluate(()=>[game.b.player,game.b.eliminated.some(Boolean)]),[1,false]);
    await ctx.close();
    console.log("Two teammates beat bot fill. Fallen guest retained victory and their seat in a rematch.");
  }
  {
    const ctx=await context(),host=await open(ctx,1024,768);
    const link=await room(host);
    const mate=await open(ctx,800,600,link);
    await mate.tap("#lobbyGo");
    await mate.waitForSelector("#roster");
    const rival=await open(ctx,768,1024,link);
    await rival.tap('[data-preference="ally"]');
    await rival.tap("#lobbyGo");
    await rival.waitForSelector("#lobby [role=alert]");
    await rival.tap("#lobbyGo");
    await rival.tap('[data-preference="rival"]');
    await rival.tap("#lobbyGo");
    await rival.waitForSelector("#roster");
    const last=await open(ctx,375,812,link);
    await last.tap("#lobbyGo");
    const players=[host,mate,rival,last];
    await play(players);
    assert.deepEqual(await Promise.all(players.map(p=>p.evaluate(()=>game.b.player))),[3,1,0,2]);
    assert.deepEqual(await host.evaluate(()=>authority.bots),[]);
    await host.evaluate(()=>{for(const i of [1,3]) authority.hurt(authority.keeps[i],99999)});
    for(const [i,p] of players.entries()) {
      await p.waitForSelector("#again");
      assert.equal(await p.textContent("#menu h2"),i<2?"Defeat":"Victory");
    }
    await ctx.close();
    console.log("Four human seats, full-team retry, auto-start and opposing team results passed.");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
