import {growKeep} from "./fortify.js";
import * as T from "three";
import {Ink} from "./ink.js";
import {TAU} from "./geometry.js";

const {sin,cos}=Math;
const ink="#161032",deep="#21134c",juniper="#0a686e",leaf="#77f780",lemon="#ecfa65";
const mint="#30e9bc",lime="#b1fc58",rose="#ff3393",pink="#ff85c1",gold="#fff27c";
const basalt=["#1b2258","#2c407c","#263469","#152155","#254276","#293366","#1e2859"];
const enamel=["#22cea8","#19508c","#4ce6b0","#223b74"];
const front=new T.Vector3(-.18,.74,.65);
const normal=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),tint=new T.Color();
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const polar=([x,y,z],a,r,d=r)=>[x+sin(a)*r,y,z+cos(a)*d];

// Small stone and ceramic tiles share the Ink batch. These two-sided facets
// are already in keep coordinates. Only the silhouette gets an ink stroke.
function tile(k,c,a,b,q,d,bright=false) {
  const start=k.positions.length/3;
  ab.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  ac.set(q[0]-a[0],q[1]-a[1],q[2]-a[2]);
  normal.crossVectors(ab,ac).normalize();
  if(normal.dot(front)<0) normal.negate();
  if(bright) normal.copy(front);
  tint.set(c);
  for(const p of [a,b,q,d]) {
    k.positions.push(p[0],p[1],p[2]);
    k.colors.push(tint.r,tint.g,tint.b);
    k.normals.push(normal.x,normal.y,normal.z);
    k.weights.push(0);
  }
  k.indices.push(start,start+1,start+2,start,start+2,start+3,
    start+2,start+1,start,start+3,start+2,start);
}
function rail(k,c,pts,r) {
  k.pen=r*.27;
  k.stem(c,pts,r,r,5,Math.max(5,pts.length-1));
}

// Each row gives a tower's center, height and elliptical radii at that floor.
// A slight rotation of the upper courses draws the fluting into the curl.
function tower(k,rows,n=13) {
  function section(t) {
    const j=Math.min(rows.length-2,Math.floor(t));
    return mix(rows[j],rows[j+1],t-j);
  }
  function at(t,a,lift=0) {
    const p=section(t);
    return polar(p,a,p[3]+lift,p[4]+lift);
  }
  for(let j=0;j<rows.length-1;j++) {
    const angle=(i,f)=>(i+f*.184)*TAU/n;
    for(let i=0;i<n;i++) {
      const a=at(j,angle(i,j)),b=at(j,angle(i+1,j));
      const c=at(j+1,angle(i+1,j+1)),d=at(j+1,angle(i,j+1));
      tile(k,basalt[(i*5+j)%basalt.length],a,b,c,d);
      if(j===rows.length-2) {
        const h=rows.at(-1);
        tile(k,deep,d,c,h,h);
      }
    }
  }
  return at;
}
function slit(k,at,floor,a,r=.116,h=.63,c=gold) {
  const p=at(floor,a,.041);
  const point=(w,dy,z)=>add(p,cos(a)*w+sin(a)*z,dy,cos(a)*z-sin(a)*w-dy*.157);
  tile(k,ink,point(-r,-h*.26,.013),point(-r*.09,h*.66,.013),
    point(r,-h*.19,.013),point(0,-h*.42,.013));
  tile(k,c,point(-r*.46,-h*.217,.032),point(0,h*.46,.032),
    point(r*.48,-h*.19,.032),point(0,-h*.136,.032),true);
}

// A single climbing ribbon of inlaid tiles wraps the sinuous tower wall.
function spiral(k,at,start,end,a0,turns,drop,rise=.066,pattern=true) {
  const n=Math.ceil(22*turns), top=[],foot=[];
  for(let i=0;i<=n;i++) {
    const t=i/n,f=start+(end-start)*t,a=a0+turns*TAU*t;
    const h=drop*(1-.27*t),r=rise+.064;
    const p=at(f,a,r),q=at(f-h,a-.066,r+h*.18);
    top.push(p);foot.push(q);
    if(!i) continue;
    const u=top[i-1],v=foot[i-1],left=mix(u,v,.5),right=mix(p,q,.5);
    tile(k,pattern?enamel[i%4]:lime,u,p,right,left);
    tile(k,pattern?enamel[(i+1)%4]:leaf,left,right,q,v);
  }
  rail(k,lemon,top,.061);
  rail(k,lime,foot,pattern?.079:.029);
}

// A hand-shaped fiddlehead. The return contour has five overlapping lobes
// and an open spiral at the tip. Tilt the frond up to face the game camera.
function frond(k,x,y,z,s,flip=false) {
  const d=flip?-1:1, profile=new T.Shape();
  profile.moveTo(-1.58*d,-1.263);
  function curve(a,b,c,e,f,g) {
    profile.bezierCurveTo(d*a,b,d*c,e,d*f,g);
  }
  curve(-1.831,-1.060,-1.048,.387,.201,.477);
  curve(1.079,.573,1.577,-.057,1.312,-.553);
  curve(1.127,-.936,.536,-.835,.638,-.473);
  curve(.717,-.192,1.034,-.298,.909,-.49);
  curve(.878,-.537,.836,-.511,.827,-.537);
  curve(.829,-.643,1.087,-.578,1.111,-.393);
  curve(1.166,-.101,.879,.006,.799,-.004);
  curve(.725,-.044,.632,-.006,.556,.057);
  curve(.449,-.288,.028,-.418,.013,-.103);
  curve(-.124,-.599,-.535,-.668,-.451,-.226);
  curve(-.601,-1.146,-1.172,-1.123,-.924,-.504);
  curve(-1.138,-.987,-1.363,-1.476,-1.58,-1.263);
  const shape=new T.ExtrudeGeometry(profile,{
    depth:.326,bevelEnabled:true,bevelThickness:.069,bevelSize:.034,bevelSegments:2,curveSegments:7
  });
  k.group(x,y,z,0,()=>{
    k.pen=.045;
    const from=k.colors.length;
    k.add(shape,leaf,0,0,-.114,1,1,1);
    const verts=shape.attributes.position;
    const hi=new T.Color("#bafa58"),mid=new T.Color("#77ff79"),low=new T.Color("#37db95");
    for(let i=0;i<verts.count;i++) {
      const v=verts.getY(i),depth=verts.getZ(i);
      tint.copy(low).lerp(mid,T.MathUtils.smoothstep(depth,.029,.336));
      tint.lerp(hi,.57*T.MathUtils.smoothstep(v,-.26,.51));
      tint.toArray(k.colors,from+i*3);
    }
    // Fine crescent veins separate the overlapping blades.
    for(const [a,b,c,e] of [[-.944,-.606,-.597,.136],[-.458,-.362,-.242,.244],[.016,-.159,.143,.247]]) {
      k.stem("#3fc884",[[a*d,b,.269],[d*(a-.033),b*.41,.279],[d*c,e,.254]],.016,.003,4,6);
    }
  },s,-.624);
  shape.dispose();
}

// Pointed portals lean back with the buttresses. A broad green surround
// frames the glowing inner pink arch at the foot of the main staircase.
function portal(k,x,y,z,w,h,main=false) {
  const pitch=main?.47:.263;
  function arch(c,width,high,d) {
    const path=[[1,0],[.938,.352],[.766,.566],[.411,.779],[0,1]];
    for(let j=0;j<4;j++) {
      const [a,b]=path[j],[u,v]=path[j+1];
      const corner=(s,t)=>[x+s*w*width,y+t*h*high,z+d-pitch*t*h*high];
      tile(k,c,corner(-a,b),corner(a,b),corner(u,v),corner(-u,v),true);
    }
  }
  arch(ink,1.121,1.036,0);
  if(main) {
    arch(lime,1,1,.021);
    arch(juniper,.878,.883,.037);
    arch(deep,.818,.804,.061);
  }
  arch(rose,main?.728:.938,main?.743:.94,.085);
  arch(ink,main?.569:.654,main?.618:.794,.117);
  arch("#612477",main?.43:.492,main?.496:.599,.144);
  arch(main?gold:pink,main?.317:.281,main?.38:.432,.168);
}

function battlement(k,x,z,y,r,cap=lime) {
  k.pen=.047;
  k.drum(deep,x,y-.133,z,r*1.026,r*.854,.347,15);
  k.drum(cap,x,y,z,r*1.041,r*1.017,.135,15);
  k.drum("#183462",x,y+.073,z,r*.872,r*.872,.049,15);
  const n=Math.max(6,Math.floor(13*r));
  for(let j=0;j<n;j++) {
    const a=j*TAU/n;
    k.box(cap,x+r*.918*sin(a),y+.133,z+r*.918*cos(a),r*3.5/n,.171,.13,0,a);
  }
}

function turret(k,x,z,h,r,cap=lime) {
  const at=tower(k,[[x,.18,z,r*1.12,r*1.12],[x,h*.54,z,r*.856,r*.856],[x,h,z,r,r]],11);
  for(let j=-1;j<=1;j++) slit(k,at,1.228,j*.877,.102,.614,j===0?gold:mint);
  battlement(k,x,z,h,r,cap);
}

// Width follows the local tangent, so the steps wind continuously around
// corners. The outside edge reads as a single lime line at small scales.
function walk(k,points,width,n,colors,depth) {
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const left=[],right=[];
  for(let i=0;i<=n;i++) {
    const t=i/n,p=path.getPointAt(t),a=path.getTangentAt(t);
    const r=width*.5/Math.hypot(a.x,a.z);
    left.push([p.x-a.z*r,p.y,p.z+a.x*r]);
    right.push([p.x+a.z*r,p.y,p.z-a.x*r]);
    if(!i) continue;
    const l=left[i-1],q=right[i-1],u=left[i],v=right[i];
    const hi=add(l,0,u[1]-l[1],0),lo=add(q,0,u[1]-q[1],0);
    tile(k,colors[i%colors.length],hi,lo,v,u,true);
    tile(k,rose,l,q,lo,hi);
    for(const [a,b] of [[l,u],[q,v]]) {
      tile(k,indigo(i),a,b,add(b,0,-depth,0),add(a,0,-depth,0));
    }
  }
  rail(k,lime,left,.066);
  rail(k,lemon,right,.045);
  function indigo(i) {return i%2?"#196d82":"#274278"}
}

function stonework(k) {
  // Asymmetric terraces, enclosed by courses of vertically cut slate.
  k.pen=.075;
  k.drum(ink,0,.136,0,3.95,4.11,.469,24);
  k.drum("#233369",0,.41,0,3.781,3.985,.26,24);
  const base=tower(k,[[0,.36,.139,3.76,3.436],[.136,1.198,.013,3.27,2.846],
    [-.04,2.26,-.258,2.786,2.306],[.13,3.167,-.53,1.837,1.594]],22);
  for(let j=-9;j<=9;j++) {
    slit(k,base,1.18,j*.243,.101,.588,j%3?gold:mint);
  }
  // A tall fluted spire, leaning right then left under the fern.
  const main=tower(k,[
    [.19,1.842,-.544,1.626,1.413],[.387,3.26,-.622,1.41,1.344],
    [.368,4.472,-.729,1.126,1.118],[.741,5.628,-.931,1.051,.928],
    [.497,6.619,-1.143,.766,.683],[.359,7.462,-1.372,.581,.514],
    [.834,8.463,-1.692,.387,.378]
  ]);
  for(let j=-1;j<2;j++) {
    slit(k,main,2.328,j*1.054+.23,.118,.987);
    slit(k,main,4.615,j*.988+.21,.098,.716);
  }
  spiral(k,main,1.605,5.738,-2.276,.884,.748,.127);
  portal(k,.497,3.602,.921,.431,1.507);
  frond(k,.826,8.328,-1.55,1.036);

  const left=tower(k,[
    [-2.06,.329,.23,1.416,1.394],[-2.227,1.7,.179,1.082,1.124],
    [-2.348,2.869,.039,.885,.83],[-2.143,3.818,-.083,.784,.694],
    [-2.534,4.905,-.26,.532,.491],[-2.361,5.893,-.36,.392,.386]
  ]);
  const right=tower(k,[
    [2.261,.3,.001,1.412,1.24],[2.44,1.764,-.133,1.101,1.128],
    [2.515,2.924,-.221,.87,.832],[2.492,3.83,-.32,.627,.611],
    [2.734,4.97,-.399,.476,.428],[2.474,5.449,-.456,.261,.279]
  ]);
  for(const s of [-1,1]) {
    const side=s===1?right:left;
    slit(k,side,3.365,s*.84,.089,.75);
    slit(k,side,3.981,-s*.23,.091,.63);
    slit(k,side,1.366,.373,.117,.938);
  }
  spiral(k,left,.979,3.188,2.693,.877,.948,.091);
  spiral(k,left,2.836,4.816,1.961,.527,.442,.042,false);
  spiral(k,right,1.275,4.872,-1.854,1.12,.439,.058,false);
  frond(k,-2.211,5.987,-.353,.776);
  frond(k,2.681,5.454,-.311,.623,true);
  battlement(k,2.516,-.221,3.162,.918);
  turret(k,-1.404,.773,3.253,.547);
  turret(k,1.487,.352,3.793,.522);
  turret(k,3.261,1.272,1.923,.556);
  turret(k,-3.322,-.776,2.336,.592);
  turret(k,-.626,-1.807,4.01,.773);
  portal(k,-1.387,1.873,1.887,.396,1.247);
  portal(k,1.533,2.439,1.333,.386,1.184);

  // Stepped promenade and checker-tiled switchbacks up to the high portal.
  walk(k,[[-3.328,.252,1.959],[-2.683,.795,2.669],[-1.898,1.166,2.755],
    [-1.366,1.644,2.358],[-1.387,1.938,1.868]],.536,19,[pink,gold],.641);
  walk(k,[[-.586,1.836,2.657],[-.999,2.615,2.209],[-.883,3.081,1.821],
    [-.424,3.196,1.772],[.564,3.392,1.493],[.517,3.669,1.003]],
    .58,21,["#56ddce","#38659c","#2a968f","#364689"],.689);
  walk(k,[[2.943,1.112,2.114],[2.407,1.862,2.296],[1.96,2.241,2.108],
    [1.53,2.514,1.454]],.598,14,[mint,"#266b86"],.578);

  // Gatehouse and the little steps leading out to the road.
  tower(k,[[.051,.199,2.371,1.211,1.294],[.113,1.54,2.016,1.038,1.024],
    [.046,2.687,1.625,.614,.681],[.034,3.076,1.558,.324,.393]]);
  for(const s of [-1,1]) {
    turret(k,s*1.058,2.837,s===1?1.984:1.631,.427);
    slit(k,base,1.197,s*.596,.122,.727);
  }
  portal(k,.041,.599,3.671,.939,2.527,true);
  for(let i=0;i<6;i++) {
    const z=3.709+.142*i,y=.546-.093*i,w=1.206+.058*i;
    k.pen=.019;
    k.box(rose,.046,y,z,w,.136,.165);
    k.box(i%2?lemon:"#ff9c70",.046,y+.066,z,w,.051,.154);
  }
}

// The first upgrade adds an enceinte: paired bastions, an outer gallery and
// machicolations. Keep its front low to preserve the luminous central gate.
function curtain(k,s) {
  const pts=[[.91,3.45,1.27],[1.52,3.44,1.73],[2.39,3.25,2.15],
    [3.29,2.71,2.13],[3.89,1.8,2.38],[4.036,.68,2.87],[3.79,-.48,3.18]];
  let prev;
  for(let i=0;i<pts.length;i++) {
    const [r,z,h]=pts[i], x=s*r;
    const a=[x,h,z], b=[x,.05,z];
    const q=[x*.845,h,z*.837];
    if(prev) {
      const [c,d,e]=prev;
      tile(k,basalt[i%7],c,a,b,d);
      tile(k,enamel[i%4],c,a,q,e);
      const p=mix(a,c,.48);
      k.box(juniper,...add(p,0,-.38,0),.17,.9,.17);
      k.box(gold,...add(p,.061*s,-.33,.052),.11,.585,.113);
      k.box(mint,...p,.3,.48,.327);
    }
    k.box(mint,...a,.34,.51,.336);
    prev=[a,b,q];
  }
  const edge=pts.map(([r,z,h])=>[s*r,h,z]);
  rail(k,leaf,edge,.092);
  rail(k,mint,edge.map(([x,y,z])=>[x,y-.27,z]),.072);
  turret(k,s*2.49,2.93,2.76,.91,mint);
  turret(k,s*4.012,-.245,4.22,.836,lime);
  turret(k,s*3.78,1.544,3.045,.592,lemon);
  // Forward drums with folded jade pennants.
  const pennant=[s*2.49,2.765,2.93];
  k.stem(lemon,[pennant,add(pennant,0,1.53,0)],.048,.048,5,2);
  k.orb(gold,...add(pennant,0,1.54,0),.127);
  const point=(u,v)=>add(pennant,u*s,.735+v,-v*.377);
  tile(k,mint,point(0,.741),point(1.22,.474),point(.734,.297),point(0,.011),true);
  tile(k,leaf,point(0,.38),point(.73,.304),point(.991,.009),point(0,0),true);
}

function canopy(k,s) {
  // A second order of black-slate towers grows out of the outer drums. The
  // golden tips sweep out like antlers, framing the fern-covered old keep.
  const spire=tower(k,[
    [s*4.015,4.09,-.24,.834,.79],[s*3.974,5.31,-.481,.777,.661],
    [s*4.25,6.73,-.772,.586,.558],[s*4.766,7.69,-.947,.449,.44],
    [s*4.67,8.325,-1.16,.34,.319],[s*4.25,8.815,-1.176,.18,.179]
  ],12);
  for(let i=-1;i<=1;i++) slit(k,spire,1.56,.98*i,.14,.94,mint);
  spiral(k,spire,.465,3.488,-1.976,1.336,.39,.053);
  const crest=[[4.21,5.46,-.11],[5.104,6.38,-.154],[5.596,7.71,-.553],[5.391,8.619,-.656]];
  const points=crest.map(([x,y,z])=>[x*s,y,z]);
  k.stem("#ff9d54",points,.251,.021);
  k.stem(gold,points.map(([x,y,z])=>[x-.071*s,y+.04,z+.081]),.214,.03);
  frond(k,s*4.273,8.88,-1.159,.854,s===1);
  // A new walk fans out from the high hall. Its supporting ribs remain
  // visible through the openings between the old and new towers.
  const bridge=[[1.036,4.74,.428],[2.266,4.16,1.014],[3.42,4.75,.88],[4.035,5.63,.12]];
  const deck=bridge.map(([x,y,z])=>[s*x,y,z]);
  walk(k,deck,.617,18,[leaf,mint,"#6585af",gold],.584);
  rail(k,gold,deck.map(([x,y,z])=>[x,y-.323,z+.296]),.117);
  // Gilded canopy on the front ward. The pennant remains above its dome.
  k.drum(juniper,2.49*s,3.019,2.93,.49,.821,.516,8);
  k.drum(gold,s*2.49,3.406,2.93,.091,.513,.47,8);
  k.ring(gold,s*2.49,2.736,2.93,.954,.092,Math.PI/2);
  // The exposed sections of the gate get a double brass and jade surround.
  const arch=[[1.46,.21,3.748],[1.407,1.93,3.24],[.958,3.01,2.795],[0,4.15,2.51]]
    .map(([x,y,z])=>[x*s,y,z]);
  rail(k,deep,arch,.246);
  rail(k,gold,arch.map(([x,y,z])=>[x,y+.071,z+.097]),.172);
  rail(k,mint,arch.map(([x,y,z])=>[x*.85,y*.907,z+.23]),.083);
}
export function wildwave(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  stonework(core);
  for(const s of [-1,1]) {
    curtain(outer,s);
    canopy(crown,s);
  }
  return growKeep(core.finish(parent),outer.finish(parent),crown.finish(parent));
}
