// Both browsers read the same authoritative simulation. A local
// Battle is kept only as a render model, preserving squad identities for taps.
import { Battle, DRAW, REALMS, ROSTER, rosterFor, MAX_SQUADS, KEEP_HP, BUFF, TOWER, CAMP, KNOCKDOWN, UPGRADES, MAGIC, POWER_TIERS, powerChoices } from "./battle.js";
import {HERO_TYPES,HERO_XP,REVIVAL_TIME,heroLevel,heroHealth} from "./heroes.js";
import {MAPS,mapFor,mapLayouts,partnerSeat,supportsTeams,drawLayout as nextLayout} from "./maps.js";
import {t} from "./i18n.js";
import {arrowStats} from "./arrows.js";
import {showEvent, showShot, showZone} from "./visibility.js";

// Increment when a snapshot or order becomes incompatible. Public peer IDs
// and same-tab invite channels also carry this version before a seat is taken.
export const DUEL_VERSION=25;
export const versionError="These games use different versions. Refresh both games and create a new invite.";
export const versionMessage=()=>t(versionError,"Le versioni del gioco sono diverse. Ricaricate entrambe le pagine e create un nuovo invito.");
export const validMap=id=>Number.isInteger(id) && id>=0 && id<MAPS.length;
export const validFaction=id=>Number.isInteger(id) && id>=0 && id<REALMS.length;
export const validSeat=(id,map=0)=>validMap(map) && Number.isInteger(id) && id>=0 && id<MAPS[map].players;
export const validTeams=(teams,map)=>typeof teams==="boolean" && (!teams || supportsTeams(MAPS[map]));
export const validPreference=(preference,teams)=>preference==="any" || (teams===true && (preference==="ally" || preference==="rival"));
export const fitsPreference=(side,host,preference)=>preference==="any" ||
  (side===partnerSeat(host)?preference==="ally":preference==="rival");
export const modeError="This invite doesn’t match the room’s game mode. Ask the host for a new invite.";
export const seatError=preference=>preference==="ally" ?
  "The host’s team is full. Try joining as a rival." : "The rival team is full. Try joining the host’s team.";
export {nextLayout};
// The host's faction stays private until both players commit. The map is
// shown to the guest and checked against the actual room before admission.
export const invitationParams=(code,map,teams=false)=>new URLSearchParams({
  join:code,v:DUEL_VERSION,map,...(teams?{teams:1}:{})
}).toString();

export function validRoster(msg,map,teams,faction,side,host) {
  const n=MAPS[map].players;
  return n>2 && msg.teams===teams && msg.side===side && msg.host===host &&
    Array.isArray(msg.factions) && msg.factions.length===n && msg.factions[side]===faction &&
    validFaction(msg.factions[host]) && msg.factions.every(f=>f===null || validFaction(f)) &&
    Array.isArray(msg.connected) && msg.connected.length===n && msg.connected[side] &&
    msg.connected.every((v,i)=>typeof v==="boolean" && (!v || msg.factions[i]!==null));
}

// LAN servers speak the same protocol to both players. Translate the existing
// server messages on receipt so each player gets their own language.
export function serverMessage(message) {
  if (message===versionError) return versionMessage();
  const italian={
    [modeError]:"La modalità dell’invito non corrisponde a quella della stanza. Chiedi un nuovo invito a chi l’ha creata.",
    [seatError("ally")]:"La squadra di chi ha creato la stanza è al completo. Prova a entrare come avversario.",
    [seatError("rival")]:"La squadra avversaria è al completo. Prova a entrare come alleato.",
    "This server is full. Please try again later.":"Il server è pieno. Riprova più tardi.",
    "The invitation could not be generated.":"Impossibile creare l’invito.",
    "This invite has expired. Ask your friend for a new code.":"L’invito è scaduto. Chiedi un nuovo codice al tuo amico.",
    "Two commanders are already playing in this room.":"In questa stanza ci sono già due giocatori.",
    "This room is full.":"La stanza è piena.",
    "A player left the match.":"Un giocatore ha lasciato la partita.",
    "Your place in the room expired.":"Il tuo posto nella stanza non è più disponibile.",
    "Could not open this room.":"Impossibile aprire questa stanza.",
    "Unable to open this room.":"Impossibile aprire questa stanza.",
    "Your friend left the room.":"Il tuo amico ha lasciato la stanza.",
    "A player disconnected.":"Un giocatore si è disconnesso.",
    "Your friend disconnected.":"Il tuo amico si è disconnesso.",
    "The game server stopped.":"Il server di gioco è stato arrestato."
  };
  return Object.hasOwn(italian,message)?t(message,italian[message]):
    t("Could not connect to this room. Please try again.","Impossibile connettersi alla stanza. Riprova.");
}

export function joinCode() {
  return (new URLSearchParams(location.search).get("join") || "").trim().toUpperCase();
}
export function isServer() { return /^https?:$/.test(location.protocol); }
export async function probeServer() {
  if (!isServer()) return false;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),3000);
  try {
    const response=await fetch(new URL("/lan",location.href),{signal:controller.signal,cache:"no-store"});
    return response.ok && (await response.json()).dawnford===1;
  } catch { return false; }
  finally { clearTimeout(timeout); }
}

// Validate against the room's map, never a size supplied by a command.
export const validRally=(x,z,map=0)=>validMap(map) && Number.isFinite(x) && Number.isFinite(z)
  && Math.abs(x)<=26*MAPS[map].scale && Math.abs(z)<=MAPS[map].maxZ;

const spellNames=Object.keys(MAGIC);
const effectNames=spellNames.filter(name=>["buff","curse","instant"].includes(MAGIC[name].kind));
const spellSchools=REALMS.map((_,faction)=>powerChoices(faction).flat());
// A projectile may outlive its shooter or cross the fog. Check the firing
// faction's roster without requiring the shooter to appear in this frame.
const shotKinds=REALMS.map((_,faction)=>{
  const units=[...rosterFor(faction),HERO_TYPES[faction]];
  return new Set(["tower","bolt","stone","meteor",...(faction===2?["arc"]:[]),...units.map(type=>ROSTER[type].shot).filter(Boolean)]);
});
const validSource=(f,side,kind)=>validSeat(side,f.map) && shotKinds[f.factions[side]].has(kind);
const teammate=(f,side,other)=>f.teams && side!==undefined && partnerSeat(side)===other;

const rank=n=>Number.isInteger(n) && n>=0 && n<=2;
const timer=n=>Number.isFinite(n) && n>=0;
function validProject(row) {
  return row===null || Array.isArray(row) && row.length===3
    && typeof row[0]==="string" && Object.prototype.hasOwnProperty.call(UPGRADES,row[0])
    && timer(row[1]) && row[1]>0 && timer(row[2]) && row[2]<=row[1];
}
const upgradeTypes=["weapon","armor","castle","arrow"];
function validReservation(f) {
  if(f.queuedResearch===null) return true;
  const q=f.queuedResearch;
  if(!f.research || !Array.isArray(q) || q.length!==2 || !Number.isSafeInteger(q[1]) || q[1]<1) return false;
  const i=upgradeTypes.indexOf(q[0]);
  return i>=0 && f.upgrades[i]+Number(f.research[0]===q[0])<2;
}
function validCamps(f,sites,side) {
  if(!Array.isArray(f.camps) || f.camps.length>f.factions.length) return false;
  const owners=new Set();
  for(const row of f.camps) {
    if(!Array.isArray(row) || row.length!==4) return false;
    const [i,charges,build,paused]=row;
    if(!Number.isInteger(i) || !sites[i]?.grove || !f.defenses[i] ||
       !Number.isInteger(charges) || charges<1 || charges>CAMP.charges ||
       !timer(build) || build>CAMP.build || (build>0 && charges!==CAMP.charges) || typeof paused!=="boolean") return false;
    const owner=f.shrines[i][0];
    if(owners.has(owner) || (paused && side!==undefined && owner!==side)) return false;
    owners.add(owner);
  }
  return true;
}
// LAN and WebRTC use the same wire format. Ability IDs are data, never
// arbitrary object keys supplied by the remote player.
function validCast(name,caster,side,f) {
  if (name==="meteor" || name==="watch" || !validSeat(caster,f.map) || !spellSchools[f.factions[caster]].includes(name)) return false;
  return side===undefined || (caster===side ? f.powers.includes(name) : name!=="scout" || teammate(f,side,caster));
}
function validPowers(f,side) {
  if (!Number.isSafeInteger(f.points) || f.points<0 ||
      !Array.isArray(f.powers) || f.powers.length>POWER_TIERS.length) return false;
  const choicesFit=s=>validSeat(s,f.map) && f.powers.every((id,i)=>f.points>=POWER_TIERS[i] && powerChoices(f.factions[s])[i].includes(id));
  if (side===undefined ? !f.factions.some((_,i)=>choicesFit(i)) : !choicesFit(side)) return false;
  return Array.isArray(f.spells) && f.spells.length===spellNames.length &&
    f.spells.every((cd,i)=>timer(cd) && cd<=MAGIC[spellNames[i]].cd && (cd===0 || f.powers.includes(spellNames[i]))) &&
    Array.isArray(f.zones) && f.zones.length<=POWER_TIERS.length*f.factions.length &&
    f.zones.every(row=>Array.isArray(row) && row.length===6 && !effectNames.includes(row[0]) && validCast(row[0],row[1],side,f) &&
      validRally(row[2],row[3],f.map) && timer(row[4]) && timer(row[5]) && row[5]>row[4]);
}
// The wearer can be visible while the caster is hidden. Check that a
// commander on the right team could apply this effect without naming them.
function validEffects(f,side) {
  if(f.effects===undefined) return true;
  if(!Array.isArray(f.effects) || f.effects.length>f.units.length*effectNames.length) return false;
  const owners=new Map(f.units.map(([id,owner])=>[id,owner])),seen=new Set();
  for(const row of f.effects) {
    if(!Array.isArray(row) || row.length!==3) return false;
    const [id,name,end]=row,owner=owners.get(id);
    if(owner===undefined || !effectNames.includes(name) || !timer(end) || end<=f.time) return false;
    const spec=MAGIC[name],key=id+":"+name;
    if(seen.has(key) || end-f.time>(spec.flash??spec.duration)+1e-8) return false;
    seen.add(key);
    if(!f.factions.some((faction,caster)=>{
      const friendly=caster===owner || teammate(f,caster,owner);
      if(spec.kind==="curse" ? friendly : !friendly) return false;
      return (caster===side?f.powers:spellSchools[faction]).includes(name);
    })) return false;
  }
  return true;
}
const validLevel=level=>Number.isInteger(level) && level>=1 && level<=HERO_XP.length;
const fieldable=(faction,type)=>rosterFor(faction).includes(type) || type===HERO_TYPES[faction];
function validEvent(e,side,f) {
  if (typeof e?.kind!=="string" || !Number.isFinite(e.x) || !Number.isFinite(e.z) ||
      (e.side!==undefined && !validSeat(e.side,f.map)) || e.source!==undefined && e.kind!=="hit") return false;
  if (e.kind==="hero") return validSeat(e.side,f.map) && e.name===HERO_TYPES[f.factions[e.side]] &&
    validLevel(e.level) && ["skill","ultimate","arrival","revive","rank"].includes(e.action) &&
    (e.action!=="ultimate" || e.level===5) && (e.action!=="rank" || e.level>1) &&
    Number.isFinite(e.radius) && e.radius>=0 && e.radius<=7;
  if (e.kind==="upgrade") return validSeat(e.side,f.map) && (side===undefined || side===e.side)
    && typeof e.upgrade==="string" && Object.prototype.hasOwnProperty.call(UPGRADES,e.upgrade)
    && rank(e.level) && e.level>0;
  if (e.kind==="hit") return validSource(f,e.side,e.source) && (e.arrow===undefined || e.source==="arrows" && rank(e.arrow));
  if (e.kind==="fall" && e.trampled!==undefined) {
    return validSeat(e.side,f.map) && validRally(e.x,e.z,f.map) &&
      Number.isSafeInteger(e.trampled) && e.trampled>0 && !f.units.some(row=>row[0]===e.trampled) &&
      Number.isFinite(e.angle) && Math.abs(e.angle)<=3.142;
  }
  if (e.kind==="campReady" || e.kind==="campSpent")
    return validSeat(e.side,f.map) && (side===undefined || side===e.side) &&
      mapFor(f.map,f.layout).sites.some(s=>s.grove && s.x===e.x && s.z===e.z);
  if (["capture","lost","build","built","discover"].includes(e.kind))
    return validSeat(e.side,f.map) && (e.kind!=="lost" || typeof e.built==="boolean")
      && (e.kind!=="discover" || side===undefined || side===e.side)
      && mapFor(f.map,f.layout).sites.some(s=>s.x===e.x && s.z===e.z);
  if (e.kind==="power" && e.name==="watch") return validSeat(e.side,f.map) && f.factions[e.side]===2
    && (side===undefined || teammate(f,side,e.side) || (e.side===side && f.powers.includes("watch"))) && validRally(e.x,e.z,f.map);
  if (e.kind==="power") return validCast(e.name,e.side,side,f) && validRally(e.x,e.z,f.map);
  if (e.kind!=="unlock" && e.kind!=="learn") return true;
  return (side===undefined || e.side===side) && Number.isInteger(e.tier) && e.tier>=1 &&
    e.tier<=POWER_TIERS.length && (e.kind==="unlock" || f.powers[e.tier-1]===e.name);
}
function validSite(row,site,f) {
  if (site.hidden && (row===null || Array.isArray(row) && row.length===0)) return true;
  const multi=f.factions.length>2;
  return Array.isArray(row) && row.length===(multi?6:5) && (row[0]===null || validSeat(row[0],f.map))
    && (!multi || row[5]===null || row[0]===null && validSeat(row[5],f.map))
    && Number.isFinite(row[1]) && Math.abs(row[1])<=1 && typeof row[2]==="boolean"
    && timer(row[3]) && typeof row[4]==="boolean" && (!site.grove || !row[2] && !row[3]);
}
// Ownership of bridge flags is public. Damage and visible recoil are visible
// only to their owner and to commanders with an actual scout in range.
function validDefense(row,site) {
  if(row===null) return true;
  return site?.[0]!=null && Array.isArray(row) && row.length===3 &&
    Number.isFinite(row[0]) && row[0]>0 && row[0]<=(site[2]?TOWER.hp:TOWER.wardHP) &&
    timer(row[1]) && row[1]<=.19 && timer(row[2]) && row[2]<=.24;
}
function validUnit(row,f) {
  if (!Array.isArray(row) || row.length!==26 || !validSeat(row[1],f.map) || f.eliminated?.[row[1]] ||
      !fieldable(f.factions[row[1]],row[2])) return false;
  const spec=ROSTER[row[2]],level=row[22];
  if (spec.hero ? !validLevel(level) || row[15]!==heroHealth(spec,level) || row[18] || row[19] || row[20] : level!==0)
    return false;
  const order=row[14];
  return Number.isSafeInteger(row[0]) && row[0]>0 && row.slice(3,14).every(Number.isFinite)
    && Number.isFinite(row[15]) && row[15]>=1 && row[5]>0 && row[5]<=row[15]
    && (order===null || Number.isSafeInteger(order) || Array.isArray(order) && order.length===2 && order.every(Number.isFinite))
    && timer(row[16]) && timer(row[17]) && row[17]<=arrowStats(0,2).venomTime && rank(row[18]) && rank(row[19]) && rank(row[20])
    && timer(row[21]) && row[21]<=3 && timer(row[23]) && row[23]<=4
    && (row[24]===0 || row[24]===1) && timer(row[25]) && row[25]<=arrowStats(1,2).hexTime;
}
// The private record is sent to its commander alone. Other seats only see
// the level worn by a hero currently in sight, never a respawn queue or XP.
function validHero(f,side) {
  if(!Array.isArray(f.hero) || f.hero.length!==3) return false;
  const [xp,open,fallen]=f.hero;
  if(!Number.isFinite(xp) || xp<0 || xp>HERO_XP.at(-1) ||
     typeof open!=="boolean" || typeof fallen!=="boolean" || (!open && (xp>0 || fallen))) return false;
  let seats=0;
  for(const row of f.units) if(row[22]) {
    const owner=row[1];
    if(seats & (1<<owner)) return false;
    seats|=1<<owner;
    if(owner===side && (!open || row[22]!==heroLevel(xp) || fallen)) return false;
  }
  // An eliminated army is removed as a whole, without a separate hero death.
  if(side!==undefined && xp>0 && !fallen && !f.eliminated?.[side] && !(seats & (1<<side))) return false;
  let training=false;
  for(const [type,remaining] of f.queue) if(ROSTER[type].hero) {
    if(fallen && remaining>REVIVAL_TIME) return false;
    if(training || !open || (side!==undefined && (seats & (1<<side)))) return false;
    training=true;
  }
  return true;
}
function validJellies(f,side) {
  if (!Array.isArray(f.jellies) || f.jellies.length>f.factions.length) return false;
  if (!f.jellies.length) return true;
  const ids=new Set(f.units.map(u=>u[0])),owners=new Set();
  for(const row of f.jellies) {
    if (!Array.isArray(row) || row.length!==6) return false;
    const [id,owner,x,z,hp,hit]=row;
    if (!validSeat(owner,f.map) || f.factions[owner]!==2 || (owner===side && !f.powers.includes("watch")) ||
        !Number.isSafeInteger(id) || id<1 || ids.has(id) || owners.has(owner) ||
        !validRally(x,z,f.map) || !(Number.isFinite(hp) && hp>0 && hp<=MAGIC.watch.hp) || !timer(hit) || hit>.19) return false;
    ids.add(id);owners.add(owner);
  }
  return true;
}
// A packet can reference visible units, keeps and known sites. Never accept
// another commander's private order, or a target on the issuing unit's team.
function validOrders(f,side) {
  const owners=new Map();
  f.keeps.forEach((_,i)=>owners.set(-1-i,i));
  f.shrines.forEach((row,i)=>{if(row?.length) owners.set(-100-i,row[0]);});
  for (const [id,owner] of f.units) owners.set(id,owner);
  for (const [id,owner] of f.jellies) owners.set(id,owner);
  for (const row of f.units) {
    const owner=row[1],hold=row[12],target=row[13],order=row[14];
    if (side!==undefined && owner!==side && (hold!==0 || target!==0 || order!==null)) return false;
    for (const id of [target,Array.isArray(order) || order===null?0:order]) {
      if (id===0) continue;
      const other=owners.get(id);
      if (other===undefined || owner===other || teammate(f,owner,other)) return false;
    }
  }
  return true;
}
// Optional visual state, keyed by the observer's visible unit IDs. Old
// clients can still use the normal stun timers and the same unit rows.
function validKnockdowns(f) {
  if(f.knockdowns===undefined) return true;
  if(!Array.isArray(f.knockdowns) || f.knockdowns.length>f.units.length) return false;
  const seen=new Set();
  for(const pair of f.knockdowns) {
    if(!Array.isArray(pair) || pair.length!==3) return false;
    const [id,left,angle]=pair,unit=f.units.find(row=>row[0]===id);
    if(!unit || seen.has(id) || (unit[2]!=="sword" && unit[2]!=="bow") ||
      !timer(left) || left>KNOCKDOWN || !Number.isFinite(angle) || Math.abs(angle)>3.142) return false;
    seen.add(id);
  }
  return true;
}
export function validState(f,side,battle,rematch=false) {
  if (f?.kind!=="frame" || f.version!==DUEL_VERSION || !validMap(f.map) || !validTeams(f.teams,f.map) ||
      !Number.isInteger(f.layout) || f.layout<0 || f.layout>=mapLayouts(f.map)) return false;
  const {sites,players}=mapFor(f.map,f.layout);
  if (side!==undefined && !validSeat(side,f.map)) return false;
  if (players===2 && f.eliminated!==undefined) return false;
  if (players>2) {
    if (!Array.isArray(f.eliminated) || f.eliminated.length!==players ||
        !f.eliminated.every(v=>typeof v==="boolean")) return false;
    const first=f.eliminated.indexOf(false);
    const contested=f.eliminated.some((out,i)=>!out && i!==first && !teammate(f,first,i));
    if (f.winner===null) {
      if (!contested || f.scores!==undefined) return false;
    } else {
      if (contested || f.winner!==(first<0?DRAW:first)) return false;
      if (!Array.isArray(f.scores) || f.scores.length!==players || !f.scores.every(n=>Number.isSafeInteger(n) && n>=0)) return false;
    }
  }
  return Number.isFinite(f.time) && Number.isFinite(f.countdown)
    && Array.isArray(f.factions) && f.factions.length===players && f.factions.every(validFaction)
    && (!battle || battle.player===side && battle.mapId===f.map && battle.teams===f.teams && f.factions.every((id,i)=>battle.factions[i]===id)
      && f.layout===(rematch?nextLayout(f.map,battle.layout):battle.layout))
    && timer(f.gold) && timer(f.kills) && timer(f.recruited)
    && (f.winner===null || validSeat(f.winner,f.map) || f.winner===DRAW)
    && Array.isArray(f.keeps) && f.keeps.length===players
    && f.keeps.every(row=>row===null || Array.isArray(row) && row.length===3 && row.every(Number.isFinite))
    && validPowers(f,side)
    && Array.isArray(f.shrines) && f.shrines.length===sites.length
    && f.shrines.every((row,i)=>validSite(row,sites[i],f))
    && Array.isArray(f.defenses) && f.defenses.length===sites.length
    && f.defenses.every((row,i)=>validDefense(row,f.shrines[i]))
    && validCamps(f,sites,side)
    && Array.isArray(f.units) && f.units.length<=MAX_SQUADS*players
    && f.units.every((row,i)=>validUnit(row,f) && (!i || row[0]>f.units[i-1][0]))
    && validEffects(f,side)
    && validKnockdowns(f)
    && validJellies(f,side)
    && validOrders(f,side)
    && Array.isArray(f.upgrades) && f.upgrades.length===4 && f.upgrades.every(rank)
    && validProject(f.research) && validReservation(f)
    && (f.rally===null || Array.isArray(f.rally) && f.rally.length===2 && validRally(...f.rally,f.map))
    && Array.isArray(f.queue) && f.queue.length<=MAX_SQUADS
    && (!f.queue.length || side===undefined || !f.eliminated?.[side])
    && f.queue.every((row,i)=>Array.isArray(row) && row.length===3 && typeof row[0]==="string"
      && (side===undefined || fieldable(f.factions[side],row[0]))
      && Object.prototype.hasOwnProperty.call(ROSTER,row[0]) && timer(row[1]) && row[1]<=ROSTER[row[0]].build
      && Number.isSafeInteger(row[2]) && row[2]>(i?f.queue[i-1][2]:0))
    && validHero(f,side)
    && Array.isArray(f.events) && f.events.every(e=>validEvent(e,side,f)) && Array.isArray(f.shots)
    && f.shots.every(s=>Array.isArray(s) && validSource(f,s[1],s[0]) && s.slice(2).every(Number.isFinite)
      && (s[0]==="arrows"?s.length===9 && rank(s[8]):s[0]==="stone"?s.length===9 && Math.abs(s[8])===1:s.length===8));
}

// Only relay player intent. The match host owns prices, targets, spell timers,
// army limits, capture progress, combat, victory and both realms' treasury.
export function perform(b,side,action,view=null) {
  if (!action || !validSeat(side,b.mapId) || !b.active(side) || !b.started || b.winner!==null) return;
  const {kind,type,point,ids,target,hold,name,index,id:itemId}=action;
  if (kind==="recruit" && b.availableType(side,type)) return b.recruit(side,type);
  if (kind==="cancel" || kind==="rally") {
    if (action.side!==undefined && action.side!==side) return false;
    if (kind==="rally") {
      if (point===null) return b.setRally(side,null);
      if (!validRally(point?.x,point?.z,b.mapId)) return false;
      return b.setRally(side,{x:point.x,z:point.z});
    }
    // An index may point to a different squad by the time a tap arrives.
    if (!Number.isInteger(index) || index<0 || index>=MAX_SQUADS ||
        !Number.isSafeInteger(itemId) || itemId<=0) return false;
    return b.cancelTraining(side,index,itemId);
  }
  if (kind==="upgrade" && upgradeTypes.includes(type)) {
    // A repeated click sent before the next frame must never buy rank II.
    const level=action.level===undefined ? b.upgrades[side][type]+1 : action.level;
    return level===b.upgradeIndex(side,type)+1 && b.upgrade(side,type);
  }
  if (kind==="cancelUpgrade") return (action.side===undefined || action.side===side) && b.cancelUpgrade(side,itemId);
  if (kind==="camp") return b.buildCamp(side,index);
  if (kind==="campRoute") return b.routeCamp(side,index,action.enabled);
  if (kind==="tower" && Number.isInteger(index) && index>=0 && index<b.towers.length && !b.towers[index].grove)
    return b.buildTower(side,index);
  if (kind==="learn" || kind==="cast") {
    if (!spellNames.includes(name) || (action.side!==undefined && action.side!==side)) return false;
    if (kind==="learn") return b.learn(side,name);
    if (!validRally(point?.x,point?.z,b.mapId)) return false;
    return b.cast(name,{x:point.x,z:point.z},side);
  }
  if (kind!=="order" || !Array.isArray(ids) || !ids.length || ids.length>MAX_SQUADS) return;
  const valid=Number.isFinite(point?.x) && Number.isFinite(point?.z)
    && Math.abs(point.x)<64 && Math.abs(point.z)<64;
  // A selected squad may fall while its order is in transit. Still let the
  // survivors march. Foreign or stale unit IDs can never select a new target.
  const id=u=>view?view.id(u):u.id;
  const group=b.army(side).filter(u=>ids.includes(id(u)));
  if (!group.length) return;
  if (hold===true) return b.command(group,null,null,true);
  if (target!=null) {
    const post=b.towers.find(s=>s.id===target);
    if(post) {
      if(!b.allied(side,post.side) && b.siteVisible(side,post)) b.command(group,null,post);
      return;
    }
    const enemy=[...b.rivals(side),...b.keeps,...b.jellies].find(u=>!b.allied(side,u.side) && b.active(u.side) && id(u)===target);
    // Attack Keep uses a fixed objective even when its walls are in fog.
    if (enemy && (enemy.type==="keep" || b.visible(side,enemy))) b.command(group,null,enemy);
  } else if (valid) b.command(group,{x:point.x,z:point.z});
}

// Each commander sees an independent sequence of IDs, assigned only at
// discovery. IDs issued to your reinforcements never reveal hidden purchases.
export class CommanderView {
  constructor(side) {
    this.side=side;
    this.ids=new WeakMap();
    this.nextId=1;
    this.previous=[];
  }
  discover(u) {
    if (!this.ids.has(u)) this.ids.set(u,this.nextId++);
  }
  id(u) { return u?.type==="keep" || u?.type==="site"?u.id:this.ids.get(u); }
}

const round=n=>Math.round(n*1000)/1000;
const positive=n=>Math.ceil(n*100)/100;
const remaining=n=>Math.max(0,round(n));
const xy=p=>[round(p.x),round(p.z)];

// Project each update on the server. Never send an unseen squad and rely on a
// client-side mask to hide it. Both views read the events before they expire.
export function frame(b,countdown,view) {
  const {side}=view;
  const shown=point=>b.visible(side,point);
  const units=b.units.filter(u=>u.hp>0 && shown(u));
  const previous=view.previous;
  view.previous=units;
  const jellies=b.jellies.filter(shown);
  const time=round(b.time),effects=[];
  for (const u of units) {
    view.discover(u);
    if(u.effects) for(const name of effectNames) {
      const end=round(u.effects[name]??0);
      if(end>time) effects.push([view.id(u),name,end]);
    }
  }
  for (const j of jellies) view.discover(j);
  const targets=new Set([...units,...jellies,...b.keeps,...b.towers.filter(s=>b.siteVisible(side,s))]);
  const targetId=t=>targets.has(t) && !b.allied(side,t.side)?view.id(t):0;
  const keepInSight=b.keeps.map(k=>b.keepVisible(side,k));
  const archers=new Set(units.filter(u=>u.type==="bow").map(u=>u.side));
  const cds=b.cooldownsBySide[side],levels=b.upgrades[side],project=b.research[side],next=b.queuedResearch[side];
  const shots=b.shots.filter(s=>showShot(b,s,side));
  const events=b.events.filter(e=>showEvent(b,e,side)).map(e=>{
    // A fatal charge has no surviving unit row to carry the fall. Only
    // annotate a visible death the client can match to its previous frame.
    if(e.kind==="fall") {
      const u=previous.find(u=>!u.hp && u.knockdown>0 && u.side===e.side && u.x===e.x && u.z===e.z);
      if(u && Number.isFinite(u.knockAngle)) return {...e,trampled:view.id(u),angle:round(u.knockAngle)};
    }
    if (e.kind==="power" || e.kind==="unlock" || e.kind==="learn") {
      const {kind,x,z,side,name,tier}=e;
      return {kind,x,z,side,name,tier};
    }
    // An arrow can land after its shooter vanishes into the fog. The impact
    // stays visible, but cannot advertise an unseen archer's equipment.
    if (e.kind==="hit" && e.source==="arrows" && e.side!==side && !archers.has(e.side)) {
      const {arrow,...impact}=e;
      return impact;
    }
    return e;
  });
  return {
    kind:"frame",version:DUEL_VERSION,countdown,time,winner:b.winner,
    map:b.mapId,layout:b.layout,teams:b.teams,factions:[...b.factions],
    ...(b.multi?{eliminated:[...b.eliminated]}:{}),
    ...(b.multi && b.winner!==null?{scores:[...b.kills]}:{}),
    ...(effects.length?{effects:effects.sort((a,b)=>a[0]-b[0])}:{}),
    ...(units.some(u=>u.knockdown>0)?{knockdowns:units.filter(u=>u.knockdown>0)
      .map(u=>[view.id(u),remaining(u.knockdown),round(u.knockAngle)]).sort((a,b)=>a[0]-b[0])}:{}),
    units:units.map(u=>{
      const own=u.side===side,order=own?u.order:null;
      // Only send equipment that this visible squad is actually wearing.
      const rank=b.upgrades[u.side];
      const hero=ROSTER[u.type].hero,melee=!hero && !ROSTER[u.type].shot;
      return [
        view.id(u),u.side,u.type,...xy(u),positive(u.hp),round(u.angle),remaining(u.hit),remaining(u.attack),
        remaining(u.stun),round(u.walk),+u.moving,+(own && u.hold),own?targetId(u.target):0,
        order?(order.target?targetId(order.target)||null:xy(order)):null,u.max,remaining(u.slow||0),
        remaining(u.acid||0),melee?rank.weapon:0,hero||u.type==="bow"?0:rank.armor,u.type==="bow"?(rank.arrow||0):0,
        Math.min(3,remaining(u.burn||0)),u.level||0,remaining(u.veil||0),u.recovering?1:0,remaining(u.hex||0)
      ];
    }).sort((a,b)=>a[0]-b[0]),
    jellies:jellies.map(j=>[view.id(j),j.side,...xy(j),positive(j.hp),remaining(j.hit)]),
    keeps:b.keeps.map(k=>keepInSight[k.side]?[positive(k.hp),remaining(k.hit),k.max]:null),
    // null = undiscovered, [] = known terrain only. Neither transmits control,
    // progress or occupancy. The map itself supplies the landmark position.
    shrines:b.towers.map(s=>b.siteVisible(side,s)
      ? [s.side,round(s.progress),s.built,remaining(s.remaining),s.contested,...(b.multi?[s.claimant]:[])]
      : b.knownSite(s,side)?[]:null),
    defenses:b.towers.map(s=>s.side!==null && s.hp>0 && b.siteInSight(side,s)
      ? [positive(s.hp),remaining(s.hit),remaining(s.cooldown-(TOWER.period-.24))] : null),
    // A public flag doesn't reveal distant tents or another player's routing.
    camps:b.towers.flatMap((s,i)=>s.camp && s.hp>0 && b.siteInSight(side,s)
      ? [[i,s.camp,remaining(s.campTime),s.side===side && !!s.campPaused]] : []),
    shots:shots.map(s=>[s.kind,s.side,round(s.start),round(s.end),...xy(s.from),...xy(s.to),
      ...(s.kind==="arrows"?[s.arrow||0]:s.kind==="stone"?[s.arm]:[])]),
    gold:Math.floor(b.gold[side]),kills:b.winner===null?0:b.kills[side],recruited:b.recruited[side],
    hero:[b.heroes[side].xp,b.heroes[side].unlocked,b.heroes[side].fallen],
    queue:b.queues[side].map(({type,remaining,id})=>[type,round(remaining),id]),
    rally:b.rallies[side]?xy(b.rallies[side]):null,
    points:Math.floor(b.points[side]+1e-7),powers:[...b.powers[side]],
    spells:spellNames.map(name=>positive(cds[name])),
    zones:b.zones.filter(z=>showZone(b,z,side)).map(z=>[z.name,z.side,...xy(z),round(z.start),round(z.end)]),
    upgrades:upgradeTypes.map(type=>levels[type]),
    research:project?[project.type,project.duration,remaining(project.remaining)]:null,
    queuedResearch:next?[next.type,next.id]:null,
    events
  };
}

export function applyFrame(b,f) {
  if (b.mapId!==f.map || b.layout!==f.layout || b.teams!==f.teams) throw new RangeError("Mismatched battlefield");
  b.time=f.time;
  b.started=f.countdown===0;
  b.winner=f.winner;
  const {player}=b;
  b.gold[player]=f.gold;
  b.kills[player]=f.kills;
  if (b.multi) {
    b.eliminated=[...f.eliminated];
    if (f.scores) b.kills=[...f.scores];
    if (!b.active(b.enemy)) b.enemy=b.nearestRival(player)?.side??b.enemy;
  }
  b.recruited[player]=f.recruited;
  b.queues[player]=f.queue.map(([type,remaining,id])=>({type,remaining,id}));
  b.rallies[player]=f.rally && {x:f.rally[0],z:f.rally[1]};
  b.research[player]=f.research && {type:f.research[0],duration:f.research[1],remaining:f.research[2]};
  const levels=b.upgrades[player];
  [levels.weapon,levels.armor,levels.castle,levels.arrow]=f.upgrades;
  const next=f.queuedResearch,duration=next && b.upgradeTime(player,next[0]);
  b.queuedResearch[player]=next && {type:next[0],id:next[1],duration,remaining:duration};
  const hero=b.heroes[player];
  [hero.xp,hero.unlocked,hero.fallen]=f.hero;
  b.points[player]=f.points;
  b.powers[player]=[...f.powers];
  spellNames.forEach((name,i)=>{b.cooldowns[name]=f.spells[i];});
  b.zones=f.zones.map(([name,side,x,z,start,end])=>({name,side,x,z,start,end}));
  for (const side of b.seats) {
    // Forget previous sightings on retreat. Preserve a neutral, targetable
    // object for the attack button without retaining damage or castle levels.
    [b.keeps[side].hp,b.keeps[side].hit,b.keeps[side].max]=f.keeps[side]??[b.eliminated[side]?0:KEEP_HP,0,KEEP_HP];
    // The visible walls already reveal this level. Mirror their sight radius
    // without sending an ally's research queue or other upgrades.
    if (side!==player && b.allied(player,side))
      b.upgrades[side].castle=Math.max(0,Math.min(2,Math.round((b.keeps[side].max-KEEP_HP)/BUFF.castle)));
  }
  b.towers.forEach((s,index)=>{
    const row=f.shrines[index];
    s.discovered[player]=row!==null;
    s.snapshotVisible=!!row?.length;
    const defense=f.defenses[index];
    [s.hp,s.hit,s.recoil]=defense??[0,0,0];
    s.max=defense?(row[2]?TOWER.hp:TOWER.wardHP):0;
    s.claimant=row?.[5]??null;
    [s.side,s.progress,s.built,s.remaining,s.contested]=row?.length?row:[null,0,false,0,false];
    s.camp=s.campTime=0;
    s.campPaused=false;
  });
  for(const [index,camp,campTime,campPaused] of f.camps)
    Object.assign(b.towers[index],{camp,campTime,campPaused});
  const existing=new Map(b.units.map(u=>[u.id,u]));
  // Snapshots replace all statuses, including on a lost sighting or death.
  for(const u of b.units) if(u.effects) u.effects=undefined;
  const targets=new Map([...b.keeps,...b.towers.filter(s=>s.snapshotVisible)].map(k=>[k.id,k]));
  b.units=f.units.map(([id,side,type,x,z,hp,angle,hit,attack,stun,walk,moving,hold,,,max,slow,acid,weapon,armor,arrow,burn,level,veil,recovering,hex])=>{
    const u=existing.get(id)||b.createUnit(side,type,x,z,level);
    Object.assign(u,{id,x,z,hp,max,angle,hit,attack,stun,knockdown:0,walk,slow,acid,weapon,armor,arrow,burn,level,veil,hex,recovering:!!recovering,moving:!!moving,hold:!!hold});
    targets.set(id,u);
    existing.delete(id);
    return u;
  });
  for (const u of existing.values()) {
    u.hp=0;
    const e=f.events.find(e=>e.kind==="fall" && e.trampled===u.id && e.side===u.side);
    if(e && (u.type==="sword" || u.type==="bow"))
      Object.assign(u,{x:e.x,z:e.z,knockdown:u.knockdown||KNOCKDOWN,knockAngle:e.angle});
    else u.knockdown=0;
  }
  if(f.knockdowns) for(const [id,knockdown,knockAngle] of f.knockdowns)
    Object.assign(targets.get(id),{knockdown,knockAngle});
  if(f.effects) for(const [id,name,end] of f.effects)
    (targets.get(id).effects??={})[name]=end;
  for (const j of b.jellies) j.hp=0;
  b.jellies=f.jellies.map(([id,side,x,z,hp,hit])=>{
    const j=b.jellies.find(j=>j.id===id) || {id,type:"watch",max:MAGIC.watch.hp};
    Object.assign(j,{side,x,z,hp,hit});
    targets.set(id,j);
    return j;
  });
  f.units.forEach((row,i)=>{
    const u=b.units[i], order=row[14];
    u.target=targets.get(row[13])||null;
    u.order=Array.isArray(order)?{x:order[0],z:order[1]}:
      targets.has(order)?{target:targets.get(order)}:null;
  });
  b.shots=f.shots.map(([kind,side,start,end,x,z,x2,z2,arrow])=>
    ({kind,side,start,end,from:{x,z},to:{x:x2,z:z2},...(kind==="arrows"?{arrow}:kind==="stone"?{arm:arrow}:{})}));
  b.events.push(...f.events);
  if (b.events.length>200) b.events.splice(0,b.events.length-200);
}

export function startView(side,state) {
  const battle=new Battle(side,1,true,{map:state.map,layout:state.layout,teams:state.teams,factions:[...state.factions]});
  battle.units.length=0;
  for (const i of battle.seats) if (i!==side) battle.gold[i]=null;
  applyFrame(battle,state);
  return battle;
}

export function connectMatch({
  code="",side=0,map=0,faction=side,teams=false,preference="any",
  onRoom,onRoster,onStart,onFrame,onConnection,onRematch,onLeave,onError
}={}) {
  let socket,token,room,host,round=0,battle,closed=false,waiting=false,retryAt=0,delay,timeout;
  const session={
    countdown:3,
    send(action) {
      if (!battle || session.countdown || battle.winner!==null || !battle.active(side) || retryAt || waiting) return false;
      return write({kind:"action",action});
    },
    rematch() { return !!battle && battle.winner!==null && !retryAt && !waiting && write({kind:"rematch"}); },
    startBots() { return !code && !battle && !!token && !retryAt && !waiting && MAPS[map]?.players>2 && write({kind:"startBots"}); },
    close() {
      if (closed) return;
      write({kind:"leave"});
      stop();
    }
  };
  function write(message) {
    if (closed || socket?.readyState!==WebSocket.OPEN) return false;
    socket.send(JSON.stringify(message));
    return true;
  }
  function stop() {
    closed=true;
    clearTimeout(delay);
    clearTimeout(timeout);
    socket?.close();
  }
  function end(message) {
    if (closed) return;
    stop();
    if (token) onLeave?.(message);
    else onError?.(message);
  }
  function receive(event) {
    if (closed || event.target!==socket) return;
    let msg;
    try { msg=JSON.parse(event.data); }
    catch { return end(t("The game server sent an unreadable update.","Impossibile leggere i dati inviati dal server di gioco.")); }
    if (!msg || typeof msg.kind!=="string") return;
    switch(msg.kind) {
      case "error":
      case "leave": return end(serverMessage(msg.message));
      case "room":
      case "joined":
        if (token || msg.teams!==teams || !validSeat(msg.side,map) || !validSeat(msg.host,map) ||
            (code ? msg.kind!=="joined" || msg.host===msg.side || !fitsPreference(msg.side,msg.host,preference) :
              msg.kind!=="room" || msg.host!==side || msg.side!==side) || typeof msg.token!=="string" ||
            (msg.kind==="room" && (!Array.isArray(msg.links) || !msg.links.length))) return end(versionMessage());
        clearTimeout(timeout);
        token=msg.token;
        room=msg.code;
        side=msg.side;
        host=msg.host;
        if (msg.kind==="room") onRoom?.({code:room,side,teams,links:msg.links,...msg.links[0]});
        break;
      case "roster": {
        if (!token || battle || !validRoster(msg,map,teams,faction,side,host)) return end(versionMessage());
        retryAt=0;
        waiting=msg.factions.some((f,i)=>f!==null && !msg.connected[i]);
        onRoster?.(msg);
        break;
      }
      case "connection":
        if (!token || !["waiting","ready"].includes(msg.state)) return end(versionMessage());
        clearTimeout(timeout);
        retryAt=0;
        waiting=msg.state==="waiting";
        onConnection?.(msg.state);
        break;
      case "start":
        if (!token || !validState(msg.state,side,battle,msg.round!==round) || msg.state.teams!==teams ||
            msg.state.map!==map || msg.state.factions[side]!==faction ||
            !Number.isSafeInteger(msg.round) || msg.round<Math.max(1,round) || msg.round>round+1) return end(versionMessage());
        if (msg.round!==round) {
          round=msg.round;
          battle=startView(side,msg.state);
          session.countdown=msg.state.countdown;
          onStart?.(battle,session);
        } else {
          applyFrame(battle,msg.state);
          session.countdown=msg.state.countdown;
          onFrame?.(battle);
        }
        break;
      case "frame":
        if (!battle) break;
        if (!validState(msg,side,battle)) return end(versionMessage());
        applyFrame(battle,msg);
        session.countdown=msg.countdown;
        onFrame?.(battle);
        break;
      case "rematch":
        if (!battle || !Array.isArray(msg.ready) || msg.ready.length!==battle.seats.length ||
            !msg.ready.every(v=>typeof v==="boolean")) return end(versionMessage());
        if (battle.multi) onRematch?.(msg.ready[side],msg.ready.every((v,i)=>i===side || v),msg.ready);
        else onRematch?.(msg.ready[side],msg.ready[1-side]);
        break;
    }
  }
  function connect() {
    if (closed) return;
    if (!validMap(map) || !validTeams(teams,map) || !validPreference(preference,teams) ||
        (!code && !validSeat(side,map)) || !validFaction(faction)) return end(versionMessage());
    if (!isServer()) return end(t("Start the game server to invite a friend on Wi-Fi.","Avvia il server di gioco per invitare un amico sulla stessa rete Wi-Fi."));
    try {
      const url=new URL("/match",location.href);
      url.protocol=location.protocol==="https:"?"wss:":"ws:";
      socket=new WebSocket(url);
    } catch { return end(t("Your browser could not connect to this game server.","Il browser non riesce a connettersi al server di gioco.")); }
    const remaining=retryAt?Math.max(1,20000-(Date.now()-retryAt)):6500;
    timeout=setTimeout(()=>end(t("The game server did not respond.","Il server di gioco non ha risposto.")),remaining);
    socket.onopen=()=>{
      const hello=token?{kind:"resume",code:room,token}:
        code?{kind:"join",code:String(code).trim().toUpperCase(),map,faction}:{kind:"host",side,map,faction};
      write({...hello,version:DUEL_VERSION,teams,preference});
    };
    socket.onmessage=receive;
    socket.onclose=()=>{
      if (closed) return;
      clearTimeout(timeout);
      if (!token) return end(t("Could not reach the game server. Check that you are on the same Wi-Fi.","Server di gioco irraggiungibile. Verifica che siate sulla stessa rete Wi-Fi."));
      if (!retryAt) {
        retryAt=Date.now();
        onConnection?.("reconnecting");
      }
      if (Date.now()-retryAt>=20000) return end(t("The Wi-Fi connection timed out.","Tempo di connessione alla rete Wi-Fi scaduto."));
      delay=setTimeout(connect,850);
    };
  }
  queueMicrotask(connect);
  return session;
}
