import {growKeep} from "./fortify.js";
import * as T from "three";
import {KeepWork,footing,seat,beacon} from "./keep-work.js";
import {opening,pair} from "./stonecraft.js";
import {IRON,PLAIN,COURT,STONE,ROUGH} from "./masonry.js";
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
    this.xyz=[];this.rgb=[];this.seams=[];this.silver=[];this.chunks=[];this.facets=[];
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
  prism(x,z,r,h,lean=0,back=0,turn=.24,cut=.75) {
    const n=6,start=this.xyz.length/3;
    // A few spires grew sharp. Their neighbours have an oblique cleavage
    // face across the top. A shared hexagonal section keeps the family.
    const rise=h>3.4 && h<7?.94:.48;
    const high=h+rise*r*cut;
    const top=[x+lean+r*(.31+Math.sign(x)*.21)*(.47+.53*cut),high,z+back-(.16+.23*cut)*r];
    const breadth=cut>.89?0:(1-cut)*.55;
    const ring=(i,level)=>{
      const a=turn+i*TAU/n;
      const u=Math.sin(a),v=Math.cos(a);
      const d=r*(1+.056*Math.sin(i*8.21+z*1.715));
      // Truncated tips catch a single cool streak, even at battle scale.
      if(level===2) return [top[0]+r*u*breadth,high-r*breadth*(u*.93+v*.04),top[2]+r*v*breadth*.92];
      const span=Math.min(high*.56,r*(1.1+1.39*cut+.33*v+.19*Math.sin(2*a+x)));
      const y=level===1?high-span:.115,t=y/high;
      const radius=d*(1.024-t*.057);
      return [x+lean*t+u*radius,y,z+back*t+v*radius*.909];
    };
    const [base,edge,crown]=[0,1,2].map(layer=>Array.from({length:n},(_,i)=>ring(i,layer)));
    const sides=[lavender,iris,shade,iris,cool,snow];
    const tips=[pearl,cool,lavender,iris,snow,pearl],planes=[];
    const record=(a,b,c)=>{
      const p=new T.Plane().setFromCoplanarPoints(...[a,b,c].map(t=>new T.Vector3(...t)));
      planes.push(...p.normal.toArray(),p.constant);
    };
    for(let j=0;j<n;j++) {
      const k=(j+1)%n,a=base[j],b=base[k],c=edge[k],d=edge[j],e=crown[j],f=crown[k];
      const tone=sides[j],low=j%2?iris:lavender;
      this.triangle(a,b,c,low,low,tone);
      this.triangle(a,c,d,low,tone,tone);
      this.triangle(d,c,e,tips[j],tips[j],pearl);
      record(a,b,c);record(d,c,e);
      if(breadth) {
        this.triangle(e,c,f,pearl,tips[j],tips[k]);
        this.triangle(e,f,top,cool,pearl,snow);
        this.line(e,f,true);
      }
      this.line(a,d);this.line(d,c);this.line(d,e);
      if(j===5 || j===0 || j===4) {
        this.line(mix(a,d,.084),d,true);
        this.line(d,e,true);
      }
    }
    if(breadth) record(crown[0],crown[1],top);
    this.chunks.push([start,this.xyz.length/3-start]);
    this.facets.push({start,count:this.xyz.length/3-start,planes,base,edge});
  }
  finish(root) {
    if(!this.xyz.length) return;
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(this.rgb,3));
    geo.computeVertexNormals();
    geo.userData.chunks=this.chunks;
    geo.userData.facets=this.facets;
    const glass=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const crystals=new T.Mesh(geo,glass);
    crystals.name="rose-quartz";
    crystals.userData.crystal=true;
    crystals.castShadow=crystals.receiveShadow=true;
    root.add(crystals);
    for(const [lines,color,opacity] of [[this.seams,"#9e7cc8",.29],[this.silver,"#fffaff",.58]]) {
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(lines,3));
      const edge=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
      edge.renderOrder=.2;
      root.add(edge);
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
  k.cut();
  const {stone:metal,p:palette}=k;
  const curve=new T.CatmullRomCurve3(post.map(a=>new T.Vector3(...a)));
  const p=t=>curve.getPoint(t).toArray();
  const offsets=(y,dz)=>post.map(([x,h,z])=>[x,h+y,z+dz]);
  for(let i=0;i<post.length;i++) {
    const [x,y,z]=post[i],scale=(post.length-1);
    const start=.145;
    seat(metal,palette,x,z,.537,r*2.27,6);
    for(const h of [y*.49,y-.335]) {
      metal.drum(wine,x,h,z,r*1.37,r*1.2,.118,7,IRON);
      metal.drum(rim,x,h+.037,z,r*1.4,r*1.4,.025,7,IRON);
    }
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
    // A continuous inset walkway spans the openings between the ribs.
    for(let j=1;j<=6;j++) {
      const left=p((i-1+(j-1)/6)/scale),right=p((i-1+j/6)/scale);
      const shift=([x,y,z],off)=>[x*.916,y+off,z*.916-.12];
      metal.face(j%2?lavender:iris,[left,right,shift(right,.051),shift(left,.051)],COURT);
      if(j%2===0) metal.beam(rim,points[Math.round(j*10/6)],right,.033,.042,IRON);
    }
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
  const {stone:m,p}=k;
  // The mirror pools sit between the individual rose-metal piers. Quartz
  // grows through their sapphire lining at the outer edge of the palace.
  footing(k,[[-1.23,2.88],[-2.17,3.03],[-2.92,2.57],[-3.82,1.99],[-4.12,.76],
    [-4.04,-.76],[-3.21,-1.39],[-2.83,-2.37],[-1.36,-2.62],[-.21,-2.34],
    [.81,-2.77],[2.12,-2.3],[3.29,-1.46],[4.16,-.68],[4.19,.56],[3.89,1.77],
    [3.01,2.43],[2.18,2.84],[1.08,2.93]],.305);
  for(const [x,z,r] of [[-2.28,-1.174,.84],[.31,-1.211,1.11],[-.916,-1.361,.92],[1.95,-.453,.81],
    [-3.038,.568,.61],[3.083,.274,.74],[1.588,.598,.57],[-1.731,1.252,.75],
    [2.783,1.674,.46],[-2.627,1.803,.39],[-3.343,1.451,.38],[3.364,1.694,.41]]) {
    m.cut();
    seat(m,p,x,z,.62+r*.38,r*1.14,6);
    for(const s of pair) {
      const X=x+s*.75*r;
      m.slab(p.foot,X,.15,z+r*.59,r*.332,r*1.27,.313,r*.23,.183);
      m.rod(magenta,[X,.39,z+r*.78],[X,r*1.27+.15,z+r*.67],.072,.038,6);
    }
  }
  // Staggered buttresses and light wells catch reflections from the pool.
  for(const sign of pair) for(const [dx,z,a,h] of [[1.54,2.86,.29,.92],[2.45,2.65,.53,1.09],
    [3.33,2.17,.77,.85],[3.86,1.36,1.27,1.03],[4.04,.095,1.52,.92]]) {
    m.cut();
    m.group(sign*dx,0,z,sign*a,()=>{
      m.slab(p.foot,0,-.28,0,.93,h+.28,.659,.763,.51);
      m.box(p.ashlar,0,h*.58,.21,.724,h*.72,.179,STONE);
      m.box(wine,0,h,0,.86,.198,.643,IRON);
      m.box(candy,0,h+.108,0,.84,.05,.63,IRON);
      m.box(p.edge,0,h+.128,-.04,.69,.099,.54);
      opening(m,p,0,h*.32,.308,.223,h*.48,"lit");
      for(const s of pair) {
        m.beam(magenta,[s*.36,.08,.387],[s*.28,h+.06,.319],.093,.084,IRON);
        m.box(rim,s*.296,h+.156,.229,.102,.149,.115,IRON);
      }
      if(dx<3) beacon(m,p,0,h+.22,0,.105);
    });
  }
  m.cut();
  m.drum("#544896",0,.36,1.01,2.103,2.086,.083,12,COURT);
  m.drum("#7449a0",0,.398,1.44,1.779,1.766,.062,14,IRON);
  m.drum("#44225d",.176,.954,1.637,1.29,1.556,1.02,14);
  m.drum(p.metal,.176,.628,1.637,1.52,1.528,.061,14,IRON);
  m.drum(p.edge,.176,1.225,1.637,1.444,1.251,.122,14,ROUGH);
  for(let i=-3;i<=3;i++) m.group(.176,0,1.637,i*.423,()=>{
    m.box(p.ashlar,0,.884,1.38,.336,.487,.168,STONE,0,-.21);
    m.box(hot,0,.894,1.49,.113,.284,.044,PLAIN,0,-.217);
  });
}
function stair(k) {
  k.cut();
  const {stone:m,p}=k;
  // Tapered, pink-edged approach over the pool.
  const at=(u,side=0)=>[
    -.334+.532*Math.cos(4.934*u-.15)+side*(.521+.124*u),
    1.46-1.39*u,
    2.11+2.57*u
  ];
  for(let i=0;i<17;i++){
    const u=i/16,[x,y,z]=at(u);
    k.pen=.024;
    const breadth=1.044+u*.238;
    m.box(wine,x,y-.144,z,breadth,.207,.195,IRON);
    m.box(i%2?"#ffeeaf":"#ffb6b3",x,y,z,breadth,.114,.183,COURT);
    m.box(rim,x,y+.046,z+.083,breadth,.032,.027,PLAIN);
    for(const dir of pair) {
      m.box(magenta,x+dir*breadth*.33,y+.058,z,.032,.012,.156,IRON);
    }
    k.box(magenta,x,y-.049,z+.08,1.032+u*.241,.054,.027);
  }
  for(const s of [-1,1]) {
    const pts=Array.from({length:18},(_,i)=>at(i/17,s));
    strip(k,pts,.098,magenta,.089,22);
    strip(k,pts.map(([x,y,z])=>[x,y+.075,z]),.04,candy,.037,22);
    const rail=pts.map(([x,y,z])=>[x,y+.43,z]);
    strip(k,rail,.048,wine,.044,22);
    strip(k,rail.map(([x,y,z])=>[x,y+.036,z]),.021,rim,.021,22);
    for(const i of [0,4,8,12,16]) {
      const [x,y,z]=pts[i];
      m.box(berry,x,y+.23,z,.081,.444,.085,IRON);
      m.box(rim,x,y+.446,z,.119,.063,.119,IRON);
      if(i%8===0) {
        seat(m,p,x,z,y,.222,6);
        beacon(m,p,x,y+.488,z,.097);
      }
    }
    const [x,y,z]=at(.5,s);
    k.drum(berry,x,y*.5,z,.126,.105,y,8);
  }
}
function vault(k,glass) {
  // Nested ogees frame a slender, silver sanctuary.
  const x=.176;
  k.cut();
  const {stone:m,p}=k;
  // A deep, glowing door articulated into a central seam and two leaves.
  m.box(wine,x,2.106,1.902,.665,1.329,.074,IRON);
  m.box("#ec75a6",x,2.044,1.942,.572,1.14,.021,PLAIN);
  for(let i=-2;i<=2;i++) {
    const h=1.335-Math.abs(i)*.117;
    m.box("#65367e",x+i*.117,1.476+h*.5,1.972,.098,h,.046,IRON);
    m.box(iris,x+i*.117,1.52+h*.51,2,.034,h*.68,.018,PLAIN);
  }
  for(const s of pair) {
    m.box(wine,x+s*.52,2.072,1.996,.217,1.184,.063,IRON);
    opening(m,p,x+s*.52,1.88,2.04,.127,.618,"lit");
    m.box(hot,x+s*.076,2.054,2.052,.067,.147,.072,PLAIN);
  }
  m.box(rim,x,1.493,2.066,1.53,.091,.32,COURT);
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
// A porcelain cap over a metal frame. Scallops and a rose-gold gallery
// leave the middle clear for the arrow tower at y=2.50.
function battery(k,glass,s) {
  const x=s*3.65,z=2.25;
  const {stone:m,p}=k;
  k.cut();
  seat(m,p,x,z,.446,1.339,10);
  seat(m,p,x,.413,.411,1.415,10);
  for(let i=0;i<10;i++) m.group(x,0,z,i*TAU/10,()=>{
    m.box(p.foot,0,.22,1.197,.475,.68,.345,STONE,0,-.278);
    m.box(p.edge,0,.586,1.101,.452,.112,.274);
    opening(m,p,0,.83,.969,.172,.73,"lit");
  });
  k.drum(wine,x,.174,.413,1.243,1.408,.334,12);
  k.drum(berry,x,.384,.413,1.221,1.262,.109,12);
  k.drum("#603e88",x,.494,.413,1.113,1.187,.113,12);
  k.drum(wine,x,.23,z,1.046,1.227,.445,12);
  k.drum(magenta,x,.489,z,1.008,1.109,.123,12);
  k.drum(iris,x,1.276,z,.851,.947,1.531,12);
  k.drum(wine,x,2.043,z,1.138,.876,.419,12);
  k.drum(hot,x,2.286,z,1.129,1.145,.175,12);
  k.drum("#524688",x,2.421,z,1.049,1.062,.158,12);
  k.ring(rim,x,2.432,z,1.071,.046,Math.PI/2);
  for(let j=0;j<10;j++) {
    const a=j*TAU/10,u=Math.sin(a),v=Math.cos(a);
    k.drum(berry,x+u*.909,1.278,z+v*.909,.104,.159,1.588,5);
    k.drum(candy,x+u*.976,1.278,z+v*.976,.046,.102,1.584,5);
    k.box(pearl,x+u*1.087,2.37,z+v*1.087,.234,.233,.114,0,a,.785);
  }
  glass.prism(s*3.357,.048,.681,5.58,s*.743,-.245,.38,.95);
  glass.prism(s*3.732,.203,.477,3.767,s*1.158,.294,.13,.31);
  glass.prism(s*2.107,2.556,.496,2.822,s*.061,.156);
  glass.prism(s*1.372,3.067,.347,1.987,s*.157,.082);
  const wall=[[1.297,1.307,2.852],[2.014,1.637,3.496],[3.157,1.924,2.963]];
  const rear=[[4.486,1.562,1.725],[4.823,2.766,.86],[4.182,4.524,-.042],[3.206,3.885,-.536]];
  for(const pts of [wall,rear]) {
    const arched=pts.map(([x,h,z])=>[s*x,h,z]);
    arcade(k,arched,true,.154);
    strip(k,arched.map(([x,y,z])=>[x,y+.105,z+.196]),.057,"#ffe497");
  }
  const door=[[1.352,.229,2.634],[1.498,2.104,2.351],[1.084,3.466,1.863],[0,4.908,1.345]]
    .map(([x,y,z])=>[x*s,y,z]);
  strip(k,door,.146,wine,.119);
  strip(k,door.map(([x,y,z])=>[x,y+.032,z+.128]),.087,"#ffde88",.082);
}

// The tower culminates in a lantern with a suspended double-cut gem.
// Its open cage lets the forest lights show through on both sides.
function lantern(k,glass) {
  const z=-.487;
  const point=(a,r,h)=>[r*Math.sin(a),h,z+r*Math.cos(a)];
  const tip=point(0,0,11.471),foot=point(0,0,9.012);
  const tints=[cool,iris,pearl,"#ffdbee",lavender,pearl,"#affff3",snow];
  for(let i=0;i<8;i++) {
    const a=point(i*TAU/8,.658,10.178),b=point((i+1)*TAU/8,.658,10.178);
    glass.triangle(foot,b,a,shade,tints[(i+1)%8],tints[i]);
    glass.triangle(a,b,tip,tints[i],tints[i],pearl);
    glass.line(foot,a);glass.line(tip,a);glass.line(a,b,true);
  }
  k.drum(wine,0,7.913,z,1.031,.633,.819,12);
  k.drum(hot,0,8.318,z,1.151,1.038,.185,12);
  k.drum(rim,0,8.451,z,1.136,1.142,.104,12);
  k.drum("#593489",0,8.558,z,.939,1.104,.133,12);
  k.ring("#ffacdd",0,8.624,z,.688,.071,Math.PI/2);
  k.drum(lavender,0,8.645,z,.503,.491,.086,12);
  for(const s of [-1,1]) {
    const arch=pts=>pts.map(([x,y,d])=>[s*x,y,z+d]);
    const frame=arch([[.795,8.317,.15],[1.222,9.552,.062],[.879,10.876,.011],[0,11.852,0]]);
    strip(k,frame,.172,wine,.113);
    strip(k,frame.map(([x,y,z])=>[x,y+.035,z+.092]),.137,hot,.081);
    strip(k,frame.map(([x,y,z])=>[x,y+.083,z+.221]),.044,"#ffde88",.039);
    const petal=arch([[.475,7.605,.481],[1.239,8.229,.113],[1.632,9.176,.078],[1.594,9.603,.021]]);
    strip(k,petal,.174,magenta,.052);
    strip(k,petal.map(([x,y,z])=>[x,y+.037,z+.109]),.106,candy,.042);
    k.orb(rim,s*1.591,9.585,z,.144);
  }
  k.orb(magenta,0,11.893,z,.237,.274,.237);
  k.orb(rim,0,12.071,z,.148,.201,.15);
}

function observatory(k,glass) {
  glass.prism(0,-.524,.872,8.324,-.063,-.036,.23,.98);
  for(const s of [-1,1]) {
    const arch=pts=>pts.map(([x,y,z])=>[s*x,y,z]);
    // Fluted pink piers bind the quartz column to its silver footings.
    const pier=arch([[2.824,2.311,.863],[1.074,4.724,.569],[.537,6.757,.128],[.816,8.223,-.016]]);
    strip(k,pier,.249,wine,.151);
    strip(k,pier.map(([x,y,z])=>[x,y+.043,z+.167]),.184,hot,.114);
    strip(k,pier.map(([x,y,z])=>[x,y+.062,z+.321]),.062,"#ffdc8e",.035);
    const archway=arch([[.026,4.621,1.184],[1.524,4.159,1.447],[2.602,4.692,.652],[3.288,5.788,-.321]]);
    strip(k,archway,.176,magenta,.117);
    strip(k,archway.map(([x,y,z])=>[x,y+.054,z+.071]),.098,candy,.083);
    glass.prism(s*2.214,-.73,.487,6.368,s*1.149,-.078,.27,.42);
    for(let j=0;j<3;j++) {
      const [x,y,z]=archway[j];
      k.orb(pearl,x,y+.079,z+.148,.103);
    }
  }
  lantern(k,glass);
}

function buildLayer(parent,level){
  const group=new T.Group(),k=new KeepWork(1,level),glass=new Glass();
  parent.add(group);
  if(level===0) {
    mirror(k);
    // Some quartz towers lean away from the axis. Each has a different cut.
    for(const spec of [
      [-2.28,-1.174,.689,5.754,-.379,-.368,.14,.92],
      [.31,-1.211,.886,6.206,.211,-.322,.045,1],
      [-.916,-1.361,.719,6.261,.327,-.216,.49,.33],
      [1.95,-.453,.693,5.583,.836,-.347,.17,.32],
      [-.942,-.441,.481,5.117,-.469,-.195,.29,.97],
      [-3.038,.568,.49,4.047,-.413,.043,.24,.27],
      [3.083,.274,.58,4.447,.314,-.105,.46,.94],
      [1.588,.598,.469,4.873,.861,-.315,.15,.84],
      [-1.731,1.252,.576,4.514,-.46,-.049,.12,.96],
      [2.783,1.674,.339,2.39,.121,.08,.32,.91],
      [-2.627,1.803,.328,2.699,-.259,.086,.22,.38],
      [-3.343,1.451,.29,1.697,-.192,.101,.31,.98],
      [3.364,1.694,.284,1.789,.114,-.157,.15,.34],
      [1.887,2.383,.261,1.522,.168,.015,.24,.94],
      [-1.31,2.549,.202,1.51,-.154,0,.05,.68]
    ]) glass.prism(...spec);
    arcade(k,[[-3.079,3.772,-1.112],[-2.436,4.007,-.331],[-.878,4.349,-.19],[.955,5.051,-.922],[1.677,5.211,-1.356]]);
    arcade(k,[[-3.553,4.166,-.44],[-2.28,4.264,.534],[-.676,3.742,.847],[1.044,4.73,.393],[2.549,4.856,-.77]],false);
    arcade(k,[[-3.949,1.997,.455],[-2.496,2.313,1.339],[-1.409,2.865,1.092],[.548,3.389,.082]],true,.121);
    arcade(k,[[1.164,2.696,1.653],[2.255,3.388,1.16],[3.388,3.784,.53],[3.953,4.01,-.466]],true,.122);
    arcade(k,[[-3.678,1.047,1.807],[-2.414,1.581,2.575],[-.983,1.76,2.209]],true,.119);
    arcade(k,[[1.218,1.675,2.614],[2.336,1.747,2.529],[3.465,1.546,1.453],[3.944,1.898,.353]],true,.116);
    vault(k,glass);
  } else if(level===1) {
    for(const s of [-1,1]) battery(k,glass,s);
  } else {
    observatory(k,glass);
  }
  glass.finish(group);k.finish(group);
  return group;
}

export function roseglass(parent) {
  return growKeep(...[0,1,2].map(n=>buildLayer(parent,n)));
}
