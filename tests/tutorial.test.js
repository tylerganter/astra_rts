import test from "node:test";
import assert from "node:assert/strict";
import {Battle, ROSTER, TOWER, distance} from "../src/battle.js";
import {Tutorial} from "../src/tutorial.js";

function lesson() {
  const tutorial=new Tutorial({}), b=tutorial.battle;
  const game={selected:new Set(),site:{index:null},
    groups:{slots:[[],[],[],[]]}};
  const objective=()=>tutorial.objective(game);
  const advance=seconds=>{
    for(let i=0;i<Math.round(30*seconds);i++) b.step(1/30);
    return objective();
  };
  return {game,b,tutorial,objective,advance};
}

test("practice waits for the player, tolerates a refund and uses real capture progress",()=>{
  const {b,tutorial,objective,game,advance}=lesson();
  const [sword]=b.army(0),grove=tutorial.grove;
  assert.equal(advance(10).target,sword);
  assert.equal(b.time,0);
  assert.deepEqual(b.bots,[]);
  assert.equal(b.army(1).length,0);
  game.selected.add(sword);
  assert.equal(objective().target,grove);
  b.command([sword],grove);
  assert.equal(advance(.5).n,2);
  b.command([sword],sword,null,true);
  assert.equal(advance(4).target,grove);
  b.command([sword],grove);
  assert.equal(advance(12).target,"bow");
  const order=b.recruit(0,"bow");
  assert.equal(advance(1).symbol,"hourglass");
  assert.ok(b.cancelTraining(0,0,order.id));
  assert.equal(objective().target,"bow");
  b.recruit(0,"bow");
  const join=advance(ROSTER.bow.build+.1);
  assert.equal(join.n,4);
  assert.equal(join.target.type,"bow");
  assert.match(join.hint,/Shift/);
  assert.match(tutorial.objective(game,true).hint,/Hold/);
  game.selected=new Set(b.army(0));
  assert.equal(objective().target,"saveGroup");
  game.groups.slots=[[sword.id],[sword.id],[sword.id],[sword.id]];
  assert.equal(objective().target,"group1");
  assert.deepEqual(new Battle().bots,[1]);
});

for(const flank of [-1,1]) for(const type of ["sword","bow","pike","horse"]) {
  test("early "+type+", group 2, bridge "+flank+", a long pause and a complete practice siege",()=>{
    const {b,tutorial,game,objective,advance}=lesson();
    const flag=tutorial.flags.find(s=>Math.sign(s.z)===flank);
    assert.ok(b.recruit(0,type));
    advance(ROSTER[type].build+.1);
    const units=b.army(0);
    game.selected=new Set(units);
    game.groups.slots[1]=units.map(u=>u.id);
    b.command(units,tutorial.grove);
    assert.equal(advance(16).n,5);
    b.command(units,flag);
    assert.equal(advance(.2).n,5);
    assert.equal(tutorial.flag,flag);
    assert.equal(advance(17).target,flag);
    game.site.index=b.towers.indexOf(flag);
    assert.equal(objective().target,"buildTower");
    assert.ok(b.buildTower(0,game.site.index));
    game.site.index=null;
    assert.equal(advance(.1).target,"clear");
    game.selected.clear();
    assert.equal(advance(TOWER.build+20).target,"group2");
    const scout=tutorial.scout;
    assert.equal(scout.hp,84);
    assert.ok(b.visible(0,scout));
    assert.ok(distance(flag,scout)>TOWER.range);
    game.selected=new Set(units);
    tutorial.recall(units);
    assert.equal(objective().target,scout);
    assert.equal(b.army(1).length,1);
    assert.equal(b.keeps[1].hp,b.keeps[1].max);
    b.command(units,scout,scout);
    for(let i=0;i<60 && scout.hp>0;i++) advance(.25);
    assert.equal(objective().target,"attack");
    assert.equal(b.keeps[1].hp,60);
    b.command(units,b.keeps[1],b.keeps[1]);
    advance(22);
    assert.equal(b.winner,0);
    assert.equal(b.army(1).length,0);
  });
}
