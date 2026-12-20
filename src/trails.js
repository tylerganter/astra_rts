import {randomStream,TAU} from "./geometry.js";
import {DEFAULT_MAP} from "./maps.js";

const {abs,min,max,hypot,sqrt,sin,cos}=Math;
const ease=u=>u<0?0:u>1?1:u*u*(3-2*u);
const blend=(a,b,w)=>a+(b-a)*w;
const join=(a,b)=>min(a,b)-max(0,.67-abs(a-b))**2/.67*.25;

// Every new road starts at a public landmark. Hidden groves never leave
// a telltale fork, even if the two possible clearings are on opposite banks.
function freeRoutes(map) {
  const roads=[];
  const connect=(a,b)=>{
    const dx=b.x-a.x,rise=b.z-a.z,length=hypot(dx,rise);
    roads.push({start:a.x,end:b.x,paths:[{z:a.z,rise}],
      x0:min(a.x,b.x)-4,x1:max(a.x,b.x)+4,z0:min(a.z,b.z)-4,z1:max(a.z,b.z)+4,
      x:a.x,z:a.z,ux:dx/length,uz:rise/length,length});
  };
  const home=seat=>map.sites.find(p=>p.home===seat);
  if(map.slug==="delta") {
    const [prize,south]=map.sites.filter(p=>p.grove && !p.hidden && p.home===undefined);
    connect(map.starts[2],home(2));
    connect(home(2),prize);
    connect(prize,south);
    map.channels.forEach(({x,edge,lanes},i)=>{
      const sign=Math.sign(x);
      const bank=(j,d)=>({x:x+sign*d*(edge-.45),z:lanes[j].z});
      const spur={x:sign*27,z:-9};
      connect(home(i),map.starts[i]);
      connect(map.starts[i],bank(3,1));
      connect(home(i),bank(2,1));
      connect(home(i),bank(1,1));
      connect(bank(1,1),spur);
      connect(spur,bank(0,1));
      connect(bank(0,-1),map.starts[2]);
      connect(bank(1,-1),home(2));
      connect(bank(1,-1),prize);
      connect(bank(2,-1),prize);
      connect(bank(3,-1),south);
    });
  } else {
    const {edge,lanes}=map.channels[0];
    map.starts.forEach((p,i)=>{
      const x=Math.sign(p.x)*(edge-.45);
      const bank=j=>({x,z:lanes[p.z>0?4-j:j].z});
      connect(p,home(i));
      connect(p,{x:p.x,z:0});
      connect(p,bank(0));
      connect(home(i),bank(1));
      connect(home(i),bank(2));
    });
  }
  return roads;
}

// Project onto the segment rather than its x extent. This also handles
// the north–south island path and the two roads up the banks of the basin.
function freeDistance(x,z,roads) {
  let d=Infinity;
  for(const p of roads) {
    if(x<p.x0 || x>p.x1 || z<p.z0 || z>p.z1) continue;
    const u=x-p.x,v=z-p.z,t=u*p.ux+v*p.uz;
    const bend=.37*sin(TAU*min(1,max(0,t/p.length)));
    d=min(d,max(-t,t-p.length,abs(v*p.ux-u*p.uz-bend)+.21));
  }
  return d;
}

// Connect the ends of the planks on each bank. A five-way fork in the
// fen, a diagonal across the crown and two successive Y junctions in the
// rift. Keep their plan independent of the hidden groves drawn each round.
const plans=new WeakMap();
export function routes(map) {
  if(plans.has(map.channels)) return plans.get(map.channels);
  if(map.players>2) {
    const roads=freeRoutes(map);
    plans.set(map.channels,roads);
    return roads;
  }
  const home=map.keepX-1;
  const routes=[];
  for(let i=0;i<=map.channels.length;i++) {
    const a=map.channels[i-1],b=map.channels[i];
    const start=a?a.x+a.edge-.45:-home;
    const end=b?b.x-b.edge+.45:home;
    const from=a?a.lanes.map(l=>l.z):[0],to=b?b.lanes.map(l=>l.z):[0];
    const paths=[];
    const link=(u,v)=>paths.push({z:u,rise:v-u});
    if(!a || !b) {
      for(const u of from) for(const v of to) link(u,v);
    } else {
      link(from[0],to[0]);link(from.at(-1),to.at(-1));
      if(from.length===3) {link(0,to[0]);link(0,to[1]);}
      else if(to.length===3) {link(from[0],0);link(from[1],0);}
      else link(from[0],to[1]);
    }
    routes.push({start,end,paths});
  }
  plans.set(map.channels,routes);
  return routes;
}
function frontierDistance(x,z,map) {
  const plan=plans.get(map.channels) || routes(map);
  if(map.players>2) return freeDistance(x,z,plan);
  let d=Infinity;
  for(const {start,end,paths} of plan) {
    const edge=max(start-x,x-end);
    if(edge>3.3) continue;
    const length=end-start,t=max(0,min(1,(x-start)/length));
    const bend=.68*sin(TAU*t),slope=.68*TAU*cos(TAU*t);
    let track=Infinity;
    for(const path of paths) {
      const k=(6*path.rise*t*(1-t)+slope)/length;
      const gap=abs(z-path.z-ease(t)*path.rise-bend)/sqrt(1+k*k);
      track=join(track,gap);
    }
    d=min(d,max(edge,track+.18));
  }
  return d;
}

// Walkable land between the two rivers is wide enough for two outer
// tracks and a diagonal shortcut. Each track flattens at the planks.
function islandPaths(x,z,left,right) {
  const span=right.x-right.edge-left.x-left.edge;
  const t=max(0,min(1,(x-left.x-left.edge)/span));
  const track=(start,end)=>{
    const slope=(end-start)*6*t*(1-t)/span;
    return abs(z-blend(start,end,ease(t)))/sqrt(1+slope*slope)+.36;
  };
  const [a,b]=left.lanes,[c,d]=right.lanes;
  return max(abs(x)-span/2-.35,join(track(b.z,c.z),min(track(a.z,c.z),track(b.z,d.z))));
}

// Distance along the normal, including at the sloping forks.
export function trailDistance(x,z,map=DEFAULT_MAP) {
  if(map.scale>1) return frontierDistance(x,z,map);
  if(map.id!==DEFAULT_MAP.id) {
    const first=map.channels[0],last=map.channels.at(-1);
    if(first!==last && abs(x)<last.x) return islandPaths(x,z,first,last);
    const r=abs(x),bank=last.x+last.edge-.24,span=20.5-bank;
    const t=max(0,min(1,(r-bank)/span)),side=x>0?1:-1;
    const fork=(lane)=>{
      const rise=lane.z*side;
      const bend=.76*side*sin(6.28*t);
      const slope=(-6*rise*t*(1-t)+4.77*side*cos(6.28*t))/span;
      return abs(z-rise*(1-ease(t))-bend)/sqrt(1+slope*slope);
    };
    return max(join(fork(last.lanes[0]),fork(last.lanes[1]))+.18,r-20.5,bank-.38-r);
  }
  const s=x<0?-1:1, r=abs(x), t=max(0,min(1,(r-4.34)/16.44));
  const c=(sin(t*6.28)*.93+.12*sin(t*10.58))*s;
  const dc=(5.84*cos(6.28*t)+1.27*cos(10.58*t))*s/16.44;
  const a=max(0,min(1,(t-.06)*1.04));
  const side=11.6*(1-a*a*(3.-2*a));
  const slope=-4.403*a*(1-a);
  const y=z-c*.51;
  const main=abs(z-c)/sqrt(1+dc*dc);
  const rise=slope*(y>0?1:-1)+dc*.51;
  const outer=abs(abs(y)-side)/sqrt(1+rise*rise)+.19;
  return max(join(main,outer),r-20.5,3.85-r);
}

// Layer damp umber, trampled loam and the darker half-buried edges under
// the fern cover. The texture is painted once, shared by the map and field.
export function soil(data,i,x,z,grain,noise,map) {
  const d=trailDistance(x,z,map);
  if(d>3.22) return;
  const earth=noise(x*.68+z*.22,z*.84);
  const grit=noise(x*5.7,z*6.7);
  const clod=noise(x*2.1+earth*.6,z*2.89);
  const wet=noise(x*.98+clod*.29,z*1.77+earth*.56);
  const depth=1.57-d+earth*.32+clod*.24+grit*.11+grain*.064;
  const edge=ease((depth+1.24)*.83);
  const moss=ease((.35+earth*.71-clod*.53+grit*.23)*1.46);
  const carpet=ease((depth+.83)*1.22)*moss;
  const alpha=.76*ease((depth+.25)*2.12);
  const center=.81*ease((depth+.04)/1.08)+.19*ease(depth/1.84);
  const color=earth*9+clod*8+grit*6+grain*13;
  const hollow=ease((-wet-.27)*2.9)*(.64+clod*.25);
  const clay=22*center+color-22*hollow;
  const shade=edge*.42;
  const stem=depth<-.07?18:0;
  const red=blend(blend(data[i],43,shade),46+color*.43,carpet*.81);
  const green=blend(blend(data[i+1],22,shade),77+color*.93+stem,carpet*.79);
  const blue=blend(blend(data[i+2],68,shade),72+color*.61,carpet*.83);
  const ridge=clod>.31 && depth>.31?6:0;
  data[i]=blend(red,106+clay+ridge+center*9,alpha);
  data[i+1]=blend(green,56+clay*.82+ridge+center*8,alpha);
  data[i+2]=blend(blue,77+clay*.55+ridge+hollow*9,alpha);
}

export function forestLitter(c,shore,map) {
  c.save();
  c.globalAlpha=.62;
  const random=randomStream(47463);
  const pick=list=>list[Math.floor(random()*list.length)];
  const ellipse=(x,z,a,b,t,color)=>{
    c.beginPath();c.ellipse(x,z,a,b,t,0,TAU);c.fillStyle=color;c.fill();
  };
  function twig(x,z,a,r){
    c.save();c.translate(x,z);c.rotate(a);c.scale(r,r);
    // Short forked roots coming out of the bank.
    for(const [dy,width,color] of [[.046,.104,"#331c3fab"],[0,.086,"#683f47"],[-.025,.034,"#d59568a1"]]) {
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(-.2,dy);
      c.bezierCurveTo(.23,-.27+dy,.46,.06+dy,1.,-.17+dy);
      c.moveTo(.28,-.112+dy);c.quadraticCurveTo(.46,.029+dy,.56,.227+dy);c.stroke();
    }
    c.restore();
  }
  const span=map.scale;
  for(let i=0;i<6000*span*span;i++) {
    const x=(44*random()-22)*span,z=(29*random()-14.5)*span;
    if(shore(x,z)<.28) continue;
    const d=trailDistance(x,z,map);
    if(d>2.43) continue;
    const t=random()*TAU,w=random();
    if(d>1.44) {
      const r=.055+.108*random();
      if(w<.043 && d>1.71) {
        const dx=trailDistance(x+.1,z,map)-d,dz=trailDistance(x,z+.1,map)-d;
        twig(x,z,Math.atan2(-dz,-dx)+.97*(random()-.5),.6+random()*.63);
      } else if(w<.46) {
        const tint=pick(["#234850","#285a55","#292c53","#38243d"]);
        ellipse(x,z,r*1.72,r*1.1,t,"#25133385");
        for(let j=0;j<3;j++) {
          const a=t+.83*j,k=r*(.76+.92*random());
          ellipse(x+cos(a)*k*.58,z+sin(a)*k*.58,k,k*.41,a,tint);
          ellipse(x+cos(a)*k*.94,z+sin(a)*k*.94,k*.73,k*.22,a,pick(["#5cab79","#48837c","#5a8372","#759454"]));
        }
      }
    } else if(w<.098 && d>.54) {
      const r=.068+.092*random();
      ellipse(x,z+.049,r*1.29,.67*r,t,"#48223694");
      ellipse(x,z,r,.58*r,t,pick(["#d98949","#e7a152","#c56945","#abc251","#97365e","#a65c39"]));
      ellipse(x,z,r*.97,.015,t,"#ffd7a284");
    } else {
      const r=.024+.084*random()**2;
      ellipse(x,z+.034,r,r*.79,t,"#3a1b3180");
      ellipse(x,z,r,r*.69,t,pick(["#e5a47170","#97555899","#78443bc2","#faca817a","#c99e9b70"]));
    }
  }
  c.restore();
}
