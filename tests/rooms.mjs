// End-to-end room transport exercise independent of rendering speed. Each
// page runs the real invitation, network session and projected client model.
// PeerJS signaling stays in this process and all candidates are loopback.
import assert from "node:assert/strict";
import {once} from "node:events";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";
import {createGameServer} from "../server.mjs";
import {DUEL_VERSION} from "../src/network.js";
import {ROSTER,BASE_INCOME} from "../src/battle.js";

const {outputFiles}=await build({write:false,bundle:true,format:"iife",stdin:{
  resolveDir:process.cwd(),
  contents:`
    import {connectMatch} from "./src/network.js";
    import {connectPeer} from "./src/peer.js";
    window.enter=(opts,lan)=>{
      const log=window.log={errors:[],status:[],starts:0};
      window.session=(lan?connectMatch:connectPeer)({...opts,
        onRoom:({url,qr})=>log.invite={url,qr:qr.startsWith("data:image/svg+xml;base64,")},
        onRoster:r=>log.roster=r,
        onStart:b=>{log.starts++;window.battle=b},
        onConnection:s=>{
          log.status.push(s);
          if (s==="waiting" && window.battle) log.sentWhileWaiting=session.send({kind:"order",ids:[],hold:true});
        },
        onError:m=>log.errors.push(m),
        onLeave:m=>log.left=m
      });
    };`
}});

const chrome=await launchChrome(["--allow-loopback-in-peer-connection","--use-fake-device-for-media-stream",
  "--disable-features=WebRtcHideLocalIpsWithMdns"]);
const server=createGameServer();
try {
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  for (const mode of process.env.ROOM_MODE?[process.env.ROOM_MODE]:["tabs","rtc","lan"]) {
    await exercise(mode,7,true);
    await exercise(mode,7);
    await exercise(mode,6);
  }
} finally {
  await chrome.close();
  server.close();
}

async function exercise(mode,map,teams=false) {
  const lan=mode==="lan",tabs=mode==="tabs";
  const origin=lan?"http://127.0.0.1:"+server.address().port:"https://rooms.test";
  const sockets=new Map(),signals=[],errors=[],contexts=[];
  function pair(ws) {
    const url=new URL(ws.url()),id=url.searchParams.get("id");
    assert.equal(url.hostname,"0.peerjs.com");
    sockets.set(id,ws);
    ws.onMessage(raw=>{
      const m=JSON.parse(raw);
      if (m.type==="HEARTBEAT") return;
      if (m.type==="CANDIDATE" && m.payload.candidate.candidate.split(" ")[4]!=="127.0.0.1") return;
      signals.push(raw);
      const target=sockets.get(m.dst);
      if (target) target.send(JSON.stringify({...m,src:id}));
      else ws.send(JSON.stringify({type:"EXPIRE",src:m.dst}));
    });
    ws.onClose(()=>{sockets.delete(id);ws.close()});
    ws.send(JSON.stringify({type:"OPEN"}));
  }
  async function enter(opts) {
    if (!tabs || !contexts.length) contexts.push(await chrome.newContext());
    const page=await contexts.at(-1).newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror",e=>errors.push(e.message));
    if (!lan) await page.route("**/*",r=>r.request().url()===origin+"/"?
      r.fulfill({contentType:"text/html",body:"<!doctype html>"}):r.abort());
    if (!lan) await page.routeWebSocket("**/*",pair);
    if (mode==="rtc") await page.context().grantPermissions(["microphone"],{origin});
    // Use the real same-origin probe for LAN so the browser can verify
    // loopback provenance before opening a local WebSocket.
    await page.goto(lan?origin+"/lan":origin);
    await page.evaluate(()=>{
      window.wires=[];
      window.RTCPeerConnection=class extends RTCPeerConnection {
        constructor(cfg) {super({...cfg,iceServers:[]})}
        createDataChannel(...args) {
          const channel=super.createDataChannel(...args);
          wires.push(channel);
          return channel;
        }
      };
      window.WebSocket=class extends WebSocket {
        constructor(...args) {
          super(...args);
          if (this.url.endsWith("/match")) wires.push(this);
        }
      };
    });
    await page.addScriptTag({content:outputFiles[0].text});
    await page.evaluate(([opts,lan])=>window.enter(opts,lan),[opts,lan]);
    return page;
  }

  const full=map===7,side=full?(lan && !teams?3:2):1;
  const host=await enter({side,map,teams,faction:2});
  try {
    await host.waitForFunction(()=>log.invite && log.roster);
    const invite=await host.evaluate(()=>log.invite);
    assert.ok(invite.qr);
    const url=new URL(invite.url);
    const params=lan?url.searchParams:new URLSearchParams(url.hash.slice(1));
    const code=params.get("join");
    assert.ok(code);
    assert.equal(+params.get("map"),map);
    assert.equal(+params.get("v"),DUEL_VERSION);
    assert.equal(params.get("teams"),teams?"1":null);
    assert.equal(await host.evaluate(()=>log.roster.teams),teams);
    assert.deepEqual(await host.evaluate(()=>log.roster.factions),Array.from({length:full?4:3},(_,i)=>i===side?2:null));
    const join=(faction,preference="any")=>enter({code,map,teams,faction,preference});
    const guest=await join(1);
    await guest.waitForFunction(()=>log.roster?.side===0);
    assert.equal(await guest.evaluate(()=>log.roster.host),side);
    assert.equal(await guest.evaluate(()=>session.startBots()),false);
    const pages=[guest];
    if (full) {
      const mismatch=await enter({code,map:6,faction:0});
      await mismatch.waitForFunction(()=>log.errors.length);
      if (teams) {
        const wrongMode=await enter({code,map,faction:0});
        await wrongMode.waitForFunction(()=>log.errors.length);
        assert.match(await wrongMode.evaluate(()=>log.errors[0]),/game mode/i);
        const refused=await join(3,"ally");
        await refused.waitForFunction(()=>log.errors.length);
        assert.match(await refused.evaluate(()=>log.errors[0]),/host’s team is full/i);
        if (!tabs) {
          await guest.evaluate(()=>wires.find(w=>w.readyState==="open" || w.readyState===1).close());
          await host.waitForFunction(()=>!log.roster.connected[0]);
          assert.equal(await host.evaluate(()=>log.roster.factions[0]),1);
          assert.equal(await host.evaluate(()=>session.startBots()),false);
          await guest.waitForFunction(()=>log.status.at(-1)==="ready" && log.roster.side===0);
          await host.waitForFunction(()=>log.roster.connected[0]);
        }
      }
      // Bypass the public command method and verify that the authority
      // checks the sender's seat even for a hand-written request.
      if (!tabs) await guest.evaluate(()=>wires.find(w=>w.readyState==="open" || w.readyState===1)
        .send(JSON.stringify({kind:"startBots",side:log.roster.host})));
      const cancel=await join(0);
      await cancel.waitForFunction(()=>log.roster?.side===1);
      await cancel.evaluate(()=>session.close());
      await host.waitForFunction(()=>log.roster.factions[1]===null);
      assert.equal(await guest.evaluate(()=>log.starts),0);
      const second=await join(2,teams?"rival":"any");
      await second.waitForFunction(()=>log.roster?.side===1);
      pages[1]=second;
      pages[side]=host;
      pages[side===2?3:2]=await join(3,teams?"rival":"any");
    } else {
      assert.ok(await host.evaluate(()=>session.startBots()));
      pages.push(host);
    }
    await Promise.all(pages.map(p=>p.waitForFunction(()=>log.starts===1)));
    const layout=await host.evaluate(()=>battle.layout);
    for (const [seat,page] of pages.entries()) {
      const first=await page.evaluate(()=>({
        sides:battle.units.map(u=>u.side),seat:battle.player,map:battle.mapId,
        teams:battle.teams,layout:battle.layout,factions:battle.factions,visibleGold:battle.gold.map(n=>n!==null)
      }));
      const factions=full?(side===2?[1,2,2,3]:[1,2,3,2]):[1,2,0];
      const sides=teams?[seat,seat^2].sort():[seat];
      assert.deepEqual(first,{sides,seat,map,teams,layout,factions,visibleGold:factions.map((_,i)=>i===seat)});
    }
    const late=await join(1);
    await late.waitForFunction(()=>log.errors.length);
    assert.match(await late.evaluate(()=>log.errors[0]),/full/i);
    await Promise.all(pages.map(p=>p.waitForFunction(()=>session.countdown===0)));
    const units=["horse","pike","bow","sword"];
    await Promise.all(pages.map(p=>p.waitForFunction(cost=>battle.gold[battle.player]>=cost,
      ROSTER.horse.cost,{timeout:12000+1000*Math.ceil(ROSTER.horse.cost/BASE_INCOME)})));
    await Promise.all(pages.map(async (p,i)=>{
      assert.ok(await p.evaluate(type=>session.send({kind:"recruit",type}),units[i]));
      await p.waitForFunction(type=>battle.queues[battle.player][0]?.type===type,units[i]);
      assert.equal(await p.evaluate(()=>battle.queues.flat().length),1);
    }));
    if (!tabs) {
      // Break two independent channels for a team room. The first one back
      // must stay paused until the other rejoins, with both purchases intact.
      await Promise.all(pages.map(p=>p.evaluate(()=>log.status=[])));
      const dropped=pages.slice(0,teams?2:1);
      for (const p of dropped)
        await p.evaluate(()=>wires.find(w=>w.readyState==="open" || w.readyState===1).close());
      for (const p of dropped) {
        await p.waitForFunction(()=>log.status.includes("reconnecting") && log.status.at(-1)==="ready");
        const resumed=await p.evaluate(()=>log.status.slice(log.status.indexOf("reconnecting")));
        assert.ok(!resumed.slice(resumed.indexOf("ready")).includes("waiting"));
        assert.equal(await p.evaluate(()=>log.starts),1);
      }
      for (const p of pages.slice(dropped.length)) {
        await p.waitForFunction(()=>log.status.includes("waiting") && log.status.at(-1)==="ready");
        assert.equal(await p.evaluate(()=>log.sentWhileWaiting),false);
      }
      await guest.waitForFunction(()=>battle.units.some(u=>u.side===0 && u.type==="horse"));
      if (teams) {
        await host.waitForFunction(()=>battle.army(0).some(u=>u.type==="horse"));
        assert.equal(await host.evaluate(()=>battle.army(0).at(-1).order),null);
      }
    }
    assert.equal(signals.length>0,mode==="rtc");
    if (!lan) assert.ok(signals.every(m=>!m.includes(code.slice(24))));
    await guest.evaluate(()=>session.close());
    await Promise.all(pages.slice(1).map(p=>p.waitForFunction(()=>log.left)));
    assert.deepEqual(errors,[]);
    console.log(mode,map,teams?"2v2 team choice and shared vision":full?"four humans, cancellation and re-entry":"two humans plus a bot","passed");
  } catch (e) {
    // Keep invite tokens out of failure reports.
    for (const context of contexts) for (const page of context.pages()) {
      console.error(await page.evaluate(()=>({...window.log,invite:undefined})).catch(()=>null));
    }
    console.error(mode,map,errors);
    throw e;
  } finally {
    await Promise.all(contexts.map(c=>c.close()));
  }
}
