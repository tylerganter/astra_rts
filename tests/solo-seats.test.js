import test from "node:test";
import assert from "node:assert/strict";
import {REALMS} from "../src/battle.js";
import {MAPS} from "../src/maps.js";
import {sides,soloBattle} from "../src/menus.js";

test("every solo duel keeps its commander on the left, including mirrors and new layouts",()=>{
  for(const {id:map,players} of MAPS) {
    if(players!==2)continue;
    for(const faction of REALMS.keys()) for(const opponent of REALMS.keys()){
      // An earlier choice of starting point on a larger map must not leak in.
      const draft={map,faction,opponent,side:3,difficulty:1};
      const first=soloBattle(draft);
      first.started=true;
      assert.deepEqual(sides(draft),[faction,opponent]);
      for(const battle of [first,soloBattle(draft,first)]){
        assert.equal(battle.player,0);
        assert.deepEqual(battle.factions,[faction,opponent]);
        assert.deepEqual(battle.bots,[1]);
        assert.ok(battle.keeps[0].x<0 && battle.keeps[1].x>0);
        assert.ok(battle.army(0)[0].x<0 && battle.army(1)[0].x>0);
      }
    }
  }
});

test("three and four player maps respect the selected start even when previewing a duel",()=>{
  for(const {id:map,players} of MAPS){
    if(players<=2) continue;
    for(let side=0;side<players;side++) for(const faction of REALMS.keys()){
      const draft={map,side,faction,opponent:0,difficulty:1,order:[3,0,1,2],teams:players===4};
      assert.deepEqual(sides(draft,0),[faction,0]);
      const battle=soloBattle(draft);
      assert.equal(battle.player,side);
      assert.equal(battle.factions[side],faction);
      assert.equal(battle.bots.includes(side),false);
      assert.equal(battle.teams,draft.teams);
    }
  }
});
