import {SEAT_COLORS} from "./team-colors.js";
import * as T from "three";
import {Ink,arc,ink,plum,cream,mint,pop} from "./ink.js";
import {postZ} from "./sites.js";
import {TOWER} from "./battle.js";
import {modelPicker} from "./keep-picking.js";

const amber="#ffde62",dark="#362154";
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
// Only recolor the enamel, and only when ownership changes. One copy of
// the stonework and launcher per bridge keeps four-player maps compact.
function enamel(model,colors) {
  const key=new T.Color(mint);
  const color=model.children[0].geometry.attributes.color;
  const palette=colors.map(c=>new T.Color(c));
  const marks=[];
  for(let i=0;i<color.count;i++) {
    if(Math.abs(color.getX(i)-key.r)+Math.abs(color.getY(i)-key.g)+Math.abs(color.getZ(i)-key.b)<.0001)
      marks.push(i);
  }
  let last=-1;
  return owner=>{
    if(owner===last) return;
    const c=palette[owner];
    for(const i of marks) color.setXYZ(i,c.r,c.g,c.b);
    color.needsUpdate=true;
    last=owner;
  };
}

const brass="#e29143", cap="#ffe177", rock="#583d82", violet="#8661ae";
const sparks="#ff7843", ember="#f3404c";
function diamond(k,color,x,y,z,r){
  k.box(color,x,y,z,r,r,.09,0,0,Math.PI/4);
}

// A short crescent of masonry shields the front of each occupied site.
// Cracks in the footing show through where the merlons have been broken.
// Keep the original pick footprint while removing the upper stones.
export function ward(root,colors,grove=false) {
  const k=new Ink(),r=grove?1.30:1.12;
  k.pen=.053;
  const post=(i,fn)=>k.group(0,0,0,i*.495,()=>k.group(0,0,r,0,fn));
  for(let i=-3;i<=3;i++) post(i,()=>{
    const w=r*.49;
    k.box(dark,0,.35,0,w,.59,.34);
    k.box(rock,0,.44,.16,w*.91,.42,.1);
    k.box(brass,0,.21,.206,w,.1,.105);
    k.box("#391e44",0,.685,0,w*.88,.158,.24,.09,0,.11*Math.cos(6*i));
    k.box(ember,-.057,.725,.08,w*.43,.079,.157,0,0,.28);
    k.box(sparks,.073,.774,-.025,w*.42,.08,.18,0,0,-.23);
  });
  const broken=k.indices.length;
  // The gate and rear plates are the last to fall.
  const plate=i=>post(i,()=>{
    const w=r*.47,h=i===0?1.27:Math.abs(i)===1?.87:1.11;
    k.box(i%2?rock:violet,0,(h+.29)/2,0,w,h-.2,.36);
    k.box(mint,0,h-.18,.027,w+.04,.2,.388);
    k.box("#ca9767",0,h,.01,w+.055,.128,.434);
    k.box(mint,0,h+.077,-.009,w-.05,.048,.259);
    if(i) {
      k.box(ink,0,h-.54,.188,.14,.28,.08);
      k.box(cream,0,h-.54,.235,.066,.166,.028);
    } else {
      k.group(0,.948,.309,0,()=>{
        diamond(k,ink,0,0,0,.68);
        diamond(k,brass,0,0,.058,.58);
        diamond(k,mint,0,0,.118,.444);
        diamond(k,cream,-.03,.054,.168,.21);
      },1,-.47);
    }
  });
  [-3,-2,0,3].forEach(plate);
  const chipped=k.indices.length;
  [1,2,-1].forEach(plate);
  const whole=k.indices.length;
  const wall=k.finish(root),paint=enamel(wall,colors);
  wall.name="rampart";
  if(grove) wall.position.z=-.12;
  // A burst of hot chips on impact, or a quiet glow for reduced motion.
  const f=new Ink();
  for(const s of [-1,1]) {
    f.drum(cream,s*1.19,.85,0,.004,.172,.843,4,-.37,0,-s*.57);
    f.drum(sparks,s*.75,.81,.15,.005,.192,.81,4,-.37,0,s*.09);
    diamond(f,cap,s*1.25,.35,0,.222);
    diamond(f,sparks,s*.87,1.18,.05,.201);
  }
  const flash=f.finish(root);
  // Only attach sparks after the static tap targets have been indexed.
  root.remove(flash);
  return (site,inSight)=>{
    const {side,hp,max}=site;
    const known=inSight && hp>0 && max>0 && side!==null;
    const fraction=known?hp/max:1;
    const impact=known&&site.hit>0?Math.min(1,site.hit/.19):0;
    wall.visible=side!==null;
    if(wall.visible){
      paint(side);
      wall.children[0].geometry.setDrawRange(0,fraction<=.32?broken:fraction<=.67?chipped:whole);
    }
    flash.visible=!!impact;
    if(impact) {
      if(!flash.parent) root.add(flash);
      const frame=calm.matches?.5:1-impact;
      flash.position.set(0,(site.built?1.7:.55)+frame*.42,r+.16);
      flash.scale.set(.78+frame*.5,1-frame*.72,1);
    }
    return calm.matches?0:impact;
  };
}

function makeTower(parent,tints) {
  const k=new Ink();
  k.pen=.064;
  k.drum(dark,0,.82,0,.74,1.13,1.25,8);
  k.drum(mint,0,1.22,0,.85,.88,.22,8);
  k.drum(rock,0,1.86,0,.74,.81,1.31,8);
  arc(6,t=>k.group(0,0,0,t,()=>{
    k.box(ink,0,1.84,.748,.241,.731,.18);
    k.box(amber,0,1.94,.819,.135,.41,.104);
    k.box(brass,0,1.57,.806,.346,.117,.231);
    k.box(mint,.43,2.22,.699,.147,.423,.232,.25,.51);
  }));
  k.drum(dark,0,2.53,0,1.15,.79,.54,10);
  k.drum(brass,0,2.74,0,1.21,1.14,.153,10);
  k.drum(mint,0,2.883,0,1.17,1.23,.2,10);
  k.drum(ink,0,3.017,0,1.02,1.1,.1,10);
  arc(6,t=>k.group(0,0,0,t,()=>{
    k.box(rock,0,3.13,.95,.507,.456,.272);
    k.box("#d88859",0,3.34,.95,.561,.12,.305);
  }));
  k.drum(brass,0,3.19,0,.49,.65,.419,8);
  k.drum(dark,0,3.416,0,.42,.45,.164,8);
  const body=k.finish(parent),paint=enamel(body,tints);
  body.name="watchtower";
  const bow=new Ink();
  bow.pen=.056;
  bow.group(0,0,0,0,()=>{
    for(const s of [-1,1]) {
      bow.stem(brass,[[0,.31,.04],[s*.64,.28,.036],[s*1.16,.033,.016],[s*1.52,-.31,0]],.228,.078,7,6);
      bow.stem(mint,[[s*.16,.29,.18],[s*.81,.18,.166],[s*1.23,-.12,.116],[s*1.57,-.21,.069]],.166,.045,7,6);
      bow.stem(cream,[[s*1.52,-.31,.03],[0,-.79,.04]],.042,.042,5,1);
      bow.orb(cap,s*1.52,-.31,.026,.12,.149,.103,0,0,0,6);
      bow.drum(brass,s*.493,.24,.258,.176,.199,.15,8,Math.PI/2);
      bow.drum(ink,s*.493,.24,.344,.069,.09,.08,6,Math.PI/2);
    }
    bow.box(dark,0,-.072,0,.41,1.948,.259);
    bow.box(cap,0,-.061,.181,.209,1.88,.169);
    bow.box(mint,0,-.262,.299,.091,1.516,.095);
    bow.drum(cream,0,.924,.215,.008,.333,.804,4);
    bow.drum(cap,0,.807,.315,.008,.145,.498,4);
    bow.box(brass,0,.505,.202,.553,.136,.331);
    diamond(bow,mint,0,-.837,.264,.352);
  },1,-.91);
  const launcher=bow.finish(body),colorBow=enamel(launcher,tints);
  return (site,progress,hit,inSight)=>{
    body.visible=site.side!==null && progress>0;
    if(!body.visible) return;
    paint(site.side);
    colorBow(site.side);
    const rise=calm.matches&&!site.built?.36:progress;
    body.position.y=(rise-1)*3.38;
    launcher.visible=site.built||rise>.77;
    launcher.scale.x=site.built?1:Math.max(.05,(rise-.77)/.23);
    const recoil=site.recoil??Math.max(0,(site.cooldown||0)-(TOWER.period-.24));
    const kick=!calm.matches&&inSight&&site.hp>0?Math.min(1,recoil/.24):0;
    launcher.position.set(0,3.53-.17*kick,.31*kick);
    launcher.rotation.y=(site.side%2?1:-1)*.615;
    launcher.rotation.z=hit*.083;
  };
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
  const protect=ward(root,tints),watch=makeTower(root,tints);
  const frame=new Ink();
  arc(4,t=>{
    const x=1.04*Math.cos(t),r=1.04*Math.sin(t);
    frame.box("#cf8965",x,1.74,r,.106,3,.106);
    frame.stem("#e6b275",[[x,.42,r],[x*.5-r*.5,1.79,r*.5+x*.5],[-r,3.1,x]],.062);
  });
  frame.ring("#ffce71",0,2.12,0,1.12,.086,Math.PI/2);
  const scaffold=frame.finish(root);
  const animate=(time,site,portrait,known=true,inSight=true)=>{
    root.visible=known;
    if(!known) return;
    root.position.set(x,0,postZ(z,portrait));
    root.rotation.y=portrait?-Math.PI/2:0;
    const progress=site.built?1:site.remaining?1-site.remaining/TOWER.build:0;
    pole.visible=!(site.built||site.remaining);
    scaffold.visible=site.remaining>0;
    const idx=site.side===null?0:site.side+1;
    flags.forEach((flag,i)=>flag.visible=i===idx);
    flags[idx].rotation.y=calm.matches?0:.154*Math.sin(2.02*time+z);
    const hit=protect(site,inSight);
    pole.rotation.z=-hit*.109;
    watch(site,progress,hit,inSight);
  };
  const contains=modelPicker(root);
  return {animate,pick:(...args)=>root.visible && contains(...args)};
}
