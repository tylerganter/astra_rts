// Bundled only into the static site. Loading a solo game or merely scanning
// an invite does not contact a third party. The lobby requests consent first.
import Peer from "peerjs";
import QRCode from "qrcode/lib/browser.js";
import {MAPS} from "./maps.js";
import {HostRoom,tick} from "./room.js";
import {DUEL_VERSION, applyFrame, startView, validState, versionMessage,
  validSeat, validMap, validFaction, invitationParams, validTeams, validPreference,
  validRoster, fitsPreference, serverMessage, modeError, seatError} from "./network.js";
import {t} from "./i18n.js";

const options={secure:true,debug:0,config:{iceServers:[
  {urls:"stun:stun.cloudflare.com:3478"},
  {urls:"stun:stun.l.google.com:19302"}
]}};
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,"0")).join("");
const roleId=id=>"bg-v"+DUEL_VERSION+"-"+id;
const canPlay=()=>t("Keep both tabs open and try the same Wi-Fi network.","Tenete aperte entrambe le schede e provate a usare la stessa rete Wi-Fi.");
const rtcHelp=()=>t(
  "WebRTC is unavailable. Your VPN or browser privacy settings may be blocking it. Check those settings or try another browser, then try again.",
  "WebRTC non è disponibile. La VPN o le impostazioni di privacy del browser potrebbero bloccarlo. Controlla le impostazioni o cambia browser, poi riprova.");
const expired=()=>t("This invite is no longer active. Refresh both games and ask your friend to open a new room.",
  "L’invito non è più valido. Ricaricate entrambi il gioco, poi chiedi al tuo amico di creare una nuova stanza.");

async function makeInvite(code,side,map,teams) {
  const link=new URL(location.pathname,location.origin);
  link.hash=invitationParams(code,map,teams);
  const url=link.href;
  const svg=await QRCode.toString(url,{type:"svg",errorCorrectionLevel:"M",margin:4,width:320});
  const qr="data:image/svg+xml;base64,"+btoa(svg);
  return {url,qr,side,teams,links:[{url,qr}]};
}

export {createRound as createPeerRound} from "./room.js";
export {validState} from "./network.js";

export function connectPeer({code="",side=0,map=0,faction=code?1:side,teams=false,preference="any",
  onRoom,onRoster,onStart,onFrame,onLeave,onConnection,onRematch,onError}) {
  // The random public ID and the private ticket are independent. Neither the
  // ticket nor the reconnect nonce goes into a PeerJS signaling message.
  const host=!code, ticket=code||randomId()+randomId();
  const roomId=roleId(ticket.slice(0,24)), secret=ticket.slice(24), nonce=randomId();
  const hello={kind:"join",version:DUEL_VERSION,secret,nonce,map,faction,teams,preference};
  const room=host && validMap(map) && validTeams(teams,map)?new HostRoom(side,map,3,teams):null;
  const count=MAPS[map]?.players??0;
  let peer,upstream,localBus,localGuest,battle,closed=false,published=false,hostSeat;
  let lastSim=0,budget=0,round=0,joining=false,pausedAt=0,waiting=false;
  let retry,timeout,connectDelay,heartbeat,loop,signalRetry;
  const pending=new Set();
  const session={
    countdown:3,
    startBots() {
      if (closed || !room?.multi || !room.start(true)) return false;
      begin();
      return true;
    },
    send(action) {
      if (closed || waiting || pausedAt || !battle || battle.winner!==null || !battle.active(side) || session.countdown>0) return false;
      if (host) room.match.order(side,action);
      else transmit(upstream,{kind:"order",action});
      return true;
    },
    rematch() {
      if (closed || waiting || pausedAt || !battle || battle.winner===null) return false;
      if (host) vote(side);
      else transmit(upstream,{kind:"rematch"});
      return true;
    },
    close() {close(true)}
  };

  // Each guest has one independent data channel. The host occupies a seat
  // with a local session instead of a channel. Never broadcast a world frame.
  function guests(run) {
    for (const p of room.players) if (p?.socket && p.side!==side) run(p.socket,p.side);
  }
  function close(notify=false) {
    if (closed) return;
    const channels=[];
    if (room) guests(c=>channels.push(c));
    if (upstream) channels.push(upstream);
    if (notify) for (const c of channels) transmit(c,{kind:"leave"});
    closed=true;
    for (const timer of [retry,timeout,connectDelay,signalRetry]) clearTimeout(timer);
    clearInterval(heartbeat);clearInterval(loop);
    window.removeEventListener("pagehide",session.close);
    localBus?.close();
    for (const c of pending) c.close();
    // Let an explicit leave reach the far browser before closing the channel.
    setTimeout(()=>{for(const c of channels) c.close();peer?.destroy()},100);
  }
  function fail(reason) {
    if (closed) return;
    close(host);
    if (battle) onLeave?.(reason);
    else onError?.(reason);
  }
  function transmit(c,message) {
    if (closed || !c) return;
    try {c.send(JSON.stringify(message));}
    catch {drop(c);}
  }
  function consume(state,n) {
    session.countdown=state.countdown;
    if (n!==round) {
      round=n;
      battle=startView(side,state);
      onStart?.(battle,session);
    } else {
      applyFrame(battle,state);
      onFrame?.(battle);
    }
  }
  function sync(start=false) {
    const {match,players}=room;
    const frames=match.frames(i=>start || match.complete || i===side || players[i].socket?.buffered()<65536);
    guests((c,i)=>{
      const state=frames[i];
      if (start) transmit(c,{kind:"start",side:i,host:side,round:match.round,state,ready:match.ready});
      else if (state) transmit(c,state);
    });
    consume(frames[side],match.round);
  }
  function begin() {
    lastSim=performance.now();budget=0;
    sync(true);
  }
  function reportVotes(ready) {
    if (!battle || battle.winner===null || !Array.isArray(ready) || ready.length!==count ||
        !ready.every(v=>typeof v==="boolean")) return;
    if (count>2) onRematch?.(ready[side],ready.every((v,i)=>i===side || v),ready);
    else onRematch?.(ready[side],ready[1-side]);
  }
  function vote(player) {
    if (room.vote(player)) return begin();
    const ready=room.match.ready;
    guests(c=>transmit(c,{kind:"rematch",ready}));
    reportVotes(ready);
  }
  function simulate() {
    const match=room.match;
    if (!match || match.complete || room.waiting) return;
    const now=performance.now();
    budget+=Math.min(1.1,(now-lastSim)/1000);
    lastSim=now;
    if (budget<tick) return;
    let changed=false;
    while (budget>=tick && !match.complete) {changed=match.advance()||changed;budget-=tick;}
    if (changed) sync();
  }
  function lobby() {
    if (!room.multi || room.match) return;
    guests((c,i)=>transmit(c,room.roster(i)));
    onRoster?.(room.roster(side));
  }
  function connection(state) {
    waiting=state==="waiting";
    onConnection?.(state);
  }
  function status() {
    const state=room.waiting?"waiting":"ready";
    guests(c=>transmit(c,{kind:"connection",state}));
    connection(state);
  }
  function release(i) {
    const p=room.players[i];
    room.players[i]=null;
    p.socket?.close();
    lobby();
  }
  function drop(c) {
    if (closed || !c) return;
    pending.delete(c);
    if (host) {
      const p=room.players[c.side];
      if (p?.socket!==c) return;
      p.socket=null;p.away=Date.now();
      c.close();
      if (room.match) status();else lobby();
    } else if (upstream===c) {
      upstream=null;
      if (localGuest===c) localGuest=null;
      pausedAt=Date.now();waiting=true;
      c.close();
      onConnection?.("reconnecting");
      clearTimeout(retry);retry=setTimeout(dial,750);
    }
  }
  function admit(c,m) {
    if (!pending.delete(c)) return;
    const refuse=kind=>{
      transmit(c,{kind});
      setTimeout(()=>c.close(),150);
    };
    if (m.version!==DUEL_VERSION) return refuse("version");
    if (m.secret!==secret || typeof m.nonce!=="string" || !/^[a-f0-9]{24}$/.test(m.nonce) ||
        m.map!==map || !validFaction(m.faction)) return refuse("expired");
    if (m.teams!==teams || !validPreference(m.preference,teams)) return refuse("mode");
    // A reconnect may beat the old channel's close event. Only the same
    // nonce can resume a seat, and it cannot change its faction.
    const returning=room.players.find(p=>p?.nonce===m.nonce);
    if (returning && (returning.faction!==m.faction || !fitsPreference(returning.side,side,m.preference)))
      return refuse("expired");
    const seat=returning?.side??room.seatFor(m.preference);
    if (seat<0) return refuse(room.openSeat<0?"busy":"seat");
    c.side=seat;
    room.players[seat]={side:seat,faction:m.faction,nonce:m.nonce,socket:c};
    returning?.socket?.close();
    if (room.match) {
      begin();
      status();
    } else if (room.start()) begin();
    else lobby();
  }
  function hostMessage(c,m) {
    if (m.kind==="join") return admit(c,m);
    if (room.players[c.side]?.socket!==c) return;
    if (m.kind==="leave") {
      if (room.multi && !room.match) return release(c.side);
      return left();
    }
    if (!room.match || room.waiting) return;
    if (m.kind==="order") room.match.order(c.side,m.action);
    if (m.kind==="rematch" && room.match.complete) vote(c.side);
  }
  function left() {
    fail(count>2?t("A player left the match.","Un giocatore ha lasciato la partita."):
      t("Your friend left the duel.","Il tuo amico ha lasciato il duello."));
  }
  function guestMessage(c,m) {
    if (!upstream && pending.has(c)) {
      if (m.kind==="version") return fail(versionMessage());
      if (m.kind==="mode") return fail(serverMessage(modeError));
      if (m.kind==="seat") return fail(serverMessage(seatError(preference)));
      if (m.kind==="busy") return fail(count>2?t("This room is full.","La stanza è piena."):
        t("Two commanders are already playing here.","In questa stanza ci sono già due giocatori."));
      if (m.kind==="expired") return fail(expired());
      if (m.kind!=="start" && m.kind!=="roster") return;
      if (!validSeat(m.side,map) || !validSeat(m.host,map) || m.host===m.side || !fitsPreference(m.side,m.host,preference) ||
          (hostSeat!==undefined && (m.side!==side || m.host!==hostSeat))) return fail(versionMessage());
      upstream=c;side=m.side;hostSeat=m.host;joining=false;
      pending.delete(c);
      clearTimeout(timeout);clearTimeout(retry);clearTimeout(connectDelay);
      if (pausedAt) {
        pausedAt=0;
        // A resumed battle gets a separate host status after the snapshot.
        // Another commander may still be offline.
        if (!battle) connection("ready");
      }
    }
    if (upstream!==c) return;
    if (m.kind==="leave") return left();
    if (m.kind==="connection" && ["waiting","ready"].includes(m.state)) return connection(m.state);
    if (m.kind==="roster") {
      if (battle || !validRoster(m,map,teams,faction,side,hostSeat)) return fail(versionMessage());
      return onRoster?.(m);
    }
    if (m.kind==="start" || m.kind==="frame") {
      const start=m.kind==="start",state=start?m.state:m;
      if ((!start && !battle) || !validState(state,side,battle,start && m.round!==round) ||
          state.map!==map || state.teams!==teams || state.factions[side]!==faction || (start && (m.side!==side || m.host!==hostSeat ||
            !Number.isSafeInteger(m.round) || m.round<Math.max(1,round) || m.round>round+1))) return fail(versionMessage());
      try {consume(state,start?m.round:round);}
      catch {return fail(t("The match update could not be read. Please refresh both tabs.","Impossibile leggere i dati della partita. Ricaricate entrambe le schede."));}
    }
    if (m.ready) reportVotes(m.ready);
  }
  function message(c,raw) {
    if (closed || typeof raw!=="string" || raw.length>(host?2048:12288*count)) return;
    const now=Date.now();
    if (!c.since || now-c.since>1000) {c.since=now;c.count=0;}
    if (host && ++c.count>60) return;
    let m;
    try {m=JSON.parse(raw);} catch {return;}
    if (!m || typeof m.kind!=="string") return;
    c.lastReceive=now;
    if (host) hostMessage(c,m);else guestMessage(c,m);
  }

  function wire(conn) {
    if (!conn || closed) {conn?.close();return;}
    const c={
      send:data=>conn.send(data),
      close:()=>conn.close(),
      buffered:()=>conn.dataChannel?.bufferedAmount||0
    };
    pending.add(c);
    const timer=setTimeout(()=>{if(pending.delete(c)) c.close();},15000);
    conn.on("open",()=>{
      if (!host && !upstream) transmit(c,hello);
    });
    conn.on("data",raw=>message(c,raw));
    const lost=()=>{
      clearTimeout(timer);
      drop(c);
      if (!host && !upstream && pausedAt && !closed) {
        joining=false;
        clearTimeout(retry);retry=setTimeout(dial,1050);
      }
    };
    conn.on("close",lost);
    conn.on("error",lost);
  }

  // Two tabs in one browser can communicate without a server or WebRTC.
  // Only a tab holding this invite can address its private reply channel.
  function localChannel(id) {
    const bus=new BroadcastChannel("bg-data-v"+DUEL_VERSION+"-"+ticket+"-"+id);
    const c={send:x=>bus.postMessage(x),close:()=>bus.close(),buffered:()=>0};
    pending.add(c);
    bus.onmessage=e=>message(c,e.data);
    return c;
  }
  function dial() {
    if (closed || upstream || joining) return;
    if (localBus && !localGuest) {
      localGuest=localChannel(nonce);
      localBus.postMessage(hello);
      connectDelay=setTimeout(()=>{
        if (upstream || closed) return;
        localGuest.close();pending.delete(localGuest);
        signal();
      },300);
    } else if (!peer || peer.destroyed) signal();
    else if (peer.open) {
      joining=true;
      wire(peer.connect(roomId,{serialization:"raw",reliable:true}));
    }
  }
  async function signal() {
    if (closed) return;
    try {
      peer=new Peer(host?roomId:roleId(randomId()),options);
      peer.on("open",async()=>{
        if (closed) return;
        if (!host) return dial();
        if (published) return;
        published=true;
        clearTimeout(timeout);
        try {
          const invite=await makeInvite(ticket,side,map,teams);
          if (!closed) {onRoom?.(invite);lobby();}
        } catch {fail(t("Couldn’t draw the invitation. Try again.","Impossibile generare il codice QR. Riprova."));}
      });
      peer.on("connection",conn=>{
        if (host && conn.serialization==="raw" && pending.size<4) wire(conn);
        else conn.close();
      });
      peer.on("call",call=>call.close());
      peer.on("disconnected",()=>{
        if (closed) return;
        clearTimeout(signalRetry);
        signalRetry=setTimeout(()=>{
          if (!closed && peer.disconnected && !peer.destroyed) peer.reconnect();
        },1300);
      });
      peer.on("error",err=>{
        if (closed || upstream || room?.match) return;
        if (pausedAt) {
          joining=false;
          if (!host) { clearTimeout(retry);retry=setTimeout(dial,1200); }
          return;
        }
        if (err.type==="peer-unavailable") return fail(expired());
        if (host && published && err.type==="webrtc") return;
        fail(t("Couldn’t reach the pairing service. Check your connection and try again.",
          "Servizio di abbinamento irraggiungibile. Controlla la connessione e riprova."));
      });
    } catch {fail(rtcHelp());}
  }
  function watch() {
    if (closed) return;
    const now=Date.now();
    const timeout=()=>fail(t("The connection timed out. ","Tempo di connessione scaduto. ")+canPlay());
    if (host) {
      for(const p of room.players) {
        if (!p || p.side===side) continue;
        const c=p.socket;
        if (c) {
          if (now-c.lastReceive>10000) drop(c);
          else if (!room.match || room.waiting || room.match.complete) transmit(c,{kind:"ping"});
        } else if (now-p.away>20000) {
          if (room.match) return timeout();
          release(p.side);
        }
      }
    } else if (upstream) {
      if (now-upstream.lastReceive>10000) return drop(upstream);
      transmit(upstream,{kind:"ping"});
    } else if (pausedAt && now-pausedAt>20000) timeout();
  }
  queueMicrotask(()=>{
    if (closed) return;
    if (!validMap(map) || !validTeams(teams,map) || !validPreference(preference,teams) ||
        (host && !validSeat(side,map)) || !validFaction(faction)) return fail(versionMessage());
    if (host) room.players[side]={side,faction,socket:session};
    if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) {
      return fail(t("Open the hosted game over HTTPS to play a friend.","Apri il gioco online tramite HTTPS per sfidare un amico."));
    }
    if (typeof window.RTCPeerConnection!=="function") return fail(rtcHelp());
    window.addEventListener("pagehide",session.close);
    try {
      localBus=new BroadcastChannel("bg-invite-v"+DUEL_VERSION+"-"+ticket);
      if (host) localBus.onmessage=e=>{
        const m=e.data;
        if (typeof m?.nonce!=="string" || !/^[a-f0-9]{24}$/.test(m.nonce) || pending.size>=4 ||
            !validMap(m.map) || !validFaction(m.faction) || !Number.isInteger(m.version) || m.secret!==secret) return;
        const c=localChannel(m.nonce);
        message(c,JSON.stringify({kind:"join",version:m.version,secret,nonce:m.nonce,map:m.map,faction:m.faction,
          teams:typeof m.teams==="boolean"?m.teams:null,preference:validPreference(m.preference,true)?m.preference:null}));
      };
    } catch { /* Embedded browsers can disable same-origin tab messaging. */ }
    heartbeat=setInterval(watch,1200);
    if (host) loop=setInterval(simulate,1000/30);
    timeout=setTimeout(()=>fail(t("Couldn’t connect these devices. ","Impossibile collegare i dispositivi. ")+canPlay()),host?13500:18500);
    if (host) signal(); else dial();
  });
  return session;
}
