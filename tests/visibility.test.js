import test from "node:test";
import assert from "node:assert/strict";
import {Battle,direction} from "../src/battle.js";
import {showKeep,showShot,showEvent} from "../src/visibility.js";

for(const side of [0,1]) {
  test(`side ${side}: castle effects follow sight at the wall, on retreat and at match end`,()=>{
    const b=new Battle(side),foe=b.enemy,keep=b.keeps[foe],scout=b.army(side)[0];
    const point={x:keep.x,z:keep.z};
    const bolt={kind:"bolt",side:foe,from:point,to:scout};
    const arrows={kind:"arrows",side,from:scout,to:point};
    const impact={kind:"hit",side:foe,source:"bolt",x:scout.x,z:scout.z};
    const visible=expected=>{
      assert.equal(showKeep(b,b.keeps[side]),true);
      assert.equal(showKeep(b,keep),expected);
      assert.equal(showShot(b,bolt),expected);
      assert.equal(showShot(b,arrows),expected);
      assert.equal(showEvent(b,impact),expected);
      assert.equal(showEvent(b,{kind:"bow",side:foe,...point}),expected);
      assert.equal(showEvent(b,{kind:"hit",side,source:"arrows",...point}),expected);
      assert.equal(showEvent(b,{kind:"fall",side:foe,...point}),expected);
      assert.equal(showEvent(b,{kind:"upgrade",side:foe,...point}),false);
    };
    visible(false);
    scout.x=keep.x-direction(side)*(b.sight(scout)+2);
    assert.equal(b.visible(side,point),false,"the wall is closer than the center");
    visible(true);
    scout.x=-direction(side);
    visible(false);
    b.winner=foe;
    visible(false);
  });
  test(`side ${side}: a blind order or spell shows only the chosen location`,()=>{
    const b=new Battle(side),rival=b.army(b.enemy)[0];
    const point={x:rival.x,z:rival.z};
    assert.equal(showEvent(b,{kind:"order",...point}),true);
    assert.equal(showShot(b,{kind:"meteor",side,to:point}),true);
    assert.equal(showEvent(b,{kind:"meteor",side,...point}),true);
    assert.equal(showShot(b,{kind:"meteor",side:b.enemy,to:point}),false);
    assert.equal(showEvent(b,{kind:"fall",side:b.enemy,...point}),false);
    assert.equal(showEvent(b,{kind:"hit",side,source:"arrows",...point}),false);
    assert.equal(showShot(b,{kind:"arrows",side,from:b.army(side)[0],to:rival}),false);
    assert.equal(showEvent(b,{...b.towers[0],kind:"capture",side:b.enemy}),true);
  });
}
