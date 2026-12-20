import {test} from "node:test";
import assert from "node:assert/strict";
import {Battle} from "../src/battle.js";
import {frame,perform,CommanderView,validState,startView} from "../src/network.js";

test("four commanders see their own recruitment tiers and cannot queue ahead of research",()=>{
  const b=new Battle(0,1,true,{map:7,factions:[0,1,2,3]});
  b.started=true;
  for (const side of b.seats) {
    b.gold[side]=4000;
    const view=new CommanderView(side);
    const sync=()=>{
      const wire=JSON.parse(JSON.stringify(frame(b,0,view)));
      assert.ok(validState(wire,side));
      return startView(side,wire);
    };
    for(const type of b.roster(side).slice(4)) {
      const train={kind:"recruit",type};
      assert.ok(perform(b,side,{kind:"upgrade",type:"castle"},view));
      const gold=b.gold[side];
      assert.match(sync().recruitError(side,type),/castle/i);
      assert.equal(perform(b,side,train,view),null);
      assert.equal(b.gold[side],gold);
      b.advanceResearch(side,b.research[side].duration);
      assert.equal(sync().recruitError(side,type),null);
      assert.ok(perform(b,side,train,view));
      const local=sync();
      assert.equal(local.queues[side].at(-1).type,type);
      for(const other of b.seats) if(other!==side) assert.equal(local.queues[other].length,0);
      b.train(side,100);
    }
  }
});
