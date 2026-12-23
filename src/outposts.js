import {SEAT_COLORS,SEAT_SHADES,SEAT_LIGHTS} from "./team-colors.js";
import {bloom} from "./stages.js";
import * as T from "three";
import {ink,cream,mint} from "./ink.js";
import {SiteMetal as Ink} from "./site-metal.js";
import {Masonry,PLAIN,STONE,LOOM,IRON,ROUGH,COURT,OAK,recolor} from "./masonry.js";
import {house,opening,pair,radial} from "./stonecraft.js";
import {ease} from "./fortify.js";
import {postZ} from "./sites.js";
import {TOWER} from "./battle.js";
import {modelPicker} from "./keep-picking.js";
import {towerArt} from "./tower-art.js";

const amber="#ffde62",dark="#362154";
const calm=matchMedia("(prefers-reduced-motion: reduce)");

// A broad, notched pennant with an inlaid four-point star. Pitch the
// cloth towards the camera so both tails still read on small screens.
function standard(parent,tint) {
  const cloth=new Masonry();
  const at=(u,v,d=0)=>{
    const height=.65+.106*Math.sin(6.6*u)-.066*u;
    return [-.397+1.794*u-.447*(1-Math.abs(v*2-1))*Math.pow(u,4),
      height-v*1.268,.078+.158*u*Math.sin(u*5.38+v*.88)+d];
  };
  for(let i=0;i<16;i++) {
    const a=i/16,b=(i+1)/16;
    for(const [lo,hi,color] of [[0,.049,amber],[.049,.5,tint],[.5,.946,tint],[.946,1,amber]]) {
      cloth.face(color,[at(a,hi),at(b,hi),at(b,lo),at(a,lo)],LOOM);
    }
  }
  for(const [r,c,d] of [[.244,ink,.036],[.155,cream,.061]]) {
    cloth.face(c,[at(.321-r,.5,d),at(.321,.5+r*1.366,d),at(.321+r,.5,d),at(.321,.5-r*1.366,d)],LOOM);
  }
  const model=cloth.finish(parent,"bridge-standard");
  model.position.set(0,2.496,.042);model.rotation.x=-.56;
  return model;
}
export function enamel(model,colors,swatch=mint) {
  return recolor(model.children[0],colors,swatch);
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
    for(const s of pair) {
      k.box("#503866",s*w*.46,.387,.192,.063,.628,.081,-.107);
      k.box(cap,s*w*.446,.219,.252,.056,.073,.054);
    }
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
    for(const s of pair) k.box(brass,s*w*.412,h-.199,.193,.068,.293,.064);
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
  const wall=k.finish(root,true),paint=enamel(wall,colors);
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
  const body=k.finish(parent,true),paint=enamel(body,tints);
  const housing=new Masonry(),p=house(1);
  housing.drum(dark,0,.79,0,.866,1.123,.862,10,STONE);
  radial(housing,10,.952,i=>{
    housing.box("#56406d",0,.753,0,.44,.827,.215,STONE,0,-.235);
    housing.box("#bf8b74",0,1.042,-.055,.421,.057,.202,IRON);
    opening(housing,p,0,.565,.124,.181,.369,i%2?"lit":"slit");
    housing.beam("#b289ac",[.252,.447,.208],[.235,1.131,-.022],.07,.082,IRON);
  });
  housing.drum("#352141",0,1.666,0,.347,.672,.238,10,IRON);
  for(const s of pair) {
    housing.beam("#674365",[s*.582,1.512,-.341],[s*.222,2.95,-.317],.103,.118,IRON);
    housing.beam("#dd9c55",[s*.571,1.654,-.289],[s*.245,2.66,-.25],.035,.029,IRON);
    housing.beam("#8e5970",[s*.148,1.559,.093],[s*.875,2.249,.316],.087,.104,IRON);
  }
  housing.mesh(body,"tower-housing",true);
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
    const gem=lamp.finish(mast,true);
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
    body.position.y=-.964*(1-ease(rise/.32));
    const recoil=site.recoil??Math.max(0,(site.cooldown||0)-(TOWER.period-.24));
    const kick=!calm.matches&&inSight&&site.hp>0?Math.min(1,recoil/.24):0;
    const wave=calm.matches?0:Math.sin(time*1.46+(site.z||0));
    mast.position.y=3.48-parent.position.y;
    for(const [i,{gem,tint,shine,depth,y,height}] of tiers.entries()) {
      const unfold=Math.min(1,Math.max(0,(rise-.16-i*.265)/.31));
      gem.visible=unfold>0;
      if(!gem.visible) continue;
      tint(slot);shine(slot);depth(slot);
      const h=unfold*unfold*(3-2*unfold);
      gem.position.y=y-height*(1-h)-kick*.071;
      gem.rotation.x=(1-h)*1.146;
      gem.rotation.y=wave*(i===1?.046:-.062);
    }
    light.material.color.set(tints[slot]);
    light.material.opacity=(.65+wave*.055+kick*.25)*rise;
    core.material.color.copy(light.material.color);
    core.material.opacity=(.55+wave*.103+kick*.39+hit*.125)*rise;
    core.position.y=-kick*.071;
    core.visible=tiers[1].gem.visible;
    decorate(faction,rise,calm.matches?0:time);
  };
}

export function outpost(scene,{x,z},players=2,deck=.16) {
  const base=new Masonry();
  base.drum("#2d253f",0,-.45,0,1.018,1.233,1.443,10,STONE);
  base.drum("#815b86",0,.114,0,1.144,.957,.369,10,STONE);
  base.drum("#bd7657",0,.221,0,1.166,1.087,.061,10,IRON);
  base.drum("#a790ad",0,.291,0,1.146,1.163,.092,10,ROUGH);
  base.drum("#41284e",0,.333,0,1.092,1.124,.074,10,COURT);
  base.drum("#755079",0,.363,0,.85,.86,.047,10,COURT);
  radial(base,10,.984,i=>{
    base.box("#42304c",0,-.336,.042,.161,1.123,.159,STONE,0,-.156);
    base.box("#dfa35f",0,.365,0,.323,.073,.071,IRON);
    base.box(i%2?amber:cream,0,.384,-.194,.116,.063,.113,PLAIN,.785);
  });
  const root=base.finish(scene,"bridge-pier",true);
  const staff=new Ink();
  staff.drum(dark,0,.56,0,.33,.5,.45,8);
  staff.drum(amber,-.12,.77,0,.19,.244,.14);
  staff.stem(cream,[[-.12,.75,0],[-.43,2,0],[-.46,3.22,0]],.097,.059);
  staff.orb(amber,-.46,3.26,0,.171,.245,.17);
  for(const h of [.917,1.071,1.939,3.062]) {
    const x=-.13-.331*Math.min(1,(h-.622)*.517);
    staff.drum("#b76a4f",x,h,0,.126,.128,.106,7);
    staff.drum(amber,x,h+.047,0,.131,.127,.036,7);
  }
  const pole=staff.finish(root,true);
  const tints=SEAT_COLORS;
  const flag=standard(pole,mint),flagColor=enamel(flag,["#e8d7ff",...tints]);
  const protect=ward(root,tints),watch=makeTower(root,tints);
  const frame=new Masonry();
  radial(frame,4,1.113,()=>{
    frame.box("#b57248",0,1.816,0,.093,3.264,.114,OAK);
    for(const h of [.71,1.974,3.213]) {
      frame.beam("#cb956b",[0,h,0],[1.113,h,-1.113],.068,.133,OAK);
      frame.box("#553b58",0,h,0,.154,.149,.149,IRON);
    }
    frame.beam("#e6b075",[0,.437,0],[1.113,2.013,-1.113],.062,.084,OAK);
    frame.beam("#ce9260",[0,3.232,0],[1.113,2.007,-1.113],.079,.093,OAK);
  });
  const scaffold=frame.mesh(root,"tower-scaffold");
  const animate=(time,site,portrait,known=true,inSight=true,slot=site.side,faction=null)=>{
    root.visible=known;
    if(!known) return;
    root.position.set(x,Math.max(0,deck-.19),postZ(z,portrait));
    root.rotation.y=portrait?-Math.PI/2:0;
    const progress=site.built?1:site.remaining?1-site.remaining/TOWER.build:0;
    pole.visible=!(site.built||site.remaining);
    scaffold.visible=site.remaining>0;
    const idx=slot===null?0:slot+1;
    flagColor(idx);
    flag.rotation.y=calm.matches?0:.154*Math.sin(2.02*time+z);
    const hit=protect(site,inSight,slot);
    pole.rotation.z=-hit*.034;
    watch(site,progress,hit,inSight,slot,time,faction);
  };
  const contains=modelPicker(root,true);
  return {animate,pick:(...args)=>root.visible && contains(...args)};
}
