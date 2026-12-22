import test from "node:test";
import assert from "node:assert/strict";
import {Battle,POWER_TIERS,ROSTER,trainingSchedule} from "../src/battle.js";
import {REVIVAL_TIME} from "../src/heroes.js";
import {CommanderView,frame,startView,applyFrame,perform,validState} from "../src/network.js";

for(const [map,side,level,before,after] of [[0,1,1,6,5.4],[7,3,2,5.4,4.8]]) {
  test(`Castle ${level} retimes the guest's active and waiting squads across reconnects`,()=>{
    const b=new Battle(0,1,true,{map,factions:side===1?[0,2]:[0,2,1,2]});
    const view=new CommanderView(side);
    const send=action=>perform(b,side,action,view);
    const recruit=type=>send({kind:"recruit",type});
    const snapshot=()=>{
      const state=JSON.parse(JSON.stringify(frame(b,0,view)));
      assert.ok(validState(state,side));
      return state;
    };
    b.gold[side]=4000;
    b.started=true;
    b.earn(side,POWER_TIERS[0]);
    // Cover a normal summon in the duel and a returning hero in the FFA.
    if(level===2) {
      assert.ok(send({kind:"upgrade",type:"castle"}));
      b.advanceResearch(side,b.research[side].duration);
      assert.ok(recruit("marina"));
      b.train(side,ROSTER.marina.build);
      const hero=b.army(side).find(u=>u.type==="marina");
      b.hurt(hero,hero.hp,true,true,0);
    }
    assert.ok(send({kind:"upgrade",type:"castle"}));
    const elapsed=before/2;
    b.advanceResearch(side,b.research[side].duration-elapsed);
    const first=recruit("horse"),hero=recruit("marina"),next=recruit("horse");
    b.train(side,elapsed);
    const summon=level===2?REVIVAL_TIME:ROSTER.marina.build;
    const heroRow=["marina",summon-elapsed,hero.id];
    const pending=snapshot();
    assert.deepEqual(pending.queue,[["horse",before/2,first.id],heroRow,["horse",before,next.id]]);
    const guest=startView(side,pending);

    b.advanceResearch(side,elapsed);
    const upgraded=snapshot();
    assert.ok(validState(upgraded,side,guest));
    assert.deepEqual(upgraded.queue,[["horse",after/2,first.id],heroRow,["horse",after,next.id]]);
    assert.deepEqual(frame(b,0,new CommanderView(0)).queue,[]);
    applyFrame(guest,upgraded);
    const resumed=startView(side,upgraded);
    for(const client of [guest,resumed]) {
      assert.equal(client.upgrades[side].castle,level);
      assert.equal(client.buildTime(side,"horse"),after);
      assert.equal(client.buildTime(side,"marina"),summon);
      assert.deepEqual(client.queues[side],b.queues[side]);
      const eta=trainingSchedule(client.queues[side]).map(item=>item.eta);
      assert.deepEqual(eta,[after/2,summon-elapsed,after/2+after]);
    }

    // A delayed tap must not refund the new cavalry now in the same slot.
    const last=recruit("horse"),gold=b.gold[side];
    b.train(side,after/2);
    const cancel={kind:"cancel",index:2,id:resumed.queues[side][2].id};
    assert.equal(send(cancel),false);
    assert.equal(b.gold[side],gold);
    assert.ok(send({...cancel,index:1}));
    applyFrame(resumed,snapshot());
    assert.equal(resumed.gold[side],gold+ROSTER.horse.cost);
    assert.deepEqual(resumed.queues[side].map(q=>q.id),[hero.id,last.id]);
    assert.equal(resumed.queues[side][1].remaining,after);
    assert.equal(resumed.army(side).filter(u=>u.type==="horse").length,1);
  });
}
