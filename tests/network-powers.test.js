import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,MAGIC,POWER_TIERS,powerChoices,GROVES,TOWER} from "../src/battle.js";
import {CommanderView,frame,startView,applyFrame,perform,validState} from "../src/network.js";
import {showZone,showEvent,showShot} from "../src/visibility.js";

const read=(b,view)=>JSON.parse(JSON.stringify(frame(b,0,view)));
const packet=(b,side)=>read(b,new CommanderView(side));
const learn=(b,side,name)=>perform(b,side,{kind:"learn",name});
const cast=(b,side,name,point)=>perform(b,side,{kind:"cast",name,point});

for (const side of [0,1]) {
  const other=1-side;
  test("side "+side+": all skill paths survive snapshots and reconnects without revealing private choices",()=>{
    const options=powerChoices(side);
    for (let route=0;route<2**options.length;route++) {
      const b=new Battle(0,1,true);
      b.started=true;
      const choices=options.map((pair,i)=>pair[route>>i&1]);
      const home=b.army(side)[0],target=choices.includes("mirage")?b.spawn(other,"pike",0,0):null;
      home.hp-=60;
      const before=packet(b,other);
      const local=startView(side,packet(b,side));
      for (const [i,name] of choices.entries()) {
        assert.ok(!learn(b,side,name),"tier still locked");
        b.earn(side,POWER_TIERS[i]-b.points[side]);
        const point=name==="mirage"?target:home;
        assert.ok(!cast(b,side,name,point),"unspent points cannot cast");
        assert.ok(learn(b,side,name));
        const learned=packet(b,side);
        assert.ok(validState(learned,side));
        assert.ok(!validState({...learned,points:POWER_TIERS[i]-1},side),"unearned tier in snapshot");
        assert.ok(!learn(b,side,name));
        assert.ok(cast(b,side,name,point));
        assert.ok(!cast(b,side,name,point),"cooldown");
      }
      // Simulation-specific bookkeeping (such as trampled squad IDs) must
      // never reach a client, even if the cast itself is in plain sight.
      for (const zone of b.zones) zone.trampled=new Set([9123]);
      const f=packet(b,side);
      assert.ok(validState(f,side));
      assert.equal(f.events.filter(e=>e.kind==="unlock").length,choices.length);
      assert.deepEqual(f.events.filter(e=>e.kind==="learn").map(e=>e.name),choices);
      const remote=packet(b,other);
      assert.ok(validState(remote,other));
      // Only the curse that landed on the opponent's pikes is public.
      assert.deepEqual(remote,target ? {...before,
        effects:[[before.units.find(u=>u[2]==="pike")[0],"mirage",MAGIC.mirage.duration]],
        events:[{kind:"power",side,name:"mirage",x:target.x,z:target.z}]
      } : before);
      applyFrame(local,f);
      for (const c of [local,startView(side,f)]) {
        assert.deepEqual(c.powers[side],choices);
        assert.deepEqual(c.powers[other],[]);
        assert.equal(c.points[side],POWER_TIERS.at(-1));
        assert.equal(c.points[other],0);
        assert.deepEqual(c.cooldowns,b.cooldownsBySide[side]);
        assert.equal(c.cooldowns,c.cooldownsBySide[side]);
        assert.deepEqual(c.zones.map(z=>z.name),choices.filter(id=>!["meteor","heal","mirage","ward","siege"].includes(id)));
        assert.deepEqual(c.army(side)[0].effects,home.effects);
        if(target) assert.deepEqual(c.army(other).find(u=>u.type==="pike").effects,target.effects);
        assert.ok(c.zones.every(z=>Object.keys(z).length===6));
        assert.deepEqual(c.shots.map(s=>s.kind),choices.filter(id=>id==="meteor"));
      }
    }
  });

  test("side "+side+": scout reveals the keep to its caster and vanishes without a wire trace on the other side",()=>{
    const b=new Battle(0,1,true),enemy=b.keeps[other];
    b.started=true;
    const initial=packet(b,other);
    const view=new CommanderView(side),read=()=>frame(b,0,view);
    const c=startView(side,read());
    assert.ok(!c.keepVisible(side,c.keeps[other]));
    b.earn(side,POWER_TIERS[0]);
    assert.ok(learn(b,side,"scout"));
    assert.ok(cast(b,side,"scout",enemy));
    applyFrame(c,read());
    assert.ok(c.keepVisible(side,c.keeps[other]));
    assert.equal(c.army(other).length,1);
    assert.deepEqual(packet(b,other),initial);
    b.events.length=0;
    for (let i=0;i<MAGIC.scout.duration*30+1;i++) b.step(1/30);
    applyFrame(c,read());
    assert.equal(c.zones.length,0);
    assert.equal(c.army(other).length,0);
    assert.ok(!c.keepVisible(side,c.keeps[other]));
    assert.equal(packet(b,side).keeps[other],null);
  });

  test("side "+side+": fog hides hostile zones except threats overlapping a friendly squad",()=>{
    const b=new Battle(side,1,true),friend=b.army(side)[0];
    // Exercise the edge case even on maps where all troops can usually
    // see further than these spell radii.
    b.visible=(s,p)=>p.side===s;
    const spot={x:friend.x,z:friend.z};
    for (const name of Object.keys(MAGIC)) {
      if(["instant","buff","curse"].includes(MAGIC[name].kind)) continue;
      const zone={name,side:other,x:spot.x,z:spot.z+.5,start:0,end:MAGIC[name].duration};
      assert.equal(showZone(b,zone),name!=="scout" && name!=="watch");
      assert.equal(showEvent(b,{...zone,kind:"power"}),name!=="scout" && name!=="watch");
      if (name==="meteor") assert.ok(showShot(b,{kind:name,side:other,to:zone}));
      zone.z=spot.z+MAGIC[name].radius+.1;
      assert.ok(!showZone(b,zone));
      assert.ok(!showEvent(b,{...zone,kind:"power"}));
      assert.ok(showZone(b,zone,other));
    }
  });

  test("side "+side+": groves can change hands but never accept a tower order",()=>{
    const b=new Battle(0,1,true),site=b.towers[2+other],scout=b.army(side)[0];
    b.started=true;
    assert.deepEqual([site.x,site.z],[GROVES[other].x,GROVES[other].z]);
    scout.x=site.x;scout.z=site.z;
    b.capture(TOWER.capture);
    b.capture(TOWER.capture);
    assert.equal(site.side,side);
    const gold=b.gold[side];
    assert.ok(!perform(b,side,{kind:"tower",index:2+other}));
    assert.equal(b.gold[side],gold);
    for (const s of [side,other]) {
      const f=packet(b,s);
      assert.ok(validState(f,s));
      const c=startView(s,f);
      assert.equal(c.towers[2+other].side,side);
      assert.equal(c.income(s),b.income(s));
      assert.ok(c.towers[2+other].grove);
      assert.ok(!c.towers[2+other].built);
    }
  });
}

test("seeing a cast point without a marked squad never reveals a hidden heal, buff or curse",()=>{
  for(const [name,faction] of [["heal",0],["kindle",3],["mirage",1]]) {
    const teams=name!=="mirage",point={x:1,z:0};
    const b=new Battle(0,1,true,{map:7,layout:0,teams,factions:[0,faction,0,1]});
    b.started=true;
    const [watcher,caster,,target]=b.units;
    Object.assign(watcher,{x:-14,z:0});
    Object.assign(target,{x:5,z:0,hp:target.max-30});
    if(!teams) Object.assign(caster,{x:7,z:0}); // The Gloam player can see the third party.
    if(name==="heal") b.spawn(1,"pike",0,0); // In sight but unwounded.
    const observers=teams?[0,2]:[0],before=observers.map(side=>packet(b,side));
    b.earn(1,POWER_TIERS[0]);
    assert.ok(learn(b,1,name));
    assert.ok(cast(b,1,name,point));
    const event=b.events.find(e=>e.kind==="power");
    for(const [i,side] of observers.entries()) {
      assert.ok(b.visible(side,point) && !b.visible(side,target));
      assert.ok(!showEvent(b,event,side));
      assert.deepEqual(packet(b,side),before[i]);
    }
    watcher.x=-10; // Shared sight in 2v2, personal sight in free-for-all.
    for(const side of [1,3,...observers]) {
      const f=packet(b,side);
      assert.ok(validState(f,side));
      assert.ok(f.events.some(e=>e.kind==="power" && e.name===name));
      assert.ok(showEvent(startView(side,f),event));
    }
  }
});

test("the authority rejects forged combat credit, faction choices, cast coordinates and spell IDs",()=>{
  const b=new Battle(0,1,true);
  const point={x:0,z:0};
  b.started=true;
  assert.ok(!perform(b,0,{kind:"learn",name:"heal",points:9000}));
  b.earn(0,POWER_TIERS.at(-1));
  assert.ok(!perform(b,0,{kind:"learn",name:"heal",side:1}));
  for (const name of [null,undefined,false,1,["heal"],{},"constructor","__proto__","mirage","meteor"]) {
    assert.ok(!learn(b,0,name));
    assert.ok(!cast(b,0,name,point));
  }
  assert.ok(learn(b,0,"heal"));
  for (const point of [null,[],{},false,{x:NaN,z:0},{x:Infinity,z:0},{x:0,z:"2"},{x:26.01,z:0},{x:0,z:-15.01}]) {
    assert.ok(!cast(b,0,"heal",point));
  }
  assert.deepEqual(b.zones,[]);
  assert.ok(!cast(b,0,"heal",point));
  assert.equal(b.cooldowns.heal,0);
  const wounded=b.spawn(0,"pike",25,-14);
  wounded.hp-=20;
  assert.ok(cast(b,0,"heal",{x:26,z:-15}));
  assert.equal(wounded.hp,wounded.max);
  assert.ok(validState(packet(b,0),0));
});

test("mirages do not leak hidden casts, selection targets or extra squads",()=>{
  const b=new Battle(0,1,true),view=new CommanderView(0);
  b.started=true;
  const read=()=>JSON.parse(JSON.stringify(frame(b,0,view)));
  const before=read();
  b.earn(1,POWER_TIERS[0]);
  assert.ok(learn(b,1,"mirage"));
  const attacker=b.army(0)[0],defender=b.army(1)[0];
  assert.ok(!cast(b,1,"mirage",b.keeps[1]));
  assert.ok(!cast(b,1,"mirage",attacker));
  assert.equal(b.cooldownsBySide[1].mirage,0);
  assert.deepEqual(read(),before);
  attacker.x=defender.x-2;
  assert.ok(cast(b,1,"mirage",attacker));
  b.attack(attacker,defender);
  const after=read();
  assert.deepEqual(after.zones,[]);
  assert.deepEqual(after.effects,[[view.id(attacker),"mirage",MAGIC.mirage.duration]]);
  assert.equal(after.units.length,2);
  assert.ok(!after.events.some(e=>e.kind==="learn" || e.kind==="unlock"));
  assert.equal(after.points,0);
  assert.deepEqual(after.powers,[]);
  assert.equal(defender.hp,defender.max);
  assert.ok(validState(after,0));
});

test("a 2v2 cast stays on both allied squads after moving and expires independently on all four clients",()=>{
  const b=new Battle(0,1,true,{map:7,layout:0,teams:true,factions:[2,1,3,0]});
  b.started=true;
  b.step(1/30);
  const views=b.seats.map(side=>new CommanderView(side));
  const clients=views.map(v=>startView(v.side,read(b,v)));
  const [front,enemy,ally]=b.units;
  for(const [u,x] of [[front,0],[enemy,5],[ally,1]]) Object.assign(u,{x,z:0,hold:true});
  for(const [side,choices] of [[0,["current","meteor","ward","siege"]],[1,["mirage"]],[2,["kindle"]]]) {
    b.earn(side,POWER_TIERS.at(-1));
    for(const name of choices) {
      assert.ok(learn(b,side,name));
      if(name!=="meteor") assert.ok(cast(b,side,name,front));
    }
  }
  front.x=10; // Outside every original cast, still visible across the lane.
  const buffs={current:8.033,ward:9.033,siege:14.033,kindle:8.033};
  for(const [seconds,expected] of [[0,{...buffs,mirage:5.033}],[5,buffs],[9,undefined]]) {
    for(let i=0;i<seconds*30;i++) b.step(1/30);
    for(const [side,client] of clients.entries()) {
      const f=read(b,views[side]);
      assert.ok(validState(f,side,client));
      assert.deepEqual(f.zones,[]);
      if(!expected) assert.equal(f.effects,undefined);
      applyFrame(client,f);
      for(const c of [client,startView(side,f)]) {
        for(const seat of [0,2]) assert.deepEqual(c.army(seat)[0].effects,expected);
        assert.equal(c.army(1)[0].effects,undefined);
      }
    }
    b.events.length=0;
  }
});

test("hidden effects use no IDs until seen and clear on lost sight and death",()=>{
  const b=new Battle(0,1,true,{factions:[3,0]}),v=new CommanderView(1),enemy=b.army(0)[0];
  b.started=true;
  const before=read(b,v),client=startView(1,before);
  b.earn(0,POWER_TIERS[0]);
  assert.ok(learn(b,0,"kindle"));
  assert.ok(cast(b,0,"kindle",enemy));
  assert.deepEqual(read(b,v),before);
  assert.equal(v.id(enemy),undefined);
  b.events.length=0;
  for(const lost of [{x:enemy.x},{hp:0}]) {
    enemy.x=0;
    const shown=read(b,v);
    assert.deepEqual(shown.effects,[[v.id(enemy),"kindle",MAGIC.kindle.duration]]);
    assert.ok(validState(shown,1));
    applyFrame(client,shown);
    const selected=client.army(0)[0];
    assert.deepEqual(selected.effects,enemy.effects);
    Object.assign(enemy,lost);
    const hidden=read(b,v);
    assert.deepEqual(hidden,before);
    assert.ok(!validState({...hidden,effects:shown.effects},1));
    applyFrame(client,hidden);
    assert.equal(selected.effects,undefined);
    assert.equal(selected.hp,0);
  }
});

test("reject forged, duplicate, unearned and expired unit effects",()=>{
  const b=new Battle(0,1,true),unit=b.army(0)[0];
  b.started=true;
  b.time=10;
  b.earn(0,POWER_TIERS[0]);
  assert.ok(learn(b,0,"heal"));
  b.army(1)[0].x=0;
  unit.hp-=60;
  assert.ok(cast(b,0,"heal",unit));
  const f=packet(b,0),id=f.units[0][0],enemy=f.units[1][0],end=10+MAGIC.heal.flash;
  assert.deepEqual(f.effects,[[id,"heal",end]]);
  assert.ok(validState(f,0));
  for(const effects of [null,{},[null],[[]],[...f.effects,...f.effects],[[id,"heal",end,0]],
      [[enemy,"heal",end]],[[enemy,"mirage",end]],
      ...["constructor","__proto__","ward","current","stampede",["heal"]].map(name=>[[id,name,end]]),
      ...[null,NaN,Infinity,"10.8",9,10,end+.001].map(t=>[[id,"heal",t]])])
    assert.ok(!validState({...f,effects},0));
});

test("reject stale site layouts, forged cooldowns, unearned powers and malformed zones on receipt",()=>{
  const b=new Battle(0,1,true);
  b.started=true;
  b.earn(0,POWER_TIERS[0]+.75);
  assert.ok(learn(b,0,"heal"));
  const wounded=b.army(0)[0];
  wounded.hp-=30;
  assert.ok(cast(b,0,"heal",wounded));
  const f=packet(b,0);
  assert.equal(f.points,POWER_TIERS[0]);
  assert.ok(validState(f,0));
  assert.ok(!validState(f,1));
  for(const points of [-1,0,null,NaN,Infinity,.99,Number.MAX_SAFE_INTEGER+1]) assert.ok(!validState({...f,points},0));
  for (const powers of [null,undefined,[],["mirage"],["constructor"],["heal","heal"]]) assert.ok(!validState({...f,powers},0));
  for (const spells of [undefined,[0,0],...[-1,Infinity,NaN,999,1].map(v=>f.spells.map(()=>v))]) assert.ok(!validState({...f,spells},0));
  assert.ok(validState({...f,zones:[["rain",1,0,0,0,2]]},0));
  for (const row of [null,[],["toString",1,1,1,0,2],["meteor",1,1,1,0,2],["scout",1,1,1,0,2],
      ["heal",0,0,1,0,1],["rain",1,-27,1,0,1],["rain",1,0,Infinity,0,1],["rain",1,0,1,5,3],["rain",1,0,1,2,3,4]]) {
    assert.ok(!validState({...f,zones:[row]},0));
  }
  assert.ok(!validState({...f,shrines:f.shrines.slice(0,2)},0));
  for (const event of [null,{kind:"learn",side:1,tier:1,name:"mirage"},{kind:"unlock",side:0,tier:88},
      {kind:"power",name:"scout",side:1,x:0,z:0},{kind:"power",name:"constructor",side:1,x:0,z:0}]) {
    assert.ok(!validState({...f,events:[event]},0));
  }
  f.shrines[2][2]=true;
  assert.ok(!validState(f,0));
});
