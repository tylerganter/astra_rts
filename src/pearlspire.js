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
    const blues=[midnight,blue,lagoon,sea,sea,foam];
    const whites=[lilac,reverse?"#ec9ed4":"#3eade6",reverse?ivory:sea,foam,ivory,lemon];
    const point=(i,j)=>{
      const [rad,h,wave,turn]=rings[j],a=TAU*i/(n*4)+turn*2.06;
      const crease=Math.sin(i*PI/4)**2;
      const d=rad*(.89+.111*crease);
      return [sin(a)*d+.162*h*h,h-crease*wave,cos(a)*d-.103*h];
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
    k.drum(gold,.275,1.271,-.115,.161,.188,.101,10);
    k.drum(navy,.303,1.367,-.131,.104,.125,.138,8);
    if(n<10) pearl(k,.328,1.544,-.141,.152);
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

function parapet(k,x,z,h,r) {
  k.drum(blue,x,h*.48,z,r*.811,r,h,12);
  k.drum(foam,x,h-.18,z,r*1.11,r*.862,.39,12);
  k.drum(navy,x,h,z,r,r,.06,14);
  k.drum(navy,x,.432,z,r*.984,r*1.07,.77,12);
  k.drum(gold,x,.899,z,r*.971,r*1.037,.146,12);
  k.drum(lagoon,x,h-.692,z,r*.882,r*.942,.713,12);
  for(let i=0;i<8;i++) {
    const a=TAU*i/8,px=x+sin(a)*r,pz=z+cos(a)*r;
    k.box(sea,px,h+.08,pz,.337,.374,.186,0,a);
    k.orb(lemon,px,h-.835,pz,.088,.369,.091,0,a,0,6);
  }
}

export function pearlspire(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  core.drum(midnight,0,.195,0,3.982,4.131,.473,26);
  core.drum(lagoon,0,.493,0,3.83,3.936,.22,26);
  core.drum(blue,0,.686,0,3.694,3.829,.222,24);
  core.drum(navy,0,1.468,-.069,2.416,3.396,2.11,16);
  tower(core,-.223,-1.257,5.566,1.593,10);
  for(const s of sides) {
    wall(core,s,3.721,1.25,2.65);
    tower(core,s*2.493,s<0?-.266:.095,s<0?3.65:4.353,s<0?.903:1.016,7,true);
    tower(core,s*1.923,2.14,s<0?2.445:2.06,.635,6);
    branch(core,s*2.394,2.987,-1.697,1.232,s);
    // A pearl walk hangs from the canopy, then crosses the water wall.
    const cord=[[.164,4.684,.644],[.957,3.756,1.012],[1.931,3.208,1.414],
      [2.922,3.094,1.149],[3.351,3.67,.76]].map(([x,y,z])=>[s*x,y+(s>0?.285:0),z]);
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
  core.drum(navy,.05,3.041,1.224,.654,1.235,1.664,13);
  canopy(core,.019,3.913,1.209,.983,6,true);
  outer.drum(midnight,0,.063,0,4.739,4.926,.278,28);
  outer.drum(lagoon,0,.236,0,4.751,4.839,.094,28);
  for(const s of sides) {
    wall(outer,s,4.606,1.422,2.868);
    tower(outer,s*4.051,-.186,4.099,.911);
    parapet(outer,s*2.826,3.116,2.911,.823);
    branch(outer,s*3.76,1.122,1.754,.977,s);
  }
  path(outer,[[.046,.482,4.129,.495],[.151,.358,4.508,.688],[.413,.302,4.903,.797],
    [.592,.07,5.367,.932]],[lagoon,sea,foam,sea,blue,sea,lagoon]);
  // A sea-glass gallery and high coral lanterns complete the crown.
  for(const s of sides) {
    tower(crown,s*3.162,-2.181,s<0?6.912:6.253,1.082,7,true);
    const arc=[[3.656,5.369,-1.636],[4.084,7.796,-1.86],[3.141,9.785,-2.468],
      [1.714,10.071,-3.04],[.877,9.528,-2.89],[1.187,9.017,-2.825],[1.773,9.299,-2.924]]
      .map(([x,y,z])=>[s*x,y,z]);
    line(crown,rose,arc,.416,.141,23,7);
    line(crown,coral,arc.map(([x,y,z])=>[x,y+.136,z+.13]),.293,.118,23);
    line(crown,gold,arc.map(([x,y,z])=>[x,y+.221,z+.245]),.113,.059,23);
    pearl(crown,...arc.at(-1),.237);
    for(const j of [1,2,3]) {
      const [x,y,z]=arc[j];
      pearl(crown,x,y+.384,z-.076,.186);
    }
    canopy(crown,s*2.826,3.21,3.116,1.003,6);
    const gate=[[s*2.416,1.662,3.846],[s*1.428,1.949,4.014],[s*.956,3.223,3.457],[0,4.024,3.013]];
    line(crown,navy,gate,.403,.271,12);
    line(crown,sea,gate.map(([x,y,z])=>[x,y+.047,z+.245]),.226,.194,12);
    line(crown,gold,gate.map(([x,y,z])=>[x,y+.227,z+.313]),.101,.104,12);
    branch(crown,s*4.21,4.682,-1.531,1.076,s);
    const rail=[[0,5.706,1.176],[1.682,4.554,1.384],[3.076,4.617,1.204],[4.033,5.263,.773]]
      .map(([x,y,z])=>[x*s,y,z]);
    line(crown,navy,rail,.20,.20,15);
    line(crown,gold,rail.map(([x,y,z])=>[x,y+.116,z+.109]),.087,.088,15);
    line(crown,sea,rail.map(([x,y,z])=>[x,y-.118,z+.092]),.056,.086,15);
  }
  pearl(crown,0,4.091,3.308,.391);
  const {body,grow}=assemble(parent,core,outer,crown);
  const diadem=new Ink();
  pearl(diadem,0,0,0,.43);
  const orb=diadem.finish(body);
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  return (time,rank,portrait,work=0)=>{
    grow(time,rank,portrait,work);
    const phase=motion.matches?0:time;
    orb.position.set(.462,9.017+.093*sin(phase*1.57),-1.513);
  };
}
