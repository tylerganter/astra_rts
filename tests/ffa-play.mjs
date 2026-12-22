// Real players in two tabs fill a four-seat match with two bots. Keep the
// invitation off the network. The fixture only accelerates castle destruction.
import {mkdir} from "node:fs/promises";
import assert from "node:assert/strict";
import {launchChrome} from "./peer-browser.mjs";
import {gameFixture} from "./game-fixture.mjs";

const url="https://bloom-game.test/blog/assets/bloom-vs-gloam.html";
const html=await gameFixture({duels:true});
const out="test-output/ffa-play",errors=[];
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const ctx=await browser.newContext({hasTouch:true,isMobile:true});
  await ctx.route("**/*",r=>r.request().url().split("#")[0]===url?
    r.fulfill({body:html,contentType:"text/html"}):r.abort());
  await ctx.routeWebSocket("**/*",ws=>{
    ws.onMessage(data=>{if(JSON.parse(data).type!=="HEARTBEAT") errors.push("Unexpected signaling in shared tabs")});
    ws.send(JSON.stringify({type:"OPEN"}));
  });
  const page=async(width,height)=>{
    const p=await ctx.newPage();
    p.setDefaultTimeout(21000);
    await p.setViewportSize({width,height});
    p.on("pageerror",e=>errors.push(e.message));
    return p;
  };
  const host=await page(390,844),guest=await page(844,390),players=[host,guest];
  const play=()=>Promise.all(players.map(p=>p.waitForFunction(()=>
    !!window.game?.session && !game.menu.open && game.b.started && !game.blocked && game.b.time>0)));
  await host.goto(url);
  await host.tap('#mapSizes [data-scale="3"]');
  await host.tap('[data-map="7"]');
  await host.tap('#realms [data-faction="3"]');
  await host.selectOption("#rival","3");
  await host.tap("#setupFriend");
  assert.equal(await host.getAttribute('#lobby [data-seat="3"]',"aria-pressed"),"true");
  await host.tap("#lobbyGo");
  await host.waitForSelector("#inviteQR");
  assert.equal(await host.locator("#roster li").count(),4);
  assert.match(await host.textContent("#startBots"),/3 bots/);
  const link=await host.inputValue("#inviteURL");
  assert.equal(link.split("#")[0],url);
  await guest.goto(link);
  await guest.tap('#lobby [data-faction="2"]');
  await guest.tap("#lobbyGo");
  await guest.waitForSelector("#roster");
  await host.waitForFunction(()=>/2 bots/.test(document.querySelector("#startBots")?.textContent));
  assert.equal(guest.url().split("#")[0],url);
  assert.equal(await guest.locator("#roster li").count(),4);
  assert.equal(await guest.locator("#startBots").count(),0);
  await host.tap("#startBots");
  await play();
  assert.ok(guest.url()===url,"Joined guests must not keep invite fragments");
  const first=await host.evaluate(()=>authority.layout);
  assert.deepEqual(await host.evaluate(()=>[game.b.player,authority.factions,authority.bots]),[3,[2,0,1,3],[1,2]]);
  assert.deepEqual(await guest.evaluate(()=>[game.b.player,game.b.factions]),[0,[2,0,1,3]]);
  console.log("Two phones joined and the host deliberately filled two open seats.");
  for (const [i,p] of players.entries()) {
    await p.tap("#all");
    await p.tap("#attack");
    await p.waitForSelector("#fronts");
    assert.equal(await p.locator("#fronts [data-front]").count(),3);
    await p.screenshot({path:out+"/choices-"+i+".png"});
    await p.tap('#fronts [data-front="1"]');
    await p.waitForFunction(()=>game.b.army(game.b.player)[0]?.order?.target?.side===1);
    await p.waitForFunction(()=>game.b.gold[game.b.player]>=90,null,{timeout:40000});
    await p.tap("#pike");
    await p.waitForSelector("#pike.training");
  }
  // A drag onto your own castle should bring troops to your own gate, even
  // when it lies in the far corner rather than on the central lane.
  for(const p of players) assert.ok(await p.evaluate(()=>{
    const k=game.b.keeps[game.b.player];
    const {point,kind}=game.orderAt(0,0,{hit:k});
    return kind==="regroup" && Math.hypot(k.x-point.x,k.z-point.z)<6 &&
      Math.abs(point.x)<Math.abs(k.x) && Math.abs(point.z)<Math.abs(k.z);
  }));
  await host.evaluate(()=>authority.hurt(authority.keeps[0],99999));
  await guest.waitForSelector("#spectator");
  assert.equal(await guest.locator("#spectator [data-front]").count(),3);
  assert.equal(await guest.locator("#cards").isVisible(),false);
  await guest.tap('#spectator [data-front="3"]');
  assert.ok(await guest.evaluate(()=>game.w.cx>0 && game.w.cz<0 && game.w.zoom>1));
  await guest.screenshot({path:out+"/spectator.png"});
  await host.tap("#attack");
  assert.equal(await host.locator("#fronts [data-front]").count(),2);
  await host.evaluate(()=>authority.hurt(authority.keeps[1],99999));
  await host.waitForSelector('#fronts [data-front="1"]:disabled');
  await host.tap("#cancelFront");
  await host.tap("#attack");
  assert.ok(!await host.locator("#menu").isVisible());
  await host.waitForFunction(()=>authority.army(3)[0].order?.target?.side===2);
  await host.evaluate(()=>{
    authority.kills=[1,3,4,5];
    authority.hurt(authority.keeps[2],99999);
  });
  for (const [i,p] of players.entries()) {
    await p.waitForSelector("#again");
    assert.equal(await p.textContent("#menu h2"),i?"Defeat":"Victory");
    assert.equal(await p.locator("#menu .commanders li").count(),4);
    assert.deepEqual(await p.evaluate(()=>game.b.kills),[1,3,4,5]);
    await p.screenshot({path:out+"/result-"+i+".png"});
  }
  console.log("Attacks, recruitment, a fallen guest, spectator controls and the final duel passed.");
  await guest.tap("#again");
  await guest.waitForSelector("#roster");
  await host.tap("#again");
  await play();
  for(const p of players) {
    assert.notEqual(await p.evaluate(()=>game.b.layout),first);
    assert.equal(await p.isVisible("#spectator"),false);
    assert.ok(await p.isVisible("#sword"));
    assert.equal(await p.textContent("#squadCount"),"1");
  }
  assert.deepEqual(errors,[]);
  console.log("Scores and a two-vote rematch reset every seat and changed the hidden clearings.");
} finally {
  await browser.close();
}
