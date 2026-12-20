import {Ink} from "./ink.js";
import {growKeep} from "./fortify.js";
import {TAU} from "./geometry.js";

const {cos,sin,PI}=Math;
const night="#1f1039",char="#301b4e",iron="#503460",steel="#77466b",brick="#b92a56";
const fire="#ff4934",magma="#ff942a",brass="#ffb752",hot="#fff27e",spark="#fffad2";

// Narrow cracks of lava between plates of basalt. Six-sided columns and
// stepped buttresses keep this silhouette blocky at the smallest zoom.
function flue(k,x,z,y,h,r,tilt=0) {
  k.group(x,y,z,0,()=>{
    k.drum(night,0,h*.5,0,r*.91,r*1.07,h,6);
    for (const [j,color] of [brick,steel,iron].entries()) {
      const t=(.25+j*.28)*h;
      k.drum(color,0,t,0,r*1.04,r*1.12,h*.225,6);
      k.drum(j===1?magma:fire,0,t+h*.13,0,r*1.02,r*1.07,h*.052,6);
    }
    k.drum(night,0,h,0,1.27*r,1.05*r,r*.56,6);
    k.drum(brass,0,h+.26*r,0,1.27*r,1.27*r,.16*r,6);
    k.drum(char,0,h+.45*r,0,1.17*r,1.18*r,.31*r,6);
    k.drum(fire,0,h+.65*r,0,.91*r,.98*r,.15*r,6);
    k.drum(hot,0,h+.74*r,0,.64*r,.68*r,.07*r,6);
    for (let i=0;i<6;i++) {
      const a=TAU*(i+.5)/6;
      k.box(char,.96*r*sin(a),h+.81*r,.96*r*cos(a),.58*r,.58*r,.39*r,0,a);
    }
  },1,0,tilt);
}

function torch(k,x,y,z,size) {
  k.group(x,y,z,0,()=>{
    k.stem(fire,[[0,0,0],[-.17,.68,0],[.24,1.39,.01],[.03,2.29,-.22]],.52,.01,6,6);
    k.stem(magma,[[.11,.01,.16],[.04,.5,.29],[.45,1.07,.06],[.58,1.49,0]],.39,.01,5,5);
    k.stem(hot,[[0,.02,.41],[-.18,.45,.39],[.08,.93,.43]],.23,.008,5,4);
  },size);
}
function blade(k,s,x,y,z,h,w,lean) {
  k.group(s*x,y,z,0,()=>{
    k.drum(iron,0,h*.44,0,w*.61,w,h*.87,5);
    k.drum(night,0,h*.62,0,w*.47,w*1.04,h*.43,5);
    k.drum(fire,0,h*.84,0,w*.65,w*.65,.135,5);
    k.drum(magma,0,h*.97,0,.001,w*.66,h*.26,5);
    k.stem(magma,[[0,.21,w],[.23*w*s,h*.4,w*.97],[-.05*w*s,h*.6,w*.8],[0,h*.83,w*.55]],.08,.037,4,4);
  },1,0,-s*lean);
}

function portal(k) {
  // A portcullis suspended between huge slabs with a molten seam.
  k.box(night,0,1.03,2.54,2.39,2.18,.89);
  k.box(fire,0,1.23,3.06,1.48,2.44,.19);
  k.box(magma,0,.95,3.17,1.13,1.84,.15);
  k.box(hot,0,.71,3.27,.85,1.38,.11);
  for(let i=-2;i<=2;i++) k.drum(night,i*.316,1.69,3.26,.115,.009,1.79-.21*Math.abs(i),4);
  for(const s of [-1,1]) {
    k.box(iron,1.03*s,1.05,3.16,.61,2.33,.786,0,0,s*.12);
    k.box(steel,1.13*s,1.93,3.14,.67,.67,.9,0,0,PI/4);
    k.box(brass,.85*s,2.59,3.24,.51,2.62,.67,0,0,s*.894);
    k.box(char,.85*s,2.51,3.58,.272,2.56,.26,0,0,s*.894);
  }
  for(let j=0;j<5;j++) {
    k.box(char,0,.44-.094*j,3.46+.24*j,1.97+j*.11,.21,.37);
    k.box(magma,0,.53-.094*j,3.54+.24*j,1.9+j*.11,.064,.12);
  }
  k.box(fire,0,3.31,3.67,.71,.71,.37,0,0,PI/4);
  k.box(hot,0,3.31,3.89,.37,.37,.17,0,0,PI/4);
}
export function kiln(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  core.drum(night,0,.48,0,3.72,4,.98,10);
  core.drum(fire,0,.88,0,3.75,3.89,.18,10);
  core.drum(char,0,1.24,0,3.41,3.81,.65,10);
  // Faceted stepped furnace. Its heart floats freely in the circular yoke.
  for(let i=0;i<4;i++) {
    const r=2.73-i*.296;
    const y=1.9+i*.71;
    core.drum(i%2?iron:char,0,y,-.65,r,r+.27,.71,8,0,PI/8);
    core.drum(i%2?magma:fire,0,y+.335,-.65,r+.08,r+.17,.111,8,0,PI/8);
  }
  core.drum(magma,0,4.51,-.65,1.87,1.88,.23,8,0,PI/8);
  core.drum(hot,0,4.69,-.65,1.54,1.57,.13,8,0,PI/8);
  core.ring(night,0,6.18,-1.47,1.68,.381,-.7,0,0,10);
  core.ring(magma,0,6.39,-1.24,1.71,.137,-.7,0,0,10);
  core.ring(hot,0,6.37,-1.19,1.42,.076,-.7,0,0,10);
  for(const s of [-1,1]) {
    blade(core,s,1.18,1.03,-1.54,5.43,.83,.44);
    blade(core,s,1.92,1.04,-1.8,3.43,.66,.59);
    flue(core,s*2.42,.77,.44,3.03,.855,-s*.093);
    torch(core,s*2.73,4.04,.77,.652);
    flue(core,s*1.79,2.32,.14,1.82,.666);
    for(let i=0;i<4;i++) {
      core.box(i%2?brick:steel,s*(1.47-i*.155),1.86+i*.59,1.86-i*.23,.69,.73,.76,0,0,PI/4);
    }
  }
  portal(core);
  const heart=new Ink();
  heart.drum(fire,0,-.55,0,.96,.001,1.1,5);
  heart.drum(magma,0,.65,0,.001,.96,1.3,5);
  heart.drum(hot,0,.015,0,1.003,1.003,.128,5);
  heart.box(hot,0,.04,.768,.53,.53,.222,0,0,PI/4);
  heart.box(spark,0,.04,.91,.241,.241,.12,0,0,PI/4);
  const heartMesh=heart.finish(parent);
  heartMesh.rotation.x=-.61;

  // The lower ward is an octagonal artillery wall with small blast furnaces.
  outer.drum(night,0,.25,0,5.02,5.16,.52,12);
  outer.drum(fire,0,.48,0,5,5.1,.1,12);
  for(const s of [-1,1]) {
    for(let i=0;i<8;i++) {
      const a=s*(.485+i*.297),x=4.49*sin(a),z=4.49*cos(a);
      outer.box(i%2?char:iron,x,1.33,z,1.38,1.91,1,0,a);
      outer.box(magma,x,1.98,z,1.37,.139,1.12,0,a);
      outer.box(night,x,2.31,z,1.15,.55,1.02,0,a);
      outer.box(brick,x,2.62,z,.68,.21,1.02,0,a);
    }
    flue(outer,s*4.16,.01,.1,3.58,.858);
    torch(outer,s*4.16,4.31,.01,.81);
    flue(outer,s*2.69,3.58,.1,2.82,.798);
    for(let i=0;i<3;i++) blade(outer,s,3.11+i*.54,1.19,-2.15+i*.54,2.35+i*.72,.514,.255);
  }
  for(let j=0;j<5;j++) {
    outer.box(char,0,.84-j*.164,3.41+.38*j,1.99+j*.186,.32,.46);
    outer.box(brass,0,.986-j*.164,3.49+.38*j,1.99+j*.186,.049,.17);
  }
  // The final level adds two immense inward-curving horns, a sunburst
  // above the core and a gilded drawbridge housing.
  for(const s of [-1,1]) {
    const horn=[[s*3.98,2.45,-1.37],[s*4.81,5.67,-1.81],[s*4.42,7.91,-2.03],[s*2.94,9.46,-2.69]];
    crown.stem(night,horn,1.19,.02,6,9);
    crown.stem(brass,horn.map(([x,y,z],i)=>[x-s*(.35-i*.113),y+.06,z+.93-i*.295]),.254,.023,5,9);
    crown.stem(fire,horn.map(([x,y,z],i)=>[x+s*(.36-i*.115),y+.1,z+.88-i*.275]),.181,.009,6,9);
    blade(crown,s,3.38,2.1,-1.2,4.67,.73,.17);
    blade(crown,s,4.16,2.79,-2,4.24,.63,.32);
    torch(crown,s*2.68,3.55,3.59,.782);
    crown.box(brass,s*1.35,2.27,3.998,.48,3.45,.74,0,0,s*.22);
    crown.box(fire,s*.783,4.04,3.86,.43,2.47,.416,0,0,s*.85);
    crown.box(hot,s*.76,4.07,4.102,.132,2.44,.19,0,0,s*.85);
  }
  for(let i=-3;i<=3;i++) {
    const a=i*.352;
    crown.group(sin(a)*2.74,6.53+cos(a)*2.39,-1.61-cos(a)*1.91,0,()=>{
      crown.drum(brass,0,.42,0,.012,.404,1.39,4);
      crown.drum(fire,0,-.445,0,.401,.014,.426,4);
    },i===0?1.36:1,-.73,-a);
  }
  const grow=growKeep(core.finish(parent),outer.finish(parent),crown.finish(parent));
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  return (t,rank,portrait,work)=>{
    grow(t,rank,portrait,work);
    const scale=.848+(rank+(quiet.matches?0:work))*.065;
    const phase=quiet.matches?0:t;
    heartMesh.position.set(0,(6.48+.138*sin(phase*1.77))*scale,-1.07*scale);
    heartMesh.rotation.y=phase*.51;
    heartMesh.scale.setScalar(scale);
  };
}
