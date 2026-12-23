import {gates} from "./architecture-light.js";
import {rig} from "./luminaires.js";
import {arrowTowers} from "./arrow-towers.js";
import {buildPose} from "./fortify.js";
import {roseglass} from "./roseglass.js";
import {kiln} from "./kiln.js";
import {pearlspire} from "./pearlspire.js";
import * as T from "three";
import {thornsong} from "./thornsong.js";
const castles=[thornsong,roseglass,pearlspire,kiln];
const washes=[
  ["#35d0fd","#70fff9","#047eff","#74f8ff"],
  ["#ff56a5","#ff98e4","#ff2785","#ffa0e3"],
  ["#47cbff","#9bfff1","#45b5ff","#ffe6ff"],
  ["#ffae58","#fff186","#ff9829","#ffde80"]
];
const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");

// The glow around each bulb is a small additive billboard.
// The fixtures are part of each castle, so scaling, turning and zoom stay in sync.
export function paintedSprite(parent,painter,size,x,y,z,sx,sy,blend=T.AdditiveBlending) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const c=canvas.getContext("2d");
  c.scale(size,size);painter(c);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.SpriteMaterial({map,depthWrite:false,transparent:true,blending:blend});
  const sprite=new T.Sprite(material);
  sprite.position.set(x,y,z);sprite.scale.set(sx,sy,1);
  parent.add(sprite);
  return sprite;
}
export function bloom(parent,x,y,z,s,color,opacity=.48) {
  const light=paintedSprite(parent,c=>{
    const g=c.createRadialGradient(.5,.5,0,.5,.5,.5);
    g.addColorStop(0,"#ffffff");g.addColorStop(.16,color+"a0");
    g.addColorStop(.48,color+"4e");g.addColorStop(1,color+"00");
    c.fillStyle=g;c.fillRect(0,0,1,1);
  },96,x,y,z,s,s);
  light.material.opacity=opacity;
  return light;
}
export function stage(parent,side) {
  const sculpt=castles[side](parent),towers=arrowTowers(parent,side);
  const beacon=bloom(parent,0,10.5,-.42,4,washes[side][1],0);
  const halo=bloom(parent,0,6.44,.337,7.31,washes[side][2],.252);
  const beams=rig(parent,side);
  const [gx,gy,gz]=gates[side];
  const door=bloom(parent,gx,gy+.13,gz+.47,2.77,["#6eff75","#ff5eb4","#3ecfff","#ffc056"][side]);
  const trim=[-1,1].map(s=>bloom(parent,s*2.48,4.43,-1.31,2.524,washes[side][3],.6));
  const view=(t,level,portrait,work=0,clock=t,missile,power=1)=>{
    const pose=buildPose(level,work);
    towers.animate(pose,portrait,clock,missile,lowMotion.matches);
    sculpt(t,level,portrait,work);
    if(!lowMotion.matches) level+=work;
    if(lowMotion.matches) t=.4;
    const wave=Math.sin(t*1.29+side);
    beacon.visible=pose.lift>.68;
    beacon.position.y=10.62+pose.spireY;
    beacon.material.opacity=power*pose.lift*(.38+.065*wave);
    const ascension=lowMotion.matches?0:Math.sin(Math.PI*pose.lift);
    beacon.scale.setScalar(4+ascension*5);
    halo.material.opacity=power*(ascension*.29+.258+wave*.032+.034*level);
    beams(t,level,power);
    door.material.opacity=power*(.245+.022*wave);
    for(let i=0;i<2;i++) {
      // The lamps sit in the middle spires as their supporting walls grow.
      const reach=1.81+level*.16, y=(side===3?4.6:3.03)+level*.35;
      trim[i].position.set((i?1:-1)*reach,y+.22,.04);
      trim[i].material.opacity=power*(.52+.19*wave);
    }
  };
  view.muzzle=towers.muzzle;
  view.reset=towers.reset;
  return view;
}
