// Runs a real client pair, countdown, transient disconnect, battle, rematch,
// and explicit exit against the actual WebSocket server on an ephemeral port.
// Set LAN_TEST=1 to also exercise the QR invitation's network interface.
import {MAPS} from "../src/maps.js";
import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { WebSocket } from "ws";
import { createGameServer } from "../server.mjs";
import { connectMatch, DUEL_VERSION, probeServer, joinCode } from "../src/network.js";
import { ROSTER, TOWER, UPGRADES, BUFF, KEEP_HP, POWER_TIERS } from "../src/battle.js";

async function until(condition,label,max=4000) {
  const end=Date.now()+max;
  while (!condition()) {
    assert.ok(Date.now()<end,"timed out waiting for "+label);
    await wait(5);
  }
}
test("two clients can use a QR invite, reconnect, finish, rematch and leave",async t=>{
  const tickMs=2;
  const projectTimeout=(type,rank)=>4000+UPGRADES[type].times[rank-1]*30*tickMs;
  const server=createGameServer({tickMs});
  server.listen(0,process.env.LAN_TEST?"0.0.0.0":"127.0.0.1");
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port;
  const clients=[],sockets=[],errors=[];
  const OriginalWebSocket=globalThis.WebSocket;
  t.after(()=>{
    for (const p of clients) p.session.close();
    for (const ws of sockets) ws.terminate();
    server.close();
    globalThis.WebSocket=OriginalWebSocket;
    delete globalThis.location;
  });
  globalThis.location=new URL(base);
  globalThis.WebSocket=class extends WebSocket {
    constructor(url) {
      super(url,{origin:location.origin});
      sockets.push(this);
    }
  };
  // Simulate WebSocket setup from an unrelated origin.
  const stranger=new WebSocket(base.replace("http:","ws:")+"/match",{origin:"https://example.invalid"});
  const [error]=await once(stranger,"error");
  assert.match(error.message,/403/);
  assert.equal(await probeServer(),true);
  assert.equal((await fetch(base+"/src/battle.js")).status,404);
  assert.equal((await fetch(base+"/package.json")).status,404);
  const client=(options={})=>{
    const p={starts:0,status:[],error:null,leave:null,sawScout:false};
    p.session=connectMatch({
      ...options,
      onRoom:invite=>p.invite=invite,
      onStart:(battle,session)=>{
        assert.equal(battle.gold[battle.player],0);
        p.b=battle;p.starts++;assert.equal(p.session,session);
      },
      onFrame:b=>{p.sawScout ||= b.zones.some(z=>z.name==="scout");},
      onLeave:message=>p.leave=message,
      onRematch:(me,them)=>p.vote=[me,them],
      onConnection:state=>p.status.push(state),
      onError:message=>{p.error=message;errors.push(message);}
    });
    clients.push(p);
    return p;
  };
  const bad=client({code:"NOTAROOM"});
  await until(()=>bad.error,"invalid invite rejection");
  const host=client({side:1});
  await until(()=>host.invite,"room code");
  const {code,url,qr}=host.invite;
  assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
  assert.match(qr,/^data:image\/svg\+xml;base64,/);
  assert.match(Buffer.from(qr.split(",")[1],"base64").toString(),/<svg/);
  globalThis.location=new URL(url);
  assert.equal(joinCode(),code);
  assert.equal(location.searchParams.get("map"),"0");
  assert.equal(location.searchParams.get("v"),String(DUEL_VERSION));
  assert.equal(await probeServer(),true);
  const invitation=await fetch(url);
  assert.equal(invitation.status,200);
  assert.match(await invitation.text(),/<canvas id="world"/);
  const guest=client({code:joinCode()});
  await until(()=>host.b && guest.b,"two active players");
  assert.equal(host.b.player,1);
  assert.equal(guest.b.player,0);
  assert.equal(guest.session.send({kind:"recruit",type:"bow"}),false);
  assert.equal(guest.session.send({kind:"rally",point:{x:0,z:0}}),false);
  const third=client({code});
  await until(()=>third.error,"third player rejected");
  await until(()=>host.b.started && guest.b.started,"countdown");
  const oldGuest=guest.b;
  for (const p of [host,guest]) {
    const b=p.b;
    assert.deepEqual(b.army(b.player).map(u=>u.type),["sword"]);
    assert.equal(b.army(b.enemy).length,0,"both opening squads start out of enemy sight");
    assert.deepEqual(b.queues,[[],[]]);
    assert.deepEqual(b.rallies,[null,null]);
    assert.ok(b.units.every(u=>b.visible(b.player,u)));
    assert.equal(b.gold[b.enemy],null);
    assert.deepEqual(b.towers.map(s=>s.side),[null,null,null,null,null,null]);
    assert.equal(b.mapId,0);
    assert.deepEqual(b.factions,[0,1]);
    assert.deepEqual(b.powers,[[],[]]);
    assert.deepEqual(b.points,[0,0]);
  }
  const initialLayout=host.b.layout;
  assert.ok([0,1].includes(initialLayout));
  assert.equal(guest.b.layout,initialLayout);
  const selected=guest.b.army(0)[0];
  const flag={x:-10.25,z:4.5};
  guest.session.send({kind:"rally",point:flag});
  await until(()=>guest.b.gold[0]>=ROSTER.horse.cost,"first cavalry savings");
  guest.session.send({kind:"recruit",type:"horse"});
  await until(()=>guest.b.queues[0].length===1 && guest.b.rallies[0],"private rally and training");
  assert.deepEqual(guest.b.rallies,[flag,null]);
  assert.deepEqual(host.b.rallies,[null,null]);
  assert.deepEqual(host.b.queues,[[],[]]);
  const id=guest.b.queues[0][0].id,paid=guest.b.gold[0];
  for (const cancel of [{index:1,id},{index:0,id:id+1},{index:0,id,side:1},{index:0,id:1e40}]) {
    guest.session.send({kind:"cancel",...cancel});
  }
  guest.session.send({kind:"rally",point:{x:-999,z:0}});
  guest.session.send({kind:"rally",point:null,side:1});
  guest.session.send({kind:"order",ids:[selected.id],hold:true});
  await until(()=>selected.hold,"following order received");
  assert.equal(guest.b.queues[0][0].id,id);
  assert.deepEqual(guest.b.rallies,[flag,null]);
  guest.session.send({kind:"cancel",index:0,id});
  guest.session.send({kind:"recruit",type:"horse"});
  guest.session.send({kind:"cancel",index:0,id});
  await until(()=>guest.b.queues[0][0]?.id>id,"replacement recruit with a new private ID");
  guest.session.send({kind:"cancel",index:0,id:guest.b.queues[0][0].id});
  await until(()=>!guest.b.queues[0].length && guest.b.time===host.b.time,"refunded replacement at a shared tick");
  assert.ok(guest.b.gold[0]>=paid+ROSTER.horse.cost);
  assert.equal(guest.b.gold[0],host.b.gold[1],"the full cost is refunded once");
  const castleCost=UPGRADES.castle.costs[0],arrowCost=UPGRADES.arrow.costs[0];
  await until(()=>host.b.gold[1]>=castleCost,"host specialist funding",10000);
  host.session.send({kind:"upgrade",type:"castle"});
  host.session.send({kind:"recruit",type:"spore"});
  await until(()=>host.b.upgrades[1].castle===1,"host specialist unlock",projectTimeout("castle",1));
  assert.deepEqual(host.b.queues[1],[],"no early specialist");
  assert.ok(!host.b.recruited[1]);
  await until(()=>host.b.gold[1]>=ROSTER.spore.cost+arrowCost && guest.b.gold[0]>=castleCost,"early savings",10000);
  // Only legal recruits and upgrades for each commander reach the simulation.
  assert.equal(guest.session.send({kind:"recruit",type:"spore"}),true);
  guest.session.send({kind:"upgrade",type:"castle"});
  guest.session.send({kind:"recruit",type:"dragon"});
  host.session.send({kind:"recruit",type:"sage"});
  host.session.send({kind:"recruit",type:"spore"});
  host.session.send({kind:"upgrade",type:"arrow"});
  host.session.send({kind:"learn",name:"mirage",points:9000});
  host.session.send({kind:"cast",name:"mirage",point:{x:21,z:0}});
  await until(()=>host.b.queues[1].length && guest.b.research[0],"reserve research and queue");
  assert.deepEqual(host.b.powers,[[],[]],"a client cannot award itself combat points");
  assert.equal(host.b.cooldowns.mirage,0);
  assert.deepEqual(host.b.queues.map(q=>q.map(item=>item.type)),[[],["spore"]]);
  assert.deepEqual(guest.b.queues,[[],[]],"flying beasts remain locked until the castle project finishes");
  assert.deepEqual(host.b.research.map(p=>p?.type??null),[null,"arrow"]);
  assert.deepEqual(guest.b.research.map(p=>p?.type??null),["castle",null]);
  for (const p of [host,guest]) {
    assert.equal(p.b.army(p.b.player).length,1);
    assert.equal(p.b.recruited[p.b.player],0);
    assert.ok(p.b.research[p.b.player].remaining>0);
    assert.ok(!p.b.events.some(e=>e.kind==="spawn"));
  }
  assert.equal(guest.b.events.some(e=>e.kind==="power"),false);
  assert.equal(host.b.events.some(e=>e.kind==="upgrade" && e.side===0),false);
  assert.equal(guest.b.events.some(e=>e.kind==="upgrade" && e.side===1),false);
  assert.equal(host.b.upgrades[0].castle,0);
  assert.equal(guest.b.upgrades[0].castle,0);
  assert.equal(host.b.upgrades[1].arrow,0);
  assert.equal(guest.b.upgrades[1].arrow,0);
  assert.equal(host.b.keeps[0].max,KEEP_HP,"opponent castle level stays private behind fog");
  assert.equal(guest.b.keeps[0].max,KEEP_HP);
  assert.equal(guest.b.cooldowns.heal,0);
  assert.equal(guest.b.units[0],selected);
  sockets[2].terminate();
  await until(()=>host.status.includes("waiting") && guest.status.includes("reconnecting"),"loss of guest");
  assert.equal(host.session.send({kind:"recruit",type:"sword"}),false);
  assert.equal(guest.session.send({kind:"recruit",type:"sword"}),false);
  const frozen=host.b.time;
  const remaining=host.b.queues[1][0].remaining;
  const project=host.b.research[1].remaining;
  await wait(100);
  assert.equal(host.b.time,frozen);
  assert.equal(host.b.queues[1][0].remaining,remaining);
  assert.equal(host.b.research[1].remaining,project);
  await until(()=>host.status.includes("ready") && guest.status.includes("ready"),"reconnect");
  assert.equal(guest.b.layout,initialLayout);
  assert.equal(guest.b,oldGuest);
  assert.deepEqual(guest.b.rallies,[flag,null]);
  assert.deepEqual(host.b.rallies,[null,null]);
  assert.equal(guest.b.army(0)[0],selected);
  assert.equal(guest.b.research[0].type,"castle");
  assert.equal(host.b.research[1].type,"arrow");
  await until(()=>guest.b.upgrades[0].castle===1 && host.b.upgrades[1].arrow===1,"pending projects finish",projectTimeout("castle",1));
  assert.equal(guest.b.keeps[0].max,KEEP_HP+BUFF.castle);
  assert.equal(host.b.keeps[0].max,KEEP_HP);
  assert.ok(host.b.events.some(e=>e.kind==="upgrade" && e.side===1));
  assert.ok(guest.b.events.some(e=>e.kind==="upgrade" && e.side===0));
  assert.deepEqual(host.b.research,[null,null]);
  assert.deepEqual(guest.b.research,[null,null]);
  await until(()=>guest.b.gold[0]>=UPGRADES.castle.costs[1],"lookout savings",15000);
  guest.session.send({kind:"upgrade",type:"castle"});
  guest.session.send({kind:"recruit",type:"dragon"});
  await until(()=>guest.b.upgrades[0].castle===2,"lookout completion",projectTimeout("castle",2));
  assert.equal(guest.b.keeps[0].max,KEEP_HP+2*BUFF.castle);
  assert.equal(guest.b.queues[0].length,0);
  await until(()=>guest.b.gold[0]>=ROSTER.dragon.cost,"dragon savings",10000);
  guest.session.send({kind:"recruit",type:"dragon"});
  await until(()=>guest.b.queues[0][0]?.type==="dragon","dragon training");
  await until(()=>host.b.army(1).length===2 && guest.b.army(0).length===2,"both recruits leave training");
  assert.equal(host.b.army(1).at(-1).type,"spore");
  assert.equal(guest.b.army(0).at(-1).type,"dragon");
  assert.deepEqual(guest.b.army(0).at(-1).order,flag);
  guest.session.send({kind:"rally",point:null});
  await until(()=>guest.b.rallies[0]===null,"rally cleared");
  assert.deepEqual(host.b.queues,[[],[]]);
  assert.deepEqual(guest.b.queues,[[],[]]);
  assert.equal(guest.b.army(1).some(u=>u.type==="spore"),false);
  assert.equal(host.b.army(0).some(u=>u.type==="dragon"),false);
  assert.equal(host.starts,1);
  assert.equal(guest.starts,1);
  // Send the defenders into open ground so both armies can earn points
  // from squad combat before the attackers reach the castle.
  host.session.send({kind:"recruit",type:"spore"});
  await until(()=>host.b.army(1).length===3,"second spore squad");
  host.session.send({kind:"order",ids:host.b.army(1).map(u=>u.id),point:{x:0,z:0}});
  let next=0,learned=false;
  await until(()=>{
    const b=guest.b,send=guest.session.send;
    if (!learned && b.points[0]>=POWER_TIERS[0]) {
      send({kind:"learn",name:"scout"});
      send({kind:"cast",name:"scout",point:{x:21,z:0}});
      learned=true;
    }
    if (b.time>=next) {
      next=b.time+4;
      for(const type of ["sword","bow","horse","pike"]) send({kind:"recruit",type});
      send({kind:"order",ids:b.army(0).map(u=>u.id),target:b.army(1)[0]?.id??-2});
    }
    return host.b.winner!==null && guest.b.winner!==null;
  },"siege",15000);
  assert.equal(guest.b.winner,0);
  assert.equal(host.b.winner,0);
  assert.equal(guest.b.keeps[1].hp,0);
  assert.equal(guest.b.time,host.b.time);
  assert.equal(guest.b.gold[1],null);
  assert.equal(host.b.gold[0],null);
  assert.ok(guest.b.kills[0]>0);
  assert.deepEqual(guest.b.powers,[["scout"],[]],"scout learned at "+guest.b.points[0]+" combat points");
  assert.ok(guest.sawScout);
  assert.ok(!host.sawScout);
  assert.deepEqual(host.b.powers,[[],[]]);
  assert.equal(host.b.points[0],0);
  assert.equal(host.b.recruited[1],2,"no bot");
  assert.equal(host.session.rematch(),true);
  await until(()=>host.vote && guest.vote,"first rematch vote");
  assert.deepEqual(host.vote,[true,false]);
  assert.deepEqual(guest.vote,[false,true]);
  assert.equal(guest.session.rematch(),true);
  await until(()=>host.starts===2 && guest.starts===2,"new round");
  assert.equal(host.b.layout,1-initialLayout);
  assert.equal(guest.b.layout,host.b.layout);
  assert.notEqual(guest.b,oldGuest);
  assert.equal(host.b.winner,null);
  await until(()=>host.b.started && guest.b.started,"rematch countdown");
  assert.equal(guest.b.upgrades[0].castle,0);
  assert.equal(host.b.upgrades[1].arrow,0);
  assert.deepEqual(guest.b.queues,[[],[]]);
  assert.deepEqual(guest.b.points,[0,0]);
  assert.deepEqual(guest.b.powers,[[],[]]);
  assert.equal(guest.b.cooldowns.scout,0);
  assert.equal(guest.b.army(0).length,1);
  assert.equal(guest.b.army(1).length,0);
  assert.equal(host.b.army(0).length,0);
  assert.deepEqual(guest.b.rallies,[null,null]);
  const site=guest.b.towers[0],unit=guest.b.army(0)[0];
  guest.session.send({kind:"order",ids:[unit.id],point:{x:site.x,z:site.z}});
  await until(()=>site.side===0 && host.b.towers[0].side===0,"both sides see capture");
  await until(()=>guest.b.gold[0]>=TOWER.cost,"tower savings");
  guest.session.send({kind:"tower",index:0});
  await until(()=>site.remaining>0 && host.b.towers[0].remaining>0,"tower building");
  guest.session.send({kind:"order",ids:[unit.id],point:{x:-14,z:0}});
  await until(()=>site.built && host.b.towers[0].built,"tower built");
  for (const p of [host,guest]) {
    assert.ok(p.b.events.some(e=>e.kind==="build" && e.side===0));
    assert.ok(p.b.events.some(e=>e.kind==="built" && e.side===0));
  }
  await until(()=>host.b.gold[1]>=castleCost && guest.b.gold[0]>=castleCost,"rematch castle funding",10000);
  for(const p of [host,guest]) p.session.send({kind:"upgrade",type:"castle"});
  await until(()=>host.b.upgrades[1].castle===1 && guest.b.upgrades[0].castle===1,"rematch arrow towers");
  await until(()=>host.b.gold[1]>=UPGRADES.castle.costs[1] && guest.b.gold[0]>=ROSTER.sage.cost+ROSTER.bow.cost+arrowCost,"rematch savings",10000);
  host.session.send({kind:"upgrade",type:"castle"});
  guest.session.send({kind:"recruit",type:"sage"});
  guest.session.send({kind:"recruit",type:"bow"});
  guest.session.send({kind:"upgrade",type:"arrow"});
  await until(()=>guest.b.queues[0].length===2,"two-unit queue");
  assert.deepEqual(guest.b.queues[0].map(x=>x.type),["sage","bow"]);
  await until(()=>host.b.upgrades[1].castle===2 && host.b.gold[1]>=ROSTER.moth.cost,"moth unlock and savings",10000);
  host.session.send({kind:"recruit",type:"moth"});
  await until(()=>host.b.army(1).at(-1).type==="moth" && guest.b.army(0).at(-1).type==="bow","rematch creatures");
  assert.deepEqual(guest.b.army(0).map(u=>u.type),["sword","sage","bow"]);
  const moth=host.b.army(1).at(-1);
  host.session.send({kind:"order",ids:[moth.id],point:{x:0,z:6}});
  await until(()=>guest.b.army(1).some(u=>u.type==="moth"),"scout crossing into the other commander's vision");
  const scout=guest.b.army(1).find(u=>u.type==="moth");
  assert.equal(scout.order,null,"visible opponent orders are still private");
  assert.equal(scout.target,null);
  const archer=guest.b.army(0).find(u=>u.type==="bow");
  assert.equal(archer.arrow,1);
  assert.equal(host.b.upgrades[0].arrow,0);
  guest.session.send({kind:"order",ids:[archer.id],target:scout.id});
  await until(()=>archer.order?.target===scout,"command with perspective-specific IDs");
  host.session.close();
  await until(()=>guest.leave,"host exit");
  assert.equal(errors.length,2,"only invalid code and third player saw an error");
});

async function rawClients(t,options) {
  const server=createGameServer(options);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+server.address().port;
  const sockets=[];
  t.after(()=>{
    for (const socket of sockets) socket.terminate();
    server.close();
  });
  return async function enter(hello) {
    const socket=new WebSocket(origin.replace("http:","ws:")+"/match",{origin});
    const inbox=[];
    sockets.push(socket);
    socket.on("message",data=>inbox.push(JSON.parse(data)));
    await once(socket,"open");
    socket.send(JSON.stringify({version:DUEL_VERSION,...hello}));
    await until(()=>inbox.length,"room response");
    return {socket,inbox,send:message=>socket.send(JSON.stringify(message))};
  };
}

test("map and faction choices cannot be forged or switched on resume, and abandoned rooms expire",async t=>{
  const enter=await rawClients(t,{reconnectMs:500});
  const options={kind:"host",side:1,map:2,faction:3};
  for(const invalid of [{side:2},{faction:"2"},{map:"1"},{map:MAPS.length},{map:null},{faction:4},{faction:{id:0}}]) {
    const rejected=await enter({...options,...invalid});
    assert.equal(rejected.inbox[0].kind,"error");
  }
  const host=await enter(options);
  const code=host.inbox[0].code;
  const params=new URL(host.inbox[0].links[0].url).searchParams;
  assert.equal(params.get("map"),"2");
  assert.equal(params.has("faction"),false);
  assert.equal(params.has("layout"),false);
  const old=await enter({kind:"join",code,version:DUEL_VERSION-1});
  assert.match(old.inbox[0].message,/different versions/);
  for (const invalid of [{map:0},{map:null},{faction:-1},{faction:[1]},{faction:"3"},{faction:undefined}]) {
    const rejected=await enter({kind:"join",code,map:2,faction:3,...invalid});
    assert.equal(rejected.inbox[0].kind,"error");
  }
  const guest=await enter({kind:"join",code,map:2,layout:1,faction:3,side:1,factions:[2,1]});
  assert.equal(guest.inbox[0].side,0);
  const verify=async client=>{
    const first=()=>client.inbox.find(m=>m.kind==="start");
    await until(first,"mirror match started");
    assert.deepEqual(first().state.factions,[3,3]);
    assert.equal(first().state.map,2);
    assert.equal(first().state.layout,0);
  };
  await verify(host);
  await verify(guest);
  const token=guest.inbox[0].token;
  guest.socket.terminate();
  const revived=await enter({kind:"resume",code,token,map:1,layout:1,faction:0,side:1});
  await verify(revived);
  revived.socket.terminate();
  await until(()=>host.inbox.some(m=>m.kind==="leave"),"expired player");
  const newcomer=await enter({kind:"join",code});
  assert.equal(newcomer.inbox[0].kind,"error");
});

test("2v2 reserves seats through lobby loss and resumes only after both disconnected players return",async t=>{
  const enter=await rawClients(t,{countdown:0,reconnectMs:5000});
  const setup={kind:"host",map:7,teams:true,side:3,faction:2};
  for (const invalid of [{map:0,side:0},{map:6,side:1},{teams:1},{teams:"true"},{teams:null}]) {
    const rejected=await enter({...setup,...invalid});
    assert.equal(rejected.inbox[0].kind,"error");
  }
  const host=await enter(setup),{code,links}=host.inbox[0];
  assert.equal(new URL(links[0].url).searchParams.get("teams"),"1");
  const join={kind:"join",code,map:7,teams:true,faction:2};
  for (const invalid of [{teams:false},{teams:undefined},{teams:1},{preference:0},{preference:"other"}]) {
    const rejected=await enter({...join,...invalid});
    assert.equal(rejected.inbox[0].kind,"error");
  }
  const a=await enter({...join,preference:"rival",side:1});
  const b=await enter({...join,preference:"rival",side:3});
  assert.deepEqual([a.inbox[0].side,b.inbox[0].side],[0,2]);
  const rival=await enter({...join,preference:"rival"});
  assert.match(rival.inbox[0].message,/rival team is full/i);
  const resume=p=>({kind:"resume",code,token:p.inbox[0].token,teams:true});
  a.socket.terminate();
  await until(()=>host.inbox.at(-1)?.factions?.[0]===2 && !host.inbox.at(-1).connected[0],"reserved rival");
  host.send({kind:"startBots"});
  const partner=await enter({...join,preference:"ally",side:0});
  assert.equal(partner.inbox[0].side,1);
  assert.equal(host.inbox.some(m=>m.kind==="start"),false);
  for (const invalid of [{teams:false},{preference:"ally"}]) {
    const forged=await enter({...resume(a),...invalid});
    assert.equal(forged.inbox[0].kind,"error");
  }
  const returning=await enter({...resume(a),side:3,faction:0});
  const state=p=>p.inbox.find(m=>m.kind==="start")?.state;
  for (const [side,p] of [returning,partner,b,host].entries()) {
    await until(()=>state(p),"start after reconnection");
    assert.equal(state(p).teams,true);
    assert.deepEqual(state(p).factions,[2,2,2,2]);
    assert.deepEqual(state(p).units.map(row=>row[1]),[side%2,2+side%2]);
    assert.equal(state(p).gold,0);
  }
  const mine=state(partner).units[0][0];
  partner.send({kind:"action",action:{kind:"order",ids:[mine],hold:true}});
  await until(()=>partner.inbox.at(-1)?.units?.[0][12]===1,"private hold order");
  assert.ok(!host.inbox.some(m=>m.units?.[0][12]));
  partner.socket.terminate();
  b.socket.terminate();
  await until(()=>host.inbox.filter(m=>m.state==="waiting").length===2,"two lost connections");
  const frozen=host.inbox.findLast(m=>m.kind==="frame").time;
  const first=await enter(resume(partner));
  await until(()=>state(first),"partial resume");
  assert.equal(first.inbox[0].state,"waiting");
  assert.equal(state(first).time,frozen);
  assert.equal(state(first).units[0][0],mine);
  assert.equal(state(first).units[0][12],1);
  await wait(100);
  assert.equal(first.inbox.some(m=>m.kind==="frame"),false);
  const second=await enter(resume(b));
  await until(()=>second.inbox.some(m=>m.kind==="frame" && m.time>frozen),"both players resumed");
  assert.equal(state(second).time,frozen);
  assert.equal(state(second).layout,state(partner).layout);
  assert.deepEqual(state(second).units.map(row=>row[1]),[0,2]);
});

test("allied LAN guests resume the final vote and keep their team against the same two bots",async t=>{
  const enter=await rawClients(t,{countdown:0,tickMs:1});
  const setup={map:7,teams:true,faction:0};
  const host=await enter({...setup,kind:"host",side:3});
  const {code}=host.inbox[0];
  const ally=await enter({...setup,kind:"join",code,preference:"ally"});
  const {side,token}=ally.inbox[0];
  assert.equal(side,1);
  host.send({kind:"startBots"});
  await until(()=>ally.inbox.some(m=>m.kind==="start"),"bot fill");
  const opening=ally.inbox.find(m=>m.kind==="start").state;
  assert.equal(opening.teams,true);
  assert.deepEqual(opening.units.map(row=>row[1]),[1,3]);
  const ended=p=>p.inbox.at(-1)?.kind==="frame" && p.inbox.at(-1).winner!==null;
  await until(()=>ended(host) && ended(ally),"bot siege",30000);
  const result=ally.inbox.at(-1);
  assert.deepEqual(result.scores,host.inbox.at(-1).scores);
  assert.equal(result.eliminated[1] && result.eliminated[3],true);
  host.send({kind:"rematch"});
  await until(()=>ally.inbox.at(-1)?.kind==="rematch","host vote");
  const ready=[true,false,true,true];
  assert.deepEqual(ally.inbox.at(-1).ready,ready);
  ally.socket.terminate();
  await until(()=>host.inbox.at(-1)?.state==="waiting","paused vote");
  const back=await enter({kind:"resume",code,token,teams:true,preference:"ally"});
  await until(()=>back.inbox.at(-1)?.kind==="rematch","recovered vote");
  assert.deepEqual(back.inbox.at(-1).ready,ready);
  assert.equal(back.inbox.find(m=>m.kind==="start").state.winner,result.winner);
  back.send({kind:"rematch"});
  for (const p of [back,host]) {
    const rematch=()=>p.inbox.find(m=>m.kind==="start" && m.round===2);
    await until(rematch,"unanimous team rematch");
    const {state}=rematch();
    assert.equal(state.teams,true);
    assert.equal(state.gold,0);
    assert.equal(state.scores,undefined);
    assert.equal(state.layout,1-opening.layout);
    assert.deepEqual(state.factions,opening.factions);
    assert.deepEqual(state.units.map(row=>row[1]),[1,3]);
  }
});
