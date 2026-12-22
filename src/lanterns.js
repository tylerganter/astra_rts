import {paletteSlots,SEAT_COLORS} from "./team-colors.js";
import {disco} from "./disco.js";
import * as T from "three";
import {Ink,cream} from "./ink.js";
import {bloom,paintedSprite} from "./stages.js";
import {bodyHeight} from "./targeting.js";
import {TAU} from "./geometry.js";

const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const pearl="#cdffff",aqua="#4eeeff",rose="#ff8cf4",lilac="#c299ff";

// Suspended jellyfish. A glass bell and wire ribs sit over the neon core.
// The longer droplights sway a little later than the bell at the top.
function watchJelly(scene,slot) {
  const sign=slot%2?-1:1;
  const mount=new T.Group(),jelly=new T.Group();
  scene.add(mount); mount.add(jelly);
  mount.name="watch-jelly";
  mount.scale.setScalar(.745);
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
  fabric.eye(0,.485,.774,.512,"#70fdec");
  lamps.ring(SEAT_COLORS[slot],0,-.143,0,1.32,.079,Math.PI/2,0,0,28);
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
  const bundle=new Ink();
  for(const j of [-1,0,1]) {
    const tail=bundle;
    tail.pen=.018;
    for(let k=0;k<8;k++) {
      const dx=Math.sin(k*1.965+j)*.085;
      const x=j*(.397-k*.012)+dx;
      const y=-.13-k*(j?.303:.348);
      const d=.245-k*.017;
      tail.orb(j===0?k%2?rose:"#dc84df":k%2?"#7090e9":"#9283f9",x,y,j*-.08,d,.347,d*.75,.1,j*.375,dx*4.7,7);
    }
  }
  for(let j=0;j<7;j++) {
    const t=(j-3)*.486,x=Math.sin(t)*1.187,z=Math.cos(t)*1.17;
    const length=2.64+Math.sin(j*2.52)*.53;
    const cord=bundle;
    cord.pen=.003;
    const pt=u=>[x+.087*Math.sin(u*4.91+j+sign),-u*length-.11,z-u*.211];
    cord.stem("#52a6d2",Array.from({length:11},(_,i)=>pt(i*.1)),.015,.012,4,10);
    for(let n=0;n<=7;n++) cord.orb(n%2?aqua:pearl,...pt(n/7),n===7?.082:.052,.067,.052,0,0,0,6);
  }
  const ribbon=bundle.finish(jelly);
  lamps.finish(jelly);fabric.finish(jelly);
  const glow=bloom(jelly,0,.47,.961,3.72,"#ff40d4",.77);
  const spill=paintedSprite(mount,c=>{
    const g=c.createRadialGradient(.5,.5,.04,.5,.5,.48);
    g.addColorStop(0,"#97b4f9a0");g.addColorStop(.39,"#5955e055");g.addColorStop(1,"#5431d400");
    c.fillStyle=g;c.fillRect(0,0,1,1);
  },96,0,-3.5,-.6,6.6,3.6);
  return (time,portrait,point)=>{
    mount.visible=!!point;
    if(!point) return;
    mount.position.set(point.x,bodyHeight("watch"),point.z);
    const t=reduced.matches?sign:time+sign*3;
    mount.rotation.y=portrait?-Math.PI/2:0;
    jelly.scale.setScalar(portrait?.94:.918);
    jelly.rotation.x=portrait?-.432:-.382;
    jelly.position.y=.146*Math.sin(t*1.476);
    jelly.rotation.z=.062*Math.sin(t*.973);
    ribbon.rotation.z=.116*Math.sin(t*1.48)-.058;
    ribbon.rotation.x=.052*Math.cos(t*1.58);
    glow.material.opacity=.32+.097*Math.sin(t*1.64);
    spill.material.opacity=.47+.12*Math.cos(t*1.21);
  };
}

export function lanterns(scene,map) {
  const dance=disco(scene,map);
  // Only Tide's vision ability creates a jelly. Reuse a rig by palette
  // slot so rematches on the same map can safely swap factions.
  const sentries=new Map();
  return (time,portrait,battle)=>{
    dance(time,portrait);
    if(!battle.jellies.length && !sentries.size) return;
    const slots=paletteSlots(battle.factions);
    for(const j of battle.jellies) {
      const slot=slots[j.side];
      if(!sentries.has(slot) && battle.visible(battle.player,j)) sentries.set(slot,watchJelly(scene,slot));
    }
    for(const [slot,draw] of sentries) {
      draw(time,portrait,battle.jellies.find(j=>slots[j.side]===slot && battle.visible(battle.player,j)));
    }
  };
}
