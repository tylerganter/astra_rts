import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle,POWER_TIERS,ROSTER,trainingSchedule} from "../src/battle.js";
import {REVIVAL_TIME} from "../src/heroes.js";

const tick=1/30;
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" should be "+expected);
function match() {
  const b=new Battle(0,1,true,{map:7,factions:[2,0,3,1]});
  b.gold.fill(9999);
  return b;
}
function complete(b,side,kind="castle") {
  assert.ok(b.upgrade(side,kind));
  b.advanceResearch(side,b.research[side].duration);
}

test("each castle level saves 10% of base training time for every faction, including newly unlocked units",()=>{
  const b=match();
  const base=Object.fromEntries(Object.entries(ROSTER).map(([type,s])=>[type,s.build]));
  for(const side of b.seats) {
    for(const [rank,factor] of [1,.9,.8].entries()) {
      if(rank) complete(b,side);
      for(const type of b.roster(side)) {
        const unlock=ROSTER[type].castle;
        if(unlock>rank) {
          close(b.buildTime(side,type),base[type]*(1-.1*unlock));
          assert.equal(b.recruit(side,type),null);
          continue;
        }
        const expected=base[type]*factor;
        close(b.buildTime(side,type),expected);
        const job=b.recruit(side,type);
        close(job.remaining,expected);
        assert.ok(b.cancelTraining(side,0,job.id));
      }
      const hero=b.heroType(side);
      assert.equal(b.buildTime(side,hero),base[hero]);
    }
  }
  const rematch=match();
  for(const side of rematch.seats) {
    assert.equal(rematch.recruit(side,"sword").remaining,base.sword);
    for(const type of rematch.roster(side)) assert.equal(ROSTER[type].build,base[type]);
  }
});

test("completed upgrades preserve the trained fraction and shorten the entire remaining queue for that commander only",()=>{
  const b=match(),side=3;
  const horse=b.recruit(side,"horse"),bow=b.recruit(side,"bow"),other=b.recruit(0,"horse");
  const full=ROSTER.horse.build,archers=ROSTER.bow.build;
  // Advance the two clocks independently to test both transitions on the same jobs.
  b.train(side,full/2);
  assert.ok(b.upgrade(side,"castle"));
  b.advanceResearch(side,b.research[side].duration-tick);
  close(b.buildTime(side,"horse"),full);
  close(horse.remaining,full/2);
  close(bow.remaining,archers);
  b.advanceResearch(side,tick);
  close(horse.remaining,full*.9/2);
  close(bow.remaining,archers*.9);
  b.train(side,full*.9/6);
  complete(b,side);
  const lastThird=full*.8/3;
  close(horse.remaining,lastThird);
  close(bow.remaining,archers*.8);
  close(trainingSchedule(b.queues[side])[1].eta,lastThird+archers*.8);
  assert.equal(other.remaining,full);
  assert.equal(b.buildTime(0,"horse"),full);
  b.train(side,lastThird-tick);
  assert.equal(b.recruited[side],0);
  b.train(side,2*tick);
  assert.equal(b.army(side).at(-1).type,"horse");
  close(bow.remaining,archers*.8-tick);
});

test("a parallel hero summon and revival keep their full clocks through castle research",()=>{
  const b=match(),side=2,type=b.heroType(side);
  b.earn(side,POWER_TIERS[0]);
  for(const revival of [false,true]) {
    const seconds=revival?REVIVAL_TIME:ROSTER[type].build;
    const before=b.buildTime(side,"pike");
    const order=revival?[type,"pike"]:["pike",type];
    for(const unit of order) assert.ok(b.recruit(side,unit));
    b.train(side,1);
    complete(b,side);
    assert.equal(b.buildTime(side,type),seconds);
    const schedule=trainingSchedule(b.queues[side]);
    close(schedule[order.indexOf(type)].eta,seconds-1);
    close(schedule[order.indexOf("pike")].eta,(1-1/before)*b.buildTime(side,"pike"));
    b.train(side,seconds-1-tick);
    assert.equal(b.army(side).at(-1).type,"pike");
    assert.ok(!b.army(side).some(u=>u.type===type));
    b.train(side,tick);
    const hero=b.army(side).at(-1);
    assert.equal(hero.type,type);
    if(!revival) b.hurt(hero,hero.max,true,true,0);
  }
});

test("canceling after an upgrade refunds the original price and reordering starts fresh at the new speed",()=>{
  const b=match(),side=1;
  const first=b.recruit(side,"bow"),next=b.recruit(side,"pike");
  b.train(side,1);
  complete(b,side);
  const balance=b.gold[side];
  assert.ok(b.cancelTraining(side,0,first.id));
  assert.equal(b.gold[side],balance+ROSTER.bow.cost);
  assert.equal(b.cancelTraining(side,0,first.id),false);
  const replacement=b.recruit(side,"bow");
  assert.equal(b.gold[side],balance);
  assert.notEqual(replacement.id,first.id);
  complete(b,side,"armor");
  close(next.remaining,ROSTER.pike.build*.9);
  close(replacement.remaining,ROSTER.bow.build*.9);
});
