// Battle and renderer share the same bridges. A channel spans x ± edge.
// Each lane's half-width is the usable part of its deck for a squad center.
export const KEEP_X=21.6, KEEP_RADIUS=3.65;
const channel=(x,edge,...crossings)=>({
  x,edge,width:edge*2,lanes:crossings.map(z=>({z,half:z===0?1.28:.93,main:z===0}))
});
// Beyond z ±15 the bends reach farther out. Keep both banks dry without
// altering the length of a bridge or the walkable width of its deck.
const frontierChannel=(...args)=>({...channel(...args),waterScale:.82});
const pair=(x,z,extra)=>[{x,z,...extra},{x:-x||0,z:-z,...extra}];
const sites=(flag,home,flank)=>[
  ...pair(...flag),...pair(...home,{grove:true}),...pair(...flank,{grove:true,hidden:true})
];
// Coordinates are always in squad-sized world units. Only the extent of
// the playable ground grows, keeping vision, reach and bridges readable.
const dimensions=scale=>({scale,keepX:KEEP_X*scale,maxX:25.3*scale,maxZ:15*scale});
const frontier=(flag,home,front,flank)=>[
  ...pair(...flag),...pair(...home,{grove:true}),...pair(...front,{grove:true}),
  ...pair(...flank,{grove:true,hidden:true})
];
// Multi-seat maps begin south-west, south-east, then the north bank.
// Twelve and a half units keeps the first squad outside the capture ring
// while still putting a source of income in sight at every gate.
const grove=(x,z)=>({x,z,grove:true});
const homes=starts=>starts.map(({x,z,dx,dz},home)=>({...grove(x+12.5*dx,z+12.5*dz),home}));
const hidden=(...points)=>points.map(([x,z])=>({...grove(x,z),hidden:true}));
const south=[-1,1].map(sign=>({x:sign*26.25,z:21,dx:-sign*.5,dz:-Math.sqrt(3)/2}));
const delta=[...south,{x:0,z:-23,dx:0,dz:1}];
const basin=[1,-1].flatMap(v=>[-1,1].map(u=>({
  x:u*21.5,z:v*21.5,dx:-u*Math.SQRT1_2,dz:-v*Math.SQRT1_2
})));
// Echo Basin pairs the two gates on each bank. Crossing north/south
// changes the second bit of the seat index and leaves its bank unchanged.
export const supportsTeams=map=>map?.slug==="basin" && map.players===4;
export const partnerSeat=side=>side^2;
const corners=(x,z)=>basin.map(start=>[Math.sign(start.x)*x,Math.sign(start.z)*z]);

export const MAPS=[
  {
    id:0,layout:0,slug:"prism",name:"Prism Crossing",it:"Guado del prisma",
    description:"Rush the rainbow bridge or scout the forest behind the outer crossings.",
    descriptionIt:"Attraversa il ponte arcobaleno o esplora il bosco oltre i ponti laterali.",
    channels:[channel(0,4.55,-11.6,0,11.6)],
    sites:sites([0,-11.6],[-9,-8],[-10.6,12.5])
  },
  {
    id:1,layout:0,slug:"fork",name:"Split Falls",it:"Cascate gemelle",
    description:"No middle bridge. Commit to a bank or slip past the far crossing.",
    descriptionIt:"Nessun ponte centrale. Scegli un lato o aggira il nemico dal ponte opposto.",
    channels:[channel(0,5.7,-7.7,7.7)],
    sites:sites([0,-7.7],[-11.5,5.6],[-8.7,-12.8])
  },
  {
    id:2,layout:0,slug:"isle",name:"Moonlit Isle",it:"Isola lunare",
    description:"Cross two rivers and turn the island into a foothold for a siege.",
    descriptionIt:"Attraversa due fiumi e usa l’isola come base per un assedio.",
    channels:[channel(-8,3.85,-10.2,4.3),channel(8,3.85,-4.3,10.2)],
    sites:sites([-8,-10.2],[-14.5,10.4],[0,-11.8])
  },
  {
    id:3,layout:0,slug:"fen",name:"Firefly Fen",it:"Valle delle lucciole",
    description:"Five bridges. Race down the middle or raid the groves by the outer crossings.",
    descriptionIt:"Cinque ponti. Corri al centro o razzia i boschi lungo i guadi esterni.",
    channels:[frontierChannel(0,5.2,-25,-12,0,12,25)],
    sites:frontier([0,-12],[-32,-8],[-10,22],[-28,24])
  },
  {
    id:4,layout:0,slug:"crown",name:"Amber Crown",it:"Corona d’ambra",
    description:"The island holds two gold groves. Take its gates or cut off reinforcements.",
    descriptionIt:"Due boschi d’oro sull’isola. Prendi gli accessi o taglia la strada ai rinforzi.",
    channels:[frontierChannel(-15,4.65,-8,21),frontierChannel(15,4.65,-21,8)],
    sites:frontier([-15,-8],[-31,7],[-4,11],[-33,-24])
  },
  {
    id:5,layout:0,slug:"rift",name:"Starfall Rift",it:"Faglia astrale",
    description:"Three rivers split the field. Fortify one pass and flank through the other.",
    descriptionIt:"Tre fiumi dividono il campo. Fortifica un passo e aggira il nemico dall’altro.",
    channels:[frontierChannel(-24,4,-23,0,19),frontierChannel(0,4.6,-15,15),frontierChannel(24,4,-19,0,23)],
    sites:frontier([0,-15],[-35,-10],[-11,5],[-13,-26])
  },
  {
    id:6,layout:0,slug:"delta",name:"Sunspire Delta",it:"Delta del Sole",
    description:"Race three ways to the central grove or flank through the northern passes.",
    descriptionIt:"Tre eserciti per il bosco centrale. Aggira i rivali dai passi a nord.",
    starts:delta,
    channels:[-13.2,13.2].map(x=>frontierChannel(x,4,-23,-1,10,21)),
    sites:[{x:-13.2,z:-1},{x:13.2,z:-1},...homes(delta),grove(0,10),grove(0,21),
      ...hidden([-46.5,3.8],[46.5,3.8],[-24.5,-23])]
  },
  {
    id:7,layout:0,slug:"basin",name:"Echo Basin",it:"Conca dell’eco",
    description:"Four corners, one central bridge. Hold the river or raid along your bank.",
    descriptionIt:"Quattro angoli, un ponte centrale. Difendi il fiume o attacca sulla tua riva.",
    starts:basin,
    channels:[frontierChannel(0,4.6,-21.5,-10.5,0,10.5,21.5)],
    sites:[{x:0,z:0},...pair(0,-21.5),...homes(basin),grove(-21.5,0),grove(21.5,0),
      ...hidden(...corners(45,17.5))]
  }
].map(m=>{
  const size=dimensions(m.id<3?1:2);
  const starts=m.starts??[-1,1].map(sign=>({x:size.keepX*sign,z:0,dx:-sign,dz:0}));
  return {...size,...m,starts,players:starts.length};
});
export const DEFAULT_MAP=MAPS[0];
// Rotate all hidden sites together. Each seat has a scouting route on
// either layout, with no changes to visible sites or crossing geometry.
function alternate(map,flank) {
  return {...map,layout:1,sites:[...map.sites.filter(s=>!s.hidden),...flank]};
}
const flank=(x,z)=>pair(x,z,{grove:true,hidden:true});
const layouts=[
  [MAPS[0],alternate(MAPS[0],flank(-17.5,-12.9))],
  [MAPS[1],alternate(MAPS[1],flank(-17.8,13))],
  [MAPS[2]],
  [MAPS[3],alternate(MAPS[3],flank(-18,-23))],
  [MAPS[4],alternate(MAPS[4],flank(-6,-25))],
  [MAPS[5],alternate(MAPS[5],flank(-36,23))],
  [MAPS[6],alternate(MAPS[6],hidden([-42,-3.2],[42,-3.2],[24.5,-23]))],
  [MAPS[7],alternate(MAPS[7],hidden(...corners(39,5)))]
];
function variants(map) {
  const id=typeof map==="object"?map?.id:map;
  return Number.isInteger(id)?layouts[id]:undefined;
}
export const mapLayouts=map=>variants(map)?.length??0;
// Only the authority draws a layout. Reconnects resume the same clearings,
// while rematches rotate both sides' hidden groves together.
export function drawLayout(map,previous) {
  const count=mapLayouts(map);
  if (count<2) return 0;
  return previous===undefined?Math.floor(Math.random()*count):(previous+1)%count;
}
export function mapFor(map,layout=map?.layout??0) {
  const options=variants(map);
  return (Number.isInteger(layout) && options?.[layout]) || options?.[0] || DEFAULT_MAP;
}
// Every potential grove gets the same quiet ring of amber mushrooms, even
// when empty. A glance at the forest or minimap must not disclose the draw.
export function clearings(map) {
  return variants(map).flatMap(m=>m.sites.filter(s=>s.hidden));
}

const clamp=(a,l,h)=>Math.min(h,Math.max(l,a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function outsideKeep(p,starts) {
  for(const keep of starts) {
    const x=p.x-keep.x,z=p.z-keep.z;
    if(Math.abs(x)>=KEEP_RADIUS || Math.abs(z)>=KEEP_RADIUS) continue;
    const d=Math.hypot(x,z);
    if(d>=KEEP_RADIUS) continue;
    p.x=keep.x+KEEP_RADIUS*(d?x/d:keep.dx);
    p.z=keep.z+KEEP_RADIUS*(d?z/d:keep.dz);
    break;
  }
  return p;
}
export function onMap(x,z,map=DEFAULT_MAP) {
  const {maxX,maxZ,starts}=mapFor(map);
  return outsideKeep({x:clamp(x,-maxX,maxX),z:clamp(z,-maxZ,maxZ)},starts);
}

// A route may pass several keeps, even on the same bank. Go around the
// first obstruction on the shortest side, then check the new line of travel.
function skirtKeeps(a,b,starts) {
  let nearest=Infinity,next=b;
  for(const {x,z} of starts) {
    const dx=a.x-x,dz=a.z-z,tx=b.x-x,tz=b.z-z;
    if(Math.min(dx,tx)>KEEP_RADIUS || Math.max(dx,tx)<-KEEP_RADIUS ||
       Math.min(dz,tz)>KEEP_RADIUS || Math.max(dz,tz)<-KEEP_RADIUS) continue;
    const d=Math.hypot(dx,dz),t=Math.hypot(tx,tz);
    if(d>=nearest || t<KEEP_RADIUS-.01) continue;
    const angle=Math.atan2(dx*tz-dz*tx,dx*tx+dz*tz);
    const tangent=Math.acos(Math.min(1,KEEP_RADIUS/d));
    if(Math.abs(angle)<=tangent+Math.acos(Math.min(1,KEEP_RADIUS/t))+.01) continue;
    const bearing=Math.atan2(dz,dx)+Math.sign(angle)*Math.min(tangent+.32,Math.abs(angle));
    next={x:x+(KEEP_RADIUS+.19)*Math.cos(bearing),z:z+(KEEP_RADIUS+.19)*Math.sin(bearing)};
    nearest=d;
  }
  return next;
}
function closest(items,score) {
  let best,value=Infinity;
  for(const item of items) {
    const cost=score(item);
    if(cost<value) {best=item;value=cost}
  }
  return best;
}
const nearestLane=(channel,z)=>closest(channel.lanes,l=>Math.abs(l.z-z));

// Swimming bypasses bridge routing without granting immunity to melee attacks.
export const crossesWater=spec=>!!(spec?.flying || spec?.amphibious);

export function navigation(map,roster) {
  const terrain=mapFor(map);
  const {channels,maxX,maxZ,starts}=terrain;
  const bound=(x,z)=>onMap(x,z,terrain);
  const bankDistance=(x,c)=>Math.abs(x-c.x)-c.edge;
  const nearest=x=>channels.length===1?channels[0]:closest(channels,c=>bankDistance(x,c));
  const margin=p=>bankDistance(p.x,nearest(p.x));
  // Five two-abreast ranks fit on the short Rift decks only when the
  // marching gap contracts with the bridge. Leave room for both end ranks.
  const spacing=(c,lane)=>lane.main?Math.min(2,c.edge*.44):1.7;
  function fileSize(p) {
    const c=nearest(p.x), lane=nearestLane(c,p.z);
    return lane.main?spacing(c,lane)-.02:1.58;
  }
  function channelAt(x) {
    const c=nearest(x);
    return bankDistance(x,c)<-1e-8?c:null;
  }
  function laneAt(p) {
    const c=channelAt(p.x);
    return c?nearestLane(c,p.z):null;
  }
  function inWater(p) {
    const lane=laneAt(p);
    return !!lane && Math.abs(p.z-lane.z)>lane.half+1e-8;
  }
  function groundPoint(x,z) {
    const p=bound(x,z), c=channelAt(p.x);
    if(!c) return p;
    const l=nearestLane(c,p.z);
    if(Math.abs(p.z-l.z)-l.half > -bankDistance(p.x,c)) p.x=c.x+Math.sign(p.x-c.x||1)*c.edge;
    else p.z=clamp(p.z,l.z-l.half,l.z+l.half);
    return p;
  }
  function constrain(u,oldZ) {
    u.x=clamp(u.x,-maxX,maxX);
    u.z=clamp(u.z,-maxZ,maxZ);
    const c=channelAt(u.x);
    if(c && !crossesWater(roster[u.type])) {
      const l=nearestLane(c,oldZ);
      if(Math.abs(oldZ-l.z)>l.half+.01) u.x=c.x+Math.sign(u.x-c.x||1)*c.edge;
      else u.z=clamp(u.z,l.z-l.half,l.z+l.half);
    }
    outsideKeep(u,starts);
  }

  // Only the first crossing is actionable. Compare the complete trip,
  // including the island's second river, before choosing its entrance.
  function crossing(a,b) {
    const sign=Math.sign(b.x-a.x);
    if(!sign) return null;
    const path=channels.filter(c=>(c.x-a.x)*sign>0 && (c.x-b.x)*sign<c.edge-1e-8);
    if(!path.length) return null;
    if(sign<0) path.reverse();
    const to=channelAt(b.x);
    function cost(p,i,lane) {
      const c=path[i];
      const enter=Math.hypot(c.x-sign*c.edge-p.x,lane.z-p.z);
      const exit={x:c.x+sign*c.edge,z:lane.z};
      const next=path[i+1];
      if(!next) return enter+distance(exit,b);
      if(next===to) return enter+cost(exit,i+1,nearestLane(next,b.z));
      return enter+Math.min(...next.lanes.map(l=>cost(exit,i+1,l)));
    }
    const c=path[0];
    // Rotate exact ties with the attacking side, including head-on orders
    // on Split Falls where both routes look equally short from the gate.
    const lane=to===c?nearestLane(c,b.z):closest(c.lanes,l=>cost(a,0,l)+sign*l.z*1e-9);
    return {c,lane,sign};
  }
  function waypoint(a,b,type=a.type) {
    if(crossesWater(roster[type])) return skirtKeeps(a,b,starts);
    const water=channelAt(b.x);
    if(water && (b.type==="watch" || crossesWater(roster[b.type]))) {
      const bank={x:water.x+Math.sign(a.x-water.x||1)*water.edge,z:b.z};
      b=distance(bank,b)<=roster[type]?.reach?bank:groundPoint(b.x,b.z);
    }
    const inside=channelAt(a.x);
    const route=inside?null:crossing(a,b);
    if(!inside && !route) return skirtKeeps(a,b,starts);
    const c=inside||route.c;
    const lane=inside?nearestLane(c,a.z):route.lane;
    // Line up with the assigned slot before reaching a narrow bridge, instead
    // of squeezing both files into the nearer rail and shoving the front
    // rank off the far end. Passing through keeps the current file.
    const file=water===c && !lane.main?b.z:a.z;
    const z=lane.z+clamp(file-lane.z,-lane.half*.76,lane.half*.76);
    if(!inside && (Math.abs(a.z-lane.z)>lane.half+.001 || bankDistance(a.x,c)>.48)) {
      return skirtKeeps(a,{x:c.x-route.sign*(c.edge+.08),z},starts);
    }
    const sameChannel=channelAt(b.x)===c;
    if(sameChannel && nearestLane(c,b.z)===lane) return b;
    // Changing lanes on the same river requires returning to a bank.
    const exit=Math.sign((sameChannel?a.x-c.x:0)+b.x-c.x || a.x-c.x || 1);
    return {x:c.x+exit*(c.edge+.32),z};
  }

  function rallySpot(point,army,sign) {
    const c=channelAt(point.x),lane=laneAt(point);
    const gap=c?spacing(c,lane):3.15;
    const occupied=army.map(u=>u.order?.rally?u.order:u);
    const crowding=p=>{
      const spacing=channelAt(p.x)?gap:3.15;
      return Math.max(0,spacing-Math.min(...occupied.map(a=>distance(a,p))));
    };
    if(!crowding(point)) return point;
    // A lone scout goes to the marker. Once it fills, center both files
    // on the deck so later arrivals don't shove a rank around the far end.
    // A marker at the bridgehead can still spill onto its chosen bank.
    const bridgehead=c && Math.abs(point.x-c.x)>2.5;
    const center=c && !bridgehead?{x:c.x,z:lane.z}:point;
    const spots=[point];
    if(c) {
      const x=clamp(center.x,c.x-c.edge+2*gap+.1,c.x+c.edge-2*gap-.1);
      for(const row of [0,1,-1,2,-2]) for(const file of [-1,1]) {
        spots.push({x:x+row*gap*sign,z:lane.z+file*sign*lane.half*.87});
      }
      if(bridgehead) for(const file of [0,-1,1]) {
        spots.push(groundPoint(c.x+Math.sign(point.x-c.x)*(c.edge+2.65),lane.z+file*sign*3.15));
      }
    } else {
      for(let i=-3;i<=3;i++) for(let j=-3;j<=3;j++) {
        const p=groundPoint(point.x+i*gap*sign,point.z+j*gap*sign);
        if(!channels.some(ch=>(p.x-ch.x)*(point.x-ch.x)<0) && !channelAt(p.x)) spots.push(p);
      }
    }
    return closest(spots,p=>distance(center,p)+8*crowding(p));
  }
  return {onMap:bound,groundPoint,waypoint,rallySpot,constrain,laneAt,inWater,margin,fileSize};
}
