import {growKeep} from "./fortify.js";
import * as T from "three";
import {Ink} from "./ink.js";
import {TAU} from "./geometry.js";

const wine="#71104f",hot="#ff2086",candy="#ff6ca6",rim="#ffd7c9",magenta="#d31676",berry="#bc155b";
const pearl="#fffafa",cool="#c5edff",iris="#b5acf3",shade="#938bdd",lavender="#e1d9ff",snow="#eff7ff";
const colors=new Map(), tint=hex=>{
  if(!colors.has(hex)) colors.set(hex,new T.Color(hex));
  return colors.get(hex);
};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);

// Pearl facets are lit from within. Each spire is shaped from a different set
// of angled fracture planes. Pale cyan glints run along the taller edges.
class Glass {
  constructor(){
    this.xyz=[];this.rgb=[];this.seams=[];this.silver=[];
  }
  triangle(a,b,c,x,y=x,z=x) {
    this.xyz.push(...a,...b,...c);
    for(const col of [x,y,z]) {
      const v=tint(col);
      this.rgb.push(v.r,v.g,v.b);
    }
  }
  line(a,b,lit=false) {
    (lit?this.silver:this.seams).push(...a,...b);
  }
  prism(x,z,r,h,lean=0,back=0,turn=.24) {
    const n=6;
    const top=[x+lean+r*.247,h,z+back-.135*r];
    const ring=(i,fracture)=>{
      const a=turn+i*TAU/n;
      const d=r*(1+.11*Math.sin(i*8.21+z*1.715));
      const y=fracture?h-r*(1.62+.57*Math.sin(i*2+turn)+.35*Math.cos(a)):.115;
      const q=y/h;
      return [x+lean*q+Math.sin(a)*d*(.906+.12*q),y,z+back*q+Math.cos(a)*d*(.837+.04*q)];
    };
    const base=Array.from({length:n},(_,i)=>ring(i,false));
    const edge=Array.from({length:n},(_,i)=>ring(i,true));
    const tones=[pearl,lavender,shade,iris,cool,snow];
    for(let j=0;j<n;j++) {
      const a=base[j],b=base[(j+1)%n],c=edge[(j+1)%n],d=edge[j],tone=tones[j];
      const q=mix(d,b,.34+.08*Math.sin(j+turn));
      this.triangle(a,b,q,iris,j===1?shade:lavender,tone);
      this.triangle(b,c,q,iris,tone,j===0?cool:tones[(j+5)%n]);
      this.triangle(c,d,q,pearl,tone,tone);
      this.triangle(a,q,d,j%2?iris:cool,tone,j===5?pearl:tone);
      this.triangle(c,d,top,[cool,lavender,iris,shade,pearl,pearl][j],tone,pearl);
      this.line(a,d);this.line(d,c);this.line(d,top);
      if(j===5 || j===0 || j===4) {
        const high=mix(c,d,.77),low=mix(mix(b,a,.77),high,.113);
        this.triangle(mix(high,d,.135),high,mix(high,low,.68),pearl,pearl,cool);
        this.line(mix(a,d,.07),mix(a,d,.975),true);
      }
    }
  }
  finish(root) {
    if(!this.xyz.length) return;
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(this.rgb,3));
    root.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    for(const [lines,color,opacity] of [[this.seams,"#635791",.78],[this.silver,"#ffffff",.86]]) {
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(lines,3));
      root.add(new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false})));
    }
  }
}

function strip(k,points,r,color,end=r,segs=13) {
  k.pen=Math.min(r*.38,.038);
  k.stem(color,points,r,end,6,segs);
}
function light(k,x,y,z,scale=1) {
  k.pen=.031;
  k.drum(berry,x,y+.15*scale,z,.036*scale,.053*scale,.39*scale,6);
  k.orb(candy,x,y+.393*scale,z,.119*scale);
  k.orb("#fff6d3",x,y+.424*scale,z+.036,.089*scale);
}
function arcade(k,post,lamps=true,r=.138) {
  // A succession of load-bearing rose-metal ribs, branching below the walk.
  const curve=new T.CatmullRomCurve3(post.map(a=>new T.Vector3(...a)));
  const p=t=>curve.getPoint(t).toArray();
  const offsets=(y,dz)=>post.map(([x,h,z])=>[x,h+y,z+dz]);
  for(let i=0;i<post.length;i++) {
    const [x,y,z]=post[i],scale=(post.length-1);
    const start=.145;
    strip(k,[[x,start,z],[x,y*.51,z],[x,y,z]],r,magenta,r*.8,4);
    strip(k,[[x-.028,start,z+r*.75],[x-.028,y,z+r*.64]],r*.34,hot,r*.34,2);
    if(lamps) light(k,x,y+.13,z,.86);
    if(!i) continue;
    const a=post[i-1],d=Math.hypot(a[0]-x,a[2]-z);
    const depth=Math.min(a[1]*.66,y*.66,d*.97);
    const points=Array.from({length:11},(_,j)=>{
      const u=.5-.5*Math.cos(j*Math.PI/10),q=p((i-1+u)/scale);
      q[1]-=depth*(1-Math.sin(j*Math.PI/10))+.22;
      return q;
    });
    strip(k,points,r*.89,berry,r*.89,10);
    strip(k,points.map(([u,v,w])=>[u,v+.023,w+r*.65]),r*.55,hot,r*.55,10);
    for(let j=1;j<4;j++){
      const [px,py,pz]=p((i-1+j*.25)/scale);
      strip(k,[[px,py,pz],[px,py+.257,pz]],.022,candy,.021,1);
    }
  }
  strip(k,post,r*1.43,wine,r*1.43,post.length*5);
  strip(k,offsets(.028,.069),r*1.19,hot,r*1.19,post.length*5);
  strip(k,offsets(.219,.069),.032,candy,.032,post.length*5);
  strip(k,offsets(.071,.184),.025,rim,.025,post.length*5);
}
function mirror(k) {
  k.pen=.075;
  k.drum("#241847",0,.12,0,4.067,4.14,.224,22);
  k.drum("#4e287c",0,.253,0,3.92,3.973,.071,23);
  k.drum("#352569",0,.296,0,3.737,3.788,.054,21);
  for(let i=0;i<84;i++){
    const a=2.4*i,r=Math.sqrt(i/84)*3.739;
    k.pen=0;
    k.orb(["#ff71ad","#694ec2","#746bd9","#5240a1","#9783e3"][i%5],r*Math.sin(a),.331,r*Math.cos(a),.116+.14*Math.sin(3.54*i)**2,.011,.082,0,0,0,6);
  }
}
function stair(k) {
  // Tapered, pink-edged approach over the pool.
  const at=(u,side=0)=>[
    -.334+.532*Math.cos(4.934*u-.15)+side*(.521+.124*u),
    1.46-1.39*u,
    2.11+2.57*u
  ];
  for(let i=0;i<17;i++){
    const u=i/16,[x,y,z]=at(u);
    k.pen=.024;
    k.box(i%2?"#ffeeaf":"#ffb6b3",x,y,z,1.044+u*.238,.114,.183);
    k.box(magenta,x,y-.049,z+.08,1.032+u*.241,.054,.027);
  }
  for(const s of [-1,1]) {
    const pts=Array.from({length:18},(_,i)=>at(i/17,s));
    strip(k,pts,.098,magenta,.089,22);
    strip(k,pts.map(([x,y,z])=>[x,y+.075,z]),.04,candy,.037,22);
    const [x,y,z]=at(.5,s);
    k.drum(berry,x,y*.5,z,.126,.105,y,8);
  }
}
function vault(k,glass) {
  // Nested ogees frame a slender, silver sanctuary.
  const x=.176;
  k.pen=.031;
  k.box("#71337c",x,2.305,1.331,2.127,2.089,.818);
  k.box("#fbeaff",x,2.258,1.799,1.384,1.648,.127);
  k.box("#6d50b2",x,2.101,1.866,.643,1.295,.097);
  for(const s of [-1,1]) {
    const a=j=>x+s*j;
    const path=[[a(1.302),.39,1.776],[a(1.367),1.67,1.939],[a(1.391),2.892,1.916],[a(.561),4.106,1.597],[x,5.171,1.325]];
    strip(k,path,.265,wine,.16);
    strip(k,path.map(([u,v,w])=>[u,v,w+.083]),.219,hot,.128);
    strip(k,path.map(([u,v,w])=>[u,v+.044,w+.232]),.036,candy,.042);
    const inner=[[a(.994),1.34,1.99],[a(1.017),2.49,2.076],[a(.788),3.123,2.021],[x,4.214,1.646]];
    strip(k,inner,.167,berry,.117);strip(k,inner.map(([u,v,w])=>[u,v,w+.107]),.087,hot,.065);
    strip(k,[[a(.681),1.426,2.011],[a(.648),2.653,2.068],[x,3.572,1.914]],.072,pearl,.059);
    strip(k,[[a(.32),1.443,2.032],[a(.313),2.506,2.053],[x,2.971,2.021]],.046,cool,.031);
    strip(k,[[a(1.171),2.64,2.017],[a(1.814),1.88,2.331],[a(3.204),1.43,2.008]],.142,hot,.082);
    glass.prism(a(.854),1.747,.275,2.433,s*.043,-.029);
  }
  k.drum(candy,x,1.4,1.606,1.325,1.396,.196,14);
  stair(k);
}
function buildLayer(parent,level){
  const group=new T.Group(),k=new Ink(),glass=new Glass();
  parent.add(group);
  if(level===0) {
    mirror(k);
    // Some quartz towers lean away from the axis. Each has a different cut.
    for(const spec of [
      [-2.28,-1.174,.689,6.899,-.249,-.588],
      [.31,-1.211,.874,8.438,.28,-.635],
      [1.95,-.453,.693,6.794,.904,-.582],
      [-.942,-.441,.481,5.117,-.469,-.195],
      [-3.038,.568,.49,4.047,-.535,.043],
      [3.083,.274,.58,4.447,.314,-.105],
      [1.588,.598,.469,5.571,.861,-.315],
      [-1.731,1.252,.576,4.514,-.385,-.049],
      [2.783,1.674,.339,2.39,.121,.08],
      [-2.627,1.803,.328,2.699,-.259,.086],
      [-3.343,1.451,.29,1.697,-.192,.101],
      [3.364,1.694,.284,1.789,.114,-.157],
      [1.887,2.383,.261,1.522,.168,.015],
      [-1.31,2.549,.202,1.51,-.154,0]
    ]) glass.prism(...spec);
    arcade(k,[[-3.079,3.982,-1.112],[-2.436,4.826,-.331],[-.878,5.721,-.19],[.955,6.924,-.922],[1.677,7.184,-1.655]]);
    arcade(k,[[-3.553,4.914,-.44],[-2.28,4.264,.534],[-.676,3.742,.847],[1.044,4.73,.393],[2.549,4.856,-.77]],false);
    arcade(k,[[-3.949,1.997,.455],[-2.496,2.313,1.339],[-1.409,2.865,1.092],[.548,3.389,.082]],true,.121);
    arcade(k,[[1.164,2.696,1.653],[2.255,3.388,1.16],[3.388,3.784,.53],[3.953,4.01,-.466]],true,.122);
    arcade(k,[[-3.678,1.047,1.807],[-2.414,1.581,2.575],[-.983,1.76,2.209]],true,.119);
    arcade(k,[[1.218,1.675,2.614],[2.336,1.747,2.529],[3.465,1.546,1.453],[3.944,1.898,.353]],true,.116);
    vault(k,glass);
  } else if(level===1) {
    // A pair of sweepingly curved galleries reach out over the pool.
    // Crystals on the outside have a new socket and a rose-gold balustrade.
    for(const s of [-1,1]) {
      k.drum(wine,s*3.298,.206,1.41,1.622,1.733,.41,12);
      k.drum(magenta,s*3.298,.46,1.41,1.54,1.656,.14,12);
      k.drum("#8858ae",s*3.298,.562,1.41,1.428,1.52,.113,12);
      glass.prism(s*3.61,.142,.726,6.546,s*.863,-.224,.38);
      glass.prism(s*3.96,1.238,.493,4.348,s*.891,.099);
      glass.prism(s*3.22,1.82,.655,3.94,s*.28,-.191);
      glass.prism(s*2.44,2.577,.381,2.822,s*.403,.133);
      glass.prism(s*1.319,3.141,.337,2.21,s*.198,-.037);
      const path=[[1.18,1.561,3.176],[2.523,1.94,3.415],[3.86,2.399,2.925],
        [4.886,3.67,1.94],[4.64,5.082,.352]];
      arcade(k,path.map(([x,y,z])=>[s*x,y,z]),true,.173);
      const arch=[[1.37,3.086,1.928],[2.99,2.366,2.724],[4.25,3.531,2.03],[4.59,5.052,.354]];
      strip(k,arch.map(([x,y,z])=>[s*x,y,z]),.222,wine,.178);
      strip(k,arch.map(([x,y,z])=>[s*x,y+.07,z+.11]),.159,candy,.134);
      strip(k,path.map(([x,y,z])=>[s*x,y+.137,z+.221]),.064,"#ffe497");
      for(const [x,y,z] of path.slice(1,-1)) {
        k.orb("#ffdc7e",s*x,y+.12,z+.2,.158,.225,.151);
      }
    }
  } else {
    // The top level is a vaulted, flying reliquary suspended between
    // opposing fans of silver quartz. The metalwork is structural.
    glass.prism(.08,-1.975,.737,11.38,-.253,-.376,.075);
    for(const s of [-1,1]) {
      glass.prism(s*1.428,-1.434,.718,10.48,s*1.11,-.51,.28);
      glass.prism(s*2.364,-1.107,.8,9.084,s*1.869,-.526);
      glass.prism(s*3.11,-.358,.636,7.827,s*2.571,-.187,.475);
      glass.prism(s*4.172,.822,.377,6.077,s*1.608,-.471,.328);
      const arch=points=>points.map(([x,y,z])=>[s*x,y,z]);
      const outer=arch([[1.17,2.839,2.19],[2.691,3.62,1.812],[4.09,4.814,1.299],
        [5.206,6.56,.388],[5.674,7.784,-.283]]);
      const inner=arch([[4.38,2.967,2.474],[3.86,5.449,1.28],[2.47,7.387,.474],
        [.815,8.976,-.176],[0,10.766,-1.539]]);
      for(const line of [outer,inner]) {
        strip(k,line,.284,wine,.091,18);
        strip(k,line.map(([x,y,z])=>[x,y+.051,z+.146]),.194,hot,.044,18);
        strip(k,line.map(([x,y,z])=>[x,y+.121,z+.305]),.074,"#ffdc8e",.036,18);
      }
      const crown=arch([[.032,6.029,.945],[1.15,5.587,1.236],[2.736,5.816,1.132],
        [4.039,7.461,-.094],[4.324,8.982,-1.064]]);
      strip(k,crown,.214,magenta,.049,16);
      strip(k,crown.map(([x,y,z])=>[x,y+.135,z+.122]),.102,"#ffdda1",.041,16);
      // A new arch spanning the old gate and the descending stair.
      const door=arch([[1.019,.951,3.106],[1.539,2.617,2.957],[1.219,4.124,2.038],[0,5.481,1.614]]);
      strip(k,door,.164,wine,.152);
      strip(k,door.map(([x,y,z])=>[x,y+.071,z+.114]),.121,"#ffde88",.098);
      for(const i of [1,2,3]){
        const [x,y,z]=crown[i];
        k.orb(candy,x,y,z+.158,.158,.249,.137);
        k.orb(pearl,x,y+.071,z+.269,.098);
      }
    }
  }
  glass.finish(group);k.finish(group);
  return group;
}

export function roseglass(parent) {
  return growKeep(...[0,1,2].map(n=>buildLayer(parent,n)));
}
