// Fixed-step, renderer-independent battle simulation. Coordinates are in the XZ plane.
export const ROSTER = {
  sword: { name: "Swordsmen", cost: 70, build: 3, hp: 240, count: 6, speed: 2.65, reach: 2.45, damage: 19, period: 1, sight: 16, strong: "pike", bonus: 2.35, hint: "Cheap, fragile scouts. Cut through pikemen and avoid cavalry charges." },
  pike:  { name: "Pikemen", cost: 90, build: 4, hp: 275, count: 6, speed: 2.25, reach: 3.15, damage: 26, period: 1.28, sight: 11, strong: "horse", bonus: 3.05, hint: "Impale charging cavalry and strike low fliers. Vulnerable to swordsmen." },
  horse: { name: "Cavalry", cost: 140, build: 6, hp: 355, count: 3, speed: 4.65, reach: 2.65, damage: 31, period: 1.12, sight: 12, strong: "sword", bonus: 1.88, hint: "Trample swordsmen after a running start. Avoid pikes." },
  bow:   { name: "Archers", cost: 100, build: 5, hp: 158, count: 5, speed: 2.5, reach: 8.8, damage: 34, period: 1.62, sight: 11.5, shot:"arrows", hint: "Shoot down fliers from afar. Protect archers from melee attacks." },
  sage:  { name: "Toad sage", cost: 135, build: 7, hp: 205, count: 1, speed: 2.35, reach: 6.5, damage: 27, period: 1.7, sight: 11, shot:"sage", hint: "Spits magic and heals nearby allies every four seconds, except other sages." },
  dragon:{ name: "Sun dragon", cost: 265, build: 10, hp: 465, count: 1, speed: 3.8, reach: 6.25, damage: 58, period: 1.5, sight: 13, shot:"breath", flying:true, hint: "Flies over the river and breathes fire on groups. Avoid archers." },
  spore: { name: "Sporeling", cost: 135, build: 7, hp: 186, count: 3, speed: 2.5, reach: 6.6, damage: 36, period: 1.76, sight: 11, shot:"spores", hint: "Lob bursting spores into packed formations. Keep cavalry away." },
  moth:  { name: "Moon moth", cost: 265, build: 10, hp: 425, count: 1, speed: 3.8, reach: 7.5, damage: 59, period: 1.39, sight: 13, shot:"moon", flying:true, hint: "Flies over the river and slows prey with moonlight. Avoid archers." }
};
export const TYPES = ["sword","pike","horse","bow"];
const rosters = [[...TYPES,"sage","dragon"],[...TYPES,"spore","moth"]];
export const rosterFor = side=>rosters[side];
export const CASTLE_SIGHT=[13,15,18];
export const KEEP_HP=1550;
export const DRAW=-1;
// Late-game attrition breaks repetitive waves, but the opponent still
// needs to reach and damage the castle at least once.
export const ECLIPSE={start:180,loss:80,warning:15};
export const eclipsed=time=>time+1e-8>=ECLIPSE.start;
export const BUFF={weapon:35,armor:30,arrow:25,acid:6,acidDuration:3,castle:350,bolt:9,reach:1};
export const UPGRADES = {
  weapon:{name:"Melee", costs:[300,460], times:[7,10], hint:`Swordsmen, pikemen and cavalry deal ${BUFF.weapon}% more damage per level.`},
  arrow:{name:"Arrows", costs:[280,420], times:[7,10], hint:`Spark arrows deal ${BUFF.arrow}% more damage. Acid arrows deal ${2*BUFF.arrow}% more and corrode troops for ${BUFF.acidDuration} seconds.`},
  armor:{name:"Armor", costs:[300,460], times:[7,10], hint:`All squads gain ${BUFF.armor}% more health per level.`},
  castle:{name:"Castle", costs:[340,500], times:[11,16], hint:`Unlock your flying beast. Each level adds ${BUFF.castle} health, sight and stronger, longer-range bolts.`}
};
export const TOWER = {cost:120,build:8,range:7.5,sight:14,siteSight:6.5,damage:18,period:1.8,radius:3.05,capture:3,dismantle:5};
export const MAGIC = {
  meteor: {name: "Meteor", radius: 4.6, cd: 37, hint: "Strike enemy troops in a circle after a short delay."},
  heal: {name: "Heal", radius: 5.5, cd: 30, hint: "Restore health to friendly squads in a circle."}
};
export const REALMS = ["Bloom", "Gloam"];
export const STAGES = ["Wildwave Keep", "Roseglass Hall"];
export const LANES = [-11.6, 0, 11.6];
export const KEEP_X = 21.6, MAX_SQUADS = 10, EDGE = 4.55;
export const clamp = (a,l,h) => Math.min(h, Math.max(l,a));
export const direction = side => 1 - side * 2;
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const laneOf = z => LANES[+(z > -5.8) + +(z > 5.8)];
export const members = u => Math.max(0, Math.ceil(u.hp/u.max * ROSTER[u.type].count));
export const KEEP_RADIUS=3.65;
const KEEP_FIRE_RANGE=9.7;
const GUARD_RADIUS=10;
// Melee hits the near wall. Bows need to get within bolt range to
// damage the structure, while retaining their full range against troops.
const siegeReach=spec=>Math.min(spec.reach+2.18,KEEP_FIRE_RANGE-.25);
const halfLane = z => z === 0 ? 1.28 : .93;
const counter = {sword:"horse", pike:"sword", horse:"pike", bow:"horse"};
const canHit = (u,t)=> !ROSTER[t.type]?.flying || !!ROSTER[u.type].shot ||
  u.type==="pike" && distance(groundPoint(t.x,t.z),t)<=ROSTER.pike.reach;
const unitHealth = (type,level)=>Math.round(ROSTER[type].hp*(1+BUFF.armor*level/100));
export const onMap = (x,z)=>outsideKeep({x:clamp(x,-25.3,25.3),z:clamp(z,-15,15)});
const near = (arr, p, score=distance) => {
  let value=Infinity, best=null;
  for (const b of arr) {
    const v=score(p,b);
    if (v<value) { value=v; best=b; }
  }
  return best;
};

function outsideKeep(p) {
  // A point inside a keep maps to the closest wall, or to the gate at its center.
  if (Math.abs(p.x)<KEEP_X-KEEP_RADIUS) return p;
  const side=Math.sign(p.x), dx=p.x-side*KEEP_X, d=Math.hypot(dx,p.z);
  if (d>=KEEP_RADIUS) return p;
  p.x=side*KEEP_X+KEEP_RADIUS*(d?dx/d:-side);
  p.z=d?KEEP_RADIUS*p.z/d:0;
  return p;
}

export function groundPoint(x,z) {
  x=clamp(x,-25.3,25.3);
  z=clamp(z,-15,15);
  if (Math.abs(x)<EDGE) {
    const l=laneOf(z), w=halfLane(l);
    if (Math.abs(z-l)>w && EDGE-Math.abs(x)<Math.abs(z-l)-w) x=Math.sign(x||1)*EDGE;
    else z=clamp(z,l-w,l+w);
  }
  return outsideKeep({x,z});
}

// Reserve a nearby spot without redirecting squads already on the march.
// Crossings fit two files. On open ground spread out on the chosen bank.
function rallySpot(point,army,sign) {
  const bridge=Math.abs(point.x)<EDGE, lane=laneOf(point.z);
  const gap=bridge ? (lane===0 ? 2 : 1.7) : 3.15;
  const occupied=army.map(u=>u.order?.rally ? u.order : u);
  const crowding=p=>{
    const spacing=Math.abs(p.x)<EDGE ? gap : 3.15;
    return Math.max(0,spacing-Math.min(...occupied.map(a=>distance(a,p))));
  };
  if (!crowding(point)) return point;
  // Tied slots are picked in array order. Rotate both axes so the first
  // free file is on the same relative side for each commander.
  const spots=[point];
  if (bridge) {
    const x=clamp(point.x,-EDGE+2*gap+.1,EDGE-2*gap-.1);
    for (const row of [0,1,-1,2,-2]) for (const file of [-1,1]) {
      spots.push({x:x+row*gap*sign,z:lane+file*sign*halfLane(lane)*.87});
    }
    // At either end, use the nearby bank before sending stragglers to
    // the far end of the bridge through five ranks of friendly troops.
    if (Math.abs(point.x)>2.5) for (const file of [0,-1,1]) {
      spots.push(groundPoint(Math.sign(point.x)*(EDGE+2.65),lane+file*sign*3.15));
    }
  } else {
    for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
      const p=groundPoint(point.x+i*gap*sign,point.z+j*gap*sign);
      if (p.x*Math.sign(point.x)>=EDGE) spots.push(p);
    }
  }
  return near(spots,point,(center,p)=>distance(center,p)+8*crowding(p));
}

// Go around a keep on the shortest side, taking a small arc after the tangent.
function skirtKeep(a,b,cx=Math.sign(a.x)*KEEP_X) {
  const dx=a.x-cx, dz=a.z, tx=b.x-cx, tz=b.z;
  const d=Math.hypot(dx,dz), t=Math.hypot(tx,tz);
  if (t<KEEP_RADIUS-.01 || Math.min(dx,tx)>KEEP_RADIUS || Math.max(dx,tx)<-KEEP_RADIUS) return b;
  const angle=Math.atan2(dx*tz-dz*tx,dx*tx+dz*tz);
  const tangent=Math.acos(Math.min(1,KEEP_RADIUS/d));
  if (Math.abs(angle)<=tangent+Math.acos(Math.min(1,KEEP_RADIUS/t))+.01) return b;
  const bearing=Math.atan2(dz,dx)+Math.sign(angle)*Math.min(tangent+.32,Math.abs(angle));
  return {x:cx+(KEEP_RADIUS+.19)*Math.cos(bearing),z:(KEEP_RADIUS+.19)*Math.sin(bearing)};
}

// Use two files on a bridge. Steering each file towards its own side of the
// entrance prevents two squads from pushing each other out of a narrow lane.
export function waypoint(a,b,type=a.type) {
  if (ROSTER[type]?.flying) {
    // A flier ignores the river but still passes around the keep's spires.
    const sign=Math.sign(a.x)||1;
    const exit=skirtKeep(a,b,sign*KEEP_X);
    return exit===b ? skirtKeep(a,b,-sign*KEEP_X) : exit;
  }
  if (ROSTER[b.type]?.flying && Math.abs(b.x)<EDGE) {
    // A ground squad should fire from its own bank if possible. Pikes may
    // instead need the edge of a bridge or the far shore to reach a flier.
    const bank={x:Math.sign(a.x||1)*EDGE,z:b.z};
    b=distance(bank,b)<=ROSTER[type]?.reach ? bank : groundPoint(b.x,b.z);
  }
  const insideA=Math.abs(a.x)<EDGE, insideB=Math.abs(b.x)<EDGE;
  if (!insideA && !insideB && a.x*b.x>0) return skirtKeep(a,b);
  const lane=insideA ? laneOf(a.z) : insideB ? laneOf(b.z) : near(LANES, a,
    (p,z)=>Math.hypot(Math.abs(p.x)-EDGE,p.z-z)+Math.hypot(Math.abs(b.x)-EDGE,b.z-z));
  const w=halfLane(lane), file=lane+clamp(a.z-lane,-w*.76,w*.76);
  if (!insideA && (Math.abs(a.z-lane)>w+.001 || Math.abs(a.x)>EDGE+.48)) {
    return skirtKeep(a,{x:Math.sign(a.x)*(EDGE+.08),z:file});
  }
  if (insideB && laneOf(b.z)===lane) return b;
  return {x:Math.sign(b.x || a.x || 1)*(EDGE+.32), z:file};
}

function constrain(u, oldZ) {
  u.x=clamp(u.x,-25.3,25.3);
  u.z=clamp(u.z,-15,15);
  if (!ROSTER[u.type].flying && Math.abs(u.x)<EDGE) {
    const l=laneOf(oldZ), w=halfLane(l);
    if (Math.abs(oldZ-l)>w+.01) u.x=Math.sign(u.x)*EDGE;
    else u.z=clamp(u.z,l-w,l+w);
  }
  outsideKeep(u);
}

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
  #nextTrainingId=[1,1];
  constructor(player=0, difficulty=1, pvp=false) {
    this.player=player;
    this.enemy=1-player;
    this.difficulty=difficulty;
    this.pvp=pvp;
    this.time=0;
    this.started=false;
    this.winner=null;
    this.nextId=1;
    this.units=[];
    this.keeps=[0,1].map(side=>({id:-(side+1),type:"keep",side,x:-direction(side)*KEEP_X,z:0,hp:KEEP_HP,max:KEEP_HP,cooldown:.2,hit:0}));
    this.towers=this.shrines=[-11.6,11.6].map(z=>({x:0,z,side:null,progress:0,
      built:false,remaining:0,contested:false,cooldown:0}));
    this.gold=[180,180];
    this.upgrades=[0,1].map(()=>({weapon:0, arrow:0, armor:0, castle:0}));
    this.research=[null,null];
    this.cooldownsBySide=[{meteor:0,heal:0},{meteor:0,heal:0}];
    this.cooldowns=this.cooldownsBySide[player];
    this.shots=[];
    this.events=[];
    this.kills=[0,0];
    this.recruited=[0,0];
    this.queues=[[],[]];
    this.rallies=[null,null];
    this.nextThink=0;
    // Normal can field its opening support earlier with cheaper swords.
    this.nextWave=[36,27,18][difficulty];
    this.nextBuy=0;
    this.nextSpell=14;
    this.nextBeast=0;
    this.nextUpgrade=[40,28,25][difficulty];
    this.nextTower=[70,55,45][difficulty];
    this.nextScout=[20,10,6][difficulty];
    this.wave=0;
    for (const side of [0,1]) {
      const sign=direction(side);
      this.spawn(side,"sword",-14*sign,-.2*sign);
    }
  }
  spawn(side,type,x,z) {
    const hp=unitHealth(type,this.upgrades[side].armor);
    const unit={
      id:this.nextId++, side,type,x,z,hp,max:hp,
      angle:direction(side)*Math.PI/2,order:null, target:null,hold:false,
      cooldown:0, hit:0, attack:0, stun:0, slow:0, acid:0, lastHurt:-10, run:0, walk:0, moving:false,
      brace:0, stalled:0, pushX:0, pushZ:0, headingX:0, headingZ:0, response:null,
      nextPulse:0, lastPulse:-10
    };
    this.units.push(unit);
    return unit;
  }
  army(side) { return this.units.filter(u=>u.side===side && u.hp>0); }
  income(side) {
    // Cut the wait for reinforcements in long siege battles on both sides.
    const base=6+2*Math.min(3,Math.floor(this.time/45));
    return base+this.towers.filter(s=>s.side===side).length;
  }
  vision(side) {
    const keep=this.keeps[side];
    const sources=[{x:keep.x,z:keep.z,r:CASTLE_SIGHT[this.upgrades[side].castle]}];
    for(const t of this.towers) if(t.side===side) sources.push({x:t.x,z:t.z,r:t.built?TOWER.sight:TOWER.siteSight});
    for(const u of this.units) if(u.side===side && u.hp>0) sources.push({x:u.x,z:u.z,r:ROSTER[u.type].sight});
    return sources;
  }
  keepVisible(side,k) {
    // Scouts need only see the nearest wall, not the center of the keep.
    return k.side===side || this.vision(side).some(p=>distance(p,k)<=p.r+KEEP_RADIUS);
  }
  visible(side,u) {
    if (u.type==="keep") return this.keepVisible(side,u);
    return u.side===side || this.vision(side).some(p=>distance(p,u)<=p.r);
  }
  upgradeCost(side,kind) {
    return UPGRADES[kind]?.costs?.[this.upgrades[side]?.[kind]] ?? null;
  }
  upgradeTime(side,kind) {
    return UPGRADES[kind]?.times?.[this.upgrades[side]?.[kind]] ?? null;
  }
  upgrade(side,kind) {
    const cost=this.upgradeCost(side,kind);
    if (this.winner!==null || this.research[side] || cost===null || this.gold[side]<cost) return false;
    this.gold[side]-=cost;
    const duration=this.upgradeTime(side,kind);
    this.research[side]={type:kind,remaining:duration,duration};
    this.started=true;
    return true;
  }
  advanceResearch(side,dt) {
    const project=this.research[side];
    if (!project) return;
    project.remaining-=dt;
    if (project.remaining>1e-8) return;
    project.remaining=0;
    this.research[side]=null;
    const kind=project.type;
    const level=++this.upgrades[side][kind], keep=this.keeps[side];
    if (kind==="castle") {
      keep.max+=BUFF.castle;
      keep.hp+=BUFF.castle;
    }
    if (kind==="armor") for (const u of this.army(side)) {
      // A wounded squad keeps its damage fraction. Buying armor never revives casualties.
      const next=unitHealth(u.type,level);
      u.hp=u.hp/u.max*next;
      u.max=next;
    }
    this.event("upgrade",keep,{side,upgrade:kind,level});
  }
  event(kind,at,details={}) { this.events.push({kind,x:at.x,z:at.z,...details}); }
  recruitError(side,type) {
    if (this.winner!==null) return "Battle ended";
    if (!rosterFor(side)?.includes(type)) return "Unavailable to this faction";
    const army=this.army(side),spec=ROSTER[type],queue=this.queues[side];
    if (spec.flying && !this.upgrades[side].castle) return "Upgrade your castle to unlock this unit";
    if (spec.flying && queue.some(item=>item.type===type)) return spec.name+" is already training";
    if (spec.flying && army.some(u=>u.type===type)) return "Only one flying beast at a time";
    if (army.length+queue.length>=MAX_SQUADS) return "All "+MAX_SQUADS+" squad slots are in use";
    const shortage=spec.cost-Math.floor(this.gold[side]);
    return shortage>0 ? "Need "+shortage+" more gold" : null;
  }
  recruit(side,type) {
    if (this.recruitError(side,type)) return null;
    const spec=ROSTER[type],item={id:this.#nextTrainingId[side]++,type,remaining:spec.build};
    this.gold[side]-=spec.cost;
    this.queues[side].push(item);
    this.started=true;
    return item;
  }
  cancelTraining(side,index,id) {
    if (this.winner!==null || (side!==0 && side!==1) || !Number.isInteger(index) ||
        !Number.isSafeInteger(id) || id<1) return false;
    const queue=this.queues[side],item=queue[index];
    // A deployment or a previous cancellation may have shifted this slot.
    if (!item || item.id!==id) return false;
    queue.splice(index,1);
    this.gold[side]+=ROSTER[item.type].cost;
    return true;
  }
  setRally(side,point) {
    if (this.winner!==null || (side!==0 && side!==1)) return false;
    if (point!==null && (typeof point!=="object" || Array.isArray(point) ||
        !Number.isFinite(point.x) || !Number.isFinite(point.z))) return false;
    this.rallies[side]=point===null ? null : groundPoint(point.x,point.z);
    return true;
  }
  train(side,dt) {
    const queue=this.queues[side];
    while (queue.length) {
      const item=queue[0];
      item.remaining-=dt;
      if (item.remaining>1e-8) return;
      // Carry any leftover time to the next squad, even on a longer tick.
      dt=Math.max(0,-item.remaining);
      item.remaining=0;
      queue.shift();
      this.deploy(side,item.type);
    }
  }
  deploy(side,type) {
    const army=this.army(side), sign=direction(side), k=this.recruited[side]++;
    const spots=[3.7,-3.7,8.5,-8.5,0,11.5,-11.5].map((z,i)=>({x:-sign*(i===4?13.4:16.8),z:z*sign}));
    const spot=this.rallies[side] ? rallySpot(this.rallies[side],army,sign)
      : near(spots,null,(_,p)=>-Math.min(6,...army.map(u=>distance(u.order?.rally?u.order:u,p))));
    const u=this.spawn(side,type,-sign*17.92,sign*(k%3-1)*1.15);
    u.order={...spot,rally:true};
    this.event("spawn",u,{side});
  }
  command(group,point,target=null,hold=false) {
    if (!group.length || this.winner!==null) return;
    // The enemy base is a fixed map objective. An army can march on its
    // known location even before any scout sees its walls or health.
    if (target && (target.side===group[0].side || (target.type!=="keep" &&
      (!target.hp || !this.visible(group[0].side,target))))) return;
    if (target) group=group.filter(u=>canHit(u,target));
    if (!group.length) return;
    this.started=true;
    const n=group.length, sign=direction(group[0].side);
    const airborne=group.every(u=>ROSTER[u.type].flying);
    const center=point && (airborne ? onMap : groundPoint)(point.x,point.z);
    const onBridge=!airborne && center && Math.abs(center.x)<EDGE;
    const cols=onBridge?Math.min(2,n):Math.ceil(Math.sqrt(n));
    const rows=Math.ceil(n/cols);
    if (center && !onBridge) {
      // Shift the entire formation at the map boundary instead of piling up one rank.
      const xmax=25.3-(rows-1)*1.575, zmax=15-(cols-1)*1.55;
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
        ? laneOf(center.z)+dz*halfLane(laneOf(center.z))*1.7
        : center.z+dz*3.1;
      u.order=(ROSTER[u.type].flying ? onMap : groundPoint)(center.x+dx,z);
    });
  }
  cast(name,p,side=this.player) {
    const cooldowns=this.cooldownsBySide[side];
    if (cooldowns?.[name]!==0 || this.winner!==null) return false;
    const spec=MAGIC[name];
    this.started=true;
    cooldowns[name]=spec.cd;
    if (name==="meteor") {
      this.shots.push({kind:"meteor",side,start:this.time,end:this.time+.82,
        from:{x:p.x-4*direction(side),z:p.z-4},to:{x:p.x,z:p.z}});
      this.event("incoming",p,{side});
    } else {
      for (const u of this.army(side)) if (distance(u,p)<=spec.radius) {
        const amount=Math.min(u.max-u.hp,160);
        u.hp+=amount;
        if (amount>=1) this.event("float",u,{side,text:"+"+Math.round(amount),color:"#7fffb7"});
      }
      this.event("heal",p,{side});
    }
    return true;
  }
  hurt(u,dmg,flash=true) {
    if (u.hp<=0) return;
    u.hp=Math.max(0,u.hp-dmg);
    if (flash) u.hit=.19;
    u.lastHurt=this.time;
    if (!u.hp) {
      this.event("fall",u,{side:u.side});
      if (u.type==="keep") this.winner=this.keeps[1-u.side].hp>0 ? 1-u.side : DRAW;
      else this.kills[1-u.side]++;
    }
  }
  impact(s) {
    if (s.kind==="meteor") {
      for (const u of this.army(1-s.side)) if (distance(u,s.to)<=MAGIC.meteor.radius) {
        this.hurt(u,155);
        u.stun=.65;
      }
      this.event("meteor",s.to,{side:s.side});
    } else {
      if (s.to.hp>0) {
        this.hurt(s.to,s.damage);
        this.onRangedHit(s.to,s);
        if (s.kind==="moon" && s.to.type!=="keep") s.to.slow=2.4;
        // Multiple acid volleys refresh the same effect on a living squad.
        if (s.arrow===2 && s.to.hp>0 && s.to.type!=="keep") s.to.acid=BUFF.acidDuration;
      }
      if (s.kind==="breath" || s.kind==="spores") {
        const radius=s.kind==="breath" ? 3.2 : 2.9;
        for (const u of this.army(1-s.side)) {
          if (u!==s.to && distance(u,s.to)<=radius) {
            this.hurt(u,s.damage*.57);
            this.onRangedHit(u,s);
          }
        }
      }
      this.event("hit",s.to,{side:s.side,source:s.kind,arrow:s.arrow});
    }
  }
  shoot(u,t,damage) {
    const shot={kind:u.type==="keep"?"bolt":u.type==="tower"?"tower":ROSTER[u.type].shot,side:u.side,start:this.time,
      end:this.time+.17+distance(u,t)*.048,from:{x:u.x,z:u.z},to:t,damage,shooter:u.id};
    // Damage, effects and visual appearance are fixed when the arrow leaves.
    if (u.type==="bow") {
      shot.arrow=this.upgrades[u.side].arrow;
      shot.damage*=1+BUFF.arrow*shot.arrow/100;
    }
    this.shots.push(shot);
    this.event("bow",u,{side:u.side});
  }
  // A reaction is temporary and never replaces a player order. Repeated
  // volleys refresh the timer, but can't pull the guard point down the map.
  onRangedHit(u,s) {
    if (!u.hp || u.type==="keep" || u.hold || u.order) return;
    const r=u.response || {x:u.x,z:u.z};
    if (s.kind==="tower") {
      const tower=this.towers.find(t=>t.z===s.from.z);
      if (!tower?.built || tower.side!==s.side) return;
      u.response={x:r.x,z:r.z,tower,until:this.time+4};
      return;
    }
    const source=s.kind==="bolt" ? this.keeps[s.side] : this.units.find(t=>t.id===s.shooter);
    if (!source?.hp) return;
    const d=distance(u,source), keep=source.type==="keep";
    if (d>ROSTER[u.type].sight+(keep?KEEP_RADIUS:0)) return;
    // Staggered volleys from opposite directions shouldn't turn a squad
    // back and forth. Stay on the closer threat if we can still hit it.
    const t=u.target;
    if (t && t.id===r.id && t!==source && t.hp && canHit(u,t) &&
        distance(u,t)<=Math.min(d+.5,ROSTER[u.type].sight) && distance(r,t)<=GUARD_RADIUS) return;
    const reply=u.response={x:r.x,z:r.z,id:source.id,until:this.time+4};
    if (!keep && canHit(u,source)) return;
    // Out of siege range or unable to hit a flier. Break contact on the
    // nearest walkable side, preferring the cover of our own castle.
    const radius=keep ? KEEP_FIRE_RANGE+this.upgrades[s.side].castle*BUFF.reach : ROSTER[source.type].reach;
    if (d>radius) return;
    const bearing=Math.atan2(u.z-source.z,u.x-source.x);
    const project=ROSTER[u.type].flying ? onMap : groundPoint;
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
      // Walk into the capture circle to dismantle a watchtower.
      return r.tower.built && r.tower.side===1-u.side && distance(u,r.tower)>TOWER.radius-.35 ? r.tower : null;
    }
    if (r.exit) return distance(u,r.exit)>.36 ? r.exit : null;
    const t=this.units.find(t=>t.id===r.id);
    if (!t || !canHit(u,t)) return null;
    if (distance(r,t)>GUARD_RADIUS) return distance(u,r)>.36 ? r : null;
    return t;
  }
  mend(u) {
    if (this.time<u.nextPulse) return;
    let healed=false;
    for (const ally of this.units) {
      if (ally.side!==u.side || ally.type==="sage" || ally.hp<=0 || ally.hp>=ally.max) continue;
      // Multiple sages can tend different flanks, but their auras don't stack.
      if (this.time-ally.lastPulse<4 || distance(u,ally)>5.5) continue;
      ally.lastPulse=this.time;
      ally.hp=Math.min(ally.max,ally.hp+26);
      healed=true;
    }
    if (healed) this.event("pulse",u,{side:u.side});
    u.nextPulse=this.time+(healed ? 4 : .3);
  }
  attack(u,t,power=u.hp/u.max) {
    const spec=ROSTER[u.type], strong=t.type===spec.strong;
    let damage=spec.damage*(.52+.48*power)*(strong?spec.bonus:1);
    if (t.type==="keep") damage*=spec.shot ? (u.type==="bow" ? .54 : .68) : u.type==="horse" ? .88 : 1.34;
    if (u.type==="bow" && ROSTER[t.type]?.flying) damage*=2.3;
    if (spec.shot) {
      this.shoot(u,t,damage);
    } else {
      if (u.type==="horse" && u.run>3.3 && (strong || t.type==="bow")) {
        damage+=strong?96:62;
        t.stun=.9;
        this.event("trample",t);
      }
      const approaching=Math.sin(t.angle)*(u.x-t.x)+Math.cos(t.angle)*(u.z-t.z)>0;
      if (u.type==="pike" && strong && u.brace<=0 && t.run>1.2 && approaching) {
        t.run=0;
        t.stun=1.3;
        damage+=74;
        u.brace=5;
        this.event("impale",t);
      }
      this.hurt(t,damage*(1+BUFF.weapon*this.upgrades[u.side].weapon/100));
      this.event("clash",{x:(u.x+t.x)/2,z:(u.z+t.z)/2},{advantage:strong});
    }
    u.run=0;
    u.cooldown=spec.period;
    u.attack=.42;
  }
  acquire(u) {
    const spec=ROSTER[u.type], keep=this.keeps[1-u.side], reach=spec.reach;
    const explicit=u.order?.target;
    // A ground order permits retreats. Only fight on the way if a foe physically
    // blocks the march. Otherwise resume guarding the area after arrival.
    const direct=u.order && !u.order.rally && !explicit;
    const limit=direct ? (spec.flying ? 0 : 2.3) : u.hold || u.order ? reach+.025 : Math.max(reach,5.45);
    let threat=null, best=Infinity;
    for (const t of this.units) {
      if (u.side===t.side || t.hp<=0 || !canHit(u,t)) continue;
      const d=distance(u,t);
      // Autonomous responses use the squad's own sight. Explicit commands
      // can pursue targets spotted by other scouts or a friendly tower.
      if (d>limit || d>spec.sight) continue;
      if (u.response && t.id===u.response.id && d>reach && distance(u.response,t)>GUARD_RADIUS) continue;
      if (direct && ROSTER[t.type].flying) continue;
      if (direct && (u.order.x-u.x)*(t.x-u.x)+(u.order.z-u.z)*(t.z-u.z)<=0) continue;
      const antiAir=u.type==="bow" && ROSTER[t.type].flying;
      const score=d-(t===u.target ? .32 : 0)-(t.type===spec.strong ? .7 : 0)-(d<=reach ? 2 : 0)-(antiAir ? 3 : 0);
      if (score<best) { threat=t; best=score; }
    }
    if (explicit && explicit!==keep && distance(u,explicit)<=reach+.025) return explicit;
    if (threat || explicit) return threat || explicit;
    return !direct && distance(u,keep)<=siegeReach(spec)+(!u.order && !u.hold?1.8:0) ? keep : null;
  }
  trackTarget(u) {
    if (u.response) {
      const r=u.response;
      if (u.hold || u.order || this.time>=r.until) u.response=null;
      else if (r.id>0) {
        const t=this.units.find(t=>t.id===r.id);
        if (!t?.hp || distance(u,t)>ROSTER[u.type].sight) {
          if (u.target?.id===r.id) u.target=null;
          u.response=null;
        }
      }
    }
    const t=u.order?.target;
    if (!t || t.type==="keep") return;
    if (!this.visible(u.side,t)) {
      // Pursue the last sighting, never a live reference to a hidden opponent.
      const project=ROSTER[u.type].flying ? onMap : groundPoint;
      u.order=Number.isFinite(u.order.x) ? project(u.order.x,u.order.z) : null;
      u.target=null;
    } else if (!t.hp || !canHit(u,t)) {
      u.order=null;
      u.target=null;
    } else {
      u.order.x=t.x;
      u.order.z=t.z;
    }
  }
  control(u,dt,moves,attacks) {
    u.moving=false;
    const spec=ROSTER[u.type];
    this.trackTarget(u);
    if (u.stun>0) return;
    if (u.type==="sage") this.mend(u);
    if (u.order && !u.order.target && distance(u,u.order)<.36) u.order=null;
    const threat=this.acquire(u), reply=threat ? null : this.guardResponse(u);
    const focus=u.target=threat || (reply?.type ? reply : null), dest=focus || u.order || reply;
    if (!dest) { u.run=0; return; }
    if (focus && distance(u,focus)<=(focus.type==="keep"?siegeReach(spec):spec.reach)+.025) {
      u.angle=Math.atan2(focus.x-u.x,focus.z-u.z);
      if (u.cooldown<=0) attacks.push({u,focus,power:u.hp/u.max});
      return;
    }
    if (u.hold) return;
    const goal=waypoint(u,dest);
    const len=distance(u,goal);
    if (len<.0001) return;
    const step=Math.min(spec.speed*dt*(u.slow>0 ? .65 : 1),len);
    // Use the movement vector directly for collision decisions. Converting
    // mirrored headings to angles and back can break a tie on a bridge.
    u.headingX=(goal.x-u.x)/len;
    u.headingZ=(goal.z-u.z)/len;
    moves.push({u,x:u.x,z:u.z,dx:u.headingX*step,dz:u.headingZ*step,step});
  }
  separate(dt) {
    // Settle friendly formations first, preserving passing and held positions.
    for (let i=0;i<this.units.length;i++) {
      const a=this.units[i];
      a.pushX=a.pushZ=0;
      for (let j=i+1;j<this.units.length;j++) {
        const b=this.units[j];
        if (a.side!==b.side || !!ROSTER[a.type].flying!==!!ROSTER[b.type].flying) continue;
        const d=distance(a,b);
        const margin=Math.min(Math.abs(a.x),Math.abs(b.x))-EDGE;
        const fileSize=laneOf(a.z)===0?1.98:1.58;
        let size=fileSize+(3.12-fileSize)*clamp((margin-.8)/2.6,0,1);
        if (d>size) continue;
        const bias=a.hold!==b.hold ? (a.hold ? 0 : 1) : .5;
        const dx=d?(a.x-b.x)/d:direction(a.side), dz=d?(a.z-b.z)/d:0;
        const az=a.z,bz=b.z;
        // Friendly squads can pass a stationary guard or an oncoming column.
        if (a.moving!==b.moving || (a.moving && a.headingX*b.headingX+a.headingZ*b.headingZ<-.4)) {
          size*=slipPast(a,dx,dz,dt)*slipPast(b,-dx,-dz,dt);
        }
        const force=Math.max(0,size-d)*.52;
        a.x+=dx*force*bias; a.z+=dz*force*bias;
        b.x-=dx*force*(1-bias); b.z-=dz*force*(1-bias);
        constrain(a,az); constrain(b,bz);
      }
    }
    // Opposing forces meet simultaneously, independent of which army spawned first.
    for (let i=0;i<this.units.length;i++) {
      const a=this.units[i];
      for (let j=i+1;j<this.units.length;j++) {
        const b=this.units[j], x=a.x-b.x, z=a.z-b.z;
        if (a.side===b.side || Math.abs(x)>2.21 || Math.abs(z)>2.21 ||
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
      constrain(u,z);
    }
  }
  buildTower(side,index) {
    if (this.winner!==null || (side!==0 && side!==1) || !Number.isInteger(index)) return false;
    const s=this.towers[index];
    if (!s || s.side!==side || s.built || s.remaining>0 || s.contested || this.gold[side]<TOWER.cost) return false;
    this.gold[side]-=TOWER.cost;
    s.remaining=TOWER.build;
    this.started=true;
    this.event("build",s,{side});
    return true;
  }
  capture(dt) {
    for (const s of this.towers) {
      const present=[false,false];
      for (const u of this.units) if (u.hp && distance(u,s)<TOWER.radius) present[u.side]=true;
      const owner=s.side, both=present[0] && present[1];
      s.contested=owner===null ? both : present[1-owner];
      let elapsed=dt;
      if (owner!==null) {
        // Dismantling precedes capture. An unfinished tower offers no protection.
        const sign=direction(owner);
        if (!s.contested) {
          s.progress=sign;
          if (s.remaining>0) {
            s.remaining-=dt;
            if (s.remaining<=1e-8) {
              s.remaining=0;
              s.built=true;
              this.event("built",s,{side:owner});
            }
          }
        } else if (!both) {
          const duration=s.built ? TOWER.dismantle : TOWER.capture;
          const remaining=Math.abs(s.progress)*duration-dt;
          s.progress=sign*Math.max(0,remaining/duration);
          if (remaining<=1e-8) {
            Object.assign(s,{side:null,progress:0,built:false,remaining:0,contested:false,cooldown:0});
            this.event("lost",s,{side:owner});
            elapsed=Math.max(0,-remaining);
          }
        }
      }
      if (s.side===null) {
        if (both) continue;
        if (!present[0] && !present[1]) { s.progress=0; continue; }
        const side=+present[1],sign=direction(side);
        const progress=Math.max(0,s.progress*sign)+elapsed/TOWER.capture;
        s.progress=progress*sign;
        if (progress>=1-1e-8) {
          s.side=side;
          s.progress=sign;
          this.event("capture",s,{side});
        }
      }
      if (s.built) {
        s.cooldown=Math.max(0,s.cooldown-dt);
        if (s.cooldown>1e-8) continue;
        const target=near(this.army(1-s.side),s);
        if (target && distance(target,s)<=TOWER.range) {
          this.shoot({...s,type:"tower"},target,TOWER.damage);
          s.cooldown=TOWER.period;
        }
      }
    }
  }
  castForBot(units,rivals) {
    // Hard uses the same two spells, ranges and cooldowns as a human commander.
    // A visible warning and the normal flight time give moving targets a chance.
    for (const name of ["meteor","heal"]) {
      if (this.cooldownsBySide[this.enemy][name]>0) continue;
      const heal=name==="heal", army=heal ? units : rivals;
      const value=p=>army.reduce((sum,u)=>{
        if (distance(u,p)>MAGIC[name].radius) return sum;
        return sum+(heal ? Math.min(160,u.max-u.hp) : Math.min(155,u.hp));
      },0);
      const best=near(army,null,(_,p)=>-value(p));
      if (best && value(best)>=(heal ? 165 : 250)) {
        this.cast(name,best,this.enemy);
        this.nextSpell=this.time+4;
        return;
      }
    }
  }
  provision(units,rivals,underAttack) {
    const side=this.enemy, upgrades=this.upgrades[side], level=this.difficulty;
    const [support,beast]=rosterFor(side).slice(TYPES.length);
    const queue=this.queues[side],total=units.length+queue.length;
    const count=type=>units.filter(u=>u.type===type).length+queue.filter(q=>q.type===type).length;
    const archers=count("bow"),fliers=rivals.some(u=>ROSTER[u.type].flying);
    const garrison=level===2 ? 3 : 2;
    const wantsBeast=this.time>=this.nextBeast && !count(beast);
    const saveForBeast=wantsBeast && !underAttack && (upgrades.castle || this.research[side]?.type==="castle") &&
      total>=garrison && total<MAX_SQUADS && this.time>=this.nextBuy;
    // Once the castle is paid for, protect an exposed bridge between raids.
    if (!underAttack && !saveForBeast && total>=3 && this.time>=this.nextTower && upgrades.castle) {
      const site=this.towers.findIndex(s=>s.side===side && !s.built && !s.remaining && !s.contested);
      if (site>=0 && this.buildTower(side,site)) this.nextTower=this.time+70;
    }
    // Easy unlocks its flier, leaving time to learn equipment and spells.
    if (!saveForBeast && (level>0 || !upgrades.castle) && this.time>=this.nextUpgrade && !this.research[side]) {
      const rangedArmy=archers>0 && !units.some(u=>u.type==="horse" || u.type==="pike");
      const favorArrows=archers>=2 || fliers || (rangedArmy && level===2 && this.time>=90);
      const order=rangedArmy ? ["castle","armor","weapon"] : ["castle","weapon","armor"];
      if (archers>0) order.splice(favorArrows ? 1 : 2,0,"arrow");
      // A ranged army can specialize before buying the entire first tier.
      const acid=level>0 && archers>0 && upgrades.arrow===1 &&
        (favorArrows || (upgrades.weapon && upgrades.armor));
      const kind=acid ? "arrow" : order.find(k=>!upgrades[k]) || order.find(k=>this.upgradeCost(side,k));
      if (kind && (!underAttack || units.length>=4 || this.gold[side]>=this.upgradeCost(side,kind)+ROSTER.bow.cost)) {
        if (this.upgrade(side,kind)) this.nextUpgrade=this.time+[46,33,24][level];
        // A full garrison can bank gold instead of spending every last coin
        // on fresh recruits and never affording its first improvement.
        else if (!underAttack && total>=(upgrades.castle?3:garrison) && !(fliers && archers<2)) return;
      }
    }
    const emergency=level>0 && underAttack && units.length<2;
    // Late in a siege, gold can arrive faster than the normal recruit timer.
    const surplus=level>0 && this.gold[side]>=ROSTER[beast].cost && this.income(side)>=12;
    if (total>=MAX_SQUADS || queue.length || (this.time<this.nextBuy && !emergency && !surplus)) return;
    const common=near(TYPES,null,(_,type)=>-rivals.filter(u=>u.type===type).length);
    const wanted=counter[common];
    // Easy opens with a unit the player's starting swords can counter.
    // Higher difficulties establish a ranged defense against early raids.
    const plan=[level?"bow":"pike","sword",support,level?"pike":"bow","horse",wanted,support,"sword"];
    let pick=plan[this.recruited[side]%plan.length];
    if (fliers && archers<2) pick="bow";
    else if (level>0 && rivals.filter(u=>u.type===common).length>=3 && count(wanted)<2) pick=wanted;
    else if (level>0 && !archers && total>=3 && !saveForBeast && this.time>=70) pick="bow";
    else if (saveForBeast || (upgrades.castle && wantsBeast && this.gold[side]>=ROSTER[beast].cost)) pick=beast;
    if (underAttack && !units.length && this.gold[side]<ROSTER[pick].cost) pick="sword";
    if (this.recruit(side,pick)) {
      // Give the bot a chance to invest in an army between flying beasts.
      if (pick===beast) this.nextBeast=this.time+(level?80:120);
      const opening=this.recruited[side]<3;
      this.nextBuy=this.time+(opening ? [13,7,3][level] : [upgrades.castle?23:19,14,9][level]);
    }
  }
  think() {
    const side=this.enemy, own=this.keeps[side], foe=this.keeps[this.player];
    const units=this.army(side), rivals=this.army(this.player).filter(u=>this.visible(side,u));
    const invaders=rivals.filter(u=>distance(own,u)<12.5);
    if (this.difficulty===2 && this.time>=this.nextSpell) this.castForBot(units,rivals);
    this.provision(units,rivals,invaders.length>0);
    if (invaders.length) {
      for (const u of units) {
        if (distance(own,u)>16 && own.hp>own.max*.6) continue;
        const t=near(invaders.filter(t=>canHit(u,t)),u,(a,b)=>distance(a,b)-(ROSTER[a.type].strong===b.type?4:0));
        if (t) u.order={target:t,x:t.x,z:t.z};
      }
      return;
    }
    if (this.time>=this.nextScout && this.time<this.nextWave && this.wave===0 && units.length>=2) {
      const scout=units.find(u=>u.type==="sword" && !u.order && !u.target);
      if (scout) {
        scout.order={x:0,z:this.towers[this.player].z};
        this.nextScout=Infinity;
      }
    }
    if (this.time>=this.nextWave) {
      const ready=units.filter(u=>distance(u,own)<18 ||
        this.towers.some(s=>s.side===side && distance(u,s)<TOWER.radius));
      // Once the opening raid is over, Hard regroups for a proper siege.
      // Sending lone squads into upgraded keeps just feeds the defenders.
      const regroup=this.difficulty===2 && this.time>45 && (!this.keepVisible(side,foe) || foe.hp>500) && ready.length<4 &&
        !units.some(u=>distance(u,foe)<12);
      const fraction=[.53,.75,.86][this.difficulty];
      const waveSize=regroup?0:Math.max(2,Math.floor(ready.length*fraction)+Math.floor(this.time/90));
      // Include ranged support in the opening raid at higher difficulties.
      const priority=u=>distance(u,foe)-(this.difficulty && u.type==="bow" ? 3 : 0);
      const troop=ready.sort((a,b)=>priority(a)-priority(b)).slice(0,waveSize);
      if (troop.length) {
        const tower=this.towers[(this.wave+this.player)%2];
        const scout=troop.length>=(this.difficulty?3:2) && tower.side!==side ? troop.find(u=>u.type==="horse")||troop.at(-1) : null;
        for (const u of troop) u.order=u===scout?{x:0,z:tower.z}:{target:foe};
        this.wave++;
      }
      this.nextWave=this.time+(regroup?3:[39,22,16][this.difficulty]);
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
    const kills0=this.kills[0], kills1=this.kills[1];
    this.time+=dt;
    // Tick before resolving this frame's projectiles so a new hit always
    // lasts the full duration. Only the initial strike flashes the target.
    for (const u of this.units) if (u.acid>0 && u.hp>0) {
      const elapsed=Math.min(dt,u.acid);
      this.hurt(u,BUFF.acid*elapsed,false);
      u.acid-=elapsed;
      if (u.acid<1e-8) u.acid=0;
    }
    for (const cds of this.cooldownsBySide) {
      for (const name of Object.keys(MAGIC)) cds[name]=Math.max(0,cds[name]-dt);
    }
    for (const k of this.keeps) {
      this.advanceResearch(k.side,dt);
      // A cancellation can temporarily refund above the passive income cap.
      const balance=this.gold[k.side];
      const gold=balance>=9999 ? balance : Math.min(9999,balance+this.income(k.side)*dt);
      // A displayed integer should be spendable on the exact tick it is earned.
      this.gold[k.side]=Math.abs(gold-Math.round(gold))<1e-8 ? Math.round(gold) : gold;
      k.cooldown-=dt; k.hit-=dt;
      const t=near(this.army(1-k.side),k);
      const castle=this.upgrades[k.side].castle;
      if (t && distance(t,k)<KEEP_FIRE_RANGE+castle*BUFF.reach && k.cooldown<=0) {
        this.shoot(k,t,31+castle*BUFF.bolt);
        k.cooldown=1.36;
      }
    }
    if (!this.pvp && this.time>=this.nextThink) { this.think(); this.nextThink=this.time+.55; }
    for (const side of [0,1]) this.train(side,dt);
    for (const s of this.shots) if (s.end<=this.time) this.impact(s);
    this.shots=this.shots.filter(s=>s.end>this.time);
    // Decide from one shared position/health snapshot, then resolve both armies.
    // This allows equally matched squads to land simultaneous blows in PvP.
    const moves=[], attacks=[];
    for (const u of this.units) {
      if (!u.hp) continue;
      u.cooldown-=dt; u.hit-=dt; u.attack-=dt; u.stun-=dt; u.brace-=dt; u.slow-=dt;
      if (this.time-u.lastHurt>4 && distance(u,this.keeps[u.side])<7.65) u.hp=Math.min(u.max,u.hp+dt*10);
      this.control(u,dt,moves,attacks);
    }
    // Finish the whole combat tick. If both castles fall in it, neither
    // commander wins by virtue of unit or projectile iteration order.
    for (const {u,focus,power} of attacks) {
      this.attack(u,focus,power);
    }
    if (eclipsed(this.time)) {
      // Resolve all damage before counting losses. A volley that breaches
      // one castle and a counterattack on the same tick have equal priority.
      for (const k of this.keeps) {
        const lost=k.side===0 ? this.kills[1]-kills1 : this.kills[0]-kills0;
        if (lost && k.hp>0 && k.hp<k.max) {
          const amount=ECLIPSE.loss*lost;
          this.hurt(k,amount);
          this.event("eclipse",k,{side:k.side,amount});
        }
      }
    }
    for (const {u,dx,dz,z} of moves) {
      if (!u.hp || u.stun>0) continue;
      u.angle=Math.atan2(dx,dz);
      u.moving=true;
      u.x+=dx;
      u.z+=dz;
      constrain(u,z);
    }
    this.units=this.units.filter(u=>u.hp>0);
    this.separate(dt);
    for (const {u,x,z,dx,dz,step} of moves) {
      if (!u.hp || u.stun>0) continue;
      const advance=clamp(((u.x-x)*dx+(u.z-z)*dz)/step,0,step);
      u.moving=advance>step*.16;
      u.walk+=advance;
      u.run+=advance;
      u.stalled=advance<step*.44 ? u.stalled+dt : 0;
      // Accept a crowded destination once neighbours occupy the final slot.
      if (u.stalled>.6 && !u.target && u.order &&
        distance(u,u.order)<(Math.abs(u.order.x)<EDGE ? 1.5 : 3.2)) {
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
