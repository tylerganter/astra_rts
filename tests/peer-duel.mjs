// Build the static version first. Default test uses two independent Chrome
// processes, real data channels and an in-process PeerServer. LIVE=1 tests
// public signaling. Add LOCAL_ICE=1 on VPNs without NAT hairpinning to send
// loopback candidates only. TABS=1 uses a shared browser for the two-tab path.
// FULL=1 adds a siege through victory, then a two-vote rematch.
// MATCHUP=mirror or MATCHUP=flanks checks a non-default map and pair of factions.
import assert from "node:assert/strict";
import {launchChrome,research,save,setRallyAndRefund,clearRally,verifyLiveSettings,verifyLockedPowers,aimCombatPowers,verifyCast,tapGround,expectWelcome,cancelJoin} from "./peer-browser.mjs";
import {DUEL_VERSION} from "../src/network.js";
import {MAGIC,ROSTER,rosterFor} from "../src/battle.js";
import {MAPS,mapLayouts} from "../src/maps.js";
import {readFile,mkdir} from "node:fs/promises";
import QRCode from "qrcode";

const live=process.env.LIVE==="1",tabs=process.env.TABS==="1";
const alternate=process.env.MATCHUP;
const setup=alternate==="rift"?{map:5,side:1,factions:[2,3]}:
  alternate==="mirror"?{map:2,side:1,factions:[3,3]}:
  alternate==="flanks"?{map:1,side:1,factions:[3,2]}:{map:0,side:0,factions:[0,1]};
const guestSeat=1-setup.side;
const localICE=!tabs && (!live || process.env.LOCAL_ICE==="1");
const source=await readFile("blog/assets/bloom-vs-gloam.html","utf8");
assert.ok(source.includes('id="commandDeck"'),"Rebuild the static game before testing peer duels");
const game="https://bloom-game.test/blog/assets/bloom-vs-gloam.html";
const errors=[],signals=[],requests=[],sockets=new Map(),pages=[],browsers=[];
const localArgs=["--enable-unsafe-swiftshader","--allow-loopback-in-peer-connection"];
if(localICE) localArgs.push("--use-fake-device-for-media-stream","--disable-features=WebRtcHideLocalIpsWithMdns");
async function launch() {
  const b=await launchChrome(localArgs);
  browsers.push(b);
  return b;
}

// Forward PeerJS OFFER, ANSWER and ICE signaling only. No game messages or
// mock game state ever pass through this server.
function routeSignal(socket) {
  const url=new URL(socket.url()),id=url.searchParams.get("id");
  assert.equal(url.hostname,"0.peerjs.com");
  sockets.set(id,socket);
  socket.onMessage(data=>{
    const m=JSON.parse(data);
    signals.push(m);
    if (m.type==="HEARTBEAT") return;
    if (m.type==="CANDIDATE" && m.payload.candidate.candidate.split(" ")[4]!=="127.0.0.1") return;
    const destination=sockets.get(m.dst);
    if (!destination) return socket.send(JSON.stringify({type:"EXPIRE",src:m.dst}));
    destination.send(JSON.stringify({...m,src:id}));
  });
  socket.onClose(()=>{
    if (sockets.get(id)===socket) sockets.delete(id);
    socket.close();
  });
  socket.send(JSON.stringify({type:"OPEN"}));
}
// Even in public signaling mode the local ICE test may negotiate only via
// loopback. Other host addresses must never be sent to the public service.
function loopbackSignal(socket) {
  const url=new URL(socket.url());
  assert.equal(url.hostname,"0.peerjs.com");
  requests.push(url.hostname);
  const server=socket.connectToServer();
  socket.onMessage(data=>{
    const m=JSON.parse(data);
    if (m.type==="CANDIDATE" && m.payload.candidate.candidate.split(" ")[4]!=="127.0.0.1") return;
    if (m.payload?.sdp) {
      const addresses=m.payload.sdp.sdp.matchAll(/\bIN IP\d (\S+)/g);
      for(const [,addr] of addresses) assert.ok(["127.0.0.1","0.0.0.0"].includes(addr));
      assert.ok(!m.payload.sdp.sdp.includes("a=candidate:"));
    }
    signals.push(m);
    server.send(data);
  });
}
async function phone(browser,width,height,context) {
  const p=context?await context.newPage():await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  pages.push(p);
  // Chromium enumerates loopback ICE candidates only with media permissions.
  // Test-profile devices are simulated and the game never calls getUserMedia.
  if (localICE) await p.context().grantPermissions(["microphone"],{origin:new URL(game).origin});
  await p.setViewportSize({width,height});
  p.setDefaultTimeout(25000);
  p.on("pageerror",e=>{
    const summary=(e.stack||e.message).split("\n").slice(0,3).join("\n");
    if (!errors.includes(summary)) {errors.push(summary);console.error("browser error",summary);}
  });
  if (!live) await p.routeWebSocket("**/*",routeSignal);
  else if (localICE) await p.routeWebSocket("**/*",loopbackSignal);
  else p.on("websocket",ws=>{
    requests.push(new URL(ws.url()).hostname);
    ws.on("framesent",f=>signals.push(JSON.parse(f.payload)));
  });
  await p.route("**/*",r=>{
    const url=r.request().url();
    requests.push(url);
    if(url!==game)return r.abort();
    return r.fulfill({status:200,contentType:"text/html",body:source});
  });
  await p.addInitScript(noExternalICE=>{
    window.rtcState=[];
    window.iceState=[];
    window.dataChannels=[];
    window.observations={};
    window.localChannels=[];
    const observe=({data})=>{
      const message=JSON.parse(data);
      const frame=message.kind==="start"?message.state:message;
      if(frame.kind!=="frame")return;
      // Forget observed troops only at a new round. A reconnect
      // resumes the same match with the same discovery history.
      if(message.kind==="start" && window.observations.round!==message.round)
        window.observations={round:message.round};
      const seen=window.observations;
      seen.initial??=frame;
      seen.latest=frame;
      if(frame.research) (seen.projects??={})[frame.research[0]]=true;
      seen.spore??=frame.units.find(r=>r[1]===1 && r[2]==="spore");
      seen.bow??=frame.units.find(r=>r[1]===0 && r[2]==="bow");
      seen.shot??=frame.shots.find(r=>r[0]==="arrows" && r[1]===0);
      seen.acid??=frame.units.find(r=>r[1]===1 && r[17]>0);
      if (frame.effects?.some(e=>e[1]==="heal")) seen.heal??=frame;
      if (frame.effects?.some(e=>e[1]==="mirage")) seen.mirage??=frame;
    };
    // Record native ICE transitions without faking a WebRTC connection.
    const PC=window.RTCPeerConnection;
    window.RTCPeerConnection=class extends PC {
      constructor(configuration,...args) {
        super(noExternalICE?{...configuration,iceServers:[]}:configuration,...args);
        this.addEventListener("connectionstatechange",()=>window.rtcState.push(this.connectionState));
        this.addEventListener("iceconnectionstatechange",()=>window.iceState.push(this.iceConnectionState));
        this.addEventListener("icecandidate",({candidate:c})=>window.iceState.push(c?[c.type,c.protocol,c.address?.endsWith(".local")?"mDNS":"IP"].join("/"):"end"));
      }
      createDataChannel(...args) {
        const channel=super.createDataChannel(...args);
        window.dataChannels.push(channel);
        channel.addEventListener("message",observe);
        return channel;
      }
    };
    if (window.BroadcastChannel) window.BroadcastChannel=class extends BroadcastChannel {
      constructor(name) {
        super(name);
        const data=name.startsWith("bg-data");
        window.localChannels.push(data?"data":"invite");
        if (data) this.addEventListener("message",observe);
      }
    };
  },localICE);
  return p;
}

async function invite(p) {
  assert.equal(await p.isVisible("#invite"),false);
  await expectWelcome(p);
  await p.tap("#setupSettings");
  // The two-tab mode intentionally shares one browser's saved preferences.
  // In the usual two-browser test only the host switches to Italian.
  if(!tabs) await p.tap('#language [data-lang="it"]');
  assert.match(await p.textContent("#friend"),tabs?/Play a friend/:/Sfida un amico/);
  await p.tap("#resume");
  await expectWelcome(p);
  if (alternate) {
    if(MAPS[setup.map].scale===2) await p.tap('#soloSetup [data-scale="2"]');
    await p.tap(`#soloSetup button[data-map="${setup.map}"]`);
    await p.tap(`#soloSetup button[data-faction="${setup.factions[setup.side]}"]`);
  }
  await p.tap("#setupFriend");
  const other=MAPS.find(m=>m.players===2 && m.id!==setup.map).id;
  if(MAPS[other].scale!==MAPS[setup.map].scale) await p.tap('#lobby [data-scale="'+MAPS[other].scale+'"]');
  await p.tap('#lobby button[data-map="'+other+'"]');
  await p.keyboard.press("Escape");
  await expectWelcome(p);
  assert.equal(await p.getAttribute(`#soloSetup button[data-map="${setup.map}"]`,"aria-pressed"),"true");
  // Back can race the lazy PeerJS import. Cancel in the same event turn
  // and ensure its completion cannot reopen the room or contact a peer.
  await p.tap("#setupFriend");
  await p.evaluate(()=>{
    document.querySelector("#lobbyGo").click();
    document.querySelector("#lobbyExit").click();
  });
  await expectWelcome(p);
  assert.deepEqual(await p.evaluate(()=>localChannels),[]);
  await p.tap("#setupFriend");
  assert.match(await p.textContent("#lobby"),/PeerJS/);
  assert.match(await p.textContent("#lobby"),tabs?/your IP address/:/tuo indirizzo IP/);
  assert.match(await p.textContent("#lobbyGo"),tabs?/Create room/:/Crea stanza/);
  if (alternate) await p.tap(`button[data-seat="${setup.side}"]`);
  for (const [field,id] of Object.entries({map:setup.map,faction:setup.factions[setup.side],seat:setup.side}))
    assert.equal(await p.getAttribute(`#lobby button[data-${field}="${id}"]`,"aria-pressed"),"true");
  assert.equal(sockets.size,0,"no signaling before explicit consent");
  assert.equal(signals.length,0);
  if (!live) await p.screenshot({path:"test-output/peer-setup.png"});
  await p.tap("#lobbyGo");
  const qr=p.locator("#inviteQR");
  await qr.waitFor();
  assert.equal(await p.textContent("#copyInvite"),tabs?"Copy link":"Copia link");
  assert.match(await p.textContent(".scanHint"),tabs?/Join battle/:/Entra in battaglia/);
  assert.match(await p.textContent(".inviteStatus"),tabs?/Waiting for your friend/:/In attesa del tuo amico/);
  const url=await p.inputValue("#inviteURL");
  assert.equal(url.split("#")[0],game);
  const params=new URLSearchParams(new URL(url).hash.slice(1));
  assert.match(params.get("join"),/^[a-f0-9]{48}$/);
  assert.deepEqual([...params.keys()],["join","v","map"]);
  assert.equal(params.get("map"),String(setup.map));
  assert.equal(params.get("v"),String(DUEL_VERSION));
  const matrix=QRCode.create(url,{errorCorrectionLevel:"M"}).modules;
  const visible=await qr.evaluate(async(img,n)=>{
    await img.decode();
    const canvas=document.createElement("canvas"),d=canvas.width=canvas.height=(n+8)*6;
    const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,d,d);
    const pixels=ctx.getImageData(0,0,d,d).data;
    return Array.from({length:n*n},(_,i)=>{
      const x=27+(i%n)*6,y=27+Math.floor(i/n)*6;
      return +(pixels[(y*d+x)*4]<128);
    });
  },matrix.size);
  assert.deepEqual(visible,Array.from(matrix.data));
  if(!live) await p.screenshot({path:"test-output/peer-invite.png"});
  return url;
}
async function leaveToSolo(host,guest) {
  await guest.tap("#pause");
  assert.equal(await guest.locator("#friend").count(),0);
  await guest.tap("#leave");
  await guest.tap("#leave");
  assert.match(await host.textContent("#reason"),tabs?/left the duel/:/ha lasciato il duello/);
  await host.tap("#return");
  // The previous solo draft belongs to each player separately. A guest
  // arriving by QR should keep the opening defaults on return.
  for(const [p,map,faction] of [[host,setup.map,setup.factions[setup.side]],[guest,0,0]]) {
    await expectWelcome(p);
    for(const [field,id] of Object.entries({map,faction}))
      assert.equal(await p.getAttribute(`#soloSetup button[data-${field}="${id}"]`,"aria-pressed"),"true");
    await p.tap("#start");
    await p.waitForSelector("#sword");
    assert.equal(await p.getAttribute("body","data-faction"),String(faction));
    assert.equal(await p.textContent("#squadCount"),"1");
  }
}

async function verifySquadPowers(host,guest) {
  const spells=["heal","mirage"];
  await aimCombatPowers(host,guest,spells);
  // Neither player can spend a squad power on an empty bank. Retry with
  // the same armed spell once a wounded Bloom squad is in both views.
  await Promise.all([host,guest].map(async(p,i)=>{
    const {width,height}=p.viewportSize();
    await p.touchscreen.tap(i?width-2:2,height/2);
    assert.ok(await p.isVisible("#aim"));
    assert.equal(await p.locator("#"+spells[i]+".aiming:not(.cooling)").count(),1);
    assert.equal(await p.locator("#"+spells[1-i]).count(),0);
  }));
  // Pick a wounded squad with enough health to survive another volley.
  const target=await guest.waitForFunction(()=>observations.latest.units
    .filter(u=>u[1]===0 && u[5]>=100 && u[5]<u[15]).sort((a,b)=>b[5]-a[5])[0]);
  const [id,,,x,z]=await target.jsonValue();
  // Leave the squad near the western rim of the curse, then order the
  // host's army home so they can cross it before disappearing into fog.
  const radius=MAGIC.mirage.radius;
  await Promise.all([tapGround(host,x,z),tapGround(guest,x+radius-1.5,z)]);
  await Promise.all([verifyCast(host,"heal"),verifyCast(guest,"mirage")]);
  if (!await host.locator("#all.selected").count()) await host.keyboard.press("g");
  await tapGround(host,-16,6);
  const {heal,mirage}=await guest.evaluate(()=>observations);
  for (const [name,s] of [["heal",heal],["mirage",mirage]]) {
    assert.ok(s,"guest saw "+name+" on a squad");
    assert.deepEqual(s.powers,["mirage"]);
    assert.deepEqual(s.zones,[]);
    assert.ok(s.effects.some(e=>e[0]===id && e[1]===name && e[2]>s.time));
  }
  const [,,end]=mirage.effects.find(e=>e[0]===id && e[1]==="mirage");
  const cast=mirage.events.find(e=>e.kind==="power" && e.name==="mirage");
  assert.ok(cast,"the caster received the impact location");
  await guest.waitForFunction(({id,end,cast,radius})=>{
    const f=observations.latest,u=f.units.find(u=>u[0]===id);
    return u && Math.hypot(u[3]-cast.x,u[4]-cast.z)>radius &&
      f.effects?.some(e=>e[0]===id && e[1]==="mirage" && e[2]===end && end>f.time);
  },{id,end,cast,radius});
  console.log("Both players retried empty casts and a cursed squad carried its effect out of the cast area.");
}

async function runMatch() {
  await mkdir("test-output",{recursive:true});
  const a=await launch(), b=tabs?a:await launch();
  const shared=tabs?await a.newContext({hasTouch:true,isMobile:true}):null;
  const host=await phone(a,390,844,shared),guest=await phone(b,844,390,shared);
  await host.goto(game);
  await host.waitForSelector("#setupFriend");
  assert.deepEqual(requests,[game]);
  assert.deepEqual(await host.evaluate(()=>localChannels),[]);
  const link=await invite(host);
  console.log("No multiplayer side effects at startup. QR contents and asset path verified.");
  // A scan of the previous build's QR should explain how to recover without
  // attempting a connection or consuming a guest seat.
  await guest.goto(link.replace("&v="+DUEL_VERSION,"&v="+(DUEL_VERSION-1)));
  assert.match(await guest.textContent('#lobby [role="alert"]'),/different versions.+Refresh both games/);
  assert.equal(await guest.locator("#lobbyGo").count(),0);
  await guest.tap("#lobbyExit");
  await expectWelcome(guest);
  assert.equal(guest.url(),game);
  await guest.goto("about:blank");
  await guest.goto(link);
  await guest.waitForSelector("#lobbyGo");
  await cancelJoin(guest,game,true);
  assert.deepEqual(await guest.evaluate(()=>localChannels),[]);
  await guest.goto("about:blank");
  const before=requests.length;
  await guest.goto(link);
  await guest.waitForSelector("#lobbyGo");
  assert.equal(await guest.getAttribute("html","lang"),"en");
  assert.equal(await host.getAttribute("html","lang"),tabs?"en":"it");
  assert.match(await guest.textContent("#lobbyGo"),/Join battle/);
  assert.ok((await guest.textContent("#lobby .mapReadout")).includes(MAPS[setup.map].name));
  assert.equal(await guest.locator("#lobby button[data-map],#lobby button[data-seat]").count(),0);
  if (alternate) await guest.tap(`#lobby button[data-faction="${setup.factions[guestSeat]}"]`);
  assert.equal(await guest.getAttribute(`#lobby button[data-faction="${setup.factions[guestSeat]}"]`,"aria-pressed"),"true");
  assert.equal(requests.length,before+1,"a guest must opt in before connecting");
  assert.equal(requests.at(-1),game,"private invite fragment never reaches the HTTP server");
  if (!live) await guest.screenshot({path:"test-output/peer-join.png"});
  await guest.tap("#lobbyGo");
  await Promise.all([host,guest].map(page=>page.waitForFunction(
    ()=>!document.querySelector("dialog").open && document.querySelector("#clock").textContent!=="00:00")));
  assert.equal(guest.url(),game);
  if (!tabs) {
    assert.ok(signals.some(m=>m.type==="OFFER"));
    assert.ok(signals.some(m=>m.type==="ANSWER"));
    for(const p of pages)assert.ok((await p.evaluate(()=>rtcState)).includes("connected"));
  } else {
    assert.equal(signals.some(m=>m.type==="OFFER"),false);
  }
  const start=await guest.evaluate(()=>observations.initial);
  assert.equal(start.version,DUEL_VERSION);
  assert.equal(start.teams,false);
  assert.equal(start.gold,0);
  assert.equal(start.map,setup.map);
  assert.ok(Number.isInteger(start.layout) && start.layout>=0 && start.layout<mapLayouts(start.map));
  assert.deepEqual(start.factions,setup.factions);
  assert.equal(start.shrines.length,MAPS[setup.map].sites.length);
  assert.ok(start.shrines.slice(0,-2).every(s=>s[0]===null));
  assert.deepEqual(start.shrines.slice(-2),[null,null]);
  assert.deepEqual(start.powers,[]);
  assert.equal(start.keeps[setup.side],null);
  assert.equal(start.units.length,1);
  assert.equal(start.units[0][1],guestSeat);
  const ticket=new URLSearchParams(new URL(link).hash.slice(1)).get("join");
  const privatePart=ticket.slice(-24);
  assert.ok(!JSON.stringify(signals).includes(privatePart));
  for(const m of signals) assert.ok(["HEARTBEAT","OFFER","ANSWER","CANDIDATE"].includes(m.type));
  if (alternate) {
    await Promise.all([host,guest].map(p=>research(p,"castle",1)));
    await Promise.all([host,guest].map((p,i)=>save(p,ROSTER[rosterFor(setup.factions[i?guestSeat:setup.side])[4]].cost)));
    for(const [page,seat] of [[host,setup.side],[guest,guestSeat]]) {
      const roster=rosterFor(setup.factions[seat]);
      for(const id of roster) assert.equal(await page.locator("#"+id).count(),1);
      await page.tap("#"+roster[4]);
      await page.waitForSelector("#"+roster[4]+".training");
    }
    if (!tabs) {
      const connections=await guest.evaluate(()=>rtcState.filter(s=>s==="connected").length);
      await guest.evaluate(()=>dataChannels.find(c=>c.readyState==="open").close());
      await guest.waitForFunction(n=>rtcState.filter(s=>s==="connected").length>n,connections);
    }
    for(const page of [host,guest]) await page.waitForFunction(()=>document.querySelector("#squadCount").textContent==="2");
    const final=await guest.evaluate(()=>observations.latest);
    assert.deepEqual(final.factions,start.factions);
    assert.equal(final.map,start.map);
    assert.equal(final.layout,start.layout);
    assert.equal(final.units.at(-1)[2],rosterFor(setup.factions[guestSeat])[4]);
    await leaveToSolo(host,guest);
    assert.deepEqual(errors,[]);
    console.log("Duel setup, special recruits and map passed for",setup);
    return;
  }
  assert.equal(await guest.locator("#moth").count(),1);
  assert.equal(await host.locator("#dragon").count(),1);
  for(const p of pages) assert.equal(await p.textContent("#squadCount"),"1");
  console.log("Duel started on",tabs?"two local tabs":live?"two Chrome processes via PeerJS Cloud":"two Chrome processes via isolated signaling");
  await verifyLiveSettings(guest,host);
  const canceled=await setRallyAndRefund(guest,host);
  await Promise.all([research(guest,"castle",1),research(host,"castle",1)]);
  await save(guest,ROSTER.spore.cost);
  await guest.tap("#spore");
  await guest.waitForSelector("#spore.training[data-queued='1']");
  assert.equal(await guest.textContent("#reserved"),"+1");
  assert.equal(await host.textContent("#reserved"),"");
  if (!tabs) assert.ok(await guest.evaluate(id=>observations.latest.queue[0][2]>id,canceled));
  await Promise.all([research(guest,"arrow",1),research(host,"castle",2)]);
  if (!tabs) {
    const state=await guest.evaluate(()=>observations);
    assert.deepEqual(state.projects,{castle:true,arrow:true});
    assert.deepEqual(state.spore[14],state.latest.rally);
    assert.ok(state.latest.rally);
  }
  await clearRally(guest);
  console.log("Private rally and refund, fresh queue ID, timed research and flag removal passed.");
  await save(host,ROSTER.dragon.cost);
  await host.tap("#dragon");
  await host.waitForSelector("#dragon.training[data-queued='1']");
  assert.equal(await host.textContent("#squadCount"),"1");
  assert.equal(await host.textContent("#reserved"),"+1");
  if (!tabs) assert.deepEqual(await guest.evaluate(()=>observations.latest.upgrades),[0,0,1,1]);
  for(const p of pages) {
    await p.waitForFunction(()=>document.querySelector("#squadCount").textContent==="2");
    assert.equal(await p.textContent("#reserved"),"");
  }
  await verifyLockedPowers(host,guest);
  if (!live) {
    const outsider=await phone(b,390,844,shared);
    pages.pop();
    try {
      if (!tabs) await outsider.addInitScript(()=>{
        if(location.protocol==="https:") localStorage.setItem("bloom-language","it");
      });
      await outsider.goto(link);
      assert.match(await outsider.textContent("#lobbyGo"),tabs?/Join battle/:/Entra in battaglia/);
      assert.match(await outsider.textContent("#lobby"),tabs?/your IP address/:/tuo indirizzo IP/);
      await outsider.tap("#lobbyGo");
      const alert=outsider.locator('#lobby [role="alert"]');
      await alert.waitFor();
      assert.match(await alert.textContent(),tabs?/already playing/:/già due giocatori/);
      if (!tabs) {
        assert.equal(await outsider.textContent("#lobbyGo"),"Riprova");
        await outsider.goto("about:blank");
        await outsider.goto(link.replace("&map="+setup.map,"&map=2"));
        await outsider.tap("#lobbyGo");
        await alert.waitFor();
        assert.match(await alert.textContent(),/invito non è più valido/);
        await outsider.goto("about:blank");
        await outsider.goto(link.replace(ticket,ticket.slice(0,-1)+(ticket.endsWith("f")?"e":"f")));
        await outsider.tap("#lobbyGo");
        await alert.waitFor();
        assert.match(await alert.textContent(),/invito non è più valido/);
        // A client using the wrong protocol cannot claim an existing seat.
        await outsider.goto("about:blank");
        await outsider.addInitScript(()=>{
          const send=RTCDataChannel.prototype.send;
          RTCDataChannel.prototype.send=function(raw) {
            if (typeof raw==="string") {
              const m=JSON.parse(raw);
              if (m.kind==="join") raw=JSON.stringify({...m,version:m.version-1});
            }
            return send.call(this,raw);
          };
        });
        await outsider.goto(link);
        await outsider.tap("#lobbyGo");
        await alert.waitFor();
        assert.match(await alert.textContent(),/versioni del gioco sono diverse/);
      }
    } finally {await outsider.close();}
    console.log("Additional players rejected.");
  }
  if (!tabs) {
    const connections=await guest.evaluate(()=>rtcState.filter(s=>s==="connected").length);
    for (const p of pages) await p.evaluate(()=>{
      const banner=document.querySelector("#duel");
      window.connectionNotices=[];
      new MutationObserver(()=>{
        if(!banner.hidden) window.connectionNotices.push(banner.textContent);
      }).observe(banner,{childList:true,attributes:true});
    });
    await guest.evaluate(()=>dataChannels.find(c=>c.readyState==="open").close());
    await guest.waitForFunction(n=>rtcState.filter(s=>s==="connected").length>n,connections);
    for(const p of pages) {
      await p.waitForFunction(()=>document.querySelector("#duel").hidden);
      assert.equal(await p.textContent("#squadCount"),"2");
    }
    assert.match(await guest.evaluate(()=>connectionNotices.join(" ")),/Reconnecting/);
    assert.match(await host.evaluate(()=>connectionNotices.join(" ")),/In attesa del tuo amico/);
    console.log("Data channel reconnect and resumed match passed.");
  }
  // Bring the same reinforcements into the fight on both transports.
  await guest.tap("#sword");
  await guest.waitForFunction(()=>document.querySelector("#squadCount").textContent==="3");
  assert.equal(await guest.evaluate(()=>observations.latest.layout),start.layout);
  assert.ok(!JSON.stringify(signals).includes(privatePart));
  await verifySquadPowers(host,guest);
  if (process.env.FULL==="1") {
    const started=Date.now();
    while (!await guest.isVisible("#again") && Date.now()-started<240000) {
      // Archers counter the dragon. Group the cheaper swords around them
      // before crossing so the castle cannot pick them off one at a time.
      const gold=+await guest.textContent("#goldCount");
      const size=+await guest.textContent("#squadCount");
      if (size<2 && gold>=ROSTER.bow.cost) await guest.keyboard.press("c");
      else if (size>=2 && gold>=ROSTER.sword.cost) await guest.keyboard.press("z");
      if (size>=5) {
        if (!await guest.locator("#all.selected").count()) await guest.keyboard.press("g");
        await guest.keyboard.press("f");
      }
      await guest.waitForTimeout(2400);
    }
    for (const p of pages) await p.waitForSelector("#again");
    assert.equal(await host.textContent("#menu h2"),tabs?"Defeat":"Sconfitta");
    assert.equal(await guest.textContent("#menu h2"),"Victory");
    assert.equal(await guest.textContent("#clock"),await host.textContent("#clock"));
    await host.tap("#again");
    await guest.waitForFunction(()=>document.querySelector("#again").textContent==="Accept rematch");
    await guest.tap("#again");
    for (const p of pages) {
      await p.waitForFunction(()=>!document.querySelector("#menu").open && document.querySelector("#squadCount").textContent==="1");
      await p.waitForFunction(()=>document.querySelector("#duel").hidden);
    }
    const rematch=await guest.evaluate(()=>observations.initial);
    assert.equal(rematch.map,start.map);
    assert.deepEqual(rematch.factions,start.factions);
    assert.equal(rematch.layout,1-start.layout);
    console.log("Guest victory, accepted rematch and rotated hidden groves passed.");
    await verifyLockedPowers(host,guest);
    assert.equal(await host.locator("#dragon.locked").count(),1);
    for(const rank of [1,2]) await research(host,"arrow",rank);
    await save(host,ROSTER.bow.cost);
    await host.tap("#bow");
    await host.waitForFunction(()=>document.querySelector("#squadCount").textContent==="2");
    if(!tabs) {
      assert.equal(await guest.evaluate(()=>Boolean(observations.bow)),false);
      await host.tap("#all");
      await host.tap("#attack");
      await guest.waitForFunction(()=>observations.acid);
      const seen=await guest.evaluate(()=>observations);
      assert.equal(seen.bow[20],2);
      assert.equal(seen.shot[8],2);
      assert.ok(seen.acid[17]>0);
      assert.deepEqual(seen.latest.upgrades,[0,0,0,0]);
      console.log("Hidden equipment, first sight, acid arrows and target corrosion passed.");
    }
    console.log("Guest victory, accurate outcomes, accepted rematch and independent new round passed.");
  }
  await leaveToSolo(host,guest);
  assert.deepEqual(errors,[]);
  console.log("Both rosters, upgrade, independent spells, leave, return to solo passed.");
}
try {
  await runMatch();
} catch(e) {
  for(const page of pages){
    console.error(await page.evaluate(()=>({text:document.querySelector("#menu")?.textContent.slice(0,300),rtc:rtcState,ice:iceState,local:localChannels})).catch(()=>null));
  }
  console.error(signals.map(m=>m.type));
  throw e;
} finally {
  // Release WebSocket routing and browser contexts before shutting Chrome down.
  await Promise.all(pages.map(p=>p.close().catch(()=>{})));
  for (const browser of browsers) await browser.close();
}
