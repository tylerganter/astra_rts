// End-to-end room transport exercise independent of rendering speed. Each
// page runs the real invitation, network session and projected client model.
// PeerJS signaling stays in this process and all candidates are loopback.
import assert from "node:assert/strict";
import {once} from "node:events";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";
import {createGameServer} from "../server.mjs";
import {DUEL_VERSION} from "../src/network.js";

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
        onConnection:s=>log.status.push(s),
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
    await exercise(mode,7);
    await exercise(mode,6);
  }
} finally {
  await chrome.close();
  server.close();
}

async function exercise(mode,map) {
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

  const full=map===7,side=full?(lan?3:2):1;
  const host=await enter({side,map,faction:2});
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
    assert.deepEqual(await host.evaluate(()=>log.roster.factions),Array.from({length:full?4:3},(_,i)=>i===side?2:null));
    const join=faction=>enter({code,map,faction});
    const guest=await join(1);
    await guest.waitForFunction(()=>log.roster?.side===0);
    assert.equal(await guest.evaluate(()=>log.roster.host),side);
    assert.equal(await guest.evaluate(()=>session.startBots()),false);
    const pages=[guest];
    if (full) {
      const mismatch=await enter({code,map:6,faction:0});
      await mismatch.waitForFunction(()=>log.errors.length);
      // Bypass the public command method and verify that the authority
      // checks the sender's seat even for a hand-written request.
      if (!tabs) await guest.evaluate(()=>wires.find(w=>w.readyState==="open" || w.readyState===1)
        .send(JSON.stringify({kind:"startBots",side:log.roster.host})));
      const cancel=await join(0);
      await cancel.waitForFunction(()=>log.roster?.side===1);
      await cancel.evaluate(()=>session.close());
      await host.waitForFunction(()=>log.roster.factions[1]===null);
      assert.equal(await guest.evaluate(()=>log.starts),0);
      const second=await join(2);
      await second.waitForFunction(()=>log.roster?.side===1);
      pages[1]=second;
      pages[side]=host;
      pages[side===2?3:2]=await join(3);
    } else {
      assert.ok(await host.evaluate(()=>session.startBots()));
      pages.push(host);
    }
    await Promise.all(pages.map(p=>p.waitForFunction(()=>log.starts===1)));
    const layout=await host.evaluate(()=>battle.layout);
    for (const [seat,page] of pages.entries()) {
      const first=await page.evaluate(()=>({
        sides:battle.units.map(u=>u.side),seat:battle.player,map:battle.mapId,
        layout:battle.layout,factions:battle.factions,visibleGold:battle.gold.map(n=>n!==null)
      }));
      const factions=full?(side===2?[1,2,2,3]:[1,2,3,2]):[1,2,0];
      assert.deepEqual(first,{sides:[seat],seat,map,layout,factions,visibleGold:factions.map((_,i)=>i===seat)});
    }
    const late=await join(1);
    await late.waitForFunction(()=>log.errors.length);
    assert.match(await late.evaluate(()=>log.errors[0]),/full/i);
    await Promise.all(pages.map(p=>p.waitForFunction(()=>session.countdown===0)));
    const units=["horse","pike","bow","sword"];
    await Promise.all(pages.map(async (p,i)=>{
      assert.ok(await p.evaluate(type=>session.send({kind:"recruit",type}),units[i]));
      await p.waitForFunction(type=>battle.queues[battle.player][0]?.type===type,units[i]);
      assert.equal(await p.evaluate(()=>battle.queues.flat().length),1);
    }));
    if (!tabs) {
      // Break one real transport and retain the other players. No fresh
      // countdown, duplicate seat or lost purchase on reconnection.
      await guest.evaluate(()=>wires.find(w=>w.readyState==="open" || w.readyState===1).close());
      await guest.waitForFunction(()=>log.status.includes("reconnecting") && log.status.at(-1)==="ready");
      for (const p of pages.slice(1)) {
        await p.waitForFunction(()=>log.status.includes("waiting") && log.status.at(-1)==="ready");
      }
      assert.equal(await guest.evaluate(()=>log.starts),1);
      await guest.waitForFunction(()=>battle.units.some(u=>u.side===0 && u.type==="horse"));
    }
    assert.equal(signals.length>0,mode==="rtc");
    if (!lan) assert.ok(signals.every(m=>!m.includes(code.slice(24))));
    await guest.evaluate(()=>session.close());
    await Promise.all(pages.slice(1).map(p=>p.waitForFunction(()=>log.left)));
    assert.deepEqual(errors,[]);
    console.log(mode,map,full?"four humans, cancellation and re-entry":"two humans plus a bot","passed");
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
