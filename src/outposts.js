import {SEAT_COLORS} from "./team-colors.js";
import * as T from "three";
import {Ink,arc,ink,plum,cream,mint,pop} from "./ink.js";
import {postZ} from "./sites.js";
import {TOWER} from "./battle.js";
import {modelPicker} from "./keep-picking.js";

const amber="#ffde62",dark="#362154",pearl="#ebeaff";
const calm=matchMedia("(prefers-reduced-motion: reduce)");

// A broad, notched pennant with an inlaid four-point star. Pitch the
// cloth towards the camera so both tails still read on small screens.
function standard(parent,tint) {
  const flag=new Ink(), shape=new T.Shape();
  shape.moveTo(-.39,.66);
  shape.bezierCurveTo(.32,.97,.42,.19,1.39,.62);
  shape.lineTo(.88,-.04);
  shape.lineTo(1.38,-.67);
  shape.bezierCurveTo(.53,-1.03,.21,-.22,-.39,-.59);
  shape.closePath();
  const cloth=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:.1,curveSegments:7});
  flag.group(0,2.49,.076,0,()=>{
    flag.pen=.05;
    flag.add(cloth,tint,0,0,0,1,1,1);
    flag.box(ink,.18,.06,.137,.532,.532,.048,0,0,.785);
    flag.box(cream,.18,.06,.175,.28,.28,.049,0,0,.785);
  },1,-.59);
  cloth.dispose();
  return flag.finish(parent);
}
function makeTower(parent,side,tint) {
  const k=new Ink();
  k.drum(dark,0,.72,0,.76,1.13,1.05,8);
  k.drum(tint,0,1.11,0,.85,.85,.21,8);
  k.drum(["#334574","#c5a3e9","#9f4136","#58389e"][side],0,1.72,0,.74,.8,1.32,8);
  arc(6,t=>{
    const x=Math.sin(t),z=Math.cos(t);
    k.orb(ink,x*.74,1.75,z*.74,.11,.34,.13);
    k.orb(amber,x*.8,1.82,z*.8,.063,.21,.08);
  });
  k.drum(ink,0,2.45,0,1.15,.78,.5,10);
  k.drum(tint,0,2.74,0,1.08,1.15,.22,10);
  if(side===2) {
    // A sun wheel over a sandstone watch post.
    arc(8,t=>k.box(tint,.82*Math.sin(t),2.96,.82*Math.cos(t),.33,.42,.24,0,t));
    k.drum("#af5026",0,3.35,0,.26,.35,.85,6);
    k.ring(tint,0,3.83,0,.52,.12);
    k.orb(cream,0,3.83,0,.32,.32,.27);
  } else if(side===3) {
    // A little crescent encloses a floating star.
    for(const s of [-1,1]) {
      k.stem(tint,[[s*.4,2.9,0],[s*.89,3.46,0],[s*.74,4.05,0],[s*.47,4.45,0]],.28,.024);
    }
    k.drum(pearl,0,3.89,0,.015,.38,.66,4);
    k.drum(tint,0,3.27,0,.38,.015,.58,4);
  } else if(side===1) {
    for(const s of [-1,1]) {
      k.drum(pearl,s*.71,3.44,0,.018,.32,1.27,5,0,0,-s*.24);
      k.stem(tint,[[s*.97,2.66,.3],[s*.63,3.46,.36],[0,4.23,0]],.146,.044);
    }
    k.drum(pearl,0,3.88,0,.036,.48,1.45,5);
    k.drum(tint,0,3.07,0,.49,.29,.48,5);
  } else {
    arc(6,t=>k.box("#412066",.84*Math.sin(t),2.96,.84*Math.cos(t),.45,.47,.36,0,t));
    for(const s of [-1,1]) {
      k.stem(tint,[[s*.87,2.98,0],[s*.72,3.71,-.2],[s*.29,4.03,0],[s*.16,4.45,0]],.178,.009);
    }
    k.orb("#c0fa57",0,3.52,0,.45,.58,.45);
  }
  k.ring(amber,0,2.86,0,.9,.061,Math.PI/2);
  return k.finish(parent);
}

export function outpost(scene,{x,z},players=2) {
  const base=new Ink();
  base.drum(ink,0,-.16,0,1.29,.94,.53,12);
  base.drum("#8664a1",0,.13,0,1.14,1.26,.34,12);
  base.drum(plum,0,.321,0,1.04,1.04,.07,12);
  base.ring("#f4b282",0,.375,0,.96,.055,Math.PI/2);
  arc(6,t=>base.box(cream,Math.sin(t)*.7,.36,Math.cos(t)*.7,.142,.08,.14,0,t+.785));
  const root=base.finish(scene);
  const staff=new Ink();
  staff.drum(dark,0,.56,0,.33,.5,.45,8);
  staff.drum(amber,-.12,.77,0,.19,.244,.14);
  staff.stem(cream,[[-.12,.75,0],[-.43,2,0],[-.46,3.22,0]],.097,.059);
  staff.orb(amber,-.46,3.26,0,.171,.245,.17);
  const pole=staff.finish(root);
  const tints=players>2?SEAT_COLORS.slice(0,players):[mint,pop];
  const flags=[players>2?cream:amber,...tints].map(color=>standard(pole,color));
  const watch=tints.map((tint,i)=>makeTower(root,i,tint));
  const frame=new Ink();
  arc(4,t=>{
    const x=1.04*Math.cos(t),r=1.04*Math.sin(t);
    frame.box("#cf8965",x,1.74,r,.106,3,.106);
    frame.stem("#e6b275",[[x,.42,r],[x*.5-r*.5,1.79,r*.5+x*.5],[-r,3.1,x]],.062);
  });
  frame.ring("#ffce71",0,2.12,0,1.12,.086,Math.PI/2);
  const scaffold=frame.finish(root);
  const animate=(time,site,portrait)=>{
    root.position.set(x,0,postZ(z,portrait));
    root.rotation.y=portrait?-Math.PI/2:0;
    const progress=site.built?1:site.remaining?1-site.remaining/TOWER.build:0;
    pole.visible=!(site.built||site.remaining);
    scaffold.visible=site.remaining>0;
    const idx=site.side===null?0:site.side+1;
    flags.forEach((flag,i)=>flag.visible=i===idx);
    flags[idx].rotation.y=calm.matches?0:.154*Math.sin(2.02*time+z);
    watch.forEach((model,i)=>{
      model.visible=site.side===i && progress>0;
      model.scale.y=calm.matches&&!site.built?.33:.11+.89*progress;
    });
  };
  return {animate,pick:modelPicker(root)};
}
