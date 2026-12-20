import {Ink} from "./ink.js";
import {growKeep} from "./fortify.js";
import {TAU} from "./geometry.js";

const navy="#14215c",ink="#20183e",reef="#104584",lapis="#2379b9",lagoon="#10c1cf";
const sea="#65f4df",pearl="#fff6ee",sand="#ffe097",shell="#ff9bbe",lip="#a178ec";
const half=Math.PI/2;
const {cos,sin}=Math;

// The courtyards are pools. Each tower grows a twisted cap of nacre and
// a row of gold grooves that follow the curl of the shell.
function spire(k,x,y,z,r,h,lean) {
  k.drum(navy,x,y+h*.45,z,r*.77,r,h*.9,12);
  k.drum(reef,x,y+h*.58,z,r*.84,r*.76,h*.67,12);
  for(let i=0;i<8;i++) {
    const a=TAU*i/8;
    const px=x+sin(a)*r*.79,pz=z+cos(a)*r*.79;
    k.orb(ink,px,y+h*.67,pz,.143*r,h*.155,.117*r,0,a,0,6);
    k.orb(sea,px+sin(a)*r*.035,y+h*.683,pz+cos(a)*r*.035,.075*r,h*.122,.111*r,0,a,0,6);
  }
  for(const [j,c] of [sand,sea,lapis].entries())
    k.drum(c,x,y+h*.9+j*r*.147,z,r*(.95+j*.09),r*(.84+j*.09),.17*r,14);
  const b=y+h*.9+r*.4;
  k.orb(lip,x,b,z,1.1*r,.71*r,1.1*r);
  for(let i=0;i<9;i++) {
    const a=TAU*i/9;
    const arc=(d,t,u=0)=>[x+r*(u*lean+sin(a+t*.58)*d),b+t*r,z+r*cos(a+t*.58)*d];
    k.stem([lagoon,sea,pearl][i%3],[arc(.92,0),arc(.8,.59),arc(.47,1.17,.18),arc(.12,1.82,.59)],r*.376,r*.054,6,7);
  }
  k.orb(sand,x+lean*.59*r,b+1.81*r,z,r*.27);
  k.orb(pearl,x+lean*.59*r,b+2.08*r,z,r*.21);
}

function nautilus(k,x,y,z,r) {
  // Tilt the shell's cross-section up towards the overhead camera.
  k.group(x,y,z,0,()=>{
    k.orb(lapis,0,0,-.14,1,1,.6,0,0,0,22);
    const path=(a,h=0)=>{
      const d=.072+.075*a;
      return [cos(a)*d,sin(a)*d,.61-d*.255+h];
    };
    for(let i=0;i<30;i++) {
      const a=i*.378;
      const p=path(a);
      k.orb([lip,lagoon,sea,pearl,sea,lagoon][i%6],...p,.106+a*.015,.105+a*.015,.136,0,0,a,8);
    }
    const spiral=Array.from({length:35},(_,i)=>path(i*.346,.16));
    k.pen=.012;
    k.stem(navy,spiral,.05,.081,5,40);
    k.stem(sand,spiral.map(([a,b,c])=>[a,b,c+.043]),.021,.052,5,40);
    k.orb(pearl,0,0,.86,.173);
    k.pen=.07;
  },r,-.72);
}

function gate(k,scale=1) {
  k.group(0,.14,2.93,0,()=>{
    for(const s of [-1,1]) {
      k.stem(navy,[[1.12*s,0,.13],[1.22*s,1.42,-.19],[.68*s,2.31,-.4],[0,3,-.58]],.43,.24);
      k.stem(shell,[[1.28*s,0,.36],[1.17*s,1.43,.2],[.6*s,2.19,.02],[0,2.77,-.23]],.17,.104);
      k.stem(pearl,[[.84*s,0,.45],[.83*s,1.2,.29],[.47*s,1.87,.2],[0,2.19,.14]],.081,.109);
    }
    k.orb(ink,0,.68,.06,1.01,1.6,.28);
    k.orb(lagoon,0,.57,.32,.64,1.23,.16);
    k.orb(sea,0,.37,.43,.47,1.04,.115);
    k.orb(pearl,0,2.55,.12,.29);
    for(let i=0;i<5;i++) k.box(i%2?sea:pearl,0,.51-i*.121,.57+i*.24,1.32+i*.116,.16,.26);
  },scale);
}

function coral(k,s,x,y,z,h,c) {
  k.group(s*x,y,z,0,()=>{
    const limb=(pts,size)=>k.stem(c,pts.map(([x,y,z])=>[x*s,y,z]),size,.081,6,9);
    limb([[0,0,0],[.22,1,.3],[-.07,2,0],[.26,2.82,0]],.28);
    limb([[.18,.76,.3],[.86,1.41,.09],[.94,2.13,.14],[1.28,2.58,.13]],.178);
    limb([[-.06,1.72,.15],[-.55,2.23,.24],[-.46,2.74,.17]],.16);
    limb([[.89,1.52,.13],[1.42,1.56,.22],[1.72,1.94,.16]],.147);
    for(const [a,b] of [[.26,2.82],[1.28,2.58],[-.46,2.74],[1.72,1.94]]) k.orb(pearl,s*a,b,.13,.142);
  },h/2.8);
}

export function pearlspire(parent) {
  const k=new Ink(),outer=new Ink(),crown=new Ink();
  k.drum(navy,0,.37,0,3.72,3.85,.74,24);
  k.drum(lagoon,0,.75,0,3.49,3.64,.21,24);
  k.drum(lapis,0,.94,0,3.36,3.5,.36,24);
  k.ring(sea,0,1.1,0,3.25,.113,half,0,0,32);
  k.drum(navy,0,1.83,-.33,2.26,2.68,1.67,16);
  k.ring(sand,0,2.68,-.33,2.19,.115,half);
  k.drum(reef,0,3.1,-.46,1.65,2.22,1.1,16);
  // A spiral shield supported by a broad fan of ridged scallop wings.
  for(let i=-6;i<=6;i++) {
    const a=i*.24;
    k.orb([shell,lip,pearl][(i+6)%3],sin(a)*1.91,4.84+cos(a)*1.84,-.92-cos(a)*1.65,
      .56,2,.44,-.54,0,-a,10);
  }
  nautilus(k,0,5.17,-.7,2.09);
  for(const s of [-1,1]) {
    spire(k,s*2.44,1,-.69,.812,2.77,s);
    spire(k,s*1.98,.82,1.8,.648,1.85,-s);
    coral(k,s,2.49,2.52,-1.96,2.92,shell);
    for(let j=0;j<4;j++) {
      const a=s*(.48+j*.35);
      k.orb(pearl,Math.sin(a)*3.52,1.05,Math.cos(a)*3.52,.159);
    }
  }
  gate(k);
  // Rank I adds a seawall, lantern galleries and two seaward outworks.
  outer.drum(navy,0,.25,0,4.8,4.98,.55,22);
  outer.ring(lagoon,0,.62,0,4.62,.23,half,0,0,26);
  for(const s of [-1,1]) {
    for(let i=0;i<9;i++) {
      const a=s*(.46+i*.248),x=4.44*sin(a),z=4.44*cos(a);
      outer.drum(i%2?reef:lapis,x,1.1,z,.53,.71,1.52,8);
      outer.orb(i%2?pearl:shell,x,1.84,z,.317,.397,.317);
    }
    spire(outer,s*3.98,.43,.29,1.03,3.6,s);
    spire(outer,s*2.62,.27,3.2,.76,2.08,-s);
    nautilus(outer,s*3.84,2.42,1.16,.69);
    coral(outer,s,3.32,1.45,1.98,2.25,shell);
  }
  for(let i=0;i<6;i++) outer.box(i%2?lagoon:pearl,0,.93-i*.141,3.42+i*.298,1.39+i*.132,.18,.34);
  // Rank II frames the original shell with towering coral and pearl orbits.
  crown.ring(sand,0,6.2,-1.85,3.68,.128,-.66,0,0,36);
  crown.ring(sea,0,6.2,-1.85,3.39,.091,-.66,0,0,36);
  for(let i=-5;i<=5;i++) {
    const a=i*.246;
    crown.orb(i%2?shell:pearl,3.62*sin(a),6.2+cos(a)*2.9,-1.85-2.2*cos(a),i===0?.52:.193);
  }
  for(const s of [-1,1]) {
    spire(crown,s*3.14,1.08,-2.81,1.07,5.8,-s);
    coral(crown,s,4,4.1,-.83,3.48,shell);
    const cable=[[1.07*s,6.7,-.6],[2.54*s,5.25,.38],[3.52*s,5.4,.39],[4.44*s,6.45,.09]];
    crown.stem(sand,cable,.126,.126);
    crown.stem(sea,cable.map(([x,y,z])=>[x,y-.32,z+.22]),.094,.072);
    crown.stem(sand,[[1.64*s,.05,4.25],[1.57*s,1.87,3.59],[.96*s,2.98,3.13],[0,3.86,2.33]],.175,.166);
  }
  crown.orb(pearl,0,3.96,2.43,.455);
  return growKeep(k.finish(parent),outer.finish(parent),crown.finish(parent));
}
