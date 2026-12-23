// Each commander owns one hero record for the whole battle. The unit
// object has the short-lived parts (cooldowns, position and the second life).
export const HERO_TYPES=["briar","vesper","marina","khepri"];
export const HERO_XP=[0,100,270,510,820];
export const REVIVAL_COST=360, REVIVAL_TIME=28;
export const HERO_RADIUS=11.5;
export const heroLevel=xp=>HERO_XP.reduce((n,threshold)=>n+Number(xp>=threshold),0);
export const heroHealth=(spec,level)=>Math.round(spec.hp*(1+.085*(level-1)));
export const heroDamage=(spec,level)=>spec.damage*(1+.105*(level-1));
// Hero kills are worth a champion, even on a second life. The summoning
// premium should never buy two power tiers for the opposing army.
const hero={hero:true,count:1,cost:520,build:36,bounty:270,sight:13};
export const HEROES={
  briar:{...hero,name:"Briar",hp:450,speed:2.95,reach:6.7,damage:39,period:1.42,shot:"bud",
    hint:"Heals nearby allies. At level 3 clears poison, arrow curses and fire. At 5 traps enemies in thorns."},
  vesper:{...hero,name:"Vesper",hp:470,speed:3.85,reach:2.75,damage:35,period:.94,
    hint:"Slashes up to three foes. At level 3 drains wounded enemies. At 5 cheats death once per life."},
  marina:{...hero,name:"Marina",hp:420,speed:2.62,reach:7.2,damage:40,period:1.45,shot:"pearl",amphibious:true,swimSpeed:1.55,
    hint:"Swims across rivers and traps a foe in a bubble. At level 3 catches three. At 5 calls a whirlpool."},
  khepri:{...hero,name:"Khepri",hp:560,speed:2.72,reach:2.85,damage:46,period:1.42,
    hint:"Shields nearby allies in sand. At level 3 breaks walls. At 5 calls down a solar storm."}
};

const close=(a,b,r)=>(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export function heroEvent(b,u,action,center=u,radius=2.5) {
  b.event("hero",center,{side:u.side,name:u.type,level:u.level,action,radius});
}

// Count the same finite damage and finishing-blow budget as army powers,
// even after reaching the final power tier. Only a living hero on the field
// can learn. A repeated exchange of the same empty flag cannot be farmed.
export function rewardHero(b,side,at,value,capture=false) {
  const h=b.heroes[side];
  if(!h || h.xp>=HERO_XP.at(-1)) return;
  const u=b.units.find(a=>a.side===side && a.level && a.hp>0);
  if(!u || !close(u,at,HERO_RADIUS)) return;
  if(capture) {
    const learned=b.heroSites[side];
    if(learned.has(at.id)) return;
    learned.add(at.id);
  }
  h.xp=Math.min(HERO_XP.at(-1),h.xp+value);
  // Fractional hits on one archer still award exactly the 100 XP needed
  // for rank two, including when the wounds are split over many attacks.
  const rounded=Math.round(h.xp);
  if(Math.abs(h.xp-rounded)<1e-8) h.xp=rounded;
  const level=heroLevel(h.xp);
  if(level<=u.level) return;
  const max=heroHealth(HEROES[u.type],level);
  u.hp+=max-u.max;
  u.max=max;
  u.level=level;
  heroEvent(b,u,"rank");
}

export function blossom(b,u) {
  if(b.time<u.nextPulse) return;
  const friends=b.friends(u.side).filter(a=>close(u,a,5.8));
  if(!friends.some(a=>a.hp<=a.max-24 || u.level>=3 && (a.acid>0 || a.burn>0 || a.hex>0))) {
    u.nextPulse=b.time+.35;
    return;
  }
  for(const a of friends) {
    a.hp=Math.min(a.max,a.hp+25+3*u.level);
    if(u.level>=3) a.acid=a.burn=a.hex=0;
  }
  u.nextPulse=b.time+9;
  heroEvent(b,u,"skill",u,5.8);
}

export function secondLife(b,u) {
  if(u.type!=="vesper" || u.level<5 || u.spent) return false;
  u.spent=true;
  u.hp=Math.ceil(u.max*.32);
  u.acid=u.burn=u.hex=u.slow=u.stun=0;
  heroEvent(b,u,"ultimate");
  return true;
}

export function signatureStrike(b,u,t) {
  if(!u.hp || !t.hp || b.time<u.nextSkill) return;
  const {type,side,level}=u;
  const ranks=level>=3,final=level>=5;
  const fighters=(at,r)=>b.rivals(side).filter(a=>close(at,a,r) && b.canHit(u,a))
    .sort((a,c)=>distance2(a,at)-distance2(c,at));
  const hit=(a,damage)=>{
    b.hurt(a,damage,true,true,side);
    if(HEROES[type].shot) b.onRangedHit(a,{kind:HEROES[type].shot,side,shooter:u.id,from:u});
    else b.helpNearby(a,u);
  };
  if(type==="khepri") {
    u.nextSkill=b.time+10;
    for(const a of b.friends(side)) if(close(u,a,4.8)) a.veil=4;
    if(ranks && (t.type==="keep" || t.type==="site")) hit(t,55);
    if(final) for(const a of fighters(u,4.8)) hit(a,46);
    heroEvent(b,u,final?"ultimate":"skill",u,4.8);
    return;
  }
  if(t.type==="keep" || t.type==="site" || t.type==="watch") return;
  if(type==="briar" && final) {
    u.nextSkill=b.time+14;
    for(const a of fighters(t,3.75).slice(0,4)) {
      a.stun=Math.max(a.stun,1.4);
      a.run=0;
      hit(a,44);
    }
    heroEvent(b,u,"ultimate",t,3.75);
  } else if(type==="vesper") {
    u.nextSkill=b.time+7;
    let drain=false;
    for(const a of fighters(u,3.8).slice(0,3)) {
      const weak=ranks && a.hp<=a.max*.4;
      if(weak) drain=true;
      hit(a,28+3*level+(weak?34:0));
    }
    if(drain) u.hp=Math.min(u.max,u.hp+45);
    heroEvent(b,u,"skill",u,3.8);
  } else if(type==="marina") {
    u.nextSkill=b.time+9;
    const radius=final?4.8:ranks?3.5:1.65;
    for(const a of fighters(t,radius).slice(0,final?5:ranks?3:1)) {
      a.run=0;
      a.stun=Math.max(a.stun,final?1.75:1.05);
      if(final) a.slow=Math.max(a.slow,3.8);
      hit(a,final?48:24);
    }
    heroEvent(b,u,final?"ultimate":"skill",t,radius);
  }
}
