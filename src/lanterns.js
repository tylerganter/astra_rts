import {teamColors} from "./team-colors.js";
import * as T from "three";
import {Ink,cream} from "./ink.js";
import {bloom,paintedSprite} from "./stages.js";
import {bodyHeight} from "./targeting.js";
import {TAU} from "./geometry.js";

const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const pearl="#cdffff",aqua="#4eeeff",rose="#ff8cf4",indigo="#6951df",lilac="#c299ff";

// Suspended jellyfish. A glass bell and wire ribs sit over the neon core.
// The longer droplights sway a little later than the bell at the top.
function lantern(scene,sign,reach,large,watch=null) {
  const mount=new T.Group(),jelly=new T.Group();
  scene.add(mount); mount.add(jelly);
  const lamps=new Ink(), fabric=new Ink();
  const shell=new T.Mesh(new T.SphereGeometry(1.22,22,11,0,TAU,0,1.53),
    new T.MeshBasicMaterial({color:0x55e7ff,transparent:true,opacity:.32,depthWrite:false}));
  shell.scale.y=.78;jelly.add(shell);
  fabric.pen=.033;
  fabric.orb("#5745ac",0,.09,0,1.18,.24,1.173,0,0,0,20);
  fabric.orb("#ae68e9",0,.26,0,.933,.461,.96);
  fabric.orb("#fb74d9",0,.436,0,.601,.398,.631);
  fabric.orb("#ffe2f4",0,.677,.111,.348,.236,.372);
  lamps.pen=0;
  lamps.ring(aqua,0,.014,0,1.21,.044,Math.PI/2,0,0,28);
  lamps.ring(rose,0,.104,0,1.19,.026,Math.PI/2,0,0,28);
  if (watch) {
    fabric.eye(0,.485,.774,.512,"#70fdec");
    lamps.ring(watch,0,-.143,0,1.32,.079,Math.PI/2,0,0,28);
  } else {
    // A clamp and braided cord lead to the dark boughs.
    lamps.stem("#7255af",[[0,.89,0],[-sign*.58,1.85,-.22],[-sign*2.1,2.94,-.3]],.027,.022,5,8);
    fabric.drum(indigo,0,1,0,.1,.175,.218,6);
  }
  for(let j=0;j<10;j++) {
    const angle=j*TAU/10, cs=Math.cos(angle),sn=Math.sin(angle);
    const points=Array.from({length:8},(_,i)=>{
      const p=i/7*Math.PI*.5,d=1.222*Math.sin(p);
      return [d*sn,.954*Math.cos(p),cs*d];
    });
    lamps.stem(j%2?lilac:aqua,points,.024,.022,4,8);
    lamps.orb(pearl,...points[4],.056);
    lamps.orb(cream,...points[7],.066);
    fabric.orb(j%2?"#7275e6":"#9e63df",sn*.984,-.128,cs*.978,.289,.231,.232,0,angle,0,8);
  }
  // Smaller summoned lights sway as one bundle to keep their render cost low.
  const bundle=watch?new Ink():null;
  for(const j of [-1,0,1]) {
    const tail=bundle||new Ink();
    tail.pen=.018;
    for(let k=0;k<8;k++) {
      const dx=Math.sin(k*1.965+j)*.085;
      const x=j*(.397-k*.012)+dx;
      const y=-.13-k*(j?.303:.348);
      const d=.245-k*.017;
      tail.orb(j===0?k%2?rose:"#dc84df":k%2?"#7090e9":"#9283f9",x,y,j*-.08,d,.347,d*.75,.1,j*.375,dx*4.7,7);
    }
    if(!bundle) tail.finish(jelly).name="ribbon";
  }
  for(let j=0;j<7;j++) {
    const t=(j-3)*.486,x=Math.sin(t)*1.187,z=Math.cos(t)*1.17;
    const length=2.64+Math.sin(j*2.52)*.53;
    const cord=bundle||new Ink();
    cord.pen=.003;
    const pt=u=>[(bundle?x:0)+.087*Math.sin(u*4.91+j+sign),-u*length-(bundle?.11:0),(bundle?z:0)-u*.211];
    cord.stem("#52a6d2",Array.from({length:11},(_,i)=>pt(i*.1)),.015,.012,4,10);
    for(let n=0;n<=7;n++) cord.orb(n%2?aqua:pearl,...pt(n/7),n===7?.082:.052,.067,.052,0,0,0,6);
    if(!bundle) {
      const thread=cord.finish(jelly);
      thread.position.set(x,-.11,z);
      thread.name="ribbon";
    }
  }
  if(bundle) bundle.finish(jelly).name="ribbon";
  lamps.finish(jelly);fabric.finish(jelly);
  const glow=bloom(jelly,0,.47,.961,3.72,"#ff40d4",.77);
  const strands=jelly.children.filter(el=>el.name==="ribbon");
  const spill=paintedSprite(mount,c=>{
    const g=c.createRadialGradient(.5,.5,.04,.5,.5,.48);
    g.addColorStop(0,"#97b4f9a0");g.addColorStop(.39,"#5955e055");g.addColorStop(1,"#5431d400");
    c.fillStyle=g;c.fillRect(0,0,1,1);
  },96,0,-3.5,-.6,6.6,3.6);
  return (time,portrait,point)=>{
    if(watch) {
      mount.visible=!!point;
      if (!point) return;
      mount.scale.setScalar(.745);
      mount.position.set(point.x,bodyHeight("watch"),point.z);
    }
    const t=reduced.matches?sign:time+sign*3;
    // The two corners form a diagonal so neither gate competes with a lantern.
    mount.rotation.y=portrait?-Math.PI/2:0;
    if(!watch && portrait) mount.position.set(sign*reach,4.61,sign*(large?29.4:12.484));
    else if(!watch) mount.position.set(sign*(large?50.7:25.22),4.35,sign===1?-10.14:13.48);
    jelly.scale.setScalar(portrait?.94:.918);
    jelly.rotation.x=portrait?-.432:-.382;
    jelly.position.y=.146*Math.sin(t*1.476);
    jelly.rotation.z=.062*Math.sin(t*.973);
    for(let i=0;i<strands.length;i++) {
      strands[i].rotation.z=.116*Math.sin(t*1.48+i*.4)-.058;
      strands[i].rotation.x=.052*Math.cos(t*1.58+i*.75);
    }
    glow.material.opacity=watch?.32+.097*Math.sin(t*1.64):.66+.105*Math.sin(t*1.64);
    spill.material.opacity=.47+.12*Math.cos(t*1.21);
  };
}
export function lanterns(scene,map) {
  // Leave space around both potential pairs of woodland clearings.
  const large=map?.scale>1,reach=large?40:map?.slug==="prism"?10.7:14.46;
  const lamps=[lantern(scene,-1,reach,large),lantern(scene,1,reach,large)];
  // Allocate only when a jelly is spotted. Recasts reuse the same rig.
  const sentries=new Map();
  return (time,portrait,battle)=>{
    for(const lamp of lamps) lamp(time,portrait);
    for(const j of battle.jellies) if (!sentries.has(j.side) && battle.visible(battle.player,j)) {
      sentries.set(j.side,lantern(scene,(j.side&1)?-1:1,0,false,teamColors(map)[j.side]));
    }
    for(const [side,draw] of sentries) {
      draw(time,portrait,battle.jellies.find(j=>j.side===side && battle.visible(battle.player,j)));
    }
  };
}
