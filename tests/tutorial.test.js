import test from "node:test";
import assert from "node:assert/strict";
import {Battle,ROSTER,TOWER} from "../src/battle.js";
import {Tutorial} from "../src/tutorial.js";

function lesson() {
  const tutor=new Tutorial({}),b=tutor.battle;
  const game={selected:new Set(),site:{index:null},groups:{slots:[[],[],[],[]]}};
  const objective=()=>tutor.objective(game);
  const advance=seconds=>{
    for(let i=0;i<Math.round(30*seconds);i++) b.step(1/30);
    return objective();
  };
  const until=(n,limit=20)=>{
    for(let i=0;i<limit*10;i++) {
      const o=objective();
      if(o.n===n && !o.waiting) return o;
      advance(.1);
    }
    assert.fail("Waiting for "+n+" at "+objective().hint);
  };
  return {game,b,tutor,objective,advance,until};
}

test("practice starts with one badge and one grove and leaves regular battles unchanged",()=>{
  const {b,tutor,objective,game,advance}=lesson(),[sword]=b.army(0);
  assert.equal(advance(90).target,sword);
  assert.equal(b.time,0);
  assert.equal(b.gold[0],180);
  assert.deepEqual(b.bots,[]);
  assert.equal(b.army(1).length,0);
  assert.equal(b.keepVisible(0,b.keeps[1]),false);
  assert.deepEqual(b.towers.filter(s=>b.knownSite(s)),[tutor.grove]);
  game.selected.add(sword);
  assert.equal(objective().target,tutor.grove);
  b.command([sword],tutor.grove);
  assert.equal(advance(.5).waiting,true);
  assert.equal(advance(12).target,"bow");
  assert.equal(tutor.grove.side,0);
  const normal=new Battle();
  assert.deepEqual(normal.gold,[0,0]);
  assert.deepEqual(normal.bots,[1]);
  assert.ok(normal.towers.filter(s=>normal.knownSite(s)).length>1);
  assert.ok(Number.isFinite(normal.keeps[1].cooldown));
});

for(const delay of [0,90]) test("guided crossing and charge with "+delay+"s pauses at prompts",()=>{
  const {b,tutor,objective,game,advance,until}=lesson(),[sword]=b.army(0);
  const {grove,flag}=tutor;
  game.selected.add(sword);
  b.command([sword],grove);
  assert.equal(until(3).target,"bow");
  advance(delay);
  assert.ok(b.recruit(0,"bow"));
  assert.equal(advance(.2).waiting,true);
  assert.equal(until(4).target.type,"bow");
  assert.match(objective().hint,/Shift/);
  assert.match(tutor.objective(game,true).hint,/Hold/);
  assert.equal(advance(delay).n,4);
  game.selected=new Set(b.army(0));
  assert.equal(objective().target,"saveGroup");
  game.groups.slots[0]=[...game.selected].map(u=>u.id);
  assert.equal(objective().target,flag);
  assert.equal(b.knownSite(flag),true);
  b.command([...game.selected],flag);
  assert.equal(advance(.1).waiting,true);
  assert.equal(until(7).target,flag);
  assert.equal(advance(delay).n,7);
  assert.equal(flag.side,0);
  game.site.index=b.towers.indexOf(flag);
  assert.equal(objective().target,"buildTower");
  assert.ok(b.buildTower(0,game.site.index));
  game.site.index=null;
  assert.equal(advance(delay).target,"clear");
  game.selected.clear();
  assert.equal(objective().target,"group1");
  assert.equal(advance(delay).target,"group1");
  game.selected=new Set(b.army(0));
  tutor.recall([...game.selected]);
  if(!delay) assert.equal(objective().waiting,true);
  assert.equal(until(11,TOWER.build+1).target,tutor.scout);
  assert.ok(b.visible(0,tutor.scout));
  assert.equal(advance(delay).target,tutor.scout);
  assert.equal(tutor.scout.hp,84);
  b.command([...game.selected],tutor.scout,tutor.scout);
  assert.equal(objective().waiting,true);
  assert.equal(until(12).target,"horse");
  assert.equal(advance(delay).n,12);
  assert.ok(b.recruit(0,"horse"));
  assert.equal(advance(.1).waiting,true);
  const rider=until(13,ROSTER.horse.build+1).target;
  assert.equal(rider.type,"horse");
  game.selected=new Set([rider]);
  const o=advance(delay);
  assert.equal(o.n,14);
  assert.ok(o.target.ground);
  assert.equal(o.target.from,rider);
  const guard=o.target.via;
  assert.equal(guard,tutor.drill.guard);
  b.command([rider],o.target);
  assert.equal(advance(.5).waiting,true);
  assert.equal(b.keepVisible(0,b.keeps[1]),false);
  for(let i=0;i<20 && !guard.knockdown;i++) assert.equal(advance(.1).waiting,true);
  assert.ok(guard.hp>0 && guard.knockdown>0);
  assert.equal(b.keepVisible(0,b.keeps[1]),false);
  assert.equal(until(15).target,"all");
  assert.equal(b.keepVisible(0,b.keeps[1]),true);
  assert.equal(advance(delay).n,15);
  game.selected=new Set(b.army(0));
  assert.equal(advance(delay).target,"attack");
  assert.equal(game.selected.size,3);
  b.command([...game.selected],b.keeps[1],b.keeps[1]);
  assert.ok(objective().waiting);
  for(let j=0;j<900 && b.winner===null;j++) b.step(1/30);
  assert.equal(b.winner,0);
});
