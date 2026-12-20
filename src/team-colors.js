// Colors identify a player, independent of their faction or their opponent.
export const SEAT_COLORS=["#5bffd4","#ff84ba","#ffce55","#b69cff"];
const duelColors=["#35efce","#ff5d9f"];
export const teamColors=map=>map?.players>2?SEAT_COLORS:duelColors;
