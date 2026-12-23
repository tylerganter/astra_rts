import {mapFor,clearings,partnerSeat,supportsTeams,navigation,DEFAULT_MAP,KEEP_X,KEEP_RADIUS,onMap,crossesWater} from "./maps.js";
import {HERO_TYPES,HEROES,heroLevel,heroHealth,heroDamage,REVIVAL_COST,REVIVAL_TIME,heroEvent,blossom,rewardHero,signatureStrike,secondLife} from "./heroes.js";
import {arrowStats,BURN_DPS} from "./arrows.js";
export {KEEP_X,KEEP_RADIUS,onMap,crossesWater};

// Fixed-step, renderer-independent battle simulation. Coordinates are in the XZ plane.
export const ROSTER = {
  ...HEROES,
  sword: { name: "Swordsmen", cost: 70, build: 3, hp: 240, count: 6, speed: 2.65, reach: 2.45, damage: 19, period: 1, sight: 16, strong: "pike", bonus: 2.35, hint: "Cheap, fragile scouts. Cut through pikemen and avoid cavalry charges." },
  pike:  { name: "Pikemen", cost: 90, build: 4, hp: 275, count: 6, speed: 2.25, reach: 3.15, damage: 26, period: 1.28, sight: 11, strong: "horse", bonus: 3.05, hint: "Impale charging cavalry and strike low fliers. Vulnerable to swordsmen." },
  horse: { name: "Cavalry", cost: 140, build: 6, hp: 355, count: 3, speed: 4.65, reach: 2.65, damage: 31, period: 1.12, sight: 12, strong: "sword", bonus: 1.88, hint: "Ride through swords and archers to knock them down. Avoid pikes." },
  bow:   { name: "Archers", cost: 100, build: 5, hp: 158, count: 5, speed: 2.5, reach: 8.8, damage: 34, period: 1.62, sight: 11.5, shot:"arrows", structureRate:.25, hint: "Strong against fliers, weak against buildings. Keep behind the front line." },
  sage:  { name: "Toad sage", castle: 1, cost: 150, build: 7, hp: 230, count: 1, speed: 2.35, reach: 6.5, damage: 30, period: 1.7, sight: 11, shot:"sage", hint: "Spits magic and heals nearby allies every four seconds, except other sages." },
  dragon:{ name: "Sun dragon", castle: 2, cost: 320, build: 10, hp: 560, count: 1, speed: 3.8, reach: 6.25, damage: 68, period: 1.5, sight: 13, shot:"breath", flying:true, elite:true, hint: "Flies over the river and breathes fire on groups. Avoid archers." },
  spore: { name: "Sporeling", castle: 1, cost: 165, build: 7, hp: 245, count: 3, speed: 2.5, reach: 7.1, damage: 43, period: 1.69, sight: 11, shot:"spores", hint: "Lob bursting spores into packed formations. Keep cavalry away." },
  moth:  { name: "Moon moth", castle: 2, cost: 285, build: 8, hp: 440, count: 1, speed: 4.7, reach: 7.5, damage: 50, period: 1.5, sight: 14, shot:"moon", flying:true, elite:true, claimRate:2, hint: "Captures undefended sites twice as fast. Flies across rivers and slows pursuers." },
  jelly: { name: "Bell jelly", castle: 1, cost: 160, build: 6.5, hp: 225, count: 1, speed: 2.45, reach: 7.65, damage: 45, period: 1.6, sight: 12, shot:"sting", hint: "Arc lightning to a second enemy and slow both. Excellent for catching fleeing squads." },
  leviathan: { name: "Leviathan", castle: 2, cost: 325, build: 9, hp: 720, count: 1, speed: 3.15, reach: 4.5, damage: 75, period: 1.55, sight: 13, shot:"surge", amphibious:true, elite:true, swimSpeed:1.65, hint: "Swims swiftly across open water. Waves slow groups and stop cavalry charges. Vulnerable to melee on land." },
  phoenix: { name: "Sunbird", castle: 1, cost: 175, build: 6.5, hp: 210, count: 1, speed: 4.85, reach: 3.05, damage: 30, period: 1.5, sight: 12, shot:"flare", flying:true, hint: "Fast, fragile flier. Sets clusters of enemies ablaze at close range. Avoid pikes and archers." },
  smith: { name: "Mesa Titan", castle: 2, cost: 355, build: 12, hp: 675, count: 1, speed: 2.15, reach: 2.95, damage: 70, period: 2, sight: 11, elite:true, slamRadius:3.75, dismantleRate:2, hint: "Smashes gates, deals double damage to sites and stuns groups with hammer blows. Vulnerable to fliers." }
};
const isSummon=item=>ROSTER[item.type].hero;

// Project the same two clocks into card positions and deployment estimates.
// Insertion order is also the cancellation order, even for simultaneous jobs.
export function trainingSchedule(queue) {
  let position=0,wait=0;
  return queue.map(item=>{
    if(isSummon(item)) return {position:1,eta:item.remaining};
    wait+=item.remaining;
    return {position:++position,eta:wait};
  });
}
export const TYPES = ["sword","pike","horse","bow"];
const rosters = [["sage","dragon"],["spore","moth"],["jelly","leviathan"],["phoenix","smith"]].map(pair=>[...TYPES,...pair]);
export const rosterFor = faction=>rosters[faction];
export const CASTLE_SIGHT=[13,15,18];
export const KEEP_HP=2150;
export const DRAW=-1;
export const BASE_INCOME=6, SITE_INCOME=1.5;
export const GROVES=[{x:-9,z:-8},{x:9,z:8}];
export const DUNE_FURY=25;
export const BUFF={weapon:35,armor:30,castle:450,bolt:6,reach:1,training:10};
// A locked card previews its time at the first rank that can train it.
// Both upgrades save a share of the original time, without compounding.
export function squadTrainingTime(type,castle=0) {
  const unit=ROSTER[type],level=Math.max(castle,unit.castle??0);
  return unit.build*(100-BUFF.training*level)/100;
}
// One forge, independent of recruitment. Early specialization is affordable.
// Only one project may wait in the queue. Saving gold should take longer
// than researching the upgrade, even with income from several sites.
export const UPGRADES = {
  weapon:{name:"Melee", costs:[360,700], times:[12,24], hint:`Melee squads except heroes deal ${BUFF.weapon}% more damage per level.`},
  arrow:{name:"Arrows", costs:[340,680], times:[12,24], hint:"Improve archer damage and unlock your faction’s special arrows."},
  armor:{name:"Armor", costs:[360,700], times:[12,24], hint:`All squads except archers and heroes gain ${BUFF.armor}% more health per level.`},
  castle:{name:"Castle", costs:[440,820], times:[15,30], hint:`The first level unlocks your specialist and adds twin arrow towers. Their volleys also hit nearby ground troops. The second level unlocks your champion and adds a lookout. Each level cuts squad training time by ${BUFF.training}% of its base time and adds ${BUFF.castle} health, sight and stronger defensive fire.`}
};
export const CAMP={cost:180,build:10,charges:3};
export const KEEP_VOLLEY={radius:2.75,splash:.32};
export const TOWER = {
  cost:120,build:8,range:7.5,sight:14,siteSight:9.5,damage:20,period:1.8,
  radius:3.05,capture:3,wardHP:100,hp:360,repairDelay:9,repair:5,
  healRadius:6,heal:6,quiet:4
};
// Each new power costs twice the previous step in additional combat points.
export const POWER_TIERS=[200,600,1400,3000];
export const SIEGE_BONUS=40;
export const siegeRank=points=>POWER_TIERS.reduce((n,tier)=>n+Number(points>=tier),0);
const CALDERA_PULSES=[1,4.5,8];
const schools=[
  [["heal","scout"],["roots","meteor"],["stampede","ward"],["solar","siege"]],
  [["mirage","scout"],["rain","meteor"],["swarm","ward"],["eclipse","siege"]],
  [["current","watch"],["undertow","meteor"],["tidepool","ward"],["tempest","siege"]],
  [["kindle","scout"],["cinders","meteor"],["anvil","ward"],["volcano","siege"]]
];
export const powerChoices=faction=>schools[faction];
export const MAGIC = {
  heal: {name:"Bloom Burst",kind:"instant",radius:5.5,cd:34,healing:60,flash:.9},
  scout: {name:"Lantern Sight",radius:10,cd:26,duration:14},
  mirage: {name:"Hallucinations",kind:"curse",radius:5.5,cd:34,duration:5},
  roots: {name:"Entangling Roots",radius:5,cd:39,duration:4},
  rain: {name:"Acid Rain",radius:5,cd:39,duration:5},
  meteor: {name:"Meteor",radius:4.6,cd:42,duration:2.6},
  stampede: {name:"Snail Stampede",kind:"wave",radius:6,halfWidth:4.5,cd:49,duration:2.4},
  swarm: {name:"Spectral Moths",radius:6,cd:49,duration:7},
  ward: {name:"Starlight Ward",kind:"buff",radius:6.5,cd:46,duration:9},
  solar: {name:"Dragonfire",radius:8,cd:62,duration:11},
  eclipse: {name:"Total Eclipse",radius:8,cd:62,duration:12},
  watch: {name:"Watch Jelly",radius:9,cd:34,hp:120},
  current: {name:"Slipstream",kind:"buff",radius:7,cd:30,duration:8},
  undertow: {name:"Undertow",radius:5,cd:38,duration:4},
  tidepool: {name:"Pearl Spring",radius:6,cd:49,duration:7,healing:19},
  tempest: {name:"Maelstrom",radius:8,cd:61,duration:12},
  kindle: {name:"Sun Forge",kind:"buff",radius:5.5,cd:34,duration:8},
  cinders: {name:"Sand Veil",radius:5,cd:38,duration:5},
  anvil: {name:"Sky Hammer",radius:5.6,cd:48,duration:2},
  volcano: {name:"Sandstorm",radius:8,cd:62,duration:11},
  siege: {name:"Siege Chorus",kind:"buff",radius:8,cd:55,duration:14}
};
export const REALMS = ["Bloom", "Gloam", "Tide", "Canta"];
export const STAGES = ["Thornsong Keep", "Roseglass Hall", "Pearlspire", "Sunstone Mesa"];
export const LANES = [-11.6, 0, 11.6];
export const MAX_SQUADS = 10, EDGE = 4.55;
export const clamp = (a,l,h) => Math.min(h, Math.max(l,a));
export const direction = side => 1 - (side % 2) * 2;
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const inPowerArea=(name,p,t)=>name==="stampede"
  ? Math.abs(p.x-t.x)<=MAGIC.stampede.radius && Math.abs(p.z-t.z)<=MAGIC.stampede.halfWidth
  : distance(p,t)<=MAGIC[name].radius;
const enchanted=(u,id,now)=>u.effects?.[id]>now+1e-8;
export const laneOf = z => LANES[+(z > -5.8) + +(z > 5.8)];
export const members = u => Math.max(0, Math.ceil(u.hp/u.max * ROSTER[u.type].count));

const KEEP_FIRE_RANGE=9.7;
const GUARD_RADIUS=10;
// One rank, including the diagonal neighbor in a 3.15 by 3.1 formation.
const HELP_RADIUS=4.75;
const patrolReach=spec=>Math.max(spec.reach,5.45);
const withinGuard=(r,t)=>distance(r.fight??r,t)<=GUARD_RADIUS;
// Melee hits the near wall. Bows need to get within bolt range to
// damage the structure, while retaining their full range against troops.
const siegeReach=spec=>Math.min(spec.reach+2.18,KEEP_FIRE_RANGE-.25);
const infantry=t=>t.type==="sword" || t.type==="bow";
const claiming=(u,s)=>u.hp>0 && !u.courtyard && distance(u,s)<TOWER.radius;
export const KNOCKDOWN=1.15, ATTACK_TIME=.42;
const RUN_UP=3.3;

// Only a sustained approach counts. Track the start of the run as well as
// the last step, so a tight circle can't build up a straight-line charge.
const aligned=(u,x,z)=>!u.run || u.runX===undefined || u.runX*x+u.runZ*z>.8;

const counter = {sword:"horse", pike:"sword", horse:"pike", bow:"horse"};
const unitHealth = (type,level)=>Math.round(ROSTER[type].hp*(1+BUFF.armor*(type==="bow"?0:level)/100));
const near = (arr, p, score=distance) => {
  let value=Infinity, best=null;
  for (const b of arr) {
    const v=score(p,b);
    if (v<value) { value=v; best=b; }
  }
  return best;
};

// The default helpers keep standalone previews on the original crossing.
export const {groundPoint,waypoint}=navigation(DEFAULT_MAP,ROSTER);

function slipPast(u,dx,dz,dt) {
  if (!u.moving) return 1;
  const x=u.headingX, z=u.headingZ;
  if (x*dx+z*dz<-.88) {
    // Break exact head-on ties by stepping to the right.
    u.x+=z*dt*1.6;
    u.z-=x*dt*1.6;
  }
  return .72;
}

export class Battle {
  // Independent sequences keep another commander's training history private.
  #nextTrainingId;
  #nextResearchId;
  constructor(player=0, difficulty=1, pvp=false, options={}) {
    this.map=mapFor(options.map??0,options.layout);
    this.layout=this.map.layout;
    this.mapId=this.map.id;
    this.nav=navigation(this.map,ROSTER);
    this.seats=this.map.starts.map((_,i)=>i);
    this.multi=this.map.players>2;
    this.teams=options.teams===true && supportsTeams(this.map);
    this.partner=this.teams?partnerSeat(player):null;
    this.eliminated=this.seats.map(()=>false);
    this.#nextTrainingId=this.seats.map(()=>1);
    this.#nextResearchId=this.seats.map(()=>1);
    this.bots=this.seats.filter(s=>pvp ? options.bots?.includes(s) : s!==player);
    this.factions=this.seats.map(side=>{
      const id=options.factions?.[side];
      return Number.isInteger(id) && id>=0 && id<REALMS.length ? id : side;
    });
    this.player=player;
    this.difficulty=difficulty;
    this.pvp=pvp;
    this.time=0;
    this.started=false;
    this.winner=null;
    this.nextId=1;
    this.heroes=this.seats.map(()=>({xp:0,unlocked:false,fallen:false}));
    this.heroSites=this.seats.map(()=>new Set());
    this.units=[];
    // A Watch Jelly is a stationary, destructible sight source. It can be
    // targeted, but never trains, captures, occupies a slot or takes orders.
    this.jellies=[];
    this.keeps=this.map.starts.map(({x,z},side)=>({id:-(side+1),type:"keep",side,x,z,hp:KEEP_HP,max:KEEP_HP,cooldown:.2,hit:0}));
    this.enemy=this.nearestRival(player).side;
    this.towers=this.shrines=this.map.sites.map((site,index)=>({...site,type:"site",id:-(100+index),
      hp:0,max:0,hit:0,lastHurt:-Infinity,generation:0,side:null,progress:0,camp:0,campTime:0,campPaused:false,
      claimant:null,discovered:this.seats.map(()=>!site.hidden),built:false,remaining:0,contested:false,cooldown:0}));
    this.gold=this.seats.map(()=>0);
    this.upgrades=this.seats.map(()=>({weapon:0, arrow:0, armor:0, castle:0}));
    this.research=this.seats.map(()=>null);
    this.queuedResearch=this.seats.map(()=>null);
    this.points=this.seats.map(()=>0);
    this.powers=this.seats.map(()=>[]);
    this.zones=[];
    this.cooldownsBySide=this.seats.map(()=>Object.fromEntries(Object.keys(MAGIC).map(name=>[name,0])));
    this.cooldowns=this.cooldownsBySide[player];
    this.shots=[];
    this.events=[];
    this.kills=this.seats.map(()=>0);
    this.recruited=this.seats.map(()=>0);
    this.queues=this.seats.map(()=>[]);
    this.rallies=this.seats.map(()=>null);
    this.nextThink=0;
    // Each bot owns its patrol, treasury priorities and attack clock.
    // Retain the duel commander's public timers for solo scenarios.
    if (this.multi) this.plans=this.seats.map(side=>this.botPlan(side));
    else Object.assign(this,this.botPlan(this.enemy));
    for (const side of this.seats) {
      const sign=direction(side);
      const start=this.map.starts[side];
      if (this.multi) this.spawn(side,"sword",start.x+7.6*start.dx,start.z+7.6*start.dz);
      else this.spawn(side,"sword",-sign*(14+(this.map.keepX-KEEP_X)),-.2*sign);
    }
  }
  botPlan(side) {
    const plan={}, difficulty=this.difficulty;
    // On long routes give the opening patrols time to claim a crossing
    // before they join the first siege.
    plan.nextWave=(this.map.scale>1 ? [39,36,39] : [38,33,32])[difficulty];
    plan.nextBuy=0;
    plan.nextSpell=14;
    plan.nextBeast=0;
    plan.nextHero=[117,73,64][difficulty];
    // Leave room for a new player to learn basic counters before the
    // first specialist, then give Easy a longer road to its champion.
    plan.nextUpgrade=[130,55,38][difficulty];
    plan.nextTower=[70,55,45][difficulty];
    plan.nextScout=[12,5,0][difficulty];
    plan.patrol=0;
    // Patrol only public landmarks. All layouts list the same candidate
    // clearings. The AI learns which of them pays on the ground.
    const bank=direction(side);
    // With three approaches the two outer bridgeheads need early cover.
    // Elsewhere, search the near bank first. Only terrain determines the route.
    const bridgeheads=difficulty===2 && this.map.slug==="prism";
    plan.patrolRoute=clearings(this.map).map(p=>({x:p.x,z:p.z})).sort((a,b)=>
      this.multi ? distance(a,this.keeps[side])-distance(b,this.keeps[side]) :
      (bridgeheads && Math.abs(a.x)-Math.abs(b.x)) || bank*(a.x-b.x || a.z-b.z));
    plan.wave=0;
    return plan;
  }
  active(side) { return Number.isInteger(side) && this.eliminated[side]===false; }
  // The two gates on each bank fight together. Allegiance survives a
  // fallen gate, but a neutral site and a draw never belong to either bank.
  allied(a,b) {
    return Number.isInteger(a) && a>=0 && a<this.seats.length && (a===b || (this.teams && partnerSeat(a)===b));
  }
  get spectating() { return this.multi && this.eliminated[this.player] && this.winner===null; }
  nearestRival(side,from=this.keeps[side]) {
    return near(this.keeps.filter(k=>!this.allied(side,k.side) && !this.eliminated[k.side]),from);
  }
  friends(side) { return this.units.filter(u=>this.allied(side,u.side) && u.hp>0); }
  rivals(side) { return this.units.filter(u=>!this.allied(side,u.side) && u.hp>0); }
  roster(side) { return rosterFor(this.factions[side]); }
  heroType(side) { return HERO_TYPES[this.factions[side]]; }
  availableType(side,type) { return this.roster(side).includes(type) || this.heroType(side)===type; }
  price(side,type) { return ROSTER[type].hero && this.heroes[side].fallen?REVIVAL_COST:ROSTER[type].cost; }
  buildTime(side,type) {
    if(ROSTER[type].hero) return this.heroes[side].fallen?REVIVAL_TIME:ROSTER[type].build;
    return squadTrainingTime(type,this.upgrades[side].castle);
  }
  choices(side) { return powerChoices(this.factions[side]); }
  canHit(u,t) {
    if (this.allied(u.side,t.side)) return false;
    const target=ROSTER[t.type], attacker=ROSTER[u.type];
    if (attacker.shot || (t.type!=="watch" && !crossesWater(target))) return true;
    if (target?.flying && u.type!=="pike") return false;
    // Never order a ground squad to chase a target beyond its reach from
    // the closest bank or bridge. Coastal and deck fights are still legal.
    return !this.nav.inWater(t) || distance(this.nav.groundPoint(t.x,t.z),t)<=attacker.reach;
  }
  sight(u) { return ROSTER[u.type].sight+(this.factions[u.side]===1?2:0); }
  // Hidden clearings require a patrol or a lantern. Neither a distant castle
  // nor a second-hand report of a capture reveals their current owner.
  siteVisible(side,site) {
    if (this.multi && !this.teams && this.eliminated[side]) return true;
    if (side===this.player && site.snapshotVisible!==undefined) return site.snapshotVisible;
    if (!site.hidden || this.allied(side,site.side)) return true;
    return this.units.some(u=>!u.courtyard && this.allied(side,u.side) && u.hp>0 &&
        distance(u,site)<=(this.factions[u.side]===1?9.5:7.5)) ||
      !!this.zone("scout",side,site) ||
      this.jellies.some(j=>this.allied(side,j.side) && j.hp>0 && distance(j,site)<=MAGIC.watch.radius);
  }
  // Public landmarks stay targetable at a distance. Their health is local
  // intelligence. Hidden groves still need a patrol to reveal their owner.
  siteInSight(side,s) {
    return this.allied(side,s.side) || (this.siteVisible(side,s) && this.vision(side).some(p=>distance(p,s)<=p.r));
  }
  knownSite(site,side=this.player) { return !site.hidden || site.discovered[side] || this.siteVisible(side,site); }
  siteOwner(site,side=this.player) { return this.siteVisible(side,site)?site.side:null; }
  // Constructing a remote sighting must never change a commander's
  // recruitment state. Only authoritative spawns write the hero record.
  createUnit(side,type,x,z,level) {
    const spec=ROSTER[type];
    const hp=level?heroHealth(spec,level):unitHealth(type,this.upgrades[side].armor);
    const unit={
      id:this.nextId++, side,type,x,z,hp,max:hp,lowest:1,
      angle:Math.atan2(this.map.starts[side].dx,this.map.starts[side].dz),order:null, target:null,hold:false,
      cooldown:0, hit:0, attack:0, stun:0, knockdown:0, slow:0, acid:0, hex:0, burn:0, lastHurt:-10, run:0, walk:0, moving:false,
      brace:0, stalled:0, pushX:0, pushZ:0, headingX:0, headingZ:0, response:null,
      nextPulse:0, lastPulse:-10, recovering:false
    };
    if(level) {
      unit.level=level;
      unit.nextSkill=0;
    }
    return unit;
  }
  spawn(side,type,x,z) {
    const level=ROSTER[type].hero?heroLevel(this.heroes[side].xp):0;
    const unit=this.createUnit(side,type,x,z,level);
    if(level) {
      this.heroes[side].unlocked=true;
      this.heroes[side].fallen=false;
    }
    this.units.push(unit);
    return unit;
  }
  army(side) { return this.units.filter(u=>u.side===side && u.hp>0); }
  income(side) {
    if (this.eliminated[side]) return 0;
    return BASE_INCOME+SITE_INCOME*this.towers.filter(s=>s.side===side && !s.contested).length;
  }
  vision(side) {
    if (this.multi && !this.teams && this.eliminated[side]) return [{x:0,z:0,r:2*this.map.maxX}];
    const sources=[];
    for(const k of this.keeps) if(this.allied(side,k.side) && !this.eliminated[k.side])
      sources.push({x:k.x,z:k.z,r:CASTLE_SIGHT[this.upgrades[k.side].castle]});
    for(const t of this.towers) if(this.allied(side,t.side)) sources.push({x:t.x,z:t.z,r:t.built?TOWER.sight:TOWER.siteSight});
    for(const z of this.zones) if(this.allied(side,z.side) && z.name==="scout" && z.end>this.time)
      sources.push({x:z.x,z:z.z,r:MAGIC.scout.radius});
    for(const j of this.jellies) if(this.allied(side,j.side) && j.hp>0) sources.push({x:j.x,z:j.z,r:MAGIC.watch.radius});
    for(const u of this.units) if(this.allied(side,u.side) && u.hp>0) sources.push({x:u.x,z:u.z,r:this.sight(u)});
    return sources;
  }
  keepVisible(side,k) {
    // Scouts need only see the nearest wall, not the center of the keep.
    return !this.eliminated[k.side] && (this.allied(side,k.side) || this.vision(side).some(p=>distance(p,k)<=p.r+KEEP_RADIUS));
  }
  visible(side,u) {
    if (u.type==="keep") return this.keepVisible(side,u);
    if (u.type==="site") return this.siteInSight(side,u);
    return this.allied(side,u.side) || this.vision(side).some(p=>distance(p,u)<=p.r);
  }
  // Buy rank II while rank I is in progress without granting its effects early.
  upgradeIndex(side,kind) {
    return this.upgrades[side]?.[kind]+Number(this.research[side]?.type===kind);
  }
  upgradeCost(side,kind) {
    return UPGRADES[kind]?.costs?.[this.upgradeIndex(side,kind)] ?? null;
  }
  upgradeTime(side,kind) {
    return UPGRADES[kind]?.times?.[this.upgradeIndex(side,kind)] ?? null;
  }
  upgrade(side,kind) {
    const cost=this.upgradeCost(side,kind);
    if (!this.active(side) || this.winner!==null || this.queuedResearch[side] || cost===null || this.gold[side]<cost) return false;
    this.gold[side]-=cost;
    const duration=this.upgradeTime(side,kind);
    const project={type:kind,remaining:duration,duration};
    if(this.research[side]) this.queuedResearch[side]={...project,id:this.#nextResearchId[side]++};
    else this.research[side]=project;
    this.started=true;
    return true;
  }
  cancelUpgrade(side,id) {
    const next=this.queuedResearch[side];
    if (!next || next.id!==id || !this.active(side) || this.winner!==null) return false;
    this.gold[side]+=this.upgradeCost(side,next.type);
    this.queuedResearch[side]=null;
    return true;
  }
  advanceResearch(side,dt) {
    while(this.research[side] && dt>0) {
      const project=this.research[side];
      project.remaining-=dt;
      if(project.remaining>1e-8) return;
      dt=Math.max(0,-project.remaining);
      project.remaining=0;
      const next=this.queuedResearch[side];
      this.queuedResearch[side]=null;
      this.research[side]=next && {type:next.type,duration:next.duration,remaining:next.duration};
      this.finishResearch(side,project.type);
    }
  }
  finishResearch(side,kind) {
    const level=++this.upgrades[side][kind], keep=this.keeps[side];
    if (kind==="castle") {
      keep.max+=BUFF.castle;
      keep.hp+=BUFF.castle;
      // Preserve the progress of the active squad and the order and IDs
      // of all waiting squads. Heroes run on a separate summon clock.
      for(const item of this.queues[side]) if(!isSummon(item)) {
        const fraction=item.remaining/squadTrainingTime(item.type,level-1);
        item.remaining=fraction*this.buildTime(side,item.type);
      }
    }
    if (kind==="armor") for (const u of this.army(side)) {
      if (u.type==="bow" || ROSTER[u.type].hero) continue;
      // A wounded squad keeps its damage fraction. Buying armor never revives casualties.
      const next=unitHealth(u.type,level);
      u.hp=u.hp/u.max*next;
      u.max=next;
    }
    this.event("upgrade",keep,{side,upgrade:kind,level});
  }
  event(kind,at,details={}) { this.events.push({kind,x:at.x,z:at.z,...details}); }
  recruitError(side,type) {
    if (!this.active(side) || this.winner!==null) return "Battle ended";
    if (!this.availableType(side,type)) return "Unavailable to this faction";
    const army=this.army(side),spec=ROSTER[type],queue=this.queues[side];
    if ((spec.castle??0)>this.upgrades[side].castle) return "Upgrade your castle to unlock this unit";
    if (spec.hero && !this.heroes[side].unlocked) return "Capture a site or earn your first power";
    if (spec.hero && army.some(u=>u.type===type)) return "Hero already in battle";
    if ((spec.elite || spec.hero) && queue.some(item=>item.type===type)) return spec.name+" is already training";
    if (spec.elite && army.some(u=>u.type===type)) return "Only one champion at a time";
    if (army.length+queue.length>=MAX_SQUADS) return "All "+MAX_SQUADS+" squad slots are in use";
    const shortage=this.price(side,type)-Math.floor(this.gold[side]);
    return shortage>0 ? "Need "+shortage+" more gold" : null;
  }
  recruit(side,type) {
    if (this.recruitError(side,type)) return null;
    const item={id:this.#nextTrainingId[side]++,type,remaining:this.buildTime(side,type)};
    this.gold[side]-=this.price(side,type);
    this.queues[side].push(item);
    this.started=true;
    return item;
  }
  cancelTraining(side,index,id) {
    if (this.winner!==null || !this.active(side) || !Number.isInteger(index) ||
        !Number.isSafeInteger(id) || id<1) return false;
    const queue=this.queues[side],item=queue[index];
    // A deployment or a previous cancellation may have shifted this slot.
    if (!item || item.id!==id) return false;
    queue.splice(index,1);
    this.gold[side]+=this.price(side,item.type);
    return true;
  }
  setRally(side,point) {
    if (this.winner!==null || !this.active(side)) return false;
    if (point!==null && (typeof point!=="object" || Array.isArray(point) ||
        !Number.isFinite(point.x) || !Number.isFinite(point.z))) return false;
    this.rallies[side]=point===null ? null : this.nav.groundPoint(point.x,point.z);
    return true;
  }
  train(side,dt) {
    // The barracks and hero summon work simultaneously. Keep one ordered
    // list for slot reservations, refunds and snapshots. Advance to the next
    // completion before spending any leftover tick time on the next squad.
    const queue=this.queues[side];
    while (queue.length && dt>0) {
      const first=queue[0];
      const other=ROSTER[first.type].hero ? queue[1] : queue.find(isSummon);
      const step=Math.min(dt,first.remaining,other?.remaining??dt);
      dt-=step;
      first.remaining-=step;
      if(other) other.remaining-=step;
      if(first.remaining<=1e-8) {
        queue.shift();
        this.deploy(side,first.type);
      }
      if(other && other.remaining<=1e-8) {
        queue.splice(queue.indexOf(other),1);
        this.deploy(side,other.type);
      }
    }
  }
  deploy(side,type) {
    const army=this.army(side), sign=direction(side), k=this.recruited[side]++;
    // Choose the exit when training finishes. A raid can cut the route,
    // but it can never strand or erase a recruit the player already paid for.
    const camp=TYPES.includes(type) && this.campFor(side);
    if (camp && !camp.campTime && !camp.contested && !camp.campPaused) {
      const spot=this.nav.groundPoint(camp.x,camp.z);
      const squad=this.spawn(side,type,spot.x,spot.z);
      squad.order={...this.nav.rallySpot(this.rallies[side]??spot,army,sign),rally:true};
      this.event("spawn",squad,{side});
      if (--camp.camp===0) this.event("campSpent",camp,{side});
      return;
    }
    // Unordered reinforcements stay in the courtyard. An explicit rally
    // can still send the next scout straight to a clearing or crossing.
    // Move the entire courtyard with the gate. Its footprint, initial
    // sword distance and the spacing of a fresh squad stay the same.
    const offset=this.map.keepX-KEEP_X;
    const {x,z,dx,dz}=this.map.starts[side];
    const gate=(forward,lateral)=>this.nav.groundPoint(x+dx*forward-dz*lateral,z+dz*forward+dx*lateral);
    const spots=[3.6,-3.6,0,3.6,-3.6,6.9,-6.9].map((z,i)=>this.multi ? gate(i<2?4.2:i<5?7.8:1.9,z) : this.nav.groundPoint(
      -sign*(offset+(i<2?17.4:i<5?13.8:19.7)),z*sign
    )).filter(p=>!this.towers.some(s=>distance(p,s)<TOWER.radius+.7));
    const spot=this.rallies[side] ? this.nav.rallySpot(this.rallies[side],army,sign)
      : near(spots,null,(_,p)=>-Math.min(6,...army.map(u=>distance(u.order?.rally?u.order:u,p))));
    // Stagger reinforcements on parallel banks. At the three angled gates
    // a lateral offset gives one flank a shorter race to the shared grove.
    const lateral=this.seats.length===3 ? 0 : (k%3-1)*1.15;
    const start=this.multi?gate(3.68,lateral):{x:-sign*(offset+17.92),z:sign*lateral};
    const returning=ROSTER[type].hero && this.heroes[side].fallen;
    const u=this.spawn(side,type,start.x,start.z);
    if (ROSTER[type].hero) heroEvent(this,u,returning?"revive":"arrival");
    u.courtyard=!this.rallies[side];
    u.order={...spot,rally:true};
    this.event("spawn",u,{side});
  }
  command(group,point,target=null,hold=false) {
    if (group.some(u=>u.type==="watch")) group=group.filter(u=>u.type!=="watch");
    if (!group.length || !this.active(group[0].side) || this.winner!==null) return;
    // The enemy base is a fixed map objective. An army can march on its
    // known location even before any scout sees its walls or health.
    const side=group[0].side;
    if (group.some(u=>u.side!==side)) return;
    if (!target && point?.type==="site" && this.towers.includes(point) && this.siteOwner(point,side)!==null &&
      !this.allied(side,point.side)) target=point;
    if (target?.type==="site") {
      if (!this.towers.includes(target) || this.allied(side,target.side) || !this.siteVisible(side,target)) return;
    } else if (target && (!this.active(target.side) || this.allied(side,target.side) || (target.type!=="keep" &&
      (!target.hp || !this.visible(side,target))))) return;
    if (target) group=group.filter(u=>this.canHit(u,target));
    if (!group.length) return;
    this.started=true;
    const n=group.length, sign=direction(group[0].side);
    const freeCrossing=group.every(u=>crossesWater(ROSTER[u.type]));
    const center=point && (freeCrossing ? this.nav.onMap : this.nav.groundPoint)(point.x,point.z);
    const lane=!freeCrossing && center && this.nav.laneAt(center), onBridge=!!lane;
    const cols=onBridge?Math.min(2,n):Math.ceil(Math.sqrt(n));
    const rows=Math.ceil(n/cols);
    if (center && !onBridge) {
      // Shift the entire formation at the map boundary instead of piling up one rank.
      const xmax=this.map.maxX-(rows-1)*1.575, zmax=this.map.maxZ-(cols-1)*1.55;
      center.x=clamp(center.x,-xmax,xmax);
      center.z=clamp(center.z,-zmax,zmax);
    }
    const ranged=u=>Number(!!ROSTER[u.type].shot);
    // Let squads reaching a narrow crossing first take the farthest slots.
    // Otherwise late arrivals must push through guards to reach their rank.
    const rankOrder=u=>onBridge?distance(u,center)/ROSTER[u.type].speed:-sign*u.x;
    const sorted=[...group].sort((a,b)=>ranged(a)-ranged(b) || rankOrder(a)-rankOrder(b));
    for (let j=0;j<n;j+=cols) {
      const rank=sorted.slice(j,j+cols).sort((a,b)=>sign*(a.z-b.z));
      sorted.splice(j,rank.length,...rank);
    }
    sorted.forEach((u,i)=>{
      if (u.through && (hold || (target ? target!==u.order?.target :
        (point.x-u.x)*u.through.dx+(point.z-u.z)*u.through.dz<.8*distance(u,point)))) u.through=null;
      u.courtyard=false;
      u.hold=hold;
      u.target=null;
      u.response=null;
      u.order=null;
      u.stalled=0;
      if (hold) { u.run=0; return; }
      if (target) { u.order={target,x:target.x,z:target.z}; return; }
      const row=Math.floor(i/cols), col=i%cols;
      // Fit all five ranks on the bridge. A slot placed on the bank makes
      // guards fan out to their wider land spacing and block the last rank.
      const dx=((rows-1)/2-row)*(onBridge?1.8:3.15)*sign;
      const dz=sign*(col-(Math.min(cols,n-row*cols)-1)/2);
      const z=onBridge && n>1
        ? lane.z+dz*lane.half*1.7
        : center.z+dz*3.1;
      u.order=(crossesWater(ROSTER[u.type]) ? this.nav.onMap : this.nav.groundPoint)(center.x+dx,z);
    });
  }
  earn(side,value) {
    const before=this.points[side];
    this.points[side]=Math.min(POWER_TIERS.at(-1),before+value);
    for (const [i,threshold] of POWER_TIERS.entries()) {
      if (before<threshold && this.points[side]>=threshold-1e-8) {
        this.points[side]=Math.max(this.points[side],threshold);
        this.heroes[side].unlocked=true;
        this.event("unlock",this.keeps[side],{side,tier:i+1});
      }
    }
  }
  learn(side,name) {
    if (this.winner!==null || !this.active(side)) return false;
    const i=this.powers[side].length;
    if (!this.choices(side)[i]?.includes(name) || this.points[side]<POWER_TIERS[i]) return false;
    this.powers[side].push(name);
    this.event("learn",this.keeps[side],{side,name,tier:i+1});
    return true;
  }
  // Resolve a cast once. The preview and the simulation use the same rules,
  // including shared vision. A missed curse must never detect a hidden squad.
  powerTargets(name,p,side=this.player) {
    const {kind,radius}=MAGIC[name];
    if (kind!=="instant" && kind!=="buff" && kind!=="curse") return null;
    return this.units.filter(u=>u.hp>0 && distance(p,u)<=radius &&
      (kind==="curse" ? !this.allied(side,u.side) && this.visible(side,u)
        : this.allied(side,u.side) && (kind!=="instant" || u.hp<u.max-1e-8)));
  }
  cast(name,p,side=this.player) {
    if (!this.active(side) || !this.powers[side].includes(name) ||
        !Number.isFinite(p?.x) || !Number.isFinite(p.z) || Math.abs(p.x)>26*this.map.scale || Math.abs(p.z)>this.map.maxZ ||
        this.cooldownsBySide[side][name]>0 || this.winner!==null) return false;
    const spec=MAGIC[name], targets=this.powerTargets(name,p,side);
    if (targets && !targets.length) return false;
    this.started=true;
    this.cooldownsBySide[side][name]=spec.cd;
    if (targets) {
      // Recasts by an ally refresh the timer without stacking multipliers.
      // The heal is spent immediately. Its timer only drives the petal flash.
      const end=this.time+(spec.flash??spec.duration);
      for (const u of targets) {
        if (name==="heal") {
          const gained=Math.min(spec.healing,u.max-u.hp);
          u.hp+=gained;
          this.event("float",u,{text:"+"+Math.ceil(gained-1e-8),color:"#92ffbc"});
        }
        (u.effects??={})[name]=end;
      }
      this.event("power",p,{side,name});
      return true;
    }
    if (name==="watch") {
      // Retire the old identity so aimed volleys and attack orders cannot
      // teleport to the new placement, even on a recast in the same spot.
      const old=this.jellies.find(j=>j.side===side);
      if (old) old.hp=0;
      this.jellies=this.jellies.filter(j=>j.hp>0);
      const point=this.nav.onMap(p.x,p.z);
      this.jellies.push({id:this.nextId++,side,type:name,...point,hp:spec.hp,max:spec.hp,hit:0});
      this.event("power",point,{side,name});
      return true;
    }
    const end=this.time+spec.duration;
    if (name==="meteor") {
      this.shots.push({kind:"meteor",side,start:this.time,end,
        from:{x:p.x-4*direction(side),z:p.z-4},to:{x:p.x,z:p.z}});
      this.event("incoming",p,{side});
    } else {
      this.zones.push({name,side,x:p.x,z:p.z,start:this.time,end});
      this.event("power",p,{side,name});
    }
    return true;
  }
  zone(name,side,point) {
    return this.zones.find(z=>z.name===name && this.allied(side,z.side) && this.time<z.end &&
      distance(z,point)<=MAGIC[name].radius);
  }
  hostileZone(name,side,point) {
    return this.zones.find(z=>z.name===name && !this.allied(side,z.side) && this.time<z.end &&
      distance(z,point)<=MAGIC[name].radius);
  }
  advancePowers(dt) {
    if (!this.zones.length) return;
    for (const z of this.zones) {
      const span=Math.min(this.time,z.end)-Math.max(this.time-dt,z.start);
      if (span<=0) continue;
      const name=z.name;
      if (!["roots","rain","solar","swarm","stampede","undertow","tidepool","tempest","cinders","anvil","volcano"].includes(name)) continue;
      const friendly=name==="tidepool";
      // Record the last pulse on the authoritative zone. Reconstructing the
      // previous time from dt can count an exact tick twice or skip it.
      let bursts=0;
      if (name==="volcano") {
        z.pulses??=0;
        while (z.pulses<CALDERA_PULSES.length && this.time-z.start+1e-8>=CALDERA_PULSES[z.pulses]) {
          z.pulses++;
          bursts++;
        }
      }
      if (name==="anvil" && this.time<z.end-1e-8) continue;
      if (name==="anvil" || bursts) this.event("meteor",z,{side:z.side});
      for (const u of this.units) {
        if (this.allied(u.side,z.side)!==friendly || !u.hp || !inPowerArea(name,z,u)) continue;
        if (name==="stampede") {
          // Only the moving herd makes contact. Sweep the whole distance
          // covered this step so a slow frame can't skip a rank of troops.
          const {radius,duration}=MAGIC.stampede;
          const x=(u.x-z.x)*direction(z.side);
          const front=radius*(2*(Math.min(this.time,z.end)-z.start)/duration-1);
          if (x<front-2*radius*span/duration-.7 || x>front+.7) continue;
        }
        if (name==="tidepool") {
          u.acid=u.burn=u.hex=u.slow=0;
          u.hp=Math.min(u.max,u.hp+MAGIC.tidepool.healing*span);
        } else if (name==="anvil") {
          this.hurt(u,130,true,false,z.side);
          u.stun=2;u.run=0;
        } else if (name==="volcano") {
          if (bursts) this.hurt(u,74*bursts,true,false,z.side);
        } else if (name==="cinders") {
          this.hurt(u,13*span,false,false,z.side);
          u.burn=3;u.burnSide=z.side;
        } else if (name==="undertow") {
          if (ROSTER[u.type].flying) continue;
          const pull=Math.min(1,span*2.3/Math.max(.1,distance(z,u))), oldZ=u.z;
          u.x+=(z.x-u.x)*pull;u.z+=(z.z-u.z)*pull;
          this.nav.constrain(u,oldZ);
          u.run=0;u.slow=Math.max(.5,u.slow);
          this.hurt(u,21*span,false,false,z.side);
        } else if (name==="tempest") {
          this.hurt(u,12*span,false,false,z.side);
          u.slow=Math.max(.5,u.slow);
        } else if (name==="stampede") {
          if (ROSTER[u.type].flying || z.trampled?.has(u.id)) continue;
          (z.trampled??=new Set()).add(u.id);
          this.hurt(u,142,true,false,z.side);
          u.stun=Math.max(u.stun,KNOCKDOWN);
          if(infantry(u)) {
            u.knockdown=KNOCKDOWN;
            u.knockAngle=direction(z.side)*Math.PI/2;
          }
          u.run=0;
          Object.assign(u,this.nav.groundPoint(u.x+direction(z.side)*3.3,u.z));
          this.event("trample",u);
        } else {
          if (name==="roots" && ROSTER[u.type].flying) continue;
          if (name==="rain" || name==="swarm") u.slow=Math.max(u.slow,.45);
          const dps=name==="solar" ? 25 : name==="swarm" ? 18 : name==="rain" ? 24 : 17;
          this.hurt(u,dps*span,false,false,z.side);
        }
      }
    }
    this.zones=this.zones.filter(z=>z.end>this.time+1e-8);
  }
  hurt(u,dmg,flash=true,credit=false,source=this.multi?null:1-u.side) {
    if (u.hp<=0 || this.allied(u.side,source)) return;
    if (u.type==="site") {
      if (u.side===null) return;
      u.hp=Math.max(0,u.hp-dmg);
      u.lastHurt=this.time;
      if (flash) u.hit=.19;
      if (!u.hp) {
        const owner=u.side, built=u.built;
        this.clearSite(u);
        this.event("lost",u,{side:owner,built});
      }
      return;
    }
    if (u.type==="watch") {
      u.hp=Math.max(0,u.hp-dmg);
      if (flash) u.hit=.19;
      if (!u.hp) {
        this.jellies=this.jellies.filter(j=>j!==u);
        this.event("fall",u,{side:u.side});
      }
      return;
    }
    if (u.type!=="keep") {
      // Use the stronger protection when sand veils and wards overlap.
      if (enchanted(u,"ward",this.time)) dmg*=.5;
      else if (u.veil>0) dmg*=.72;
    }
    u.hp=Math.max(0,u.hp-dmg);
    if (u.recovering) u.recovering=false;
    const rescued=!u.hp && secondLife(this,u);
    if (u.type!=="keep") {
      // Each squad has a finite point budget. Only new wounds inflicted
      // by squads earn points. Healing and armor can't refill the budget.
      const fraction=rescued?0:u.hp/u.max, lost=Math.max(0,u.lowest-fraction);
      u.lowest=Math.min(u.lowest,fraction);
      if (credit && source!==null && (lost || !u.hp)) {
        const spec=ROSTER[u.type];
        const value=(spec.bounty??spec.cost)*.5*(lost+Number(!u.hp));
        this.earn(source,value);
        rewardHero(this,source,u,value);
        this.earn(u.side,value*.25);
      }
    }
    if (flash) u.hit=.19;
    u.lastHurt=this.time;
    if (!u.hp) {
      if (ROSTER[u.type]?.hero) this.heroes[u.side].fallen=true;
      this.event("fall",u,{side:u.side});
      if (u.type==="keep") {
        if (!this.multi) this.winner=this.keeps[1-u.side].hp>0 ? 1-u.side : DRAW;
        else this.fallen=true;
      } else if (source!==null) this.kills[source]++;
    }
  }
  resolveDefeats() {
    // Resolve all simultaneous blows first. A falling gate cannot cancel
    // another player's lethal hit on this tick or win by iteration order.
    if (!this.fallen) return;
    this.fallen=false;
    for (const k of this.keeps) {
      const side=k.side;
      if (k.hp>0 || !this.active(side)) continue;
      this.eliminated[side]=true;
      this.research[side]=this.queuedResearch[side]=this.rallies[side]=null;
      this.queues[side].length=0;
      for (const s of this.towers) {
        if (s.side===side) this.clearSite(s);
        else if (s.claimant===side) {
          // A partner already standing in the ring can finish the claim.
          // Completed buildings and income still fall with their owner.
          const partner=this.teams && this.units.find(u=>u.side!==side && this.allied(side,u.side) &&
            this.keeps[u.side].hp>0 && claiming(u,s));
          if (partner) s.claimant=partner.side;
          else this.clearSite(s);
        }
      }
    }
    const alive=u=>this.active(u.side);
    for (const u of [...this.units,...this.jellies]) if (!alive(u)) u.hp=0;
    this.jellies=this.jellies.filter(alive);
    this.units=this.units.filter(alive);
    this.zones=this.zones.filter(alive);
    this.shots=this.shots.filter(s=>alive(s) && (s.to.side===undefined || alive(s.to)));
    for (const u of this.units) {
      if (u.order?.target && u.order.target.type!=="site" && !alive(u.order.target)) u.order=null;
      if (u.target && !alive(u.target)) u.target=null;
      if (u.response) {
        const {tower,id}=u.response;
        const source=tower || (id<0?this.keeps:this.units).find(t=>t.id===id);
        if (!source || !alive(source)) u.response=null;
      }
    }
    const left=this.seats.filter(side=>this.active(side));
    if (left.every(side=>this.allied(left[0],side))) this.winner=left[0]??DRAW;
    if (!this.active(this.enemy)) this.enemy=this.nearestRival(this.player)?.side??this.enemy;
  }
  arrowHit(s) {
    const t=s.to,a=arrowStats(this.factions[s.side],s.arrow);
    // Tide can arc from a killing hit. The second hit is a bolt, never
    // another volley, and targets troops only (no towers, allies or slow).
    if (a.arc) {
      const next=near(this.rivals(s.side).filter(u=>u!==t),t);
      if (next && distance(next,t)<=a.reach) this.shots.push({
        kind:"arc",side:s.side,shooter:s.shooter,start:this.time,end:this.time+.16,
        from:{x:t.x,z:t.z},to:next,damage:a.arc
      });
      return;
    }
    if (!t.hp) return;
    // A weaker volley can't replace or prolong a stronger status.
    // Canta arrows share the burn timer with Sand Veil and the Sunbird.
    if (a.poison && (!t.acid || a.poison>=t.poisonDamage)) {
      t.acid=a.venomTime;t.poisonDamage=a.poison;t.acidSide=s.side;
    }
    if (a.weakness && (!t.hex || a.weakness>=t.weakness)) {
      t.hex=a.hexTime;t.weakness=a.weakness;
    }
    if (a.burnTime && a.burnTime>=t.burn) {
      t.burn=a.burnTime;t.burnSide=s.side;
    }
  }
  impact(s) {
    if (s.kind==="meteor") {
      for (const u of this.rivals(s.side)) if (distance(u,s.to)<=MAGIC.meteor.radius) {
        this.hurt(u,155,true,false,s.side);
        u.stun=Math.max(u.stun,.65);
      }
      this.event("meteor",s.to,{side:s.side});
    } else {
      // Orders follow the landmark across the breach. Volleys are aimed at
      // a particular garrison and cannot hit a later occupant.
      if (this.allied(s.side,s.to.side) || (s.to.type==="site" && (s.to.generation!==s.generation || !s.to.hp))) return;
      if (s.to.hp>0) {
        this.hurt(s.to,s.damage,true,s.kind!=="bolt" && s.kind!=="stone" && s.kind!=="tower",s.side);
        if (s.to.type==="watch" || s.to.type==="site") {
          this.event("hit",s.to,{side:s.side,source:s.kind,arrow:s.arrow});
          return;
        }
        this.onRangedHit(s.to,s);
        if (s.kind==="moon" && s.to.type!=="keep") s.to.slow=Math.max(3,s.to.slow);
        if (s.kind==="sting" && s.to.type!=="keep") {
          s.to.slow=Math.max(1.6,s.to.slow);
          if (!s.chain) {
            const next=near(this.rivals(s.side).filter(u=>u!==s.to),s.to);
            if (next && distance(next,s.to)<=4.25) this.shots.push({...s,
              start:this.time,end:this.time+.16,from:{x:s.to.x,z:s.to.z},to:next,damage:s.damage*.9,chain:true});
          }
        }
        if (s.kind==="arrows" && s.arrow && s.to.type!=="keep") this.arrowHit(s);
      }
      // Extra arrows hit nearby ground troops. Defensive fire
      // grants no combat points, including on secondary hits.
      if (s.kind==="stone" && !ROSTER[s.to.type]?.flying) {
        for(const u of this.rivals(s.side)) {
          if (u===s.to || ROSTER[u.type].flying || distance(u,s.to)>KEEP_VOLLEY.radius) continue;
          this.hurt(u,s.damage*KEEP_VOLLEY.splash,true,false,s.side);
          this.onRangedHit(u,s);
        }
      }
      if (s.kind==="surge" || s.kind==="flare") {
        for (const u of this.rivals(s.side)) if (distance(u,s.to)<=(s.kind==="flare"?3.65:4.15)) {
          if (s.kind==="flare") { u.burn=3;u.burnSide=s.side; }
          else {
            u.slow=Math.max(2,u.slow);u.run=0;
            if (u!==s.to) {
              this.hurt(u,s.damage*.5,true,true,s.side);
              this.onRangedHit(u,s);
            }
          }
        }
      }
      if (s.kind==="breath" || s.kind==="spores") {
        const radius=s.kind==="breath" ? 3.65 : 3.7;
        for (const u of this.rivals(s.side)) {
          if (u!==s.to && distance(u,s.to)<=radius) {
            this.hurt(u,s.damage*.66,true,true,s.side);
            this.onRangedHit(u,s);
          }
        }
      }
      this.event("hit",s.to,{side:s.side,source:s.kind,arrow:s.arrow});
    }
  }
  shoot(u,t,damage) {
    if (this.allied(u.side,t.side)) return;
    const shot={kind:u.type==="keep"?"bolt":u.type==="tower"?"tower":ROSTER[u.type].shot,side:u.side,start:this.time,
      end:this.time+.17+distance(u,t)*.048,from:{x:u.x,z:u.z},to:t,damage,shooter:u.id};
    if (t.type==="site") shot.generation=t.generation;
    if (u.type==="keep" && this.upgrades[u.side].castle>0) {
      // Keep the previous wire name so older guests can read the same shot.
      shot.kind="stone";
      shot.arm=u.lastArm===1?-1:1;
      u.lastArm=shot.arm;
      shot.end+=.14;
    }
    // Damage, effects and visual appearance are fixed when the arrow leaves.
    if (u.type==="bow") {
      shot.arrow=this.upgrades[u.side].arrow;
      const a=arrowStats(this.factions[u.side],shot.arrow);
      const building=t.type==="keep" || t.type==="site";
      const bonus=a.bonus+(building ? a.structure??0 : 0);
      shot.damage*=1+bonus/100;
    }
    this.shots.push(shot);
    this.event("bow",u,{side:u.side});
  }
  // Only a real hit calls for help. Nearby allies can see the fight through
  // the front line, but never relay the alert to the rest of the army.
  helpNearby(victim,source) {
    if (!ROSTER[victim.type] || !source?.hp || distance(victim,source)>GUARD_RADIUS) return;
    for (const ally of this.units) {
      if (ally===victim || !ally.hp || ally.hold || ally.order || ally.through || ally.target?.hp || ally.response) continue;
      if (!this.allied(ally.side,victim.side) || distance(ally,victim)>HELP_RADIUS || !this.canHit(ally,source)) continue;
      if (distance(ally,source)>this.sight(ally) && !this.visible(ally.side,source)) continue;
      // Anchor pursuit to the hit, not the advancing front. Keep the
      // volunteer's own position for falling back if the attacker runs.
      ally.response={x:ally.x,z:ally.z,id:source.id,until:this.time+4,fight:{x:victim.x,z:victim.z}};
    }
  }
  // A reaction is temporary and never replaces a player order. Repeated
  // volleys refresh the timer, but can't pull the guard point down the map.
  onRangedHit(u,s) {
    if (u.type==="keep" || this.allied(u.side,s.side)) return;
    const keep=s.kind==="bolt" || s.kind==="stone";
    const source=keep ? this.keeps[s.side] : s.kind==="tower" ? null : this.units.find(t=>t.id===s.shooter);
    if (!keep && source) this.helpNearby(u,source);
    if (!u.hp || u.hold || u.order) return;
    const r=u.response || {x:u.x,z:u.z};
    if (s.kind==="tower") {
      const tower=this.towers.find(t=>t.x===s.from.x && t.z===s.from.z);
      if (!tower?.built || tower.side!==s.side) return;
      u.response={x:r.x,z:r.z,tower,until:this.time+4};
      return;
    }
    if (!source?.hp) return;
    const d=distance(u,source);
    if (d>this.sight(u)+(keep?KEEP_RADIUS:0)) return;
    // Staggered volleys from opposite directions shouldn't turn a squad
    // back and forth. Stay on the closer threat if we can still hit it.
    const t=u.target;
    if (t && t.id===r.id && t!==source && t.hp && this.canHit(u,t) &&
        distance(u,t)<=Math.min(d+.5,this.sight(u)) && withinGuard(r,t)) return;
    const reply=u.response={x:r.x,z:r.z,id:source.id,until:this.time+4};
    // A volley aimed at the arriving helper must not shorten its leash.
    if (r.fight && r.id===source.id) reply.fight=r.fight;
    if (!keep && this.canHit(u,source)) return;
    // Out of siege range or unable to hit a flier. Break contact on the
    // nearest walkable side, preferring the cover of our own castle.
    const radius=keep ? KEEP_FIRE_RANGE+this.upgrades[s.side].castle*BUFF.reach : ROSTER[source.type].reach;
    if (d>radius) return;
    const bearing=Math.atan2(u.z-source.z,u.x-source.x);
    const project=crossesWater(ROSTER[u.type]) ? this.nav.onMap : this.nav.groundPoint;
    const exits=[];
    for (let i=0;i<12;i++) {
      const a=bearing+i*Math.PI/6;
      const p=project(source.x+(radius+.85)*Math.cos(a),source.z+(radius+.85)*Math.sin(a));
      if (distance(p,source)>radius+.2) exits.push(p);
    }
    reply.exit=near(exits,u,(a,p)=>distance(a,p)+.35*distance(p,this.keeps[u.side]));
  }
  guardResponse(u) {
    const r=u.response;
    if (!r) return null;
    if (r.tower) {
      return r.tower.built && !this.allied(u.side,r.tower.side) && r.tower.hp>0 ? r.tower : null;
    }
    if (r.exit) return distance(u,r.exit)>.36 ? r.exit : null;
    const t=this.units.find(t=>t.id===r.id);
    if (!t || !this.canHit(u,t)) return null;
    if (!withinGuard(r,t)) return distance(u,r)>.36 ? r : null;
    return t;
  }
  // A rest stop for wounded units, never a second source of passive healing.
  refuge(u) {
    if(u.hp>=u.max || u.target || this.time-u.lastHurt<TOWER.quiet) return null;
    return this.towers.find(s=>this.allied(u.side,s.side) && s.built && !s.contested &&
      this.time-s.lastHurt>=TOWER.quiet && distance(s,u)<=TOWER.healRadius);
  }
  mend(u) {
    if (this.time<u.nextPulse) return;
    let healed=false;
    for (const ally of this.units) {
      if (!this.allied(u.side,ally.side) || ally.type==="sage" || ally.hp<=0 || ally.hp>=ally.max) continue;
      // Multiple sages can tend different flanks, but their auras don't stack.
      if (this.time-ally.lastPulse<4 || distance(u,ally)>6.5) continue;
      ally.lastPulse=this.time;
      ally.hp=Math.min(ally.max,ally.hp+36);
      healed=true;
    }
    if (healed) this.event("pulse",u,{side:u.side});
    u.nextPulse=this.time+(healed ? 4 : .3);
  }
  attack(u,t,power=u.hp/u.max) {
    if (this.allied(u.side,t.side)) return;
    const spec=ROSTER[u.type], strong=t.type===spec.strong;
    let damage=(spec.hero?heroDamage(spec,u.level):spec.damage)*(.52+.48*power)*(strong?spec.bonus:1);
    if (this.factions[u.side]===3 && !spec.shot) {
      if (power<.5) damage*=1+DUNE_FURY/100;
      if (t.type==="keep") damage*=1.1;
    }
    if (enchanted(u,"kindle",this.time)) damage*=1.35;
    const period=spec.period/(enchanted(u,"current",this.time)?1.2:1);
    const mirage=u.effects?.mirage;
    if (mirage>this.time+1e-8 && u.lastDecoy!==mirage) {
      // The first attack and alternate attacks hit a phantom. Keep real
      // attack timing so luring a heavy attacker wastes its entire volley.
      u.lastDecoy=mirage;
      u.run=0;
      u.through=null;
      u.cooldown=period;
      u.attack=ATTACK_TIME;
      this.event("float",u,{text:"✧",color:"#ff8ae8"});
      return;
    }
    u.lastDecoy=null;
    if (this.hostileZone("swarm",u.side,u) || this.hostileZone("eclipse",u.side,u)) damage*=.55;
    else if (u.hex>0) damage*=1-u.weakness/100;
    if (t.type==="keep") {
      damage*=spec.structureRate ?? (spec.shot ? .76 : u.type==="horse" ? .94 : 1.46);
      // Rank is earned in combat. The bonus applies while the player is
      // deciding on a branch and never deals damage without a real attack.
      damage*=1+SIEGE_BONUS*siegeRank(this.points[u.side])/100;
      if (enchanted(u,"siege",this.time)) damage*=2.7;
      if (this.zone("solar",u.side,t)) damage*=1.85;
      if (this.zone("volcano",u.side,t)) damage*=2.05;
      if (u.type==="smith") damage*=1.1;
      // The surge is fired from just outside the walls, like a ram. It
      // should hit masonry harder than a long-range volley.
      if (u.type==="leviathan") damage*=1.45;
    }
    if (t.type==="site") damage*=spec.dismantleRate ?? spec.structureRate ?? (spec.shot ? .85 : 1);
    if (u.type==="bow" && ROSTER[t.type]?.flying) damage*=2.3;
    if (spec.hero) signatureStrike(this,u,t);
    if (spec.shot) {
      if(t.hp>0) this.shoot(u,t,damage);
    } else {
      if (u.type==="horse" && (u.run>RUN_UP || u.through) && infantry(t) && !u.hold && !t.knockdown) {
        // A rider's strength applies to the impact as well as the swing.
        // Swordsmen in better armor absorb some of the impact. Archers
        // never receive armor upgrades, even from a fully equipped army.
        const gap=strong?Math.max(0,this.upgrades[t.side].armor-this.upgrades[u.side].weapon):0;
        damage*=(1+1.5*power)*(1-.2*gap);
        t.knockdown=KNOCKDOWN;
        t.stun=Math.max(t.stun,KNOCKDOWN);
        this.event("trample",t);
        const d=distance(u,t)||1,march=u.order && !u.order.target;
        const dx=u.through?.dx??(march?u.headingX:(t.x-u.x)/d);
        const dz=u.through?.dz??(march?u.headingZ:(t.z-u.z)/d);
        t.knockAngle=Math.atan2(dx,dz);
        u.through={dx,dz,until:this.time+KNOCKDOWN,exit:u.walk+d+2.45};
      }
      const approaching=Math.sin(t.angle)*(u.x-t.x)+Math.cos(t.angle)*(u.z-t.z)>0;
      if (u.type==="pike" && strong && u.brace<=0 && (t.run>1.2 || t.through) && approaching) {
        t.run=0;
        t.through=null;
        t.stun=1.3;
        damage+=74;
        u.brace=5;
        this.event("impale",t);
      }
      if (!spec.hero) damage*=1+BUFF.weapon*this.upgrades[u.side].weapon/100;
      if (u.type==="smith" && ROSTER[t.type] && u.brace<=0) {
        u.brace=5;
        for (const victim of this.units) {
          if (!victim.hp || this.allied(u.side,victim.side) || ROSTER[victim.type].flying || distance(t,victim)>spec.slamRadius) continue;
          victim.stun=Math.max(1,victim.stun);
          victim.run=0;
          if (victim!==t) {
            this.hurt(victim,damage*.5,true,true,u.side);
            this.helpNearby(victim,u);
          }
        }
        this.event("hammer",t);
      }
      this.hurt(t,damage,true,true,u.side);
      this.helpNearby(t,u);
      this.event("clash",{x:(u.x+t.x)/2,z:(u.z+t.z)/2},{advantage:strong});
    }
    u.run=0;
    u.cooldown=period;
    u.attack=ATTACK_TIME;
  }
  acquire(u) {
    const spec=ROSTER[u.type],reach=spec.reach;
    const objective=u.order?.target;
    const explicit=objective && (objective.side===null || this.allied(u.side,objective.side)) ? null : objective;
    const keep=explicit?.type==="keep"?explicit:this.multi?this.nearestRival(u.side,u):this.keeps[1-u.side];
    // A ground order permits retreats. Only fight on the way if a foe physically
    // blocks the march. Otherwise resume guarding the area after arrival.
    const direct=u.order && !u.order.rally && !objective;
    const charging=direct && u.type==="horse" && u.run>RUN_UP;
    const limit=direct ? (spec.flying ? 0 : 2.3) : u.hold || u.order ? reach+.025 : patrolReach(spec);
    let threat=null, best=Infinity;
    for (const t of this.units) {
      if (t.hp<=0 || !this.canHit(u,t)) continue;
      const d=distance(u,t);
      // Ordinary acquisition uses personal sight. Explicit commands
      // and nearby calls for help can use shared sight.
      if (direct && u.type==="horse" && t.knockdown) continue;
      if (d>limit && !(charging && infantry(t) && d<=reach+.025 &&
        aligned(u,(t.x-u.x)/d,(t.z-u.z)/d))) continue;
      if (d>this.sight(u)) continue;
      if (u.response && t.id===u.response.id && d>reach && !withinGuard(u.response,t)) continue;
      if (direct && ROSTER[t.type].flying) continue;
      if (direct && (u.order.x-u.x)*(t.x-u.x)+(u.order.z-u.z)*(t.z-u.z)<=0) continue;
      const antiAir=u.type==="bow" && ROSTER[t.type].flying;
      const score=d-(t===u.target ? .32 : 0)-(t.type===spec.strong ? .7 : 0)-(d<=reach ? 2 : 0)-(antiAir ? 3 : 0);
      if (score<best) { threat=t; best=score; }
    }
    // A committed siege should finish off a vulnerable gate rather than
    // changing targets every time a single defender exits the castle.
    if (keep && explicit===keep && distance(u,keep)<=siegeReach(spec) &&
        (keep.hp<keep.max*.4 || enchanted(u,"siege",this.time))) return keep;
    if (explicit && explicit!==keep && distance(u,explicit)<=reach+.025) return explicit;
    if (threat) return threat;
    if (explicit && explicit!==keep) return explicit;
    if (objective?.type==="site") return null;
    if (keep && !direct && distance(u,keep)<=siegeReach(spec)+(!u.order && !u.hold?1.8:0)) return keep;
    // Ordinary moves must still let the player retreat. A siege column
    // clears a firing tower in its path but ignores unarmed side objectives.
    if (!u.courtyard && !u.order) {
      let target=null,best=Infinity;
      for (const s of this.towers) {
        if (this.allied(u.side,s.side) || !s.hp || !this.siteVisible(u.side,s)) continue;
        const d=distance(u,s);
        if (d<best && d<=(u.hold ? reach+.025 : Math.max(reach,TOWER.radius))) {target=s;best=d}
      }
      if (target) return target;
    } else if (explicit===keep && keep) {
      const tower=this.towers.find(s=>s.built && !this.allied(u.side,s.side) && distance(s,u)<=TOWER.range);
      return tower || keep;
    }
    // A light cannot divert a march, break a siege or distract a defender
    // from an attacking squad. Idle patrols will extinguish it on sight.
    if (u.order || u.response || !this.jellies.length) return null;
    return near(this.jellies.filter(j=>j.hp>0 && this.canHit(u,j) &&
      distance(u,j)<=Math.min(limit,this.sight(u))),u);
  }
  trackTarget(u) {
    if (u.response) {
      const r=u.response;
      if (u.hold || u.order || (!r.fight && this.time>=r.until)) u.response=null;
      else if (r.id>0) {
        const t=this.units.find(t=>t.id===r.id);
        if (!t?.hp || (r.fight && !this.canHit(u,t)) ||
            (distance(u,t)>this.sight(u) && !(r.fight && this.visible(u.side,t)))) {
          if (u.target?.id===r.id) u.target=null;
          u.response=null;
        } else if (r.fight && this.time>=r.until) {
          // Once contact is made, normal acquisition takes over. Keep the
          // original boundary while close enough to reacquire the runner
          // or on the way home, so a retreat cannot restart the chase.
          const disengaged=distance(u,t)>patrolReach(ROSTER[u.type]);
          // Another squad may now occupy the original slot.
          if (distance(u,r)<=.36 || (disengaged && (withinGuard(r,t) || u.stalled>.6))) u.response=null;
        }
      }
    }
    const t=u.order?.target;
    if (t && this.allied(u.side,t.side)) {
      u.order=null;
      u.target=null;
      return;
    }
    if (!t || t.type==="keep") return;
    if (t.type==="site") {
      if (!this.siteVisible(u.side,t)) {
        u.order={x:t.x,z:t.z};
        u.target=null;
      } else if (!t.hp) u.target=null;
      return;
    }
    if (!this.visible(u.side,t)) {
      // Pursue the last sighting, never a live reference to a hidden opponent.
      const project=crossesWater(ROSTER[u.type]) ? this.nav.onMap : this.nav.groundPoint;
      u.order=Number.isFinite(u.order.x) ? project(u.order.x,u.order.z) : null;
      u.target=null;
    } else if (!t.hp || !this.canHit(u,t)) {
      u.order=null;
      u.target=null;
    } else {
      u.order.x=t.x;
      u.order.z=t.z;
    }
  }
  // A helper should step into range on this bank if possible. Leave long
  // bridge detours to explicit orders, even when the hit looks close.
  helpRoute(u,t,goal) {
    const spec=ROSTER[u.type];
    if (spec.shot) {
      const k=(spec.reach-.05)/distance(u,t);
      const p=this.nav.groundPoint(t.x+(u.x-t.x)*k,t.z+(u.z-t.z)*k);
      if (distance(p,t)<=spec.reach) goal=this.nav.waypoint(u,p);
    }
    return distance(u,goal)+distance(goal,t)<=GUARD_RADIUS+HELP_RADIUS ? goal : null;
  }
  control(u,dt,moves,attacks) {
    u.moving=false;
    const spec=ROSTER[u.type];
    this.trackTarget(u);
    if (u.courtyard && ((u.order && !u.order.rally) || u.response || u.target)) u.courtyard=false;
    if (u.type==="horse" && (u.stun>0 || u.slow>0 || this.hostileZone("roots",u.side,u))) {
      u.run=0;
      u.through=null;
    }
    if (u.stun>0) return;
    if (u.type==="sage") this.mend(u);
    if (u.type==="briar") blossom(this,u);
    if (u.order && !u.order.target && distance(u,u.order)<.36) u.order=null;
    // Keep the original order and take a few normal movement steps beyond
    // contact. A second rank in the path can fall too, once per crossing.
    if (u.through && (this.time>=u.through.until || u.walk>=u.through.exit || u.stalled>.1)) u.through=null;
    const pass=u.through;
    if (pass) for (const t of this.units) {
      if (!t.hp || this.allied(u.side,t.side) || !infantry(t) || t.knockdown || distance(u,t)>spec.reach) continue;
      const x=t.x-u.x,z=t.z-u.z;
      if (pass.dx*x+pass.dz*z>0 && Math.abs(pass.dx*z-pass.dz*x)<1.55)
        attacks.push({u,focus:t,power:u.hp/u.max});
    }
    const threat=pass?null:this.acquire(u), reply=threat || pass ? null : this.guardResponse(u);
    const focus=u.target=threat || (reply?.type ? reply : null), dest=pass || focus || u.order || reply;
    if (!dest) { u.run=0; return; }
    if (focus && distance(u,focus)<=(focus.type==="keep"?siegeReach(spec):spec.reach)+.025) {
      u.angle=Math.atan2(focus.x-u.x,focus.z-u.z);
      if (u.type==="horse" && (u.cooldown>0 || !aligned(u,Math.sin(u.angle),Math.cos(u.angle)))) u.run=0;
      if (u.cooldown<=0) attacks.push({u,focus,power:u.hp/u.max});
      return;
    }
    if (u.hold || (!spec.flying && this.hostileZone("roots",u.side,u))) return;
    let goal=pass?{x:u.x+pass.dx,z:u.z+pass.dz}:this.nav.waypoint(u,dest);
    if (focus && goal!==focus && u.response?.fight && u.response.id===focus.id && !crossesWater(spec)) {
      goal=this.helpRoute(u,focus,goal);
      if (!goal) {
        u.response=u.target=null;
        u.run=0;
        return;
      }
    }
    const len=distance(u,goal);
    if (len<.0001) return;
    const stride=spec.amphibious && this.nav.inWater(u)?spec.swimSpeed:1;
    const speed=spec.speed*stride*(this.factions[u.side]===2 && !spec.flying?1.12:1)*(enchanted(u,"current",this.time)?1.6:1);
    const step=Math.min(speed*dt*(u.slow>0 ? .65 : 1),len);
    // Use the movement vector directly for collision decisions. Converting
    // mirrored headings to angles and back can break a tie on a bridge.
    u.headingX=(goal.x-u.x)/len;
    u.headingZ=(goal.z-u.z)/len;
    if (u.type==="horse" && !aligned(u,u.headingX,u.headingZ)) u.run=0;
    if (u.type==="horse" && !u.run) { u.runX=u.headingX; u.runZ=u.headingZ; }
    moves.push({u,x:u.x,z:u.z,dx:u.headingX*step,dz:u.headingZ*step,step});
  }
  separate(dt) {
    // Settle friendly formations first, preserving passing and held positions.
    for (let i=0;i<this.units.length;i++) {
      const a=this.units[i];
      a.pushX=a.pushZ=0;
      for (let j=i+1;j<this.units.length;j++) {
        const b=this.units[j];
        if (!this.allied(a.side,b.side) || !!ROSTER[a.type].flying!==!!ROSTER[b.type].flying) continue;
        const d=distance(a,b);
        const margin=Math.min(this.nav.margin(a),this.nav.margin(b));
        const fileSize=this.nav.fileSize(a);
        let size=fileSize+(3.12-fileSize)*clamp((margin-.8)/2.6,0,1);
        if (d>size) continue;
        // Held allies can seal a narrow crossing. A neutral flag is a
        // ground order, a hostile one is a site target. Let a stalled squad
        // through without displacing sentries or ending on top of them.
        if (a.hold!==b.hold) {
          const mover=a.hold?b:a, guard=a.hold?a:b, order=mover.order;
          if (mover.moving && order && (!mover.target || mover.target===order.target) &&
              (mover.stalled>=.5 || order.passUntil>this.time) &&
              (order.target?.type==="site" || (!order.target && distance(guard,order)>size))) {
            // Renew on contact, since the first free step resets stalled.
            order.passUntil=this.time+.12;
            continue;
          }
        }
        const bias=a.hold!==b.hold ? (a.hold ? 0 : 1) : .5;
        const dx=d?(a.x-b.x)/d:direction(a.side), dz=d?(a.z-b.z)/d:0;
        const az=a.z,bz=b.z;
        // Friendly squads can pass a stationary guard or an oncoming column.
        if (a.moving!==b.moving || (a.moving && a.headingX*b.headingX+a.headingZ*b.headingZ<-.4)) {
          // The normal passing gap is wider than half a bridge. Let a
          // reinforcement thread between the two files at its rally point
          // without shoving idle allies off the end of the deck.
          if (a.moving!==b.moving && !a.hold && !b.hold && !a.target && !b.target) {
            const mover=a.moving?a:b, guard=a.moving?b:a;
            const lane=mover.order?.rally && this.nav.laneAt(mover.order);
            if (lane && this.nav.laneAt(guard)===lane) size=Math.min(size,lane.half);
          }
          size*=slipPast(a,dx,dz,dt)*slipPast(b,-dx,-dz,dt);
        }
        const force=Math.max(0,size-d)*.52;
        a.x+=dx*force*bias; a.z+=dz*force*bias;
        b.x-=dx*force*(1-bias); b.z-=dz*force*(1-bias);
        this.nav.constrain(a,az); this.nav.constrain(b,bz);
      }
    }
    // Opposing forces meet simultaneously, independent of which army spawned first.
    for (let i=0;i<this.units.length;i++) {
      const a=this.units[i];
      for (let j=i+1;j<this.units.length;j++) {
        const b=this.units[j], x=a.x-b.x, z=a.z-b.z;
        if ((a.type==="horse" && b.knockdown) || (b.type==="horse" && a.knockdown)) continue;
        if (this.allied(a.side,b.side) || Math.abs(x)>2.21 || Math.abs(z)>2.21 ||
            !!ROSTER[a.type].flying!==!!ROSTER[b.type].flying) continue;
        const d=Math.hypot(x,z);
        if (d>=2.21) continue;
        const force=(2.21-d)*.435;
        const dx=(d ? x/d : -direction(a.side))*force, dz=d ? z/d*force : 0;
        a.pushX+=dx; a.pushZ+=dz;
        b.pushX-=dx; b.pushZ-=dz;
      }
    }
    for (const u of this.units) {
      if (!u.pushX && !u.pushZ) continue;
      const z=u.z;
      u.x+=u.pushX; u.z+=u.pushZ;
      this.nav.constrain(u,z);
    }
  }
  clearSite(s) {
    Object.assign(s,{side:null,progress:0,claimant:null,built:false,remaining:0,contested:false,cooldown:0,
      hp:0,max:0,hit:0,lastHurt:-Infinity,camp:0,campTime:0,campPaused:false});
    s.generation++;
  }
  campFor(side) {
    return this.towers.find(s=>s.side===side && s.camp>0);
  }
  buildCamp(side,index) {
    if (this.winner!==null || !this.active(side) || !Number.isInteger(index)) return false;
    const s=this.towers[index];
    if (!s?.grove || s.side!==side || s.contested || this.campFor(side) || this.gold[side]<CAMP.cost) return false;
    this.gold[side]-=CAMP.cost;
    s.camp=CAMP.charges;
    s.campTime=CAMP.build;
    this.started=true;
    return true;
  }
  routeCamp(side,index,enabled) {
    if (this.winner!==null || !this.active(side) || !Number.isInteger(index) || typeof enabled!=="boolean") return false;
    const s=this.towers[index];
    if (!s?.camp || s.side!==side) return false;
    s.campPaused=!enabled;
    return true;
  }
  buildTower(side,index) {
    if (this.winner!==null || !this.active(side) || !Number.isInteger(index)) return false;
    const s=this.towers[index];
    if (!s || s.grove || s.side!==side || s.built || s.remaining>0 || s.contested || this.gold[side]<TOWER.cost) return false;
    this.gold[side]-=TOWER.cost;
    s.remaining=TOWER.build;
    this.started=true;
    this.event("build",s,{side});
    return true;
  }
  capture(dt) {
    for (const s of this.towers) {
      if (s.hidden) for (const side of this.seats) {
        if (s.discovered[side] || !this.siteVisible(side,s)) continue;
        s.discovered[side]=true;
        this.event("discover",s,{side});
        // A bot on a search route stops to claim what it actually found.
        const scout=this.units.find(u=>u.side===side && u.order?.explore && distance(u,s)<=9.5);
        if (scout && !this.allied(side,s.side)) this.scoutSite(scout,s);
      }
      let first=null, both=false;
      // At most one team can advance. A single specialist speeds the whole
      // party, even if it arrives midway through the capture. No stacking.
      let claimRate=1;
      for (const u of this.units) if (claiming(u,s)) {
        if (first===null) first=u.side;
        else if (!this.allied(first,u.side)) both=true;
        else if (u.side===s.claimant) first=u.side;
        const spec=ROSTER[u.type];
        if (spec.claimRate) claimRate=spec.claimRate;
      }
      const owner=s.side;
      s.hit=Math.max(0,s.hit-dt);
      s.contested=both || (owner!==null && ((first!==null && !this.allied(owner,first)) || this.time-s.lastHurt<2.2));
      if (owner!==null) {
        // Presence interrupts income and construction, never possession.
        // Damage persists if a raiding party withdraws before the breach.
        s.progress=direction(owner);
        if (!s.max) s.hp=s.max=s.built ? TOWER.hp : TOWER.wardHP;
        if (!s.contested) {
          if (s.campTime>0) {
            s.campTime-=dt;
            if(s.campTime<=1e-8) {
              s.campTime=0;
              this.event("campReady",s,{side:owner});
            }
          }
          if (s.remaining>0) {
            s.remaining-=dt;
            if (s.remaining<=1e-8) {
              s.remaining=0;
              s.built=true;
              s.hp+=TOWER.hp-s.max;
              s.max=TOWER.hp;
              this.event("built",s,{side:owner});
            }
          }
          if (this.time-s.lastHurt>=TOWER.repairDelay) s.hp=Math.min(s.max,s.hp+TOWER.repair*dt);
        }
      }
      if (s.side===null) {
        if (both) continue;
        if (first===null) { s.progress=0;s.claimant=null;continue; }
        const side=first,sign=direction(side);
        // Keep the original claimant while present. A teammate can finish
        // an abandoned claim, but a rival must always start from zero.
        if (s.claimant!==null && !this.allied(side,s.claimant)) s.progress=0;
        s.claimant=side;
        const progress=Math.max(0,s.progress*sign)+dt*claimRate/TOWER.capture;
        s.progress=progress*sign;
        if (progress>=1-1e-8) {
          s.side=side;
          s.max=s.hp=TOWER.wardHP;
          s.claimant=null;
          s.progress=sign;
          this.heroes[side].unlocked=true;
          rewardHero(this,side,s,40,true);
          this.event("capture",s,{side});
        }
      }
      if (s.built) {
        s.cooldown=Math.max(0,s.cooldown-dt);
        if (s.cooldown>1e-8 || this.hostileZone("eclipse",s.side,s) || this.hostileZone("tempest",s.side,s)) continue;
        const target=this.defenseTarget(s,TOWER.range);
        if (target && distance(target,s)<=TOWER.range) {
          this.shoot({...s,type:"tower"},target,TOWER.damage);
          s.cooldown=TOWER.period;
        }
      }
    }
  }
  defenseTarget(post,range) {
    const threat=near(this.rivals(post.side),post);
    if (!this.jellies.length || (threat && distance(threat,post)<=range)) return threat;
    return near(this.jellies.filter(j=>!this.allied(post.side,j.side) && j.hp>0),post);
  }
  castForBot(units,rivals,side=this.enemy,plan=this,foe=this.nearestRival(side)) {
    const level=this.difficulty;
    // Support either army in a shared fight, even if the caster is at home.
    if (this.teams) units=this.friends(side);
    const tier=this.powers[side].length, choices=this.choices(side)[tier];
    if (choices && this.points[side]>=POWER_TIERS[tier] && (level || tier<2)) {
      // Adapt to the army we can see. Never inspect shrouded ranks or
      // hidden damage to decide whether to save for an attack.
      const options=[
        !rivals.length && (level===2 || (this.factions[side]===2 && level===1 && this.map.scale>1)),
        rivals.some(u=>ROSTER[u.type].flying) || level===0,
        units.length>=5 || rivals.filter(u=>ROSTER[u.type].flying).length>0,
        units.filter(u=>!ROSTER[u.type].shot).length>=3
      ];
      this.learn(side,choices[+options[tier]]);
    }
    for (const name of [...this.powers[side]].reverse()) {
      if (this.cooldownsBySide[side][name]>0) continue;
      const pack=(army,value)=> {
        // Leave a teammate's fresh enchantment to do its work. Save
        // the second cast for a fresh rank or the end of the first buff.
        const covered=u=>name!=="heal" && u.effects?.[name]>this.time+1;
        const score=p=>army.reduce((total,t)=>total+(inPowerArea(name,p,t) && !covered(t) ? value(t) : 0),0);
        const p=near(army,null,(_,u)=>-score(u));
        return p && score(p)>=1 ? p : null;
      };
      const attackers=units.filter(u=>distance(u,foe)<=11);
      let target;
      switch(name) {
        case "solar": case "eclipse": case "tempest": case "volcano":
          if(attackers.length>=2 || (attackers.length && this.keepVisible(side,foe) && foe.hp<600)) target=foe;
          break;
        case "siege":
          if(attackers.length>=2) target=pack(attackers,()=>1);
          break;
        case "current":
          target=pack(units,u=>u.moving || this.time-u.lastHurt<3 ? .55 : 0);
          break;
        case "kindle": case "ward":
          target=pack(units,u=>distance(foe,u)<11 || this.time-u.lastHurt<3 ? .55 : 0);
          break;
        case "heal":
          target=pack(units,u=>Math.min(MAGIC.heal.healing,u.max-u.hp)/MAGIC.heal.healing);
          break;
        case "tidepool":
          target=pack(units,u=>Math.min(150,u.max-u.hp)/132);
          break;
        case "watch":
          if (!this.jellies.some(j=>j.side===side)) {
            // Scout a public crossing from the water. Do not look up
            // undiscovered groves or enemy positions to choose the post.
            const flag=near(this.towers.filter(s=>!s.grove && !this.allied(side,s.side) && !s.built),foe);
            const p=flag || {x:foe.x-direction(side)*12,z:foe.z};
            target={x:p.x,z:p.z-Math.sign(p.z||1)*4};
          }
          break;
        case "scout":
          if (!rivals.length && units.some(u=>u.order?.target===foe)) target={x:foe.x-direction(side)*7,z:foe.z};
          break;
        default:
          target=pack(rivals,u=>{
            if ((name==="stampede" || name==="roots" || name==="undertow") && ROSTER[u.type].flying) return 0;
            if (name==="mirage" && !units.some(t=>distance(u,t)<9)) return 0;
            if (name==="meteor" && u.moving) return .28;
            return u.max>=400 || distance(u,this.keeps[side])<7 ? 1 : .58;
          });
      }
      if(target && this.cast(name,target,side)) {
        plan.nextSpell=this.time+[9,5,3.5][level];
        return;
      }
    }
    plan.nextSpell=this.time+[3,1.5,.9][level];
  }
  scoutSite(u,s) {
    u.order={x:s.x,z:s.z};
    if (this.siteOwner(s,u.side)!==null && !this.allied(u.side,s.side)) u.order.target=s;
  }
  raid(units,rivals,side=this.enemy,plan=this,foe=this.nearestRival(side)) {
    const own=this.keeps[side];
    const opening=plan.wave===0, hard=this.difficulty===2;
    // Dispatch from the gate, but let a scout finish claiming the ground
    // under its feet before assigning another destination.
    // In the Delta, let Marina swim to the shared groves while the
    // ground patrols defend the bridges.
    const scouts=units.filter(u=>!u.target && (!u.order || ((hard || this.multi) && u.courtyard)) &&
      !(this.multi && this.towers.some(s=>!this.allied(side,s.side) && distance(u,s)<TOWER.radius)) &&
      distance(u,foe)>12 && (u.type==="horse" || u.type==="sword" || u.type==="pike" || u.type==="moth" || u.type==="phoenix" || u.type==="leviathan" ||
        (this.seats.length===3 && u.type==="marina")));
    if (!scouts.length || (!hard && units.length<2)) return;
    const home=s=>this.multi?s.home===side:s.x*own.x>0;
    const patrols=this.teams?this.friends(side):units;
    const options=this.towers.filter(s=>{
      if (!this.knownSite(s,side) || this.allied(side,s.side)) return false;
      if (this.teams && !home(s) && this.allied(side,s.home) && this.active(s.home) && s.side===null) return false;
      const rivalHome=s.grove && !home(s) && (!this.multi || s.home!==undefined);
      if (rivalHome && (opening || !this.difficulty)) return false;
      if (patrols.some(u=>distance(s,u)<TOWER.radius || (u.order && distance(u.order,s)<1))) return false;
      return rivals.filter(u=>distance(u,s)<TOWER.radius+2).length<(hard?2:1);
    });
    const scout=near(scouts,own,(a,b)=>distance(a,b)-(b.type==="moth"?28:b.type==="phoenix"?12:b.type==="horse"?9:b.type==="sword"?4:0));
    // Race the shared groves in the Delta. In the Basin, spread out along
    // the routes to each bot's first opponent instead of dogpiling one bank.
    const flank=opening && this.seats.length===4;
    const site=near(options,flank?own:scout,(u,s)=>{
      const cost=distance(u,s)+(flank ? .65*distance(s,foe) : 0)+(s.built?12:0);
      if (s.grove && home(s)) return cost-28;
      if (opening && this.seats.length===3 && s.grove && !s.hidden) return cost-12;
      return hard && this.siteOwner(s,side)!==null ? cost-7 : cost;
    });
    const patrol=plan.patrol<plan.patrolRoute.length && this.time>(hard?4:12) && this.income(side)>BASE_INCOME &&
      this.towers.some(s=>!this.knownSite(s,side)) && !units.some(u=>u.order?.explore);
    if (patrol && (!site || !site.grove || !home(site))) {
      // Skip groves a different patrol already discovered.
      while (plan.patrol<plan.patrolRoute.length && this.towers.some(s=>this.knownSite(s,side) && distance(s,plan.patrolRoute[plan.patrol])<1))
        plan.patrol++;
      if (plan.patrol===plan.patrolRoute.length) return;
      const goal=plan.patrolRoute[plan.patrol++];
      scout.order={...goal,explore:true};
    } else if (site) this.scoutSite(scout,site);
    else return;
    // Routes on the bigger maps take longer to contest. Space Normal's
    // patrols out so it can't claim several sites before the first fight.
    plan.nextScout=this.time+[36,this.map.scale>1?12:6,5][this.difficulty];
  }
  provision(units,rivals,underAttack,breach=false,side=this.enemy,plan=this) {
    const camp=this.campFor(side);
    if (camp) camp.campPaused=!!(underAttack || breach);
    const upgrades=this.upgrades[side], level=this.difficulty;
    const [support,beast]=this.roster(side).slice(TYPES.length);
    const queue=this.queues[side],total=units.length+queue.length;
    const count=type=>units.filter(u=>u.type===type).length+queue.filter(q=>q.type===type).length;
    const archers=count("bow"),fliers=rivals.some(u=>ROSTER[u.type].flying);
    // Large duel maps double the distance between bases. Keep an extra squad
    // in the field before saving for a castle upgrade or champion.
    const large=this.map.scale>1;
    const garrison=level===2 && this.time<90 ? 4 : large && !this.multi ? 3 : 2;
    const castle=upgrades.castle, championTier=ROSTER[beast].castle;
    const wantsBeast=this.time>=plan.nextBeast && !count(beast);
    const hero=this.heroType(side);
    const heroReady=this.heroes[side].unlocked && this.time>=plan.nextHero && !count(hero);
    // Keep training while the lookout rises. Reserve the final few seconds
    // for the champion so the barracks are free when it unlocks.
    const project=this.research[side];
    const championReadySoon=castle>=championTier || (castle+1===championTier &&
      project?.type==="castle" && project.remaining<=20);
    const saveForBeast=!breach && wantsBeast && !underAttack && championReadySoon &&
      total>=garrison && total<MAX_SQUADS && this.time>=plan.nextBuy;
    // Easy often loses its third squad between its slow barracks orders.
    // Spend cash on hand for the first summon without delaying reinforcements.
    // Saving up and reviving still require the full three-squad guard.
    const firstEasyHero=level===0 && !this.heroes[side].fallen;
    const saveForHero=heroReady && !saveForBeast && !breach && !underAttack && total<MAX_SQUADS &&
      ((total>=3 && this.time>=plan.nextBuy) ||
       (firstEasyHero && total>=2 && this.gold[side]>=this.price(side,hero)));
    if(saveForHero) {
      if(this.recruit(side,hero)) {
        plan.nextHero=this.time+[96,75,68][level];
        if (!firstEasyHero) plan.nextBuy=this.time+[15,9,6][level];
      }
      return;
    }
    // Once the castle is paid for, protect an exposed bridge between raids.
    if (!underAttack && !saveForBeast && total>=3 && this.time>=plan.nextTower && upgrades.castle) {
      const site=this.towers.findIndex(s=>!s.grove && s.side===side && !s.built && !s.remaining && !s.contested);
      if (site>=0 && this.buildTower(side,site)) plan.nextTower=this.time+70;
    }
    // At first Easy researches only castles. In a long stalemate let
    // it catch up on gear so waves can breach a fully defended keep.
    const canResearch=level>0 || castle<championTier || this.time>=315;
    if (!breach && !saveForBeast && canResearch && this.time>=plan.nextUpgrade && !this.research[side]) {
      const rangedArmy=archers>0 && !units.some(u=>u.type==="horse" || u.type==="pike");
      const favorArrows=archers>=2 || fliers || (rangedArmy && level===2 && this.time>=90);
      const order=rangedArmy ? ["castle","armor","weapon"] : ["castle","weapon","armor"];
      if (archers>0) order.splice(favorArrows ? 1 : 2,0,"arrow");
      // A ranged army can specialize before buying the entire first tier.
      const advancedArrows=level>0 && archers>0 && upgrades.arrow===1 &&
        (favorArrows || (upgrades.weapon && upgrades.armor));
      // Bank for a champion after one equipment upgrade or a long siege.
      // Easy has a fixed delay between the two castle projects instead.
      const equipped=upgrades.weapon || upgrades.armor || upgrades.arrow;
      const lookout=castle===1 && (!level || this.time>=155 || (this.time>=90 && equipped));
      const kind=lookout ? "castle" : advancedArrows ? "arrow" : order.find(k=>!upgrades[k]) || order.find(k=>this.upgradeCost(side,k));
      if (kind && (!underAttack || units.length>=4 || this.gold[side]>=this.upgradeCost(side,kind)+ROSTER.bow.cost)) {
        if (this.upgrade(side,kind)) plan.nextUpgrade=this.time+[95,48,24][level];
        // A full garrison can bank gold instead of spending every last coin
        // on fresh recruits and never affording its first improvement.
        else if (!underAttack && total>=(kind==="castle"?garrison:3) && !(fliers && archers<2)) return;
      }
    }
    // Spend surplus gold on a foothold only when it saves a long march.
    // Keep enough in reserve to replace the main line if the grove falls.
    if (large && level>0 && !camp && !underAttack && !breach && castle &&
        !saveForBeast && total>=5 && this.time>=(level===2?120:210) && this.gold[side]>=CAMP.cost+420) {
      const target=this.nearestRival(side);
      const post=near(this.towers.filter(s=>s.grove && s.side===side && !s.contested &&
        distance(s,target)+15<distance(this.keeps[side],target)),target);
      if(post) this.buildCamp(side,this.towers.indexOf(post));
    }
    // Raiders several bridges away can't reach the gate in time to defend it.
    const emergency=underAttack && (large
      ? level>0 && units.filter(u=>distance(u,this.keeps[side])<14).length<2
      : level===2 && units.length<2);
    // Late in a siege, gold can arrive faster than the normal recruit timer.
    // In a duel, Easy keeps its slower opening. Once fully ranked and fortified,
    // let it train from a large reserve instead of hoarding during a siege.
    const surplus=level===0
      ? !this.multi && castle>=championTier && this.points[side]>=POWER_TIERS.at(-1) && this.gold[side]>=550
      : this.gold[side]>=ROSTER[beast].cost && (this.income(side)>=BASE_INCOME+3*SITE_INCOME || this.gold[side]>=320);
    if (total>=MAX_SQUADS || queue.some(item=>!isSummon(item)) || (this.time<plan.nextBuy && !emergency && !surplus)) return;
    const common=near(TYPES,null,(_,type)=>-rivals.filter(u=>u.type===type).length);
    const wanted=counter[common];
    // Hard trains archers for defense and divides two cheap patrols between the grove and woods.
    const sequence=level===2
      ? ["bow","sword","sword","horse",support,wanted,"bow","pike"]
      : ["pike","sword",support,"bow","horse",wanted,support,"sword"];
    let pick=sequence[this.recruited[side]%sequence.length];
    if (!castle && pick===support) pick=archers ? "pike" : "bow";
    if (level && fliers && archers<2) pick="bow";
    else if (level>0 && rivals.filter(u=>u.type===common).length>=3 && count(wanted)<2) pick=wanted;
    else if (level>0 && !archers && total>=3 && !saveForBeast && this.time>=70) pick="bow";
    else if (saveForBeast || (castle>=championTier && wantsBeast && this.gold[side]>=ROSTER[beast].cost)) {
      if (castle<championTier) return; // Hold the gold until the lookout is finished.
      pick=beast;
    } else if (!underAttack && !breach && castle && !count(support) && total>=2 && this.time>=plan.nextBuy) pick=support;
    if (breach && this.gold[side]<ROSTER[pick].cost) pick="sword";
    if (level===2 && underAttack && !units.length && this.gold[side]<ROSTER[pick].cost) pick="sword";
    if (this.recruit(side,pick)) {
      // Give the bot a chance to invest in an army between champions.
      if (pick===beast) plan.nextBeast=this.time+(level?80:160);
      // Give Easy enough time to deploy a third squad before the first
      // wave. Normal still leaves a window to counterattack between buys.
      const opening=this.recruited[side]<3;
      plan.nextBuy=this.time+(opening ? [15,large?9:11,3][level] : [19,large?13:15,6][level]);
    }
  }
  chooseFront(side,plan,units) {
    // Open on a different neighbour at each gate. Later waves can exploit
    // a visible breach, but never read the health of a hidden castle.
    const count=this.seats.length,ring=count===4?[0,1,3,2]:this.seats;
    if (this.teams) {
      // Each partner opens across its own bridge. Join the other siege
      // as soon as one of the opposing gates falls.
      if (!this.active(plan.front) || this.allied(side,plan.front)) plan.front=this.nearestRival(side)?.side;
    } else if (!this.active(plan.front)) {
      // Vary clockwise and counterclockwise openings using only the public
      // lineup. A change in the hidden groves must never steer the first scout.
      const lineup=this.factions.reduce((sum,id,seat)=>sum+(seat+1)*id,0);
      const i=ring.indexOf(side),step=direction(lineup);
      for (let j=1;j<count;j++) {
        const id=ring[(i+count+j*step)%count];
        if (this.active(id)) {plan.front=id; break;}
      }
    }
    const target=this.keeps[plan.front];
    if (!target || !this.active(target.side)) return null;
    if (this.time>=plan.nextWave && !units.some(u=>distance(u,target)<12)) {
      const seen=this.keeps.filter(k=>!this.allied(side,k.side) && this.active(k.side) && this.keepVisible(side,k) && k.hp<.55*k.max);
      const weak=near(seen,this.keeps[side]);
      if (weak) plan.front=weak.side;
    }
    return this.keeps[plan.front];
  }
  takeShelter(u,foe) {
    // Wounded bots can pause a march at a quiet tower. Never cancel a
    // scout's claim, a defensive order, a fight or the final siege.
    if (u.hold || (u.target && u.target!==foe) || u.response || u.courtyard || this.time-u.lastHurt<1 ||
        (u.order && !u.order.rally && u.order.target!==foe) || distance(u,foe)<12) return false;
    const resting=this.time<u.restUntil;
    if (u.hp>=u.max*(resting ? .72 : .52) || (!resting && u.restUntil>this.time-24)) return false;
    if (this.towers.some(s=>!this.allied(u.side,s.side) && distance(u,s)<TOWER.radius)) return false;
    const post=near(this.towers.filter(s=>s.built && this.allied(u.side,s.side) && !s.contested &&
      this.time-s.lastHurt>=TOWER.quiet && distance(u,s)<TOWER.sight),u);
    if (!post) return false;
    if (!resting) u.restUntil=this.time+14;
    u.order=distance(u,post)>TOWER.healRadius-.5 ? {x:post.x,z:post.z,rally:true} : null;
    return true;
  }
  think(side=this.enemy,plan=this.multi?this.plans[side]:this) {
    if (!this.active(side)) return;
    const own=this.keeps[side];
    let units=this.army(side);
    const rivals=this.rivals(side).filter(u=>this.visible(side,u));
    const foe=this.multi?this.chooseFront(side,plan,units):this.keeps[this.player];
    if (!foe) return;
    const invaders=rivals.filter(u=>distance(own,u)<12.5);
    if (this.time>=plan.nextSpell) this.castForBot(units,rivals,side,plan,foe);
    // Reinforce a visible breach immediately. A scout must still be alive
    // to see the gate, and an attack at home takes precedence.
    const breach=this.difficulty===2 && !invaders.length && this.keepVisible(side,foe) &&
      foe.hp<foe.max*.65 && !rivals.some(u=>distance(foe,u)<10);
    if (breach) {
      plan.nextBuy=this.time;
      if(units.some(u=>u.order?.rally || !u.order)) plan.nextWave=this.time;
    }
    this.provision(units,rivals,invaders.length>0,breach,side,plan);
    // Keep scouting when one lone raider approaches the perimeter. The
    // nearest effective counter intercepts. A real breach still calls everyone.
    const lone=this.difficulty===2 && invaders.length===1 && distance(invaders[0],own)>8 && own.hp>own.max*.6;
    if (invaders.length && !lone) {
      for (const u of units) {
        if (distance(own,u)>16 && own.hp>own.max*.6) continue;
        const t=near(invaders.filter(t=>this.canHit(u,t)),u,(a,b)=>distance(a,b)-(ROSTER[a.type].strong===b.type?4:0));
        if (t) u.order={target:t,x:t.x,z:t.z};
      }
      return;
    }
    if (this.difficulty===2 || this.teams) {
      const threatened=this.towers.find(s=>this.allied(side,s.side) && s.contested);
      const partner=this.teams && this.keeps.find(k=>k!==own && this.allied(side,k.side) && this.active(k.side));
      const siege=partner && near(rivals.filter(u=>distance(u,partner)<12.5),partner);
      const danger=lone?invaders[0]:siege || (threatened && near(rivals,threatened));
      if (danger && !units.some(u=>u.order?.target===danger || u.target===danger)) {
        const free=units.filter(u=>!u.target && (!u.order || u.order.rally) && this.canHit(u,danger) && distance(u,danger)<17);
        const guard=near(free,danger,(a,u)=>distance(a,u)/ROSTER[u.type].speed-(ROSTER[u.type].strong===a.type?2:0));
        if (guard) guard.order={target:danger,x:danger.x,z:danger.z};
      }
    }
    if (this.difficulty && !breach && !invaders.length)
      units=units.filter(u=>!this.takeShelter(u,foe));
    // Regrouping revisits the wave every three seconds. A commander down
    // to one site must still be able to free a scout to restore income.
    const starving=this.difficulty===2 && plan.wave>0 && this.income(side)<=BASE_INCOME+SITE_INCOME;
    // Late in a free-for-all, re-form an assault before sending another
    // expedition. Shorter gaps let survivors reinforce the previous wave.
    const late=this.multi && this.time>360;
    if ((!late || starving || units.length>=4) && this.time>=plan.nextScout && (starving || this.time<plan.nextWave-3))
      this.raid(units,rivals,side,plan,foe);
    if (this.time>=plan.nextWave) {
      const ready=units.filter(u=>!u.order?.explore && (!u.order?.target || u.order.target===foe) && !this.towers.some(s=>this.knownSite(s,side) && !this.allied(side,s.side) && (distance(u,s)<TOWER.radius ||
        (u.order && !u.order.target && distance(u.order,s)<1))) &&
        (distance(u,own)<18 || this.towers.some(s=>this.allied(side,s.side) && distance(u,s)<TOWER.radius)));
      // Once the opening raid is over, Hard regroups for a proper siege.
      // Sending lone squads into upgraded keeps just feeds the defenders.
      const regroup=this.difficulty===2 && this.income(side)<14 && this.time>45 && (!this.keepVisible(side,foe) || foe.hp>500) && ready.length<4 &&
        !units.some(u=>distance(u,foe)<12);
      const fraction=[.61,.78,.86][this.difficulty];
      const waveSize=regroup?0:Math.max(2,Math.floor(ready.length*fraction)+Math.floor(this.time/90));
      // Include ranged support in the opening raid at higher difficulties.
      const priority=u=>distance(u,foe)-(this.difficulty && u.type==="bow" ? 3 : 0);
      const troop=ready.sort((a,b)=>priority(a)-priority(b)).slice(0,waveSize);
      if (troop.length) {
        for (const u of troop) u.order={target:foe};
        plan.wave++;
      }
      const easyInterval=this.points[side]>=POWER_TIERS.at(-1) ? 25 : 39;
      plan.nextWave=this.time+(regroup?3:late?10:[easyInterval,24,16][this.difficulty]);
      // Two identical bots in opposite corners of the Basin can mirror
      // every assault. Alternate who leads by a second, without giving
      // either a permanently shorter wave interval.
      const opposite=3-side;
      if (!regroup && this.seats.length===4 && this.active(opposite) && this.bots.includes(opposite) &&
        this.factions[side]===this.factions[opposite]) plan.nextWave+=direction(side+plan.wave+this.factions[side]);
    }
    for (const u of units) {
      if (u.order || u.target) continue;
      const s=this.towers.find(s=>distance(u,s)<TOWER.radius);
      if (s) continue;
      if (distance(u,own)>17 || distance(u,foe)<15) u.order={target:foe};
    }
  }
  step(dt) {
    if (!this.started || this.winner!==null) return;
    this.time+=dt;
    for(const u of this.units) if(u.effects) {
      let active=false;
      for(const id in u.effects) {
        if(enchanted(u,id,this.time)) active=true;
        else delete u.effects[id];
      }
      if(!active) u.effects=undefined;
    }
    this.advancePowers(dt);
    // Tick before resolving this frame's projectiles so a new hit always
    // lasts the full duration. Only the initial strike flashes the target.
    for (const u of this.units) if (u.hex>0) u.hex=u.hex<=dt+1e-8 ? 0 : u.hex-dt;
    for (const u of this.units) if (u.acid>0 && u.hp>0) {
      const elapsed=Math.min(dt,u.acid);
      this.hurt(u,(u.poisonDamage??arrowStats(0,2).poison)*elapsed,false,false,u.acidSide);
      u.acid-=elapsed;
      if (u.acid<1e-8) u.acid=0;
    }
    for (const u of this.units) if (u.burn>0 && u.hp>0) {
      const elapsed=Math.min(dt,u.burn);
      this.hurt(u,BURN_DPS*elapsed,false,false,u.burnSide);
      u.burn=u.burn<=dt+1e-8 ? 0 : u.burn-elapsed;
    }
    for (const j of this.jellies) j.hit=Math.max(0,j.hit-dt);
    for (const cds of this.cooldownsBySide) {
      for (const name of Object.keys(MAGIC)) cds[name]=cds[name]<=dt+1e-8 ? 0 : cds[name]-dt;
    }
    for (const k of this.keeps) {
      if (!this.active(k.side)) continue;
      this.advanceResearch(k.side,dt);
      // A cancellation can temporarily refund above the passive income cap.
      const balance=this.gold[k.side];
      const gold=balance>=9999 ? balance : Math.min(9999,balance+this.income(k.side)*dt);
      // A displayed integer should be spendable on the exact tick it is earned.
      this.gold[k.side]=Math.abs(gold-Math.round(gold))<1e-8 ? Math.round(gold) : gold;
      k.cooldown-=dt; k.hit-=dt;
      const castle=this.upgrades[k.side].castle;
      const t=this.defenseTarget(k,KEEP_FIRE_RANGE+castle*BUFF.reach);
      if (t && distance(t,k)<KEEP_FIRE_RANGE+castle*BUFF.reach && k.cooldown<=0 && !this.hostileZone("eclipse",k.side,k) && !this.hostileZone("tempest",k.side,k)) {
        this.shoot(k,t,27+castle*BUFF.bolt);
        k.cooldown=1.36;
      }
    }
    if (this.time>=this.nextThink && this.bots.length) {
      for (const side of this.bots) this.think(side);
      this.nextThink=this.time+.55;
    }
    for (const side of this.seats) this.train(side,dt);
    for (const s of this.shots) if (s.end<=this.time) this.impact(s);
    this.shots=this.shots.filter(s=>s.end>this.time);
    // Decide from one shared position/health snapshot, then resolve both armies.
    // This allows equally matched squads to land simultaneous blows in PvP.
    const moves=[], attacks=[];
    for (const u of this.units) {
      if (!u.hp) continue;
      if(u.veil>0) u.veil=Math.max(0,u.veil-dt);
      u.cooldown-=dt; u.hit-=dt; u.attack-=dt; u.stun-=dt; u.brace-=dt; u.slow-=dt;
      if (u.knockdown) u.knockdown=Math.max(0,u.knockdown-dt);
      u.recovering=false;
      if (this.time-u.lastHurt>4 && this.keeps.some(k=>this.allied(u.side,k.side) &&
        !this.eliminated[k.side] && distance(u,k)<7.65)) u.hp=Math.min(u.max,u.hp+dt*10);
      else if (this.refuge(u)) {
        u.hp=Math.min(u.max,u.hp+dt*TOWER.heal);
        u.recovering=u.hp<u.max;
      }
      else if (this.factions[u.side]===0 && this.time-u.lastHurt>5) u.hp=Math.min(u.max,u.hp+dt*4);
      this.control(u,dt,moves,attacks);
    }
    // Finish the whole combat tick. If both castles fall in it, neither
    // commander wins by virtue of unit or projectile iteration order.
    for (const {u,focus,power} of attacks) {
      this.attack(u,focus,power);
    }
    this.resolveDefeats();
    for (const {u,dx,dz,z} of moves) {
      if (!u.hp || u.stun>0) continue;
      u.angle=Math.atan2(dx,dz);
      u.moving=true;
      u.x+=dx;
      u.z+=dz;
      this.nav.constrain(u,z);
    }
    this.units=this.units.filter(u=>u.hp>0);
    this.separate(dt);
    for (const {u,x,z,dx,dz,step} of moves) {
      if (!u.hp || u.stun>0) continue;
      const advance=clamp(((u.x-x)*dx+(u.z-z)*dz)/step,0,step);
      u.moving=advance>step*.16;
      u.walk+=advance;
      if (u.through || advance<step*.44) u.run=0;
      else u.run+=advance;
      u.stalled=advance<step*.44 ? u.stalled+dt : 0;
      // Accept a crowded destination once neighbours occupy the final slot.
      if (u.stalled>.6 && !u.target && u.order &&
        distance(u,u.order)<(this.nav.laneAt(u.order) ? 1.5 : 3.2)) {
        u.order=null;
        u.stalled=0;
      }
    }
    this.capture(dt);
    // Movement, a scout's death or losing a tower can change vision mid-step.
    // Drop unseen targets before drawing pursuit lines or sending a frame.
    for (const u of this.units) this.trackTarget(u);
  }
}
