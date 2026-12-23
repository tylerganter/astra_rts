import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,BASE_INCOME,SITE_INCOME,CAMP,ROSTER,TOWER,UPGRADES,MAX_SQUADS,distance} from "../src/battle.js";
import {CommanderView,frame,applyFrame,validState,startView,perform} from "../src/network.js";
import {mapLayouts,MAPS} from "../src/maps.js";

function match(map=4,layout=0) {
  const b=new Battle(0,1,true,{map,layout});
  b.units=[];
  b.started=true;
  b.gold.fill(3200);
  return b;
}
function claim(b,site,side=0) {
  const scout=b.spawn(side,"sword",site.x,site.z);
  b.capture(TOWER.capture);
  assert.equal(site.side,side);
  b.units.splice(b.units.indexOf(scout),1);
  return b.towers.indexOf(site);
}
const read=(b,view)=>JSON.parse(JSON.stringify(frame(b,0,view)));

test("one reservation is prepaid, fully refundable and cannot steal progress or refund twice",()=>{
  for(const kind in UPGRADES) {
    const b=match();
    const [cost,second]=UPGRADES[kind].costs;
    b.gold[0]=cost+second-.5;
    assert.ok(b.upgrade(0,kind));
    b.advanceResearch(0,4);
    assert.equal(b.upgradeCost(0,kind),second);
    assert.equal(b.upgrade(0,kind),false,"cannot reserve with insufficient funds");
    b.gold[0]+=.5;
    assert.ok(b.upgrade(0,kind));
    const first=b.queuedResearch[0];
    assert.equal(b.gold[0],0);
    assert.equal(first.duration,UPGRADES[kind].times[1]);
    b.gold[0]=9999;
    assert.equal(b.upgrade(0,"weapon"),false);
    assert.equal(b.cancelUpgrade(0,first.id+1),false);
    assert.ok(b.cancelUpgrade(0,first.id));
    assert.equal(b.gold[0],9999+second,"refund survives passive income cap");
    assert.ok(!b.cancelUpgrade(0,first.id));
    assert.ok(b.upgrade(0,kind));
    assert.ok(!b.cancelUpgrade(0,first.id),"old click cannot remove a replacement");
    const queued=b.queuedResearch[0];
    assert.equal(b.research[0].remaining,UPGRADES[kind].times[0]-4);
    b.advanceResearch(0,b.research[0].remaining+.25);
    assert.equal(b.upgrades[0][kind],1);
    assert.equal(b.research[0].remaining,queued.duration-.25);
    assert.equal(b.queuedResearch[0],null);
    assert.equal(b.upgradeCost(0,kind),null);
    assert.ok(!b.cancelUpgrade(0,queued.id),"the active project cannot be refunded");
    b.advanceResearch(0,queued.duration);
    assert.equal(b.gold[0],9999);
    assert.equal(b.upgrades[0][kind],2);
    assert.deepEqual(b.events.map(e=>e.level),[1,2]);
  }
});

test("queued research is private, survives a reconnect and ignores repeated network taps",()=>{
  const b=match(7),view=new CommanderView(2),rival=new CommanderView(3);
  const send=action=>perform(b,2,action,view);
  const order={kind:"upgrade",type:"castle",level:1};
  assert.ok(send(order));
  assert.ok(!send(order));
  assert.ok(send({...order,level:2}));
  const paid=b.gold[2];
  assert.equal(paid,3200-440-820);
  const f=read(b,view);
  assert.ok(validState(f,2));
  assert.equal(read(b,rival).queuedResearch,null);
  const client=startView(2,f);
  assert.deepEqual(client.queuedResearch[2],b.queuedResearch[2]);
  const id=client.queuedResearch[2].id;
  for(const queuedResearch of [undefined,["constructor",id],["castle",0],["arrow",1.5],["castle",1,2],{}])
    assert.ok(!validState({...f,queuedResearch},2));
  assert.ok(!validState({...f,research:null},2));
  assert.ok(!validState({...f,upgrades:[0,0,1,0]},2));
  assert.ok(!send({kind:"cancelUpgrade",side:1,id}));
  assert.ok(!perform(b,3,{kind:"cancelUpgrade",id},rival));
  assert.ok(send({kind:"cancelUpgrade",id}));
  assert.ok(!send({kind:"cancelUpgrade",id}));
  assert.equal(b.gold[2],paid+820);
  assert.ok(send({kind:"upgrade",type:"armor",level:1}));
  assert.ok(!send({kind:"cancelUpgrade",id}));
  b.advanceResearch(2,UPGRADES.castle.times[0]);
  applyFrame(client,read(b,view));
  assert.equal(client.upgrades[2].castle,1);
  assert.equal(client.research[2].type,"armor");
  assert.equal(client.research[2].remaining,UPGRADES.armor.times[0]);
  assert.equal(client.queuedResearch[2],null);
  assert.equal(client.gold[2],paid+820-360);
  assert.ok(send({kind:"upgrade",type:"weapon",level:1}));
  b.hurt(b.keeps[2],9999);
  b.step(1/30);
  assert.equal(b.queuedResearch[2],null);
  assert.equal(b.research[2],null);
});

test("grove camps cost gold, never add slots or training speed, and expire after three basic recruits",()=>{
  const b=match(),s=b.towers[4],other=b.towers[5];
  assert.ok(!b.buildCamp(0,4));
  const i=claim(b,s);
  claim(b,other);
  b.gold[0]=CAMP.cost-.01;
  assert.ok(!b.buildCamp(0,i));
  b.gold[0]=3200;
  for(const bad of [-1,1,null,"4",false]) assert.ok(!b.buildCamp(0,bad));
  assert.ok(!b.buildCamp(1,i));
  assert.ok(b.buildCamp(0,i));
  assert.ok(!b.buildCamp(0,i));
  assert.ok(!b.buildCamp(0,5));
  assert.equal(b.gold[0],3200-CAMP.cost);
  assert.equal(b.income(0),BASE_INCOME+2*SITE_INCOME);
  assert.equal(s.max,TOWER.wardHP);
  assert.equal(b.vision(0).find(p=>p.x===s.x).r,TOWER.siteSight);
  const first=b.recruit(0,"bow");
  b.train(0,first.remaining);
  assert.ok(distance(b.army(0)[0],b.keeps[0])<5);
  b.capture(CAMP.build);
  assert.equal(s.camp,CAMP.charges);
  b.upgrades[0].castle=2;
  for(const type of ["sage","dragon",b.heroType(0)]) {
    assert.ok(b.recruit(0,type));
    b.train(0,b.buildTime(0,type));
    assert.ok(distance(b.army(0).at(-1),b.keeps[0])<5);
    assert.equal(s.camp,CAMP.charges);
  }
  const rally={x:-5,z:7};
  b.setRally(0,rally);
  for(const type of ["sword","pike","horse","bow"]) {
    const gold=b.gold[0],job=b.recruit(0,type);
    assert.equal(b.gold[0],gold-ROSTER[type].cost);
    assert.equal(job.remaining,b.buildTime(0,type));
    b.train(0,job.remaining);
    const squad=b.army(0).at(-1);
    assert.ok(distance(squad,type==="bow"?b.keeps[0]:s)<5);
    assert.ok(squad.order.rally);
    if(type==="sword") assert.equal(distance(squad.order,rally),0);
  }
  assert.equal(s.camp,0);
  assert.equal(b.events.filter(e=>e.kind==="campSpent").length,1);
  while(b.army(0).length<MAX_SQUADS) b.spawn(0,"pike",-27,0);
  b.gold[0]=500;
  assert.ok(b.buildCamp(0,5));
  assert.equal(b.recruit(0,"sword"),null);
});

test("raids halt building and route troops home, losing the grove forfeits the remaining uses",()=>{
  const b=match(),s=b.towers[4],i=claim(b,s);
  const send=action=>perform(b,0,{index:i,...action});
  assert.ok(send({kind:"camp"}));
  b.capture(4);
  const enemy=b.spawn(1,"pike",s.x,s.z);
  b.capture(8);
  assert.equal(s.campTime,6);
  assert.equal(b.income(0),BASE_INCOME);
  enemy.x=37;
  b.capture(6);
  assert.equal(s.campTime,0);
  assert.ok(!send({kind:"campRoute",enabled:"false"}));
  assert.ok(send({kind:"campRoute",enabled:false}));
  b.deploy(0,"sword");
  assert.equal(s.camp,CAMP.charges);
  assert.ok(send({kind:"campRoute",enabled:true}));
  enemy.x=s.x;
  b.capture(.1);
  b.deploy(0,"horse");
  assert.ok(b.army(0).every(u=>distance(u,b.keeps[0])<5));
  assert.equal(s.camp,CAMP.charges);
  b.hurt(s,s.hp,true,false,1);
  assert.equal(s.camp,0);
  b.capture(TOWER.capture);
  assert.equal(s.side,1);
  assert.ok(!send({kind:"campRoute",enabled:true}));
  assert.equal(s.camp,0);
});

test("camp visibility follows local sight across multiplayer frames and never reveals route choices",()=>{
  const b=match(),site=b.towers[4],i=claim(b,site),owner=new CommanderView(0),visitor=new CommanderView(1);
  assert.ok(b.buildCamp(0,i));
  b.capture(CAMP.build);
  b.routeCamp(0,i,false);
  const f=read(b,owner);
  assert.ok(validState(f,0));
  const local=startView(0,f);
  assert.equal(local.campFor(0).campPaused,true);
  const other=read(b,visitor);
  assert.deepEqual(other.camps,[]);
  assert.ok(!other.events.some(e=>e.kind==="campReady"));
  assert.ok(!validState({...other,camps:f.camps},1));
  const guest=startView(1,other),scout=b.spawn(1,"sword",site.x-1,site.z);
  const visible=read(b,visitor);
  assert.ok(validState(visible,1));
  applyFrame(guest,visible);
  assert.equal(guest.towers[i].camp,CAMP.charges);
  assert.equal(guest.towers[i].campPaused,false);
  for(const camps of [[[0,1,0,false]],[[i,4,0,false]],[[i,2,5,false]],[[i,3,0,true]],[[i,1,0,false],[i,1,0,false]]])
    assert.ok(!validState({...visible,camps},1));
  scout.x=39;
  applyFrame(guest,read(b,visitor));
  assert.equal(guest.towers[i].camp,0);
});

test("every gold grove on every layout is a valid land deployment point",()=>{
  for(const map of MAPS) for(let layout=0;layout<mapLayouts(map);layout++) {
    const b=match(map.id,layout);
    for(const s of b.towers.filter(s=>s.grove)) {
      const i=claim(b,s);
      assert.ok(b.buildCamp(0,i));
      b.capture(CAMP.build);
      b.deploy(0,"pike");
      const recruit=b.units.pop();
      assert.equal(distance(recruit,s),0,map.name);
      assert.equal(b.nav.inWater(recruit),false);
      b.clearSite(s);
    }
  }
});
