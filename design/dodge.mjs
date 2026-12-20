// Can a single squad escape a centered Meteor on clear ground?
// Use the real order, movement and impact loop. Vary only the local shot's
// travel time and the tick when an unobstructed move is ordered.
import {Battle, TYPES, ROSTER} from "../src/battle.js";

function dodge(type, windup, reaction) {
  const b = new Battle(0, 1, true);
  b.units.length = 0;
  const u = b.spawn(0, type, -10, -7);
  b.cast("meteor", {x: u.x, z: u.z}, 1);
  const shot = b.shots[0];
  if (windup != null) shot.end = windup;
  for (let i = 0; b.shots.includes(shot); ++i) {
    if (i === Math.round(reaction * 30)) b.command([u], {x: -10, z: 8});
    b.step(1 / 30);
  }
  return u.hp === ROSTER[type].hp ? "escaped" : "hit";
}

const trials = [];
for (const windup of [null, 2.8, 3.2]) {
  for (const delay of [0, .5, .8, 1]) {
    const row = {windup: windup ?? "live", delay};
    for (const type of TYPES) row[type] = dodge(type, windup, delay);
    trials.push(row);
  }
}
console.table(trials);
