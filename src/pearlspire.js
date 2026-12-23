import * as T from "three";
import {wave,waterfall} from "./tide-flow.js";
import {Ink} from "./ink.js";
import {KeepWork,footing,seat,beacon as pierLight} from "./keep-work.js";
import {radial,opening} from "./stonecraft.js";
import {COURT,PLAIN,IRON,ROUGH,STONE,tone} from "./masonry.js";
import {assemble,line,pane} from "./palace-art.js";

const {sin,cos,PI}=Math, sides=[-1,1];
const abyss="#101038", obsidian="#1d1e58", basalt="#29387a";
const blue="#1a54df", deep="#0d33a4", reef="#008cca", aqua="#1af1f2";
const jade="#13ccaf", foam="#a1fff9", ice="#fffced", gold="#ffbd47", glint="#fff492";
const violet="#9d4eff", rose="#ff4996";
const motion=matchMedia("(prefers-reduced-motion: reduce)");

// Tag contiguous sections of the shared enamel batch before the keep's
// lighting pass. Drip edges, foam and the waterwheel share the water mask.
function mark(model,type,start=0,end) {
  const geo=model.children[0].geometry;
  const surf=geo.getAttribute("surf")||new T.BufferAttribute(new Float32Array(geo.attributes.position.count),1);
  surf.array.fill(type,start,end);
  geo.setAttribute("surf",surf);
  return model;
}
class Seawork extends KeepWork {
  pools=[];
  water(fn) {
    const start=this.positions.length/3;
    fn();
    this.pools.push([start,this.positions.length/3]);
  }
  finish(parent) {
    const model=mark(super.finish(parent),0);
    for(const [start,end] of this.pools) mark(model,1,start,end);
    return model;
  }
}

// Paths carry x, y and a radius. Each sample is a cross-section normal
// to the flow, so the bands wrap the breaking lip and narrow to spray.
const surf=[
  [-1,0,abyss],[-.93,.29,blue],[-.76,.44,reef],[-.67,.51,aqua],
  [-.60,.57,deep],[-.25,.76,blue],[-.15,.79,aqua],[-.1,.80,deep],
  [.18,.81,reef],[.38,.77,jade],[.49,.7,aqua],[.61,.63,reef],
  [.69,.55,aqua],[.82,.42,foam],[.94,.29,ice],[1,0,abyss],
  [.5,-.54,reef],[-.35,-.61,deep],[-1,0]
];
const spray=[[-1,0,deep],[-.63,.66,reef],[-.32,.88,aqua],[.24,.95,foam],
  [.65,.62,ice],[1,0,obsidian],[-.4,-.77,blue],[-1,0]];
const carving=[[-1,0,abyss],[-.83,.49,gold],[-.62,.66,basalt],[.06,.94,abyss],
  [.26,.82,aqua],[.4,.73,deep],[.83,.4,violet],[1,0,obsidian],[-.04,-.7,abyss],[-1,0]];
function sweep(k,path,bands,steps,mirror=1) {
  k.cut?.();
  if(bands===surf || bands===spray) return wave(k,path,bands,steps,bands===spray);
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  let last;
  const ridges=[[],[],[]];
  for(let i=0;i<=steps;i++) {
    const {x,y,z:r}=curve.getPoint(i/steps),v=curve.getTangent(i/steps);
    const d=Math.max(r,.004)/Math.hypot(v.x,v.y);
    const next=bands.map(([h,z])=>[mirror*(x-h*d*v.y),y+h*d*v.x,r*z]);
    if(last) for(let j=1;j<next.length;j++) {
      const col=bands[j-1][2];
      pane(k,last[j-1],last[j],next[j],next[j-1],col);
    }
    if(bands===carving) {
      // The colored blades are sheathed in raised ribs and inset rivets.
      // The high central seam continues over the crest of every fin.
      for(const [slot,j] of [1,3,5].entries()) {
        const [a,b,z]=next[j];
        ridges[slot].push([a,b,z+.019]);
      }
      if(last && i%2===1 && r>.131) {
        const [a,b,z]=next[3];
        k.orb("#085c98",a,b,z+.036,.064,.073,.039,0,0,0,6);
        k.orb(glint,a,b,z+.074,.033,.035,.022,0,0,0,6);
      }
    }
    last=next;
  }
  if(bands===carving) {
    k.stem(gold,ridges[0],.039,.008,5,steps);
    k.stem("#2869a0",ridges[1],.048,.011,6,steps);
    k.stem(reef,ridges[2],.028,.008,5,steps);
  }
}

function breaker(k) {
  k.group(0,1.49,-.34,0,()=>{
    sweep(k,[[-.21,-.55,.79],[-2.41,.66,1.55],[-2.87,2.64,1.56],[-2.30,4.52,1.32],
      [-1.04,5.69,1.18],[.57,5.67,.99],[1.61,5.16,.63],[1.89,4.23,.35],[1.62,3.47,.009]],surf,41);
    // Each curl splits into hooked blades of white water.
    k.group(0,0,.51,0,()=>{
      sweep(k,[[-2.88,3.42,.12],[-2.02,5.45,.42],[-.73,6.69,.62],[1.06,6.54,.37],[2.71,5.35,.01]],spray,17);
      sweep(k,[[-1.04,5.93,.12],[-.05,5.89,.55],[.97,5.47,.47],[1.36,4.64,.23],[1.23,4.08,.006]],spray,14);
      sweep(k,[[.77,6.21,.13],[2.24,5.52,.38],[2.74,4.72,.25],[2.56,4.05,.001]],spray,10);
      sweep(k,[[-1.08,5.67,.14],[-.43,5.26,.33],[.33,5.11,.21],[.69,4.51,.01]],spray,10);
      sweep(k,[[-3.23,2.5,.18],[-3.51,4.46,.54],[-2.88,6.13,.31],[-2.11,6.71,.01]],surf,13);
    });
    k.group(0,0,.69,0,()=>{
      sweep(k,[[-3.06,-.35,.1],[-1.81,.04,.88],[.5,.39,1.29],[2.48,1.59,1.14],[3.6,3.26,.58],[4.59,4.12,.01]],surf,24);
      sweep(k,[[-.14,.17,.32],[1.81,.93,.85],[2.11,2.61,.66],[1.45,3.09,.4],
        [.94,2.61,.2],[1.35,2.37,.011]],surf,19);
    });
    k.group(0,0,1.39,0,()=>{
      sweep(k,[[-2.48,.26,.04],[-3.83,1.58,.41],[-4.27,3.17,.36],[-4.03,3.83,.002]],surf,12);
      sweep(k,[[-3.47,1.42,.09],[-2.54,2.38,.24],[-2.72,3.49,.19],[-1.94,4.96,.001]],spray,13);
      sweep(k,[[-3.4,1.02,.043],[-1.3,.64,.24],[.65,1.07,.16],[1.32,1.72,.003]],spray,11);
      sweep(k,[[1.41,.32,.023],[2.97,1.29,.35],[3.42,2.26,.24],[4.1,2.81,.007]],spray,10);
    });
    // Blown spume separates the fast outer crest from the hollow.
    for(const [x,y,r] of [[2.26,6.38,.12],[2.95,5.70,.18],[3.24,4.97,.1],
      [.67,4.01,.11],[-.17,4.46,.15],[-1.1,4.11,.16],[-.76,4.43,.08],
      [-3.4,5.45,.12],[-1.96,6.63,.09],[-1.55,7.34,.14]]) {
      k.orb(foam,x,y,.68,r,r*1.38,r,0,0,x>0?.28:-.42,6);
      // Give the smallest droplets enough area to resolve on phones.
      for(let j=0;j<3;j++) {
        const rx=.059+r*.136*k.stone.random();
        k.orb(j===0?ice:aqua,x+sin(j*4.157+x)*r*2.547,
          y+cos(y+j*.967)*r*2.318,.73+sin(j)*r,rx,rx*1.321,rx,0,0,-.47,5);
      }
    }
  },1,-.47);
}

// The low citadel is carved out of nested bands of volcanic glass.
// The sloped walls face the camera, leaving room above for the breaker.
function island(k,r,h,z=0) {
  const {stone:m,p}=k;
  const edges=18;
  const outline=Array.from({length:edges},(_,i)=>{
    const a=i*2*PI/edges,range=r*(.884+.11*m.random());
    return [sin(a)*range,cos(a)*range];
  });
  footing(k,outline,.381);
  m.cut();
  m.drum(p.foot,0,h*.5+.159,z,r*.817,r*.94,h-.208,16);
  m.drum(p.ashlar,0,h-.071,z,r*.886,r*.83,.202,16,STONE);
  m.drum(reef,0,h+.052,z,r*.864,r*.871,.062,16,IRON);
  m.drum(abyss,0,h+.128,z,r*.856,r*.848,.126,16,ROUGH);
  m.drum(deep,0,h+.2,z,r*.838,r*.84,.059,16,COURT);
}

function keel(k,s,x,y,z,scale) {
  k.group(s*x,y,z,.41*s,()=>{
    sweep(k,[[-.12,0,.79],[.27,1.31,.68],[.82,2.62,.43],[.82,3.24,.24],
      [.61,3.99,.002]],carving,11,s);
    sweep(k,[[.23,.6,.28],[1.04,1.67,.27],[1.47,2.62,.002]],carving,7,s);
  },scale,-.46);
}

function causeway(k,rows) {
  k.cut();
  const m=k.stone;
  // Retaining cheeks flank the sluice. Two bronze service ladders run
  // along the wet ribs and a row of iron locks pins the spillway in place.
  for(const side of sides) {
    for(let j=1;j<rows.length;j++) {
      const [y,z,r]=rows[j],[Y,Z,R]=rows[j-1];
      const point=(y,z,r,x)=>[side*(r+x),y,z];
      const a=point(Y,Z,R,-.04),b=point(y,z,r,-.04);
      const c=point(y,z,r,.176),d=point(Y,Z,R,.176);
      m.face(abyss,[[a[0],-.14,Z],[b[0],-.14,z],b,a],STONE);
      m.face(basalt,[[d[0],-.12,Z],[c[0],-.12,z],c,d],STONE);
      m.face(reef,[a,b,c,d],COURT);
      m.beam(obsidian,c,d,.156,.189,IRON);
      m.beam(gold,a,b,.076,.096,IRON);
      m.beam(aqua,point(Y+.088,Z,R,.159),point(y+.088,z,r,.159),.038,.061,PLAIN);
      m.box(gold,...c,.149,.208,.177,IRON);
      if(j===rows.length-1) pierLight(m,k.p,...c,.147);
      const n=3;
      for(let i=0;i<n;i++) {
        const u=i/n;
        m.beam(tone(foam,.67),point(Y+(y-Y)*u+.03,Z+(z-Z)*u,R+(r-R)*u,0),
          point(Y+(y-Y)*u+.03,Z+(z-Z)*u,R+(r-R)*u,.191),.037,.034,IRON);
      }
    }
  }
  k.water(()=>waterfall(k,rows));
  for(const s of sides) for(let i=1;i<rows.length;i++) {
    const [h,z,r]=rows[i],[H,Z,R]=rows[i-1];
    const corner=(u,d)=>[s*(R+u*(r-R))*d,H+u*(h-H),Z+u*(z-Z)];
    pane(k,corner(0,.824),corner(1,.824),corner(1,.944),corner(0,.944),abyss);
    pane(k,corner(0,.944),corner(1,.944),corner(1,1),corner(0,1),gold);
  }
}

function sluice(k) {
  k.cut();
  const {stone:m,p}=k;
  m.group(0,1.75,2.82,0,()=>{
    for(let i=0;i<20;i++) {
      const a=i*PI/10;
      m.group(0,0,0,0,()=>{
        m.box(p.ashlar,0,1.318,.716,.326,.168,.163,IRON);
        m.box(i%2?reef:gold,0,1.316,.806,.194,.056,.027,IRON);
        m.box(p.lit,0,1.318,.829,.043,.047,.026,PLAIN);
      },1,0,a);
    }
    // Radiating shutter blades inside the shell of the portal.
    for(let i=0;i<24;i++) {
      const a=i*PI/12;
      m.group(0,0,0,0,()=>{
        m.box(i%2?"#245780":"#315c97",0,1.099,.816,.233,.136,.071,IRON);
        m.box(i%3?reef:glint,0,1.093,.863,.074,.071,.039,PLAIN,0,0,PI/4);
      },1,0,a);
    }
    m.group(0,1.674,1.041,0,()=>{
      m.box(abyss,0,0,-.064,.674,.674,.167,IRON,0,0,PI/4);
      m.box("#ba6745",0,0,.052,.577,.577,.142,IRON,0,0,PI/4);
      m.box(gold,0,0,.111,.493,.493,.106,IRON,0,0,PI/4);
      m.box(abyss,0,0,.168,.369,.369,.111,IRON,0,0,PI/4);
      for(let i=0;i<4;i++) {
        const p=(j,r,d)=>[r*sin(j*PI/2),r*cos(j*PI/2),d];
        m.face(["#ffb0a7","#f92783","#942498","#e659bb"][i],[p(i,.231,.227),p(i+1,.231,.227),[0,0,.393]],PLAIN);
        m.beam(glint,p(i,.312,.186),p(i+1,.312,.186),.026,.037,IRON);
        m.box("#ffe795",...p(i,.334,.177),.058,.059,.082,PLAIN,0,0,.785);
      }
    });
  },1,-.45);
  k.group(0,1.75,2.82,0,()=>{
    k.drum(abyss,0,0,0,1.61,1.72,1.36,16,PI/2);
    k.ring(gold,0,0,.64,1.43,.095,0,0,0,24);
    k.ring(reef,0,0,.7,1.18,.11,0,0,0,24);
    k.ring(foam,0,0,.79,.979,.061,0,0,0,24);
    for(const s of sides) {
      k.group(0,0,.79,0,()=>{
        sweep(k,[[1.26,-1.07,.39],[1.61,.32,.33],[.59,1.66,.34],[0,2.46,.01]],carving,11,s);
      });
    }
  },1,-.45);
  causeway(k,[[1.82,3.84,.58],[1.51,4.18,.69],[.93,4.41,.74],[.34,4.68,.92],[.27,4.93,1.14]]);
}

function citadel(k) {
  k.pen=.051;
  island(k,4.34,1.32);
  const {stone:m,p}=k;
  k.drum(blue,0,1.67,0,2.96,3.25,.48,16);
  k.drum(deep,0,1.98,0,2.86,2.93,.22,16);
  k.drum(reef,0,2.119,0,2.47,2.76,.12,16);
  k.water(()=>{
    k.drum(reef,0,2.19,0,1.96,2.43,.06,24);
    k.drum(blue,0,2.231,0,1.899,1.901,.044,28);
    for(let i=0;i<3;i++) k.ring(i===0?aqua:reef,0,2.25,0,1.706-i*.366,.039,PI/2,0,0,32);
  });
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const a=s*(.57+i*.41);
      k.cut();
      m.group(0,0,0,a,()=>{
        m.slab(p.foot,0,-.237,3.887,1.367,.69,.915,1.239,.729);
        m.box(p.edge,0,.389,3.91,1.286,.088,.821,ROUGH);
        m.box(p.ashlar,0,.92,3.73,1.04,1.42,.48,STONE,0,-.35);
        m.group(0,.786,4.089,0,()=>{
          opening(m,p,0,-.047,.006,.267,.617,"lit");
          for(const s of sides) {
            m.beam(p.foot,[s*.531,-.274,.109],[s*.444,.756,.109],.163,.183,STONE);
            m.box(gold,s*.506,.075,.212,.149,.063,.055,IRON);
          }
        },1,-.35);
        for(const s of sides) m.box(p.edge,s*.38,1.839,3.542,.186,.24,.296,ROUGH,0,-.35);
      });
      k.group(0,0,0,a,()=>{
        k.box(abyss,0,1.59,3.52,1.16,.41,.57,-.35);

        k.box(gold,0,1.75,3.55,1.16,.079,.61,-.35);
      });
    }
    keel(k,s,2.86,1.09,1.59,.96);
    keel(k,s,1.65,.77,2.77,.73);
  }
  k.water(()=>breaker(k));
  sluice(k);
}

// A vortex turns inside the gate, independent of the fixed stone aperture.
function whirlpool(body) {
  const k=new Ink();
  k.pen=.014;
  k.drum(deep,0,0,-.08,.93,.93,.12,24,PI/2);
  for(let i=0;i<4;i++) {
    k.group(0,0,0,0,()=>{
      sweep(k,[[0,.91,.001],[.42,.63,.14],[.49,.23,.22],[.35,-.08,.15],[.05,-.22,.022]],
        [[-1,0,blue],[-.45,.47,reef],[.38,.65,aqua],[1,0]],12);
    },1,0,i*PI/2);
  }
  const rotor=mark(k.finish(body),1);
  rotor.position.set(0,2.145,3.64);
  rotor.rotation.x=-.45;
  return rotor;
}

// The archer galleries sit on twin octagonal breakwaters at y=2.50.
function breakwater(k) {
  k.pen=.045;
  island(k,4.97,.82);
  const {stone:m,p}=k;
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const a=s*(.39+.39*i);
      const h=1.4+.26*i;
      k.cut();
      m.group(0,0,0,a,()=>{
        m.box(p.foot,0,h*.49,4.32,1.58,h,.8,STONE,0,-.19);
        m.slab(p.ashlar,0,-.193,4.518,1.693,.621,.976,1.621,.818,STONE);
        for(const s of sides) {
          m.beam(p.ashlar,[s*.723,.241,4.958],[s*.63,h-.047,4.699],.199,.222,STONE);
          m.box(p.edge,s*.68,h*.53,4.88,.205,.073,.209);
          opening(m,p,s*.479,h*.332,4.819,.142,.491,"lit");
        }
      });
      k.group(0,0,0,a,()=>{
        k.box(abyss,0,h,4.17,1.67,.44,1.09,-.19);
        if(i===0 || i>=3) {
          k.box(abyss,0,h*.58,4.75,.54,.54,.15,-.19,0,PI/4);
          k.box(gold,0,h*.58,4.84,.38,.38,.09,-.19,0,PI/4);
          k.box(reef,0,h*.58,4.89,.23,.23,.09,-.19,0,PI/4);
        }
        k.box(reef,0,h+.23,4.14,1.69,.106,1.08,-.19);
        k.box(blue,0,h+.43,4.36,.88,.47,.55,-.19);
        k.box(aqua,0,h+.47,4.65,.62,.117,.06,-.19);
      });
    }
    k.cut();
    m.group(s*3.65,0,2.25,0,()=>{
      seat(m,p,0,0,.449,1.164,8);
      radial(m,8,1.087,i=>{
        m.box(p.foot,0,1.132,0,.49,1.264,.142,STONE,0,-.067);
        m.box(gold,0,.544,.114,.434,.084,.059,IRON);
        opening(m,p,0,.743,.08,.19,.773,"lit");
      });
    });
    k.group(s*3.65,0,2.25,PI/8,()=>{
      k.drum(abyss,0,.21,0,1.11,1.25,.43,8);
      k.drum(basalt,0,1.3,0,1,1.09,1.91,8);
      k.drum(abyss,0,2.1,0,1.22,.98,.44,8);
      k.drum(gold,0,2.34,0,1.20,1.22,.06,8);
      k.drum(obsidian,0,2.43,0,1.18,1.2,.14,8);
      for(let i=0;i<8;i++) k.group(0,0,0,i*PI/4+PI/8,()=>{
        k.box(abyss,0,1.14,.985,.53,1.39,.16,-.05);
        k.box(aqua,0,1.21,1.076,.19,.88,.051,-.05);
      });
    });
    keel(k,s,3.69,1.3,-1.3,1.1);
    k.group(0,0,4.16,0,()=>{
      sweep(k,[[1,.21,.19],[1.62,1.8,.41],[2.38,2.13,.36],[2.68,2.97,.003]],carving,12,s);
    },1,-.51);
  }
  causeway(k,[[1.66,3.78,.59],[1.17,4.17,.76],[.93,4.54,.92],[.34,5.02,1.12],[.13,5.5,1.35]]);
}

const lampZ=-1.14, basin=4.54, beacon=10.97;
function lookout(k) {
  k.pen=.046;
  const {stone:m,p}=k;
  m.group(0,0,lampZ,0,()=>{
    m.drum(p.foot,0,5.34,0,.51,1.02,8.41,10,STONE);
    for(let l=0;l<3;l++) {
      m.cut();
      const h=4.45+l*1.48,r=.86-l*.095;
      m.drum(p.ashlar,0,h-.132,0,r,r*.995,.137,10);
      m.drum(gold,0,h-.043,0,r*1.019,r*1.016,.043,10,IRON);
      radial(m,8,r*.923,i=>{
        if(i===4)return;
        opening(m,p,0,h,0,.146,.597,i%2?"lit":"slit");
      });
    }
  });
  k.drum(blue,0,9.26,0,.74,.54,.75,10);
  for(const s of sides) {
    const helix=[];
    for(let i=0;i<=25;i++) {
      const a=.32*i,r=1.05-.011*i;
      helix.push([s*r*sin(a),2.06+.292*i,s*r*cos(a)]);
    }
    line(k,blue,helix,.27,.17,28);
    line(k,aqua,helix.map(([x,y,z])=>[x*1.19,y+.082,z*1.19]),.116,.065,28);
    line(k,glint,helix.map(([x,y,z])=>[x*1.22,y-.125,z*1.22]),.065,.039,28);
  }
  for(const s of sides) {
    sweep(k,[[.2,7,.41],[.72,8.88,.46],[1.52,10.36,.31],[1.56,11.61,.23],
      [1.21,12.44,.006]],carving,16,s);
  }
  for(const [h,r] of [[7.62,.93],[8,.83],[9.57,1.02]]) {
    k.drum(gold,0,h,0,r,r*.98,.123,10);
  }
  k.ring(reef,0,beacon,0,1.23,.141,-.68,0,0,28);
  k.ring(gold,0,beacon,.04,1.16,.046,-.68,0,0,28);
}

export function pearlspire(parent) {
  const core=new Seawork(2,0),outer=new Seawork(2,1),crown=new Seawork(2,2);
  citadel(core);
  breakwater(outer);
  crown.group(0,0,lampZ,0,()=>lookout(crown));
  const {body,grow,spire}=assemble(parent,core,outer,crown);
  const gate=whirlpool(body);
  const gem=new Ink();
  // A single smooth surface carries the reflection across the entire
  // pearl. Tint the nacre towards violet where it meets the dark basin.
  gem.orb(ice,0,0,0,.82,.82,.82,0,0,0,40);
  const tint=new T.Color(),bluePearl=new T.Color("#67e8ff"),mauve=new T.Color("#944cfa"),nacre=new T.Color("#fff4fd");
  for(let i=0;i<gem.normals.length;i+=3) {
    const [x,y,z]=[gem.normals[i],gem.normals[i+1],gem.normals[i+2]];
    const high=.5+.5*(.58*y+.78*z-.2*x);
    tint.copy(mauve).lerp(bluePearl,high*high).lerp(nacre,.14*high);
    gem.colors[i]=tint.r;gem.colors[i+1]=tint.g;gem.colors[i+2]=tint.b;
  }
  const pearl=mark(gem.finish(body.parent),2);
  pearl.name="pearl";
  const disk=new Ink();
  disk.pen=.024;
  disk.ring(glint,0,0,0,1.54,.049,PI/2,0,0,40);
  for(const s of sides) disk.orb(rose,s*1.54,0,0,.146);
  const ring=mark(disk.finish(body.parent),0);
  ring.rotation.order="YXZ";
  return (time,rank,portrait,work=0)=>{
    grow(time,rank,portrait,work);
    const t=motion.matches?0:time;
    gate.rotation.z=-t*.67;
    // The cup picks up the same pearl that hovered in the wave.
    const height=spire.visible?Math.max(basin,beacon+spire.position.y):basin;
    pearl.position.set(0,height,lampZ);
    pearl.scale.setScalar(.96);
    ring.scale.setScalar(.873);
    ring.position.copy(pearl.position);
    ring.rotation.set(-.31,t*.74,.5);
  };
}
