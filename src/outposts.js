import {SEAT_COLORS,SEAT_SHADES,SEAT_LIGHTS} from "./team-colors.js";
import {bloom} from "./stages.js";
import * as T from "three";
import {Ink,arc,ink,plum,cream,mint} from "./ink.js";
import {postZ} from "./sites.js";
import {TOWER} from "./battle.js";
import {modelPicker} from "./keep-picking.js";
import {towerArt} from "./tower-art.js";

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
// each model keeps four-player maps compact.
export function enamel(model,colors,swatch=mint) {
  const key=new T.Color(swatch);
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
  return (site,inSight,slot=site.side)=>{
    const {side,hp,max}=site;
    const known=inSight && hp>0 && max>0 && side!==null;
    const fraction=known?hp/max:1;
    const impact=known&&site.hit>0?Math.min(1,site.hit/.19):0;
    wall.visible=side!==null;
    if(wall.visible){
      paint(slot);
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

// Four swept fabric sails stretched between the tips of a blacklight
// lantern. Split the face at the ridge so each pane catches its own light.
// The central fold carries the owner's color.
const glow="#cdf7ef", shadow="#107476";
function jewel(k,wide,tall,open=false) {
  const face=new T.BufferGeometry();
  function pane(color,a,b,c) {
    if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0])) [b,c]=[c,b];
    face.setAttribute("position",new T.Float32BufferAttribute([...a,...b,...c],3));
    face.computeVertexNormals();
    k.add(face,color,0,0,0,1,1,1);
  }
  const radius=wide*.41;
  for(const i of [-1,1]) for(const j of [-1,1]) {
    const x=i*wide,y=j*tall;
    const tip=[0,y,0],elbow=[x,0,0],hip=[x*.48,y*(open?.54:.39),radius*.39];
    const foot=[x*.7,0,radius*.73],neck=[x*.244,y*.455,radius*.84];
    const center=[0,0,radius*1.28],rim=[x*.29,0,radius*1.23];
    // Candy-colored border around dark glazing, bright seams down the middle.
    pane(i*j>0?"#ff508d":"#62e7ff",tip,hip,neck);
    pane(i*j>0?"#ff985b":"#785bff",hip,elbow,foot);
    pane(i*j>0?"#e4359d":"#5230a2",hip,neck,foot);
    pane(open?ink:i===j?shadow:mint,tip,neck,center);
    pane(open?dark:i===j?mint:glow,neck,rim,center);
    pane(j===1?mint:shadow,neck,foot,rim);
    if(!open) pane(i===j?mint:glow,tip,[0,0,radius*1.38],[x*.153,0,radius*1.27]);
    k.pen=.037;
    k.stem(ink,[tip,hip,elbow],.072,.059,6,4);
    k.stem(j===1?cap:mint,[[0,y,.069],[hip[0],hip[1],hip[2]+.079],[x,0,.072]],.033,.036,5,4);
  }
  face.dispose();
  k.pen=.028;
  for(const dir of [-1,1]) {
    k.stem(ink,[[dir*wide,0,.034],[dir*wide*.57,0,radius*.96],[0,0,radius*1.32]],.047,.042,6,4);
    k.orb(cap,dir*wide,0,.023,.083,.088,.086,0,0,0,7);
  }
  k.stem(open?mint:cream,[[0,-tall,.014],[0,0,radius*1.41],[0,tall,.014]],open?.059:.03,.024,6,6);
  diamond(k,cream,0,0,radius*1.44,.188);
}

// Each tier unfolds from its lower joint. Pitch the spine toward the
// camera to expose all three silhouettes even in the higher portrait view.
function makeTower(parent,tints) {
  const k=new Ink();
  k.pen=.061;
  k.drum(dark,0,.82,0,.79,1.11,1.05,8);
  k.drum(mint,0,1.2,0,.948,1.01,.28,8);
  k.drum(brass,0,1.39,0,1.04,.99,.11,8);
  k.drum(ink,0,1.48,0,.88,1.05,.16,8);
  k.ring(mint,0,1.59,0,.76,.076,Math.PI/2);
  for(const i of [-1,1]) {
    k.stem(dark,[[.79*i,1.13,.13],[1.05*i,1.75,.34],[1.14*i,2.44,.29]],.217,.063,7,7);
    k.stem(mint,[[.79*i,1.3,.32],[1.009*i,1.86,.49],[1.14*i,2.44,.36]],.094,.035,6,7);
    k.orb(cap,i*1.14,2.4,.28,.114);
  }
  const body=k.finish(parent),paint=enamel(body,tints);
  body.name="watchtower";
  const mast=new T.Group();
  body.add(mast);
  mast.position.y=3.48;
  mast.rotation.x=-.61;
  const tiers=[
    [-1.737,.658,.463,false],
    [0,1.01,1.286,false],
    [1.807,.669,.525,true]
  ].map(([y,width,height,open])=>{
    const lamp=new Ink();
    jewel(lamp,width,height,open);
    lamp.drum(brass,0,height,0,.083,.11,.164,7);
    lamp.orb(cream,0,height+.074,0,.091);
    const gem=lamp.finish(mast);
    const tint=enamel(gem,tints),shine=enamel(gem,SEAT_LIGHTS,glow),depth=enamel(gem,SEAT_SHADES,shadow);
    return {gem,tint,shine,depth,y,height};
  });
  const light=bloom(mast,0,0,-.32,4.91,"#ffffff");
  const core=bloom(mast,0,0,.71,2.24,"#ffffff");
  const decorate=towerArt(mast);
  return (site,progress,hit,inSight,slot,time,faction)=>{
    body.visible=slot!==null && progress>0;
    if(!body.visible) return;
    paint(slot);
    const rise=calm.matches&&!site.built?.36:progress;
    body.scale.y=Math.min(1,.3+rise*3.5);
    const recoil=site.recoil??Math.max(0,(site.cooldown||0)-(TOWER.period-.24));
    const kick=!calm.matches&&inSight&&site.hp>0?Math.min(1,recoil/.24):0;
    const wave=calm.matches?0:Math.sin(time*1.46+(site.z||0));
    mast.rotation.z=hit*.078;
    for(const [i,{gem,tint,shine,depth,y,height}] of tiers.entries()) {
      const unfold=Math.min(1,Math.max(0,(rise-.16-i*.265)/.31));
      gem.visible=unfold>0;
      if(!gem.visible) continue;
      tint(slot);shine(slot);depth(slot);
      const h=unfold*unfold*(3-2*unfold);
      gem.position.y=y-height*(1-h)+wave*.039-kick*.11;
      gem.rotation.y=wave*(i===1?.126:-.14);
      gem.scale.set(.45+.55*h+.138*kick,Math.max(.01,h)-kick*h*.073,1);
    }
    light.material.color.set(tints[slot]);
    light.material.opacity=(.65+wave*.055+kick*.25)*rise;
    core.material.color.copy(light.material.color);
    core.material.opacity=(.55+wave*.103+kick*.39)*rise;
    core.position.y=wave*.039-kick*.11;
    core.visible=tiers[1].gem.visible;
    decorate(faction,rise,calm.matches?0:time);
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
  const tints=SEAT_COLORS;
  const flag=standard(pole,mint),flagColor=enamel(flag,["#e8d7ff",...tints]);
  const protect=ward(root,tints),watch=makeTower(root,tints);
  const frame=new Ink();
  arc(4,t=>{
    const x=1.04*Math.cos(t),r=1.04*Math.sin(t);
    frame.box("#cf8965",x,1.74,r,.106,3,.106);
    frame.stem("#e6b275",[[x,.42,r],[x*.5-r*.5,1.79,r*.5+x*.5],[-r,3.1,x]],.062);
  });
  frame.ring("#ffce71",0,2.12,0,1.12,.086,Math.PI/2);
  const scaffold=frame.finish(root);
  const animate=(time,site,portrait,known=true,inSight=true,slot=site.side,faction=null)=>{
    root.visible=known;
    if(!known) return;
    root.position.set(x,0,postZ(z,portrait));
    root.rotation.y=portrait?-Math.PI/2:0;
    const progress=site.built?1:site.remaining?1-site.remaining/TOWER.build:0;
    pole.visible=!(site.built||site.remaining);
    scaffold.visible=site.remaining>0;
    const idx=slot===null?0:slot+1;
    flagColor(idx);
    flag.rotation.y=calm.matches?0:.154*Math.sin(2.02*time+z);
    const hit=protect(site,inSight,slot);
    pole.rotation.z=-hit*.109;
    watch(site,progress,hit,inSight,slot,time,faction);
  };
  const contains=modelPicker(root);
  return {animate,pick:(...args)=>root.visible && contains(...args)};
}
