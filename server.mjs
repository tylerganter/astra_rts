// Private same-network games. Only the built game, a feature probe, and
// same-origin room sockets are served. No assets or signaling come from a CDN.
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import QRCode from "qrcode";
import { HostRoom } from "./src/room.js";
import { DUEL_VERSION, perform, versionError, invitationParams, validMap, validFaction, validSeat,
  validTeams, validPreference, fitsPreference, modeError, seatError } from "./src/network.js";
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
async function invitations(server,code,map,teams) {
  return Promise.all(localAddresses(server).slice(0,5).map(async ip=>{
    const url=addressURL(ip,server.address().port)+"/?"+invitationParams(code,map,teams);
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
    const {match,players}=room;
    const frames=match.frames(i=>start || match.complete || players[i].socket?.bufferedAmount<65536);
    for (const [side,state] of frames.entries()) if (state) {
      send(players[side].socket,start?{kind:"start",round:match.round,state}:state);
    }
  }
  function lobby(room,fill=false) {
    if (room.start(fill)) return sync(room,true);
    if (room.multi && !room.match) for (const p of room.players) {
      if (p?.socket) send(p.socket,room.roster(p.side));
    }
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
  function leave(player,reason) {
    const {room,side}=player;
    if (room.match || side===room.host || !room.multi) {
      return dispose(room,room.multi?"A player left the match.":reason);
    }
    // A guest can cancel before the battle. Keep the same QR code valid
    // for the rest of the party and free this particular seat.
    clearTimeout(player.timer);
    const socket=player.socket;
    player.socket=null;
    room.players[side]=null;
    socket?.close();
    lobby(room);
  }
  function fail(ws,message) {
    send(ws,{kind:"error",message});
    ws.close();
  }
  async function handshake(ws,msg) {
    if (msg.version!==DUEL_VERSION) return fail(ws,versionError);
    const {teams=false,preference="any"}=msg;
    if (msg.kind==="host") {
      if (!validMap(msg.map) || !validSeat(msg.side,msg.map) || !validFaction(msg.faction) ||
          !validTeams(teams,msg.map) || !validPreference(preference,teams)) return fail(ws,"Could not open this room.");
      if (rooms.size>=32) return fail(ws,"This server is full. Please try again later.");
      const code=codeFor(rooms);
      const room=new HostRoom(msg.side,msg.map,countdown,teams);
      room.code=code;
      rooms.set(code,room);
      const player=attach(ws,room,msg.side);
      player.faction=msg.faction;
      try {
        const links=await invitations(server,code,room.map,teams);
        send(ws,{kind:"room",code,side:player.side,host:room.host,teams,token:player.token,links});
        lobby(room);
      } catch { dispose(room,"The invitation could not be generated."); }
      return;
    }
    const room=rooms.get(msg.code);
    if (!room) return fail(ws,"This invite has expired. Ask your friend for a new code.");
    if ((msg.kind!=="resume" || msg.teams!==undefined) && teams!==room.teams) return fail(ws,modeError);
    if (!validPreference(preference,room.teams)) return fail(ws,"Could not open this room.");
    if (msg.kind==="join") {
      if (room.openSeat<0) return fail(ws,room.multi?"This room is full.":"Two commanders are already playing in this room.");
      if (msg.map!==room.map || !validFaction(msg.faction)) return fail(ws,"Could not open this room.");
      const seat=room.seatFor(preference);
      if (seat<0) return fail(ws,seatError(preference));
      const player=attach(ws,room,seat);
      player.faction=msg.faction;
      send(ws,{kind:"joined",side:player.side,host:room.host,teams,code:room.code,token:player.token});
      lobby(room);
      if (room.waiting) send(ws,{kind:"connection",state:"waiting"});
      return;
    }
    if (msg.kind==="resume") {
      const player=room.players.find(p=>p && p.token===msg.token);
      if (!player) return fail(ws,"Your place in the room expired.");
      if (player.side!==room.host && !fitsPreference(player.side,room.host,preference)) return fail(ws,modeError);
      attach(ws,room,player.side);
      const state=room.waiting?"waiting":"ready";
      broadcast(room,{kind:"connection",state});
      if (room.match) {
        // Nothing advanced while a player was away. Sync any last frame that
        // might have been lost in transit, including the end-of-battle state.
        sync(room,true);
        if (room.match.complete) send(ws,{kind:"rematch",ready:room.match.ready});
      } else lobby(room);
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
      if (msg.kind==="leave") return leave(ws.player,"Your friend left the room.");
      if (msg.kind==="startBots" && side===room.host && !room.match) return lobby(room,true);
      if (!room.match || room.waiting) return;
      if (msg.kind==="action") room.match.order(side,msg.action);
      if (msg.kind==="rematch" && room.match.complete) {
        if (room.vote(side)) sync(room,true);
        else broadcast(room,{kind:"rematch",ready:room.match.ready});
      }
    });
    ws.on("close",()=>{
      clearTimeout(handshakeTimer);
      const p=ws.player;
      if (!p || p.socket!==ws || !rooms.has(p.room.code)) return;
      p.socket=null;
      if (p.room.multi && !p.room.match) lobby(p.room);
      else broadcast(p.room,{kind:"connection",state:"waiting"});
      p.timer=setTimeout(()=>leave(p,"Your friend disconnected."),reconnectMs);
    });
  });
  const tick=setInterval(()=>{
    for (const room of rooms.values()) {
      if (!room.match || room.match.complete || room.waiting) continue;
      if (room.match.advance()) sync(room);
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
