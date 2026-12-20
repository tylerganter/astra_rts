import {growKeep} from "./fortify.js";
import {Ink} from "./ink.js";
import {line,pane} from "./palace-art.js";
import {Color,Vector3} from "three";

const {sin,cos,PI}=Math,sides=[-1,1];
const soot="#321533",char="#4b2445",basalt="#884052",iron="#9d4d46",copper="#d37a47";
const mineral="#0b656e",teal="#21bea8",tile="#89ffe5",ochre="#ee903e";
const brass="#ffbe53",gold="#ffe378",sun="#fff8b3";

// Inner/outer edge, elevation, depth centre and radius of each rock bed.
// An undercut mesa, with the softer beds washed out below the hard cap.
// The smaller east shoulder joins it below the deep vertical fissure.
const west=[
  [-1.17,2.56,.84,-.17,2.11],[-1.17,1.48,2.69,-.34,1.44],
  [-.74,1.21,4.53,-.32,1.44],[-.94,2.13,4.97,-.54,1.71],
  [-1.07,4.49,5.64,-.79,1.93],[-1.17,4.49,5.91,-.86,1.88],
  [-1.09,4.87,6.12,-.93,2.04],[-.92,4.64,7.32,-.98,1.78],
  [-.77,4.21,7.74,-1.18,1.56],[-.63,3.87,7.87,-1.28,1.48],
  [-.17,3.64,8.13,-1.37,1.21]
];
const east=[
  [.45,2.41,.96,-.51,1.98],[.49,1.64,2.57,-.59,1.44],
  [.37,1.32,4.19,-.77,1.42],[.67,1.96,4.46,-.78,1.55],
  [.84,2.94,5.28,-.82,1.82],[.77,3.09,5.69,-.75,1.81],
  [.66,3.72,6.11,-.72,1.86],[.83,3.34,6.62,-.88,1.64],
  [.71,2.45,7.11,-1.12,1.29]
];
const ribs=[[0,.01],[.036,.63],[.129,.78],[.214,.93],[.278,.84],[.329,1.03],
  [.726,.83],[.846,.812],[.989,.48],[1,.07],[.97,-.47],[.73,-.81],[.19,-.89],[.024,-.75]];
const sandstone=["#673144","#b9513e","#eb8556","#af4939","#7b3541","#ea7443",
  "#feac61","#dc643e","#9e3b3b","#834142","#91413f","#b35442","#dd7745","#7d3539"]
  .map(c=>new Color(c));

// Displace shared edge midpoints identically on adjacent facets, so even
// the broken overhang has no holes. Tipped strata wrap the whole outcrop.
function midpoint(a,b) {
  const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5;
  const radius=Math.min(.157,.19*Math.hypot(a[0]-x,a[1]-y,a[2]-z));
  const seed=x*11.81+y*8.039+z*31.946;
  return [x+radius*cos(seed),y+radius*sin(seed*1.74),z+radius*cos(seed*1.83)];
}
const u=new Vector3(),v=new Vector3(),point=new Vector3();
const sand=new Color("#ffc877"),shade=new Color("#6d2545"),paint=new Color();
function facet(k,a,b,c,color,depth) {
  if(depth) {
    const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);
    facet(k,a,ab,ca,color,depth-1);
    facet(k,b,bc,ab,color,depth-1);
    facet(k,c,ca,bc,color,depth-1);
    facet(k,ab,bc,ca,color,depth-1);
    return;
  }
  const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
  const band=y+.21*x+.17*cos(1.8*x+.36*z);
  const grain=sin(7.39*x+19.123*y+9.214*z);
  const exposed=Math.min(1,Math.max(0,(y-5.41)*1.68));
  const pale=.33*(.5+.5*cos(band*7))**5+.2*(y>7.8);
  paint.copy(color).lerp(sand,pale*exposed).lerp(shade,.68*(1-exposed)).multiplyScalar(1+.169*grain);
  // The crag is in local coordinates. Emit just one triangle per side.
  const i=k.weights.length;
  point.fromArray(a);
  u.fromArray(b).sub(point).cross(v.fromArray(c).sub(point)).normalize();
  if(u.y*.73+u.z*.68<0) u.negate();
  for(const p of [a,b,c]) {
    k.positions.push(...p);
    k.normals.push(u.x,u.y,u.z);
    k.weights.push(0);
    k.colors.push(paint.r,paint.g,paint.b);
  }
  k.indices.push(i,i+1,i+2,i,i+2,i+1);
}

function crag(k,beds,s) {
  const n=ribs.length,depth=s<0?2:1;
  const strata=beds.map(([inner,outer,y,z,r],j)=>ribs.map(([t,u],i)=>{
    const x=s*(inner+(outer-inner)*t);
    const slip=.145*sin(i*2.945+j*.58)+.116*cos(j*1.13+t);
    const split=j>=7?.478*sin(i*.722-1.341*s+2.19):.217*sin(i*.624+.92*j+s);
    const lean=s<0?Math.max(0,Math.min(1,(j-5)/4)):0;
    const lift=lean*(2.504*t-.398);
    return [x+slip,y+lift+split+.211*(.48-t),z-.871*lean*t+r*u*(s===1?.91:1)+.107*sin(j*.83+i*.65)];
  }));
  for(let j=1;j<strata.length;j++) {
    const lo=strata[j-1],hi=strata[j];
    for(let i=0;i<n;i++) {
      const m=(i+1)%n,color=j===6?shade:sandstone[i];
      facet(k,lo[i],lo[m],hi[m],color,depth);
      facet(k,lo[i],hi[m],hi[i],color,depth);
    }
  }
  const lip=strata[strata.length-1];
  const center=s<0?[-2.39,9.243,-1.831]:[1.71,7.11,-1.36];
  const crest=lip.map(([x,y,z],i)=>[(x*2+center[0])/3,y+.077+.196*cos(i*1.321),.67*z+center[2]*.33]);
  for(let i=0;i<n;i++) {
    const m=(i+1)%n;
    facet(k,lip[i],lip[m],crest[m],sandstone[i],depth);
    facet(k,lip[i],crest[m],crest[i],sandstone[m],depth);
    facet(k,crest[i],crest[m],center,sandstone[(i+2)%n],depth);
  }
  // Several wind-eroded shelves lead up to the spur of the cap.
  if(s<0) {
    for(const [x,y,z,w,h] of [[-3.37,9.954,-1.84,.607,.344],[-2.951,9.956,-1.85,.53,.488],
      [-3.85,9.633,-1.556,.56,.24],[-4.26,8.869,-.989,.728,.241],[-4.64,7.196,-.548,.61,.233],
      [-2.66,9.177,-.585,.594,.167],[-2.032,8.68,-.531,.482,.139]]) {
      k.group(x,y,z,x,()=>{
        k.drum(copper,0,0,0,w*.75,w,h*1.57,5,0,.13);
        k.drum("#f8ac64",0,h*.694,0,w*.63,w*.84,h*.471,5,0,.13);
      },1,.119,-.153);
    }
  }
  // The two rock faces share a vein of turquoise.
  const vein=strata.slice(2).map(row=>row[3]);
  vein.push(crest[3],center);
  line(k,soot,vein,.117,.057,18);
  line(k,teal,vein.map(([x,y,z])=>[x,y+.051,z+.058]),.093,.021,18);
  for(const i of [0,4,9]) line(k,soot,strata.map(row=>row[i]),.063,.042,15);
}

function stairs(k,y,z,w,step,n) {
  for(let j=0;j<n;j++) {
    const x=.26*sin(j*.582);
    const width=w+.073*j;
    k.box(soot,x,y-.11,z,width,.198,.306,0,.071*cos(j*.51));
    k.box(j%2?brass:gold,x,y+.002,z,width,.036,.296,0,.071*cos(j*.51));
    for(const s of sides) k.box(mineral,x+s*width*.5,y,z,.156,.278,.33);
    z+=.23;
    y-=step;
  }
}

function gate(k) {
  const bands=[[1.181,3.031,soot],[1.057,2.878,teal],[.927,2.656,gold],[.804,2.408,char],
    [.676,2.101,mineral],[.549,1.978,ochre],[.411,1.674,gold],[.302,1.465,sun]];
  const path=[[1,0],[.778,.531],[.873,.713],[0,1]];
  for(const [i,[r,h,c]] of bands.entries()) {
    const p=(j,s)=>[s*r*path[j][0],.852+h*path[j][1],3.55+.036*i-.37*h*path[j][1]];
    for(let j=1;j<path.length;j++) pane(k,p(j-1,-1),p(j-1,1),p(j,1),p(j,-1),c,c,true);
  }
  for(const s of sides) {
    const rim=[[1.329,.6,3.224],[.944,2.253,2.718],[1.097,2.912,2.448],[.02,3.864,2.249]];
    for(let j=1;j<rim.length;j++) {
      const [x,y,z]=rim[j],[u,v,q]=rim[j-1];
      k.box(iron,s*(x+u)/2,(y+v)/2,(z+q)*.5,.501,Math.hypot(x-u,y-v)+.172,.822,-.375,0,-s*Math.atan2(x-u,y-v));
    }
    line(k,ochre,[[s*1.327,.714,3.731],[s*1.093,2.391,3.197],[s*1.202,3.094,2.824],[0,4.026,2.501]],.078,.051,8);
    line(k,brass,[[s*1.112,.734,3.797],[s*.935,2.437,3.246],[s*.992,2.919,3.015],[0,3.833,2.866]],.046,.046,9);
    const bolt=[[.014,4.043,2.848],[.542,3.884,2.949],[1.213,3.412,3.135],[1.645,3.536,2.792],[1.761,3.86,2.583]]
      .map(([x,y,z])=>[s*x,y,z]);
    line(k,soot,bolt,.308,.045,12);
    line(k,teal,bolt.map(([x,y,z])=>[x,y+.106,z+.108]),.266,.012,12);
    line(k,gold,bolt.map(([x,y,z])=>[x,y+.174,z+.248]),.109,.017,12);
    k.box(brass,s*1.226,1.252,3.793,.174,1.039,.244,-.374,0,s*.142);
  }
  for(const [j,c] of [soot,brass,teal,gold].entries()) {
    const r=.516-.122*j;
    k.box(c,0,4.042+.022*j,3.03+.081*j,r,r,.163,-.774,0,PI/4);
  }
  stairs(k,.864,3.802,1.388,.153,6);
}

// Brass and black iron tie the split cliffs together. The gallery
// crosses the chasm while the lightwell remains clear below.
function gallery(k) {
  const rails=[[-2.037,3.682,1.134],[-1.34,3.644,1.606],[-.44,3.797,1.577],
    [.48,4.116,1.487],[1.343,4.438,1.158],[2.424,4.395,.832],[2.873,4.431,-.098]];
  for(let j=1;j<rails.length;j++) {
    const p=rails[j-1],q=rails[j];
    const shift=([x,y,z],h,d)=>[x,y+h,z-d];
    pane(k,p,q,shift(q,0,.735),shift(p,0,.735),iron,copper);
    pane(k,p,q,shift(q,-.232,0),shift(p,-.232,0),teal,char);
  }
  for(const [i,[x,y,z]] of rails.entries()) {
    k.box(char,x,y-.021,z,.132,.894,.132);
    k.orb(brass,x,y+.451,z,.085,.085,.085,0,0,0,6);
    k.drum(i%2?teal:gold,x,y-.582,z,.136,.001,.385,4);
  }
  for(const [height,c,r] of [[.393,brass,.053],[0,soot,.09],[-.237,teal,.069]]) {
    line(k,c,rails.map(([x,y,z])=>[x,y+height,z]),r,r,14);
  }
}

// The masonry hangs from the cliff. The two outlying bastions carry the
// catapults and a band of vents follows the curve of the retaining wall.
function balcony(k,s) {
  const x=2.27*s,y=s<0?2.069:2.879,z=s<0?.22:-.332;
  k.drum(soot,x,y-.45,z,1.21,.54,1.164,8,0,PI/8);
  k.drum(iron,x,y-.08,z,1.172,1.236,.437,8,0,PI/8);
  k.drum(brass,x,y+.07,z,1.26,1.28,.089,8,0,PI/8);
  k.drum(char,x,y+.18,z,1.22,1.233,.122,8,0,PI/8);
  for(let i=-1;i<=4;i++) {
    const a=i*PI/4,dx=s*sin(a),dz=cos(a);
    k.box(soot,x+dx*1.114,y+.356,z+dz*1.114,.541,.61,.241,0,a*s);
    k.box(teal,x+dx*1.114,y+.646,z+dz*1.114,.556,.128,.29,0,a*s);
  }
}

function bastion(k,s) {
  for(let j=0;j<10;j++) {
    if(j===2) continue;
    const a=s*(.504+j*.278),x=sin(a)*4.349,z=cos(a)*4.349;
    const h=1.284+.114*Math.max(0,j-3)+.135*(j%2);
    k.group(x,0,z,a,()=>{
      k.box(soot,0,h*.5,0,1.362,h,.928);
      k.box(iron,0,h*.5,.493,1.242,h*.893,.261);
      k.box(char,0,h*.55,.644,.396,h*.477,.118);
      k.box(tile,0,h*.553,.687,.172,h*.366,.117);
      k.box(brass,0,h*.482,.736,.108,h*.211,.055);
      k.box(soot,0,h-.089,0,1.374,.384,1.424);
      k.box(teal,0,h+.053,0,1.359,.173,1.416);
      k.box(char,0,h+.192,.19,1.21,.148,.999);
      k.box(soot,0,h+.361,.363,.773,.451,.603);
      k.box(brass,0,h+.579,.363,.804,.1,.619);
      if(j>3&&j<8) k.box(teal,0,h+.661,.35,.373,.137,.373,0,PI/4);
    });
  }
  const x=s*3.65,z=2.25;
  k.drum(soot,x,1.091,z,1.159,1.529,2.182,8,0,PI/8);
  k.drum(iron,x,.217,z,1.524,1.611,.412,8,0,PI/8);
  k.drum(mineral,x,.459,z,1.49,1.526,.128,8,0,PI/8);
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    k.group(x,0,z,a,()=>{
      k.box(iron,0,1.24,1.213,.861,1.54,.346,-.168);
      k.box(soot,0,1.24,1.399,.382,.898,.121,-.168,0,PI/8);
      k.box(teal,0,1.24,1.452,.153,.603,.071,-.168,0,PI/8);
    });
  }
  k.drum(soot,x,2.072,z,1.518,1.344,.42,8,0,PI/8);
  k.drum(brass,x,2.256,z,1.541,1.51,.082,8,0,PI/8);
  k.drum(teal,x,2.347,z,1.513,1.504,.118,8,0,PI/8);
  k.drum(basalt,x,2.447,z,1.471,1.47,.106,8,0,PI/8);
}

// The watchtower rises through the split in the rock.
function lantern(k) {
  k.drum(soot,0,5.69,-.53,.787,1.329,7.49,8,0,PI/8);
  for(let i=0;i<8;i++) k.group(0,0,-.53,i*PI/4,()=>{
    k.box(iron,0,7.018,.819,.603,4.247,.156,-.045);
    k.box(teal,0,7.041,.91,.221,3.853,.078,-.045);
    k.box(tile,0,7.132,.972,.107,3.227,.05,-.045);
  });
  for(const y of [5.42,6.73,8.211]) {
    k.drum(char,0,y,-.53,1.099,.991,.323,8,0,PI/8);
    k.drum(copper,0,y+.166,-.53,1.132,1.101,.113,8,0,PI/8);
    k.drum(brass,0,y+.241,-.53,1.129,1.142,.054,8,0,PI/8);
  }
  k.drum(soot,0,9.149,-.53,1.374,.824,.47,8,0,PI/8);
  k.drum(teal,0,9.419,-.53,1.466,1.391,.204,8,0,PI/8);
  k.drum(gold,0,9.531,-.53,1.466,1.472,.098,8,0,PI/8);
  k.drum(soot,0,9.618,-.53,1.462,1.414,.146,8,0,PI/8);
  k.drum(mineral,0,9.71,-.53,1.124,1.178,.13,8,0,PI/8);
  for(const s of sides) {
    const fork=[[.396,8.489,-.44],[1.194,8.958,-.21],[1.695,9.688,-.123],[1.731,10.676,-.44],[1.343,11.295,-.563]].map(([x,y,z])=>[s*x,y,z]);
    line(k,soot,fork,.356,.015,11,6);
    line(k,teal,fork.map(([x,y,z])=>[x,y+.03,z+.135]),.317,.015,11,6);
    line(k,brass,fork.map(([x,y,z])=>[x,y+.178,z+.218]),.174,.012,11,6);
  }
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    k.box(soot,1.305*sin(a),9.826,1.305*cos(a)-.53,.553,.641,.322,0,a);
    k.box(copper,1.305*sin(a),10.17,1.305*cos(a)-.53,.565,.095,.33,0,a);
  }
}

// A circular polished bronze mirror mounted between two crescent vanes.
// The whole assembly inclines towards the sky, clear of the skyline.
function mirror(k) {
  k.group(0,0,0,0,()=>{
    for(const [i,c] of [soot,brass,teal,gold].entries()) {
      k.ring(c,0,0,.044*i,1.064-.124*i,.106,0,0,0,24);
    }
    k.orb(ochre,0,0,.126,.788,.788,.156,0,0,0,24);
    for(let i=0;i<12;i++) {
      const a=i*PI/6;
      const pt=(d,r,z)=>[r*sin(a+d),r*cos(a+d),z];
      const tip=pt(.053,1.24+.217*(i%2),0);
      pane(k,pt(-.153,.962,.04),pt(.153,.962,.04),tip,tip,ochre,gold,true);
      const peak=pt(.034,.707,.292);
      pane(k,pt(-.242,.277,.3),pt(.242,.277,.3),peak,peak,gold,sun,true);
    }
    k.orb(sun,0,0,.263,.447,.447,.143,0,0,0,16);
  },1,-.7);
}

export function kiln(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  core.drum(soot,0,.246,0,3.843,4.094,.622,12,0,PI/12);
  core.drum(ochre,0,.535,0,3.83,3.992,.112,12,0,PI/12);
  core.drum(char,0,.731,0,3.632,3.818,.374,12,0,PI/12);
  core.drum(iron,0,1.22,.098,2.683,3.593,.94,10);
  core.drum(mineral,0,1.733,.098,2.535,2.684,.117,10);
  core.drum(soot,0,2.231,.13,1.889,2.554,.937,10);
  crag(core,west,-1);
  crag(core,east,1);
  for(let j=0;j<4;j++) {
    const x=-2.86+j*.394,y=6.82+.057*j,z=.928+.071*j;
    core.box(soot,x,y,z,.336,.731,.533,-.26,-.08);
    core.box(teal,x,y,z+.255,.165,.486,.126,-.26,-.08);
    core.box(tile,x,y,z+.307,.116,.274,.056,-.26,-.08);
  }
  line(core,char,[[-3.14,6.452,.817],[-2.29,6.539,1.334],[-1.24,6.623,1.491]],.113,.094,8);
  gallery(core);
  for(let j=0;j<11;j++) {
    const a=(j+1)*PI/6;
    core.group(3.019*sin(a),0,3.019*cos(a),a,()=>{
      core.box(soot,0,1.182,0,1.291,.719,.622,-.441);
      core.box(teal,0,1.566,-.103,1.352,.102,.685,-.441);
      core.box(brass,0,1.172,.416,.192,.324,.121,-.441,0,PI/4);
    });
  }
  for(const s of sides) balcony(core,s);
  core.group(0,.076,.32,0,()=>gate(core),.91);
  outer.drum(soot,0,.15,0,5.036,5.184,.374,12);
  outer.drum(teal,0,.307,0,4.899,4.992,.074,12);
  for(const s of sides) bastion(outer,s);
  stairs(outer,.828,3.371,1.126,.093,9);
  crown.group(.616,0,-.027,0,()=>lantern(crown));
  const top=crown.finish(parent),grow=growKeep(core.finish(parent),outer.finish(parent),top);
  const disk=new Ink();
  mirror(disk);
  const wheel=disk.finish(top);
  wheel.position.set(.616,10.923,-.528);
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  return (t,level,portrait,work=0)=>{
    grow(t,level,portrait,work);
    wheel.rotation.y=quiet.matches?0:.146*sin(t*.861);
  };
}
