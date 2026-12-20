import {Ink} from "./ink.js";
import {TAU} from "./geometry.js";
import {assemble,line,pane} from "./palace-art.js";

const {sin,cos,PI}=Math, sides=[-1,1];
const midnight="#181149",navy="#182567",blue="#2252bc",lagoon="#00abc5";
const sea="#2df4df",foam="#b9fff5",ivory="#fffdeb",gold="#ffcd5b",lemon="#fffb99";
const conch="#ff7292",rose="#dc3476",lilac="#9958d6";
const coral="#ff595e";

function pearl(k,x,y,z,r) {
  if(r*k.scale<.24) { k.orb(foam,x,y,z,r,r,r,0,0,0,6);return; }
  k.orb(lilac,x,y,z,r,r,r,0,0,0,8);
  k.orb(foam,x,y+.188*r,z+.137*r,r*.91,r*.895,r*.878,0,0,0,9);
  k.orb(ivory,x-.284*r,y+.72*r,z+.597*r,r*.30,r*.30,r*.30,0,0,0,6);
}

// The ribs follow one continuous scalloped surface from the low edge of
// the bell up through the neck. Hanging pearls mark the tips of the lobes.
function canopy(k,x,y,z,r,n,reverse=false) {
  k.group(x,y,z,0,()=>{
    const rings=[
      [1,.059,.252,0],[.928,.278,.124,.047],[.756,.596,.041,.137],
      [.44,.866,0,.248],[.235,1.125,0,.363],[.01,1.386,0,.56]
    ];
    // The central shell has an open socket for the retractable beacon.
    if(n===10) rings.splice(3,3,[.558,.79,0,.24],[.425,.859,0,.29]);
    const blues=[midnight,blue,lagoon,sea,sea,foam];
    const whites=[lilac,reverse?"#ec9ed4":"#3eade6",reverse?ivory:sea,foam,ivory,lemon];
    const point=(i,j)=>{
      const [rad,h,wave,turn]=rings[j],a=TAU*i/(n*4)+turn*2.06;
      const crease=Math.sin(i*PI/4)**2;
      const d=rad*(.89+.111*crease);
      return [sin(a)*d+(n===10?0:.162*h*h),h-crease*wave,cos(a)*d-(n===10?0:.103*h)];
    };
    const rim=[];
    for(let i=0;i<4*n;i++) {
      const bright=(i%4===1 || i%4===2),pal=bright!==reverse?blues:whites;
      for(let j=0;j<rings.length-1;j++) {
        pane(k,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),pal[j],pal[j+1]);
      }
      rim.push(point(i,0));
      if(i%4===2) {
        const [a,h,b]=point(i,0);
        k.drum(gold,a,h-.021,b,.068,.025,.138,4);
      }
    }
    k.drum(navy,0,.025,0,.979,.805,.22,n*2);
    if(n===10) {
      for(let i=-2;i<=2;i++) {
        const arc=[[.115,0],[.053,.36],[-.038,.56],[-.106,.747],[.02,.927]];
        const points=arc.map(([u,v])=>{
          const a=i*TAU/n+.24+u;
          return [sin(a)*(.934+.065*sin(v*6)),-v*(i?.808:1.041),cos(a)*.927];
        });
        line(k,i%2?gold:ivory,points,.041,.023,9);
        pearl(k,...points.at(-1),.083);
      }
    }
    const dark=rim.map(([x,y,z])=>[x*1.035,y-.083,z*1.035]);
    const trim=rim.map(([x,y,z])=>[x*1.04,y+.008,z*1.04]);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      pane(k,dark[i],dark[j],trim[j],trim[i],gold);
      pane(k,rim[i],rim[j],trim[j],trim[i],midnight);
    }
    if(n===10) {
      k.drum(midnight,0,.844,0,.421,.447,.065,20);
      k.ring(gold,0,.855,0,.445,.047,PI/2);
      k.ring(foam,0,.883,0,.373,.027,PI/2);
      return;
    }
    k.drum(gold,.275,1.271,-.115,.161,.188,.101,10);
    k.drum(navy,.303,1.367,-.131,.104,.125,.138,8);
    pearl(k,.328,1.544,-.141,.152);
  },r);
}

function tower(k,x,z,h,r,n=7,pale=false) {
  k.pen=.055;
  k.drum(navy,x,h*.25,z,r*.86,r*1.066,h*.5,13);
  k.drum(blue,x,h*.68,z,r*.732,r*.883,h*.45,13);
  for(let i=-3;i<=3;i++) {
    const a=i*.587;
    k.group(x,0,z,a,()=>{
      const slit=(w,span,depth,c)=>{
        const p=(u,v)=>[u*w*r,h*(.756+v*span),(depth-v*.038)*r];
        pane(k,p(0,1),p(-1,.1),p(0,-1),p(1,.1),c,c,true);
      };
      slit(.18,.15,.832,midnight);
      slit(.109,.108,.858,i%2?lemon:foam);
      line(k,lagoon,[[.307*r,h*.241,.96*r],[.184*r,.66*h,.78*r],[.232*r,.916*h,.806*r]],r*.09,.04,3,4);
    });
  }
  k.drum(midnight,x,h*.927,z,r*.94,r*.73,h*.122,14);
  k.drum(foam,x,h*.897,z,r*.889,r*.818,.086,14);
  k.drum(gold,x,h*.978,z,r*1.07,r*.931,.115,14);
  canopy(k,x,h+.14,z,r*1.26,n,pale);
}

// Coral reaches out like candelabra. The gold cups sit just below the pearls.
function branch(k,x,y,z,size,s) {
  const stems=[
    [[0,0,0],[.13,.63,.07],[-.08,1.34,0],[.19,1.97,-.09],[.052,2.49,-.23]],
    [[.05,.79,.04],[.692,1.15,.15],[.68,1.67,.16],[.987,2.116,.044]],
    [[-.04,1.434,.056],[-.541,1.866,.08],[-.536,2.3,.06]],
    [[.672,1.413,.066],[1.196,1.54,.04],[1.475,1.944,-.123]]
  ];
  k.group(x,y,z,0,()=>{
    for(const [i,path] of stems.entries()){
      const pts=path.map(([x,y,z])=>[s*x,y,z]);
      const r=i?.104:.172;
      line(k,rose,pts,r,.076,7);
      line(k,coral,pts.map(([x,y,z])=>[x,y+.032,z+.059]),r*.86,.052,7);
      const [a,b,c]=pts.at(-1);
      k.drum(gold,a,b,c,.143,.072,.14,7);
      pearl(k,a,b+.17,c,i?.122:.16);
    }
  },size);
}

function path(k,rows,colors) {
  for(let i=1;i<rows.length;i++) {
    const sample=([x,y,z,r],j)=>[x+r*(2*j/colors.length-1),y,z];
    for(let j=0;j<colors.length;j++) {
      pane(k,sample(rows[i-1],j),sample(rows[i-1],j+1),sample(rows[i],j+1),sample(rows[i],j),
        colors[j],colors[j],true);
    }
  }
  for(const s of sides) line(k,ivory,rows.map(([x,y,z,r])=>[x+s*r,y,z]),.059,.092,16);
}

// A horseshoe-shaped opening cut into the sea wall. Each band shares the
// arch's slant toward the central tower, leaving the cascade unobstructed.
function gate(k) {
  k.group(0,.494,3.54,0,()=>{
    const arch=[[1,0],[.94,.24],[1.055,.461],[.911,.678],[.55,.849],[.266,.903],[0,1]];
    const layers=[[1.371,3.242,midnight],[1.224,3.127,conch],[1.092,2.861,gold],
      [.971,2.722,navy],[.768,2.409,foam],[.693,2.284,blue],[.518,1.928,lagoon]];
    for(const [i,[w,h,c]] of layers.entries()) {
      const p=(j,s)=>[s*w*arch[j][0],h*arch[j][1],i*.046-.334*h*arch[j][1]];
      for(let j=0;j<arch.length-1;j++) pane(k,p(j,-1),p(j,1),p(j+1,1),p(j+1,-1),c,c,true);
    }
    for(const s of sides) {
      line(k,navy,arch.map(([x,y])=>[x*1.227*s,y*3.143,-.19-1.035*y]),.297,.16,11);
      line(k,gold,arch.map(([x,y])=>[x*1.213*s,y*3.13,.048-1.04*y]),.083,.055,11);
    }
    pearl(k,0,3.264,-.88,.279);
  });
  path(k,[[0,2.11,3.322,.202],[0,1.722,3.512,.328],[0,.86,3.721,.449],
    [0,.579,3.89,.481],[.096,.396,4.181,.553],[.294,.192,4.443,.71],[.443,.06,4.721,.876]],
    [lagoon,sea,foam,sea,blue,sea,lagoon]);
}

function wall(k,s,r,h0,h1) {
  const edge=[],top=[];
  for(let j=0;j<=10;j++) {
    const a=s*(.349+(1.632*j)/10),x=sin(a),z=cos(a),y=h0+(h1-h0)*(1-cos(PI*j/10))*.5+.228*(j%2);
    const p=[x*r,y,z*r],q=[x*(r+.13),.06,z*(r+.13)];
    edge.push(p);top.push([x*(r-.534),y,z*(r-.534)]);
    if(j) {
      pane(k,edge[j-1],p,q,[edge[j-1][0]*1.03,.06,edge[j-1][2]*1.03],j%2?blue:lagoon,navy);
      pane(k,edge[j-1],p,top[j],top[j-1],lagoon);
    }
    if(j%2) {
      pearl(k,p[0],y+.182,p[2],.136);
      k.orb(foam,p[0]*1.013,y-.518,p[2]*1.013,.09,.28,.09,0,a,0,7);
    }
  }
  line(k,navy,edge,.174,.12,20);
  line(k,sea,edge.map(([x,y,z])=>[x*1.022,y+.072,z*1.022]),.093,.076,20);
}

// The breakwaters flare out at the lip to carry the two throwing arms.
function breakwater(k,s) {
  const x=s*3.65,z=2.25;
  k.group(x,0,z,0,()=>{
    k.drum(midnight,0,.32,0,.985,1.12,.64,12);
    k.drum(gold,0,.653,0,1.012,1.018,.129,12);
    k.drum(navy,0,1.271,0,.819,1,1.161,12);
    k.drum(blue,0,1.966,0,1.092,.858,.63,12);
    k.drum(foam,0,2.252,0,1.197,1.033,.196,12);
    k.drum(navy,0,2.407,0,1.149,1.194,.185,12);
    k.drum(gold,0,2.455,0,1.167,1.173,.057,12);
    for(let i=0;i<10;i++) {
      const a=TAU*i/10;
      k.group(0,0,0,a,()=>{
        k.orb(lagoon,0,1.514,.918,.264,.652,.098,-.073,0,0,6);
        k.orb(lemon,0,1.422,.985,.087,.343,.08,0,0,0,6);
        k.box(sea,0,2.487,1.081,.322,.255,.175);
      });
    }
  });
}

// A tapered column like the spiral inside a conch. Its two helical
// ridges join the balcony overhang, which cradles the navigation pearl.
function lighthouse(k) {
  k.drum(navy,0,6.381,0,.491,.647,4.792,20);
  k.drum(midnight,0,8.807,0,.746,.47,.48,16);
  for(let i=0;i<14;i++) {
    const a=i*TAU/14;
    const t=(i/14+.017)/1.19;
    k.group(0,0,0,a,()=>{
      for(const offset of [0,1/2.38,2/2.38]) {
        const u=t+offset;
        if(u>.90) continue;
        k.orb(i%2?lagoon:lemon,0,4.364+u*4.461,.632-u*.125,.063,.379,.082,-.032,0,0,6);
      }
    });
  }
  for(const s of sides) {
    const pts=[];
    for(let j=0;j<=40;j++) {
      const t=j/40,a=t*TAU*1.19+1.476,r=.509+.173*(1-t)+.246*t**7;
      const at=(offset,dr)=>[s*sin(a)*(r+dr),4.364+t*4.461+offset,s*cos(a)*(r+dr)];
      const row=[at(-.403,.046),at(-.124,.213),at(.12,.196),at(.445,-.016)];
      if(j) {
        const prev=pts[j-1];
        pane(k,prev[0],row[0],row[1],prev[1],blue,lagoon);
        pane(k,prev[1],row[1],row[2],prev[2],sea,foam);
        pane(k,prev[2],row[2],row[3],prev[3],foam,ivory);
      }
      pts.push(row);
    }
    line(k,midnight,pts.map(p=>p[0]),.06,.087,40);
    line(k,gold,pts.map(p=>p[1]),.079,.072,40);
  }
  k.drum(lilac,0,9.125,0,1.181,.72,.451,16);
  k.drum(gold,0,9.36,0,1.292,1.101,.141,16);
  k.drum(midnight,0,9.548,0,1.28,1.32,.247,16);
  k.drum(foam,0,9.708,0,1.221,1.308,.091,16);
  k.drum(blue,0,9.782,0,.793,1.199,.177,16);
  k.drum(gold,0,9.976,0,.68,.765,.18,16);
  for(let i=0;i<10;i++) {
    const a=i*TAU/10;
    k.group(0,0,0,a,()=>{
      k.orb(sea,0,9.317,1.112,.199,.223,.169,-.532,0,0,7);
      k.orb(gold,0,9.54,1.29,.075,.075,.08,0,0,0,6);
    });
  }
  // A scallop fan reflects the light behind the pearl.
  for(let i=-4;i<=4;i++) {
    const a=i*.278,r=.54+.149*(4-Math.abs(i));
    k.group(0,10.013,-.522,0,()=>{
      k.orb(lilac,0,.816,0,.343,r,.187,0,0,0,10);
      k.orb(i%2?foam:conch,0,.849,.114,.298,r,.178,0,0,0,10);
      k.orb(i%2?lemon:ivory,0,.957,.255,.081,r*.79,.079,0,0,0,7);
    },1,-.261,a);
  }
  for(const s of sides) {
    const scroll=[[.463,8.655,.02],[1.355,9.097,.108],[1.636,9.739,.037],
      [1.511,10.343,-.049],[1.519,10.647,-.154],[1.859,11.069,-.08],
      [2.221,10.913,.028],[2.12,10.621,.048]].map(([x,y,z])=>[s*x,y,z]);
    line(k,rose,scroll,.297,.121,23,7);
    line(k,coral,scroll.map(([x,y,z])=>[x+.074*s,y+.084,z+.102]),.234,.084,23,7);
    line(k,gold,scroll.map(([x,y,z])=>[x+.085*s,y+.12,z+.238]),.078,.041,23);
    pearl(k,...scroll.at(-1),.168);
    line(k,gold,[[1.521*s,9.552,.037],[1.538*s,8.871,.016],[1.316*s,8.346,-.122]],.047,.057,6);
    pearl(k,1.316*s,8.273,-.122,.183);
  }
}

const lampZ=-.973, restingHeight=5.334, raisedHeight=11.09;
export function pearlspire(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  core.drum(midnight,0,.195,0,3.982,4.131,.473,26);
  core.drum(lagoon,0,.493,0,3.83,3.936,.22,26);
  core.drum(blue,0,.686,0,3.694,3.829,.222,24);
  core.drum(navy,0,1.468,-.069,2.416,3.396,2.11,16);
  tower(core,0,-1.105,3.234,1.778,10);
  for(const s of sides) {
    wall(core,s,3.721,1.25,2.65);
    tower(core,s*2.593,s<0?-.266:.095,s<0?2.733:3.017,s<0?.906:1.01,7,true);
    tower(core,s*1.945,2.14,s<0?2.386:1.981,.603,6);
    branch(core,s*2.576,1.944,-1.697,.942,s);
    // A pearl walk hangs from the canopy, then crosses the water wall.
    const cord=[[.164,3.745,.644],[.957,3.28,1.012],[1.931,2.728,1.414],
      [2.922,2.488,1.149],[3.351,2.926,.76]].map(([x,y,z])=>[s*x,y+(s>0?.247:0),z]);
    line(core,midnight,cord,.177,.14,16);
    line(core,conch,cord.map(([x,y,z])=>[x,y+.05,z+.132]),.125,.096,16);
    line(core,gold,cord.map(([x,y,z])=>[x,y+.172,z+.114]),.056,.04,16);
    for(const [x,y,z] of cord.slice(1,4)) {
      line(core,lagoon,[[x,y,z],[x,y-.475,z+.211]],.062,.045,2);
      pearl(core,x,y-.558,z+.241,.132);
    }
    const arc=[[.142,3.012,1.912],[.725,2.585,2.407],[1.418,2.053,2.559],[2.291,1.611,2.413]];
    line(core,lagoon,arc.map(([x,y,z])=>[s*x,y,z]),.444,.23,11);
    line(core,foam,arc.map(([x,y,z])=>[s*x,y+.232,z+.31]),.068,.052,11);
  }
  gate(core);
  core.drum(navy,.05,2.871,1.224,.654,1.235,1.431,13);
  canopy(core,.019,3.647,1.209,.914,6,true);
  outer.drum(midnight,0,.063,0,4.739,4.926,.278,28);
  outer.drum(lagoon,0,.236,0,4.751,4.839,.094,28);
  for(const s of sides) {
    wall(outer,s,4.606,1.422,2.868);
    tower(outer,s*3.951,-.535,s<0?3.391:3.166,.937);
    breakwater(outer,s);
    branch(outer,s*3.699,2.586,-1.967,.856,s);
    const lip=[[2.816,1.971,3.131],[2.173,1.714,3.841],[1.404,1.291,4.198],
      [.964,.77,4.541],[1.366,.648,4.734],[1.492,1.058,4.71]].map(([x,y,z])=>[s*x,y,z]);
    line(outer,navy,lip,.306,.116,17);
    line(outer,sea,lip.map(([x,y,z])=>[x,y+.068,z+.125]),.174,.085,17);
    line(outer,gold,lip.map(([x,y,z])=>[x,y+.027,z+.295]),.069,.041,17);
    pearl(outer,...lip.at(-1),.169);
  }
  path(outer,[[0,.484,3.423,.423],[.084,.341,3.679,.487],[.214,.316,3.916,.595],
    [.365,.305,4.426,.755],[.469,.302,4.873,.84],[.592,.07,5.367,.932]],
    [lagoon,sea,foam,sea,blue,sea,lagoon]);
  crown.group(0,0,lampZ,0,()=>lighthouse(crown));
  const {body,grow,spire}=assemble(parent,core,outer,crown);
  // Lift the original pearl only once the rising cup reaches it.
  const diadem=new Ink();
  pearl(diadem,0,0,0,.842);
  const orb=diadem.finish(body.parent);
  const halo=new Ink();
  halo.pen=.02;
  halo.ring(gold,0,0,0,1.039,.042,PI/2,0,0,32);
  for(const s of sides) {
    halo.orb(ivory,s*1.039,0,0,.284,.046,.092,0,0,0,5);
    halo.orb(lemon,s*1.039,0,0,.071,.235,.086,0,0,0,4);
  }
  const orbit=halo.finish(spire);
  orbit.position.y=raisedHeight;
  orbit.position.z=lampZ;
  orbit.rotation.order="YXZ";
  orbit.rotation.x=-.53;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  return (time,rank,portrait,work=0)=>{
    grow(time,rank,portrait,work);
    const lift=spire.visible?Math.max(restingHeight,spire.position.y+raisedHeight*spire.scale.y):restingHeight;
    const phase=motion.matches?0:time;
    orbit.rotation.y=.76*sin(phase*.748);
    orb.position.set(0,lift+.067*sin(phase*1.57),lampZ);
  };
}
