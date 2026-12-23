import * as T from "three";
import {Ink} from "./ink.js";
import {assemble,line,pane} from "./palace-art.js";

const {sin,cos,PI}=Math, sides=[-1,1];
const abyss="#101038", obsidian="#1d1e58", basalt="#29387a";
const blue="#1a54df", deep="#0d33a4", reef="#008cca", aqua="#1af1f2";
const jade="#13ccaf", foam="#a1fff9", ice="#fffced", gold="#ffbd47", glint="#fff492";
const violet="#9d4eff", rose="#ff4996";
const motion=matchMedia("(prefers-reduced-motion: reduce)");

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
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  let last;
  for(let i=0;i<=steps;i++) {
    const {x,y,z:r}=curve.getPoint(i/steps),v=curve.getTangent(i/steps);
    const d=Math.max(r,.004)/Math.hypot(v.x,v.y);
    const next=bands.map(([h,z])=>[mirror*(x-h*d*v.y),y+h*d*v.x,r*z]);
    if(last) for(let j=1;j<next.length;j++) {
      const col=bands[j-1][2];
      pane(k,last[j-1],last[j],next[j],next[j-1],col,col,bands===spray || col===foam);
    }
    last=next;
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
    }
  },1,-.47);
}

// The low citadel is carved out of nested bands of volcanic glass.
// The sloped walls face the camera, leaving room above for the breaker.
function island(k,r,h,z=0) {
  k.drum(abyss,0,.16,z,r*.97,r,.37,16);
  k.drum(blue,0,.36,z,r*.96,r*.98,.08,16);
  k.drum(obsidian,0,h*.5+.19,z,r*.83,r*.96,h-.38,16);
  k.drum(reef,0,h,z,r*.84,r*.85,.12,16);
  k.drum(abyss,0,h+.1,z,r*.85,r*.845,.17,16);
  k.drum(deep,0,h+.2,z,r*.83,r*.84,.063,16);
}

function keel(k,s,x,y,z,scale) {
  k.group(s*x,y,z,.41*s,()=>{
    sweep(k,[[-.12,0,.79],[.27,1.31,.68],[.82,2.62,.43],[.82,3.24,.24],
      [.61,3.99,.002]],carving,11,s);
    sweep(k,[[.23,.6,.28],[1.04,1.67,.27],[1.47,2.62,.002]],carving,7,s);
  },scale,-.46);
}

function causeway(k,rows) {
  const colors=[gold,abyss,blue,aqua,foam,reef,blue,aqua,abyss,gold];
  const bands=[-1,-.905,-.80,-.54,-.46,-.02,.36,.65,.80,.905,1];
  let last;
  for(const [h,z,r] of rows) {
    const row=bands.map(x=>[x*r,h+.064*(1-x*x),z]);
    if(last) for(let j=0;j<colors.length;j++)
      pane(k,last[j],last[j+1],row[j+1],row[j],colors[j]);
    last=row;
  }
}

function sluice(k) {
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
    k.box(gold,0,1.66,.9,.57,.57,.28,0,0,PI/4);
    k.box(rose,0,1.66,1.03,.32,.32,.16,0,0,PI/4);
  },1,-.45);
  causeway(k,[[1.82,3.84,.58],[1.51,4.18,.69],[.93,4.41,.74],[.34,4.68,.92],[.27,4.93,1.14]]);
}

function citadel(k) {
  k.pen=.051;
  island(k,4.34,1.32);
  k.drum(blue,0,1.67,0,2.96,3.25,.48,16);
  k.drum(deep,0,1.98,0,2.86,2.93,.22,16);
  k.drum(reef,0,2.119,0,2.47,2.76,.12,16);
  k.drum(aqua,0,2.19,0,1.96,2.43,.06,16);
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const a=s*(.57+i*.41);
      k.group(0,0,0,a,()=>{
        k.box(basalt,0,.92,3.73,1.04,1.42,.48,-.35);
        k.box(abyss,0,1.59,3.52,1.16,.41,.57,-.35);
        k.box(aqua,0,.96,4.004,.18,.91,.09,-.35);
        k.box(gold,0,1.75,3.55,1.16,.079,.61,-.35);
      });
    }
    keel(k,s,2.86,1.09,1.59,.96);
    keel(k,s,1.65,.77,2.77,.73);
  }
  breaker(k);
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
  const rotor=k.finish(body);
  rotor.position.set(0,2.145,3.64);
  rotor.rotation.x=-.45;
  return rotor;
}

// Mount the throwers on twin octagonal breakwaters, at deck height 2.5.
function breakwater(k) {
  k.pen=.045;
  island(k,4.97,.82);
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const a=s*(.39+.39*i);
      k.group(0,0,0,a,()=>{
        const h=1.4+.26*i;
        k.box(obsidian,0,h*.49,4.32,1.58,h,.8,-.19);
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
  k.drum(abyss,0,5.34,0,.51,1.02,8.41,10);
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
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  citadel(core);
  breakwater(outer);
  crown.group(0,0,lampZ,0,()=>lookout(crown));
  const {body,grow,spire}=assemble(parent,core,outer,crown);
  const gate=whirlpool(body);
  const gem=new Ink();
  gem.orb(violet,0,0,0,.81,.81,.81,0,0,0,12);
  gem.orb(aqua,0,.09,.045,.732,.75,.74,0,0,0,12);
  gem.orb(ice,-.21,.49,.51,.192);
  const pearl=gem.finish(body.parent);
  const disk=new Ink();
  disk.pen=.024;
  disk.ring(glint,0,0,0,1.54,.049,PI/2,0,0,40);
  for(const s of sides) disk.orb(rose,s*1.54,0,0,.146);
  const ring=disk.finish(body.parent);
  ring.rotation.order="YXZ";
  return (time,rank,portrait,work=0)=>{
    grow(time,rank,portrait,work);
    const t=motion.matches?0:time;
    gate.rotation.z=-t*.67;
    // The cup picks up the same pearl that hovered in the wave.
    const height=spire.visible?Math.max(basin,beacon+spire.position.y):basin;
    const lift=Math.min(1,(height-basin)/(beacon-basin));
    pearl.position.set(0,height+.074*sin(t*1.6),lampZ);
    pearl.scale.setScalar(.83+.17*lift);
    ring.scale.setScalar(.74+.26*lift);
    ring.position.copy(pearl.position);
    ring.rotation.set(-.31,t*.74,.5);
  };
}
