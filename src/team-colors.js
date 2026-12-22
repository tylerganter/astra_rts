// Faction colors in roster order. An owner keeps the same color wherever
// they start. Mirror opponents get an unused color after the first pick.
export const SEAT_COLORS=["#5dff52","#ff399c","#30bdff","#ffed39"];
export const SEAT_LIGHTS=["#b7ffa4","#ffabd3","#9aeaff","#fff7a2"];
export const SEAT_SHADES=["#15803e","#be185d","#1160c7","#b8710c"];
const sets=new Map();
const indices=SEAT_COLORS.map((_,i)=>i);
function palette(factions) {
  const key=factions.join(",");
  let result=sets.get(key);
  if(!result) {
    // Reserve each present faction's own color, then the factions the
    // host would place into open seats, before assigning mirror colors.
    const spare=indices.filter(i=>!factions.includes(i));
    const lineup=factions.map(f=>f===null?spare.shift():f);
    const slots=lineup.map((f,i)=>lineup.indexOf(f)===i?f:spare.shift());
    const row=colors=>slots.map(index=>colors[index]);
    result={slots,colors:row(SEAT_COLORS),lights:row(SEAT_LIGHTS),shades:row(SEAT_SHADES)};
    sets.set(key,result);
  }
  return result;
}
export const paletteSlots=factions=>palette(factions).slots;
const get=game=>palette(game?.factions??indices.slice(0,game?.players??game?.map?.players??game?.terrain?.players??2));
export const teamColors=game=>get(game).colors;
export const teamLights=game=>get(game).lights;
export const teamShades=game=>get(game).shades;
