// Private same-network games. Only the built game, a feature probe, and
// same-origin room sockets are served. No assets or signaling come from a CDN.
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import QRCode from "qrcode";
import { Battle } from "./src/battle.js";
import { CommanderView, DUEL_VERSION, frame, perform, versionError, invitationParams, validMap, validFaction, validSeat, nextLayout } from "./src/network.js";
export {perform};

const letters="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const dt=1/30;
const send=(ws,data)=>{
  if (ws?.readyState===WebSocket.OPEN) ws.send(typeof data==="string"?data:JSON.stringify(data));
};
function codeFor(rooms) {
  let code;
  do {
    code=Array.from(randomBytes(8),i=>letters[i&31]).join("");
  } while (rooms.has(code));
  return code;
}

function localAddresses(server) {
  const bound=server.address().address;
  if (bound!=="0.0.0.0" && bound!=="::") return [bound];
  // Prefer physical Wi-Fi and Ethernet over a VPN, bridge or overlay.
  const addresses=[];
  for (const [name,entries] of Object.entries(networkInterfaces())) {
    for (const {family,internal,address} of entries) {
      if (internal || family!=="IPv4") continue;
      if (/^(utun|tun|tap|docker|tailscale|veth|virbr|vbox|vmnet|wg|br-)/i.test(name)) continue;
      const priority=/^(en|wl|eth|wi-?fi)/i.test(name)?0:1;
      addresses.push({address,priority});
    }
  }
  const sorted=[...new Set(addresses.sort((a,b)=>a.priority-b.priority).map(x=>x.address))];
  return sorted.length?sorted:["127.0.0.1"];
}
const addressURL=(ip,port)=>"http://"+(ip.includes(":")?"["+ip+"]":ip)+(port===80?"":":"+port);
async function invitations(server,code,map) {
  return Promise.all(localAddresses(server).slice(0,5).map(async ip=>{
    const url=addressURL(ip,server.address().port)+"/?"+invitationParams(code,map);
    const svg=await QRCode.toString(url,{type:"svg",errorCorrectionLevel:"M",margin:4,width:320});
    return {url,qr:"data:image/svg+xml;base64,"+Buffer.from(svg).toString("base64")};
  }));
}

export function createGameServer({tickMs=1000*dt,countdown=3,reconnectMs=20000}={}) {
  const server=createServer(async (req,res)=>{
    const path=req.url.split("?")[0];
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("X-Content-Type-Options","nosniff");
    if (req.method!=="GET" && req.method!=="HEAD") return res.writeHead(405).end();
    if (path==="/lan") return res.writeHead(200,{"Content-Type":"application/json"}).end('{"dawnford":1}');
    if (path!=="/" && path!=="/index.html") return res.writeHead(404).end();
    try {
      const bytes=await readFile(new URL("./index.html",import.meta.url));
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(bytes);
    } catch { res.writeHead(503).end("Build Bloom vs. Gloam with npm run build first."); }
  });
  const sockets=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false});
  const rooms=new Map();
  server.on("upgrade",(req,socket,head)=>{
    const address=req.socket.localAddress?.replace(/^::ffff:/,"");
    if (!address || !server.listening) return socket.destroy();
    const port=server.address().port;
    const allowed=[addressURL(address,port)];
    if (address==="127.0.0.1" || address==="::1") allowed.push(addressURL("localhost",port));
    const expected="http://"+req.headers.host;
    if (req.url!=="/match" || req.headers.origin!==expected || !allowed.includes(expected)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit("connection",ws));
  });
  function broadcast(room,data) {
    for (const player of room.players) send(player?.socket,data);
  }
  // No broadcast of simulation state. Each seat has its own fog of war,
  // unit identifiers, treasury, and upgrades, even on a reconnect or rematch.
  function sync(room,start=false) {
    const game=room.game;
    for (const p of room.players) {
      if (!p.socket || (!start && p.socket.bufferedAmount>=65536 && game.winner===null)) continue;
      const state=frame(game,Math.ceil(room.ticks*dt),p.view);
      send(p.socket,start?{kind:"start",round:room.round,state}:state);
    }
    game.events.length=0;
  }
  function dispose(room,message) {
    if (!rooms.delete(room.code)) return;
    for (const p of room.players) if (p) {
      clearTimeout(p.timer);
      send(p.socket,{kind:"leave",message});
      p.socket?.close();
    }
  }
  function attach(ws,room,side) {
    const p=room.players[side]??={side,room,token:randomUUID()};
    const old=p.socket;
    p.socket=ws;
    ws.player=p;
    clearTimeout(p.timer);
    old?.terminate();
    return p;
  }
  function newRound(room) {
    room.round++;
    const layout=nextLayout(room.map,room.game?.layout);
    room.game=new Battle(0,1,true,{map:room.map,layout,factions:room.players.map(p=>p.faction)});
    room.ticks=Math.round(countdown/dt);
    room.ready=[false,false];
    room.game.started=room.ticks===0;
    for (const p of room.players) p.view=new CommanderView(p.side);
    sync(room,true);
  }
  function fail(ws,message) {
    send(ws,{kind:"error",message});
    ws.close();
  }
  async function handshake(ws,msg) {
    if (msg.version!==DUEL_VERSION) return fail(ws,versionError);
    if (msg.kind==="host") {
      if (!validSeat(msg.side) || !validMap(msg.map) || !validFaction(msg.faction)) return fail(ws,"Could not open this room.");
      if (rooms.size>=32) return fail(ws,"This server is full. Please try again later.");
      const code=codeFor(rooms);
      const room={code,map:msg.map,round:0,players:[null,null]};
      rooms.set(code,room);
      const player=attach(ws,room,msg.side);
      player.faction=msg.faction;
      try {
        const links=await invitations(server,code,room.map);
        send(ws,{kind:"room",code,side:player.side,token:player.token,links});
      } catch { dispose(room,"The invitation could not be generated."); }
      return;
    }
    const room=rooms.get(msg.code);
    if (!room) return fail(ws,"This invite has expired. Ask your friend for a new code.");
    if (msg.kind==="join") {
      if (room.game) return fail(ws,"Two commanders are already playing in this room.");
      if (msg.map!==room.map || !validFaction(msg.faction)) return fail(ws,"Could not open this room.");
      const player=attach(ws,room,room.players[0]?1:0);
      player.faction=msg.faction;
      send(ws,{kind:"joined",side:player.side,code:room.code,token:player.token});
      newRound(room);
      if (room.players.some(p=>!p.socket)) send(ws,{kind:"connection",state:"waiting"});
      return;
    }
    if (msg.kind==="resume") {
      const player=room.players.find(p=>p && p.token===msg.token);
      if (!player) return fail(ws,"Your place in the room expired.");
      attach(ws,room,player.side);
      const state=room.players.some(p=>p && !p.socket)?"waiting":"ready";
      broadcast(room,{kind:"connection",state});
      if (room.game) {
        // Nothing advanced while a player was away. Sync any last frame that
        // might have been lost in transit, including the end-of-battle state.
        sync(room,true);
        if (room.game.winner!==null) send(ws,{kind:"rematch",ready:room.ready});
      }
      return;
    }
    fail(ws,"Could not open this room.");
  }
  sockets.on("connection",ws=>{
    ws.alive=true;
    ws.on("pong",()=>ws.alive=true);
    ws.on("error",()=>ws.terminate());
    const handshakeTimer=setTimeout(()=>ws.close(),8000);
    let windowStart=Date.now(),messages=0;
    ws.on("message",(raw,binary)=>{
      if (binary || ws.readyState!==WebSocket.OPEN) return;
      if (Date.now()-windowStart>1000) { windowStart=Date.now(); messages=0; }
      if (++messages>60) return;
      let msg;
      try { msg=JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg.kind!=="string") return;
      if (!ws.player) {
        clearTimeout(handshakeTimer);
        handshake(ws,msg).catch(()=>fail(ws,"Unable to open this room."));
        return;
      }
      const {room,side,socket}=ws.player;
      if (socket!==ws || !rooms.has(room.code)) return;
      if (msg.kind==="leave") return dispose(room,"Your friend left the room.");
      if (!room.game || room.players.some(p=>!p?.socket)) return;
      if (msg.kind==="action") perform(room.game,side,msg.action,ws.player.view);
      if (msg.kind==="rematch" && room.game.winner!==null) {
        room.ready[side]=true;
        if (room.ready.every(Boolean)) newRound(room);
        else broadcast(room,{kind:"rematch",ready:room.ready});
      }
    });
    ws.on("close",()=>{
      clearTimeout(handshakeTimer);
      const p=ws.player;
      if (!p || p.socket!==ws || !rooms.has(p.room.code)) return;
      p.socket=null;
      broadcast(p.room,{kind:"connection",state:"waiting"});
      p.timer=setTimeout(()=>dispose(p.room,"Your friend disconnected."),reconnectMs);
    });
  });
  const tick=setInterval(()=>{
    for (const room of rooms.values()) {
      const game=room.game;
      if (!game || game.winner!==null || room.players.some(p=>!p?.socket)) continue;
      if (room.ticks>0) {
        room.ticks--;
        if (!room.ticks) game.started=true;
        if (room.ticks%30!==0) continue;
      } else game.step(dt);
      sync(room);
    }
  },tickMs);
  const heartbeat=setInterval(()=>{
    for (const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive=false;
      ws.ping();
    }
  },5000);
  tick.unref();heartbeat.unref();
  server.on("close",()=>{
    clearInterval(tick);clearInterval(heartbeat);
    for (const room of rooms.values()) dispose(room,"The game server stopped.");
    sockets.close();
  });
  return server;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  await import("./build.mjs");
  const host=process.env.HOST||"0.0.0.0",port=Number(process.env.PORT||8080);
  const server=createGameServer();
  server.listen(port,host,()=>{
    const addresses=localAddresses(server);
    if (host==="0.0.0.0" || host==="::") addresses.unshift("127.0.0.1");
    console.log("Bloom vs. Gloam is serving the game on these addresses");
    for (const ip of new Set(addresses)) console.log("  "+addressURL(ip,server.address().port));
    console.log("Use Play a friend in the game to show a QR invite. Press Ctrl+C to stop.");
  });
}
