import test from "node:test";
import assert from "node:assert/strict";
import {
  SEAT_COLORS, SEAT_LIGHTS, SEAT_SHADES, paletteSlots, teamColors, teamLights, teamShades
} from "../src/team-colors.js";

const palettes=[[teamColors,SEAT_COLORS],[teamLights,SEAT_LIGHTS],[teamShades,SEAT_SHADES]];

test("the default neon palette works before a battle or faction lineup exists",()=>{
  assert.deepEqual(SEAT_COLORS,["#5dff52","#ff399c","#30bdff","#ffed39"]);
  for(const [read,row] of palettes) {
    assert.equal(new Set(row).size,4);
    assert.deepEqual(read(),row.slice(0,2));
    for(const players of [2,3,4]) {
      for(const state of [{players},{map:{players}},{terrain:{players}}])
        assert.deepEqual(read(state),row.slice(0,players));
    }
  }
});

test("each faction keeps its color and mirrors get spare colors in all 336 lineups",()=>{
  let count=0;
  for(const players of [2,3,4]) for(let n=0;n<4**players;n++) {
    const factions=Object.freeze(Array.from({length:players},(_,i)=>(n>>(i*2))&3));
    const slots=paletteSlots(factions);
    assert.equal(slots.length,players);
    assert.equal(new Set(slots).size,players,`Duplicate color in ${factions}`);
    const extras=[];
    factions.forEach((f,i)=>{
      if(factions.indexOf(f)===i) assert.equal(slots[i],f,`Faction lost its color in ${factions}`);
      else extras.push(slots[i]);
    });
    const spare=[0,1,2,3].filter(i=>!factions.includes(i));
    assert.deepEqual(extras,spare.slice(0,extras.length),`Wrong mirror colors in ${factions}`);
    for(const [read,row] of palettes)
      assert.deepEqual(read({factions}),slots.map(i=>row[i]),`Wrong ${read.name} in ${factions}`);
    count++;
  }
  assert.equal(count,336);
});

test("a rematch can reclaim a mirror's spare color without repainting the previous match",()=>{
  const world={factions:[2,2,1,3]};
  const first=teamColors(world);
  assert.deepEqual(paletteSlots(world.factions),[2,0,1,3]);
  world.factions[2]=0;
  assert.deepEqual(paletteSlots(world.factions),[2,1,0,3]);
  assert.deepEqual(teamColors(world),[2,1,0,3].map(i=>SEAT_COLORS[i]));
  assert.deepEqual(first,[2,0,1,3].map(i=>SEAT_COLORS[i]));
});

test("filling open seats with bots preserves every human's lobby color",()=>{
  for(const lobby of [[1,1,null],[1,1,null,null],[2,null,2,2],[null,3,null,3]]) {
    const factions=[...lobby];
    for(const [i,f] of factions.entries()) if(f===null)
      factions[i]=SEAT_COLORS.findIndex((_,id)=>!factions.includes(id));
    assert.deepEqual(teamColors({factions:lobby}),teamColors({factions}));
  }
});
