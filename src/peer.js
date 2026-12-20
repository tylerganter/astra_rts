// Bundled only into the static site. Loading a solo game or merely scanning
// an invite does not contact a third party. The lobby requests consent first.
import Peer from "peerjs";
import QRCode from "qrcode/lib/browser.js";
import {Battle, DRAW, ROSTER, MAX_SQUADS, UPGRADES} from "./battle.js";
import {CommanderView, DUEL_VERSION, frame, perform, applyFrame, startView, validRally, versionMessage} from "./network.js";
import {t} from "./i18n.js";

const options={secure:true,debug:0,config:{iceServers:[
  {urls:"stun:stun.cloudflare.com:3478"},
  {urls:"stun:stun.l.google.com:19302"}
]}};
const tick=1/30;
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,"0")).join("");
const roleId=id=>"bg-v"+DUEL_VERSION+"-"+id;
const canPlay=()=>t("Keep both tabs open and try the same Wi-Fi network.","Tenete aperte entrambe le schede e provate a usare la stessa rete Wi-Fi.");
const rtcHelp=()=>t(
  "WebRTC is unavailable. Your VPN or browser privacy settings may be blocking it. Check those settings or try another browser, then try again.",
  "WebRTC non è disponibile. La VPN o le impostazioni di privacy del browser potrebbero bloccarlo. Controlla le impostazioni o cambia browser, poi riprova.");
const expired=()=>t("This invite is no longer active. Refresh both games and ask your friend to open a new room.",
  "L’invito non è più valido. Ricaricate entrambi il gioco, poi chiedi al tuo amico di creare una nuova stanza.");

async function makeInvite(code,side) {
  const link=new URL(location.pathname,location.origin);
  link.hash="join="+code;
  const url=link.href;
  const svg=await QRCode.toString(url,{type:"svg",errorCorrectionLevel:"M",margin:4,width:320});
  const qr="data:image/svg+xml;base64,"+btoa(svg);
  return {url,qr,side,links:[{url,qr}]};
}

// The host runs one authoritative simulation. The host's own renderer also
// receives a projected view, so both players play by the same visibility rules.
export function createPeerRound(side,round=1) {
  const game=new Battle(0,1,true);
  const views=[new CommanderView(0),new CommanderView(1)];
  let steps=90, votes=[false,false];
  return {
    round,
    get complete() {return game.winner!==null},
    get countdown() {return Math.ceil(steps/30)},
    advance() {
      if (steps>0) {steps--;game.started=steps===0;}
      else game.step(tick);
    },
    order(player,action) {perform(game,player,action,views[player]);},
    vote(player) {
      if (game.winner!==null) votes[player]=true;
      return [...votes];
    },
    get ready() {return [...votes]},
    states() {
      const states=[frame(game,this.countdown,views[side]),frame(game,this.countdown,views[1-side])];
      game.events.length=0;
      return states;
    }
  };
}

const rank=n=>Number.isInteger(n) && n>=0 && n<=2;
const timer=n=>Number.isFinite(n) && n>=0;
function validProject(row) {
  return row===null || Array.isArray(row) && row.length===3
    && typeof row[0]==="string" && Object.prototype.hasOwnProperty.call(UPGRADES,row[0])
    && timer(row[1]) && row[1]>0 && timer(row[2]) && row[2]<=row[1];
}
export function validState(f) {
  return f?.kind==="frame" && f.version===DUEL_VERSION && Number.isFinite(f.time) && Number.isFinite(f.countdown)
    && (f.winner===null || f.winner===0 || f.winner===1 || f.winner===DRAW)
    && Array.isArray(f.keeps) && f.keeps.length===2
    && f.keeps.every(row=>row===null || Array.isArray(row) && row.length===3 && row.every(Number.isFinite))
    && Array.isArray(f.shrines) && f.shrines.length===2
    && f.shrines.every(row=>Array.isArray(row) && row.length===5 && [null,0,1].includes(row[0])
      && Number.isFinite(row[1]) && Math.abs(row[1])<=1 && typeof row[2]==="boolean"
      && timer(row[3]) && typeof row[4]==="boolean")
    && Array.isArray(f.units) && f.units.length<=MAX_SQUADS*2
    && f.units.every(row=>Array.isArray(row) && row.length===21 && typeof row[2]==="string"
      && Number.isFinite(row[17]) && row[17]>=0 && rank(row[18]) && rank(row[19]) && rank(row[20])
      && Object.prototype.hasOwnProperty.call(ROSTER,row[2]) && [0,1].includes(row[1]))
    && Array.isArray(f.upgrades) && f.upgrades.length===4 && f.upgrades.every(rank)
    && validProject(f.research)
    && (f.rally===null || Array.isArray(f.rally) && f.rally.length===2 && validRally(...f.rally))
    && Array.isArray(f.queue) && f.queue.length<=MAX_SQUADS
    && f.queue.every((row,i)=>Array.isArray(row) && row.length===3 && typeof row[0]==="string"
      && Object.prototype.hasOwnProperty.call(ROSTER,row[0]) && timer(row[1]) && row[1]<=ROSTER[row[0]].build
      && Number.isSafeInteger(row[2]) && row[2]>(i?f.queue[i-1][2]:0))
    && Array.isArray(f.events) && Array.isArray(f.shots)
    && f.shots.every(s=>Array.isArray(s) && (s[0]==="arrows"?s.length===9 && rank(s[8]):s.length===8));
}

export function connectPeer({code="",side=0,onRoom,onStart,onFrame,onLeave,onConnection,onRematch,onError}) {
  // The random public ID and the private ticket are independent. Neither the
  // ticket nor the reconnect nonce goes into a PeerJS signaling message.
  const host=!code, ticket=code||randomId()+randomId();
  const roomId=roleId(ticket.slice(0,24)), secret=ticket.slice(24), nonce=randomId();
  let peer,active,localBus,localGuest,battle,match,seat,closed=false,published=false;
  let lastReceive=0,lastSim=0,budget=0,round=0,joining=false,pausedAt=0;
  let retry,timeout,connectDelay,heartbeat,loop,signalRetry;
  const pending=new Set();
  const session={
    countdown:3,
    send(action) {
      if (closed || !active || !battle || battle.winner!==null || session.countdown>0) return false;
      if (host) match.order(side,action);
      else transmit(active,{kind:"order",action});
      return true;
    },
    rematch() {
      if (closed || !active || !battle || battle.winner===null) return false;
      if (host) vote(side);
      else transmit(active,{kind:"rematch"});
      return true;
    },
    close() {
      if (closed) return;
      if (active) transmit(active,{kind:"leave"});
      close();
    }
  };

  function close() {
    if (closed) return;
    closed=true;
    for (const timer of [retry,timeout,connectDelay,signalRetry]) clearTimeout(timer);
    clearInterval(heartbeat);clearInterval(loop);
    window.removeEventListener("pagehide",session.close);
    localBus?.close();
    for (const c of pending) c.close();
    // Let an explicit leave reach the far browser before closing the channel.
    setTimeout(()=>{active?.close();peer?.destroy()},100);
  }
  function fail(reason) {
    if (closed) return;
    close();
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
    const [mine,theirs]=match.states();
    if (start) transmit(active,{kind:"start",side:1-side,round:match.round,state:theirs,ready:match.ready});
    else if (active?.buffered()<65536 || match.complete) transmit(active,theirs);
    consume(mine,match.round);
  }
  function vote(player) {
    const ready=match.vote(player);
    if (ready.every(Boolean)) {
      match=createPeerRound(side,match.round+1);
      lastSim=performance.now();budget=0;
      sync(true);
    } else {
      transmit(active,{kind:"rematch",ready});
      onRematch?.(ready[side],ready[1-side]);
    }
  }
  function simulate() {
    if (!active || !match || match.complete) return;
    const now=performance.now();
    budget+=Math.min(1.1,(now-lastSim)/1000);
    lastSim=now;
    if (budget<tick) return;
    const before=match.countdown;
    while (budget>=tick && !match.complete) {match.advance();budget-=tick;}
    if (!before || before!==match.countdown) sync();
  }
  function connected(c) {
    active=c;
    joining=false;
    pending.delete(c);
    clearTimeout(timeout);clearTimeout(retry);clearTimeout(connectDelay);
    lastReceive=Date.now();
    if (pausedAt) {pausedAt=0;onConnection?.("ready");}
  }
  function drop(c) {
    if (closed || !c) return;
    pending.delete(c);
    if (active!==c) return;
    active=null;
    c.close();
    pausedAt=Date.now();
    onConnection?.(host?"waiting":"reconnecting");
    if (!host) retry=setTimeout(dial,750);
  }
  function message(c,raw) {
    if (closed || typeof raw!=="string" || raw.length>(host?2048:24576)) return;
    const now=Date.now();
    if (!c.since || now-c.since>1000) {c.since=now;c.count=0;}
    if (host && ++c.count>60) return;
    let m;
    try {m=JSON.parse(raw);} catch {return;}
    if (!m || typeof m.kind!=="string") return;
    if (host && m.kind==="join") {
      if (active===c || !pending.delete(c)) return;
      const valid=m.secret===secret && typeof m.nonce==="string" && /^[a-f0-9]{24}$/.test(m.nonce);
      if (!valid || (seat && seat!==m.nonce)) {
        transmit(c,{kind:valid?"busy":"expired"});
        return setTimeout(()=>c.close(),150);
      }
      // A reconnect can arrive before the old connection times out. Only
      // the original guest has the private nonce needed to replace it.
      const previous=active;
      seat=m.nonce;
      connected(c);
      previous?.close();
      if (!match) match=createPeerRound(side);
      lastSim=performance.now();budget=0;
      sync(true);
      return;
    }
    if (!host && !active && pending.has(c)) {
      if (m.kind==="busy") return fail(t("Two commanders are already playing here.","In questa stanza ci sono già due giocatori."));
      if (m.kind==="expired") return fail(expired());
      if (m.kind!=="start" || ![0,1].includes(m.side)) return;
      connected(c);
      side=m.side;
    }
    if (active!==c) return;
    lastReceive=Date.now();
    if (m.kind==="leave") return fail(t("Your friend left the duel.","Il tuo amico ha lasciato il duello."));
    if (host) {
      if (m.kind==="order") match.order(1-side,m.action);
      if (m.kind==="rematch" && match.complete) vote(1-side);
      return;
    }
    const state=m.kind==="frame"?m:m.kind==="start"?m.state:null;
    if (state) {
      if (!validState(state)) return fail(versionMessage());
      try {consume(state,m.kind==="start"?m.round:round);}
      catch {return fail(t("The match update could not be read. Please refresh both tabs.","Impossibile leggere i dati della partita. Ricaricate entrambe le schede."));}
    }
    if (Array.isArray(m.ready) && m.ready.some(Boolean)) onRematch?.(m.ready[side],m.ready[1-side]);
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
      if (!host && !active) transmit(c,{kind:"join",secret,nonce});
    });
    conn.on("data",raw=>message(c,raw));
    const lost=()=>{
      clearTimeout(timer);
      drop(c);
      if (!host && !active && pausedAt && !closed) {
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
    if (closed || active || joining) return;
    if (localBus && !localGuest && !pausedAt) {
      localGuest=localChannel(nonce);
      localBus.postMessage(nonce);
      connectDelay=setTimeout(()=>{
        if (active || closed) return;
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
          const invite=await makeInvite(ticket,side);
          if (!closed) onRoom?.(invite);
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
        if (closed || active) return;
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
    if (active) {
      if (Date.now()-lastReceive>10000) return drop(active);
      if (!host || match?.complete) transmit(active,{kind:"ping"});
    } else if (pausedAt && Date.now()-pausedAt>20000) fail(t("The connection timed out. ","Tempo di connessione scaduto. ")+canPlay());
  }
  queueMicrotask(()=>{
    if (closed) return;
    if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) {
      return fail(t("Open the hosted game over HTTPS to play a friend.","Apri il gioco online tramite HTTPS per sfidare un amico."));
    }
    if (typeof window.RTCPeerConnection!=="function") return fail(rtcHelp());
    window.addEventListener("pagehide",session.close);
    try {
      localBus=new BroadcastChannel("bg-invite-v"+DUEL_VERSION+"-"+ticket);
      if (host) localBus.onmessage=e=>{
        if (typeof e.data!=="string" || !/^[a-f0-9]{24}$/.test(e.data) || pending.size>=4) return;
        const c=localChannel(e.data);
        message(c,JSON.stringify({kind:"join",secret,nonce:e.data}));
      };
    } catch { /* Embedded browsers can disable same-origin tab messaging. */ }
    heartbeat=setInterval(watch,1200);
    if (host) loop=setInterval(simulate,1000/30);
    timeout=setTimeout(()=>fail(t("Couldn’t connect these devices. ","Impossibile collegare i dispositivi. ")+canPlay()),host?13500:18500);
    if (host) signal(); else dial();
  });
  return session;
}
