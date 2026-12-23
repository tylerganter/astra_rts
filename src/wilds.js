import {mooncaps} from "./mooncap.js";
import {forestMaterial} from "./terrain-leaves.js";
import {groveLights} from "./terrain-lights.js";
import {margins} from "./terrain-stones.js";
import {TAU,randomStream} from "./geometry.js";
import {moonflower,turnFlowers} from "./moonflower.js";
import {Ink,acid,pop,cream,mint} from "./ink.js";
import {height as terrainHeight,shore as bank,roadDistance,riverX,riverRadius} from "./land.js";
import {forest} from "./forest.js";
import {clearings} from "./maps.js";

// Paired springs break the surface of the widest river. Two curling
// sheets feed the central eddy, leaving the space above clear for fliers.
function springs(k,channel) {
  for(const sign of [-1,1]) {
    const z=3.36*sign,x=riverX(z,channel)+.69*sign;
    k.group(x,-.39,z,sign<0?Math.PI:0,()=>{
      k.pen=.044;
      for(const s of [-1,1]) {
        k.drum("#443379",s*.67,.28,.17,.46,.86,1.13,6,0,0,-s*.13);
        k.drum("#9b6cac",s*.73,.84,.17,.43,.54,.21,6);
        k.drum("#ce8dae",s*.83,1.26,.32,.012,.35,.87,5,.16,0,-s*.27);
        k.stem("#3768a6",[[s*1.18,.36,.67],[s*.63,.57,1.22],[0,.48,1.29]],.19,.083);
      }
      k.drum("#5663ad",0,.32,.38,.98,1.14,.97,8);
      k.drum("#45dbe5",0,.88,.28,.94,.82,.21,8);
      k.pen=.016;
      for(let j=-3;j<=3;j++) {
        const a=j*.17,l=1.76+.21*Math.cos(j*1.3);
        k.stem(j%2?"#489ad8":"#4cdbe7",[[a,.97,.21],[a,.91,-.52],[a*.95,.42,-.93],[a*1.12,.12,-l]],.141,.064,6,10);
        k.orb("#a9f4d7",a*1.4,.12,-l,.135,.15,.21);
      }
      k.ring("#9ce6ee",0,.16,-1.61,.48,.038,Math.PI/2);
    });
  }
}

// Thick clusters of dream flora, arranged like the borders of a screenprint.
// The clumps share a mesh, including their thin outline pass.
export function wilds(scene,shade,map,lights=groveLights(map)) {
  const rng=randomStream(91247);
  const caps=mooncaps(scene,lights);
  // Let Three cull distant banks as the camera pans across the larger maps.
  const {scale,maxX,maxZ}=map,large=scale>1,clusters=new Map();
  const nearGate=(x,z)=>x<-maxX-1 && Math.abs(z)<6;
  const shifted={position:{x:0,z:0}};
  function cluster(x,z) {
    const foreground=nearGate(x,z);
    const key=foreground?"gate":large?Math.floor(x/21)+10*Math.floor(z/18):0;
    if(!clusters.has(key)) clusters.set(key,new Ink());
    return clusters.get(key);
  }
  const forestView=forest(scene,shade,map,lights);
  const height=(x,z)=>terrainHeight(x,z,map),shore=(x,z)=>bank(x,z,map);
  const pockets=clearings(map),sites=map.sites.filter(s=>!s.hidden).concat(pockets);
  // Clear the canopy silhouette behind *every* possible grove in both
  // camera rotations. Scenery is identical across rematches.
  const clearing=(x,z)=>sites.some(s=>Math.hypot(x-s.x,z-s.z)<3.15 ||
    s.grove && (Math.hypot(x-s.x+.86,z-s.z+2.5)<3 || Math.hypot(x-s.x-2.9,z-s.z)<2.3));
  const pick=a=>a[Math.floor(rng()*a.length)];
  const pinks=["#e952a1","#ff846b","#ff7985","#c63db8"];
  const blues=["#4775c5","#8a54c1","#c389dd","#6b53bb"];
  const greens=["#18bcad","#5cd99d","#b4df53","#46ded0"];
  const flora=[...pinks,...greens,...blues];
  function shrub(x,z,s,color) {
    const b=cluster(x,z);
    const y=height(x,z);
    b.pen=.062;
    b.orb(color,x,y+s*.47,z,s,s*.93,s*.82,0,rng()*4,(rng()-.5)*.6,8);
    shade(x,z,s*1.4,.6);
  }
  function fan(x,z,s,colors) {
    const b=cluster(x,z);
    b.pen=.065;
    b.group(x,height(x,z),z,(rng()-.5)*1.8,()=>{
      for(let j=-2;j<=2;j++) {
        const t=j*.55, k=1+.32*rng();
        const cx=Math.sin(t)*.77*k,cy=Math.cos(t)*.88*k;
        b.orb(colors[(j+2)%colors.length],cx,cy,j%2*.36,.322,k,.239,.19,0,-t,8);
        if(s>1.2 && j%2===0) b.orb(cream,cx+Math.sin(t)*.48,cy+Math.cos(t)*.48,.305,.08,.203,.06,0,0,-t,7);
      }
    },s);
    shade(x,z,1.45*s,.59);
  }
  function cap(x,z,h,colors,eye=false) {
    const y=height(x,z), turn=rng()-.5;
    shade(x,z,h*.73,.71);
    if(h>.55) lights.spot(x,z+.29*h,1.99*h,1.77*h,colors[1],.65,nearGate(x,z)?shifted:null);
    if(eye) {
      shade(x-.05*h,z,.35*h,.79);
      return caps.place(x,y,z,h,turn,colors,nearGate(x,z));
    }
    const b=cluster(x,z);
    b.group(x,y,z,turn,()=>{
      b.pen=.056;
      b.stem(colors[0],[[0,-.08,0],[-.107,.443,0],[.01,.872,0]],.196,.139,7,5);
      b.orb(cream,0,.8,0,.694,.214,.702);
      b.orb(colors[1],0,.918,0,.742,.412,.71,-.035,0,turn*.413,12);
      for(let i=0;i<5;i++){
        const a=i*TAU/5, r=i%2?.088:.125;
        b.orb(colors[2],Math.sin(a)*.496,1.21+Math.sin(a)*turn*.156,Math.cos(a)*.472,r,.047,r,.55,a,0,7);
      }
      b.orb(colors[2],-.09,1.33,0,.162,.043,.149,.05,0,turn*.6,8);
    },h);
  }
  const flowers=[];
  function sprout(x,z,h,c) {
    const b=cluster(x,z);
    const y=height(x,z), sign=rng()>.5?1:-1;
    shade(x,z,h*.36,.56);
    lights.spot(x,z,1.29*h,1.35*h,c,.59,nearGate(x,z)?shifted:null);
    const turn=rng()*.76-.35,petals=Array.from({length:8},()=>pick([acid,pop]));
    const start=b.positions.length;
    b.group(x,y,z,turn,()=>moonflower(b,sign,c,petals),h);
    flowers.push({x,z,start,end:b.positions.length,b});
  }
  for(let i=0;i<(large?410:150);i++) {
    const x=(rng()-.5)*(2*maxX+18.4),z=(rng()-.5)*(2*maxZ+12);
    if((Math.abs(z)<maxZ+.1 && Math.abs(x)<maxX+.14) || shore(x,z)<.14) continue;
    if(Math.abs(z)<maxZ-2.4 && Math.abs(x)<maxX+2.7) continue;
    const nearLights=Math.abs(z)>maxZ+.58 && Math.abs(z)<maxZ+4.1 && Math.abs(x)<maxX-3.3;
    const s=(.88+rng()*1.81)*(nearLights?.53:1);
    const q=rng();
    if(q<.269) fan(x,z,s*.603,pick([pinks,greens,blues]));
    else if(q<.398) cap(x,z,s,[pick(blues),pick(pinks),pick([acid,cream])],rng()>.72);
    else fan(x,z,s*.38,blues);
  }
  for (const sign of [-1,1]) {
    const clumps=large?[
      [48,-9,5,.88],[48,9,6,.84],[49,21.5,5,.78],[48.6,-24.5,5,.86],
      [41,28,5,.87],[37,-29,6,.91],[25,28.4,4,.74],[21,-29.7,4,.84],
      [10,29.1,4,.68],[9,-29,5,.81]
    ]:[[23,-8.95,5,.88],[22.85,8.79,6,.84],[14.9,14.32,5,.73],[15.6,-13.9,6,.91]];
    if(!large && map.channels.length===1) clumps.push([7.66,14.89,4,.74],[7,-15.25,4,.84]);
    for(const [xx,zz,n,s] of clumps) {
      const x=xx*sign,z=zz*sign;
      const ps=pick([greens,blues,pinks]);
      for(let i=0;i<n;i++){
        const a=i*2.69,dx=x+Math.sqrt(i)*Math.cos(a)*1.143,dz=z+Math.sqrt(i)*Math.sin(a);
        if(clearing(dx,dz) || shore(dx,dz)<.27) continue;
        const r=s*(.41+rng()*.72);
        if(i===0) {
          if(zz<0) sprout(x,z,s*2.96,pick(greens));
          else cap(x,z,s*2.67,[pick([mint,cream]),pick(pinks),acid],xx>20);
        } else if(i%3===1) fan(dx,dz,r,pick([greens,blues]));
        else shrub(dx,dz,r,pick(ps));
      }
    }
    for (const zz of [-1,1]) {
      const x=sign*(large?42:18.83),z=zz*(large?15.77:11.08);
      if(clearing(x,z)) continue;
      cap(x,z,1.32,["#f8d79a",pick(pinks),acid]);
      cap(x+.83,z+.67,.79,[cream,"#e9569c",acid]);
      fan(x-.8,z-.47,.78,greens);
    }
    for(const channel of map.channels) for(let j=0;j<(large?32:20);j++) {
      const z=rng()*(2*maxZ+1)-maxZ-.5;
      if(channel.lanes.some(l=>Math.abs(z-l.z)<2.43)) continue;
      const x=riverX(z,channel)+sign*(riverRadius(z,channel)+.8);
      if(shore(x,z)<.57 || clearing(x,z)) continue;
      if(j%4===1) cap(x,z,.51+rng()*.434,[cream,pop,acid]);
      else fan(x,z,.35+rng()*.384,pick([blues,greens]));
    }
  }
  // Scattered amber buds suggest good places to scout. Some of these
  // clearings are empty, and none display a coin or a faction colour.
  if(map.slug==="isle") pockets.push({x:-21,z:-11},{x:21,z:11});
  for(const site of pockets) {
    for(let i=0;i<8;i++) {
      const a=i*TAU/8+.35,r=2.38+.71*rng();
      const x=site.x+Math.cos(a)*r,z=site.z+Math.sin(a)*r;
      if(shore(x,z)<.85 || Math.abs(z)>maxZ-.1 || roadDistance(x,z,map)<(large?.62:1.4)) continue;
      cap(x,z,.44+rng()*.33,["#a986bc","#ee915f","#ffec97"]);
    }
  }
  // Small buds and lanky stalks make the ground feel alive without hiding troops.
  for(let i=0;i<(large?880:365);i++) {
    const x=(rng()*56-28)*scale,z=(rng()*33-16.5)*scale;
    if(shore(x,z)<.65 || roadDistance(x,z,map)<2.87 || map.starts.some(k=>Math.abs(x-k.x)<5.6 && Math.abs(z-k.z)<6)) continue;
    const b=cluster(x,z);
    const outer=Math.abs(x)>maxX-4.3 || Math.abs(z)>maxZ-1.1;
    const y=height(x,z);
    const r=(.176+rng()*.21)*(outer?1.7:.79);
    const c=pick(flora);
    b.pen=.054;
    for(const j of [-1,0,1]) b.orb(j===1?mint:c,x+j*r*.61,y+r*.5,z+Math.abs(j)*.05,r*.28,j===0?r:r*.67,r*.241,0,0,-j*.721,6);
    if(i%4===0) b.orb(acid,x,y+r*1.59,z,r*.311,r*.37,r*.29,0,0,0,6);
    shade(x,z,r*1.46,.48);
  }
  if(map.slug==="fork") springs(cluster(0,0),map.channels[0]);
  const enamel=forestMaterial(lights,true);
  let gate;
  for(const [key,b] of clusters) {
    const group=b.finish(scene);
    if(key==="gate") gate=group;
    const [plant,edge]=group.children;
    for(const plantHead of flowers) if(plantHead.b===b) {
      plantHead.geometry=plant.geometry;
      delete plantHead.b;
    }
    plant.material=enamel;
    plant.castShadow=plant.receiveShadow=true;
    const width=edge.geometry.attributes.weight;
    for(let i=0;i<width.count;i++) width.setX(i,width.getX(i)*.68);
  }
  margins(scene,shade,map,lights);
  const turn=turnFlowers(flowers);
  return portrait=>{
    turn(portrait);
    if(gate) gate.position.x=shifted.position.x=portrait?-3.42:0;
    caps.view(portrait);
    forestView(portrait);
  };
}
