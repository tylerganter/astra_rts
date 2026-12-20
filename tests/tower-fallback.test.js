import {test} from "node:test";
import assert from "node:assert/strict";
import {ROSTER,TOWER} from "../src/battle.js";
import {defendBridge} from "./tower-fallback.mjs";

test("A half-strength archer can regroup at the bridge before a sword and pike raid",()=>{
  const raid={guard:"bow",health:.5,lead:10,attack:["sword","pike"]};
  const exposed=defendBridge(raid,false),rested=defendBridge(raid);
  assert.equal(exposed.beforeRaid,ROSTER.bow.hp/2);
  assert.equal(exposed.held,false);
  assert.ok(rested.beforeRaid>exposed.beforeRaid && rested.beforeRaid<ROSTER.bow.hp);
  assert.ok(rested.held && rested.guardHP>0);
  assert.ok(rested.towerHP>0 && rested.towerHP<TOWER.hp);
});

test("Retreating earlier lets battered cavalry hold against fresh cavalry with fewer repairs",()=>{
  const raid={guard:"horse",health:.25,lead:10,attack:["horse"]};
  const exposed=defendBridge(raid,false),late=defendBridge(raid);
  const early=defendBridge({...raid,lead:20});
  assert.equal(exposed.held,false);
  assert.ok(late.held && early.held);
  assert.ok(early.beforeRaid>late.beforeRaid && late.beforeRaid>exposed.beforeRaid);
  assert.ok(early.towerHP>late.towerHP && late.towerHP>0);
});
