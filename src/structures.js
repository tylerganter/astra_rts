import {showKeep} from "./visibility.js";
import * as T from "three";
import {stage} from "./stages.js";
import {keepPicker} from "./keep-picking.js";
import {outpost} from "./outposts.js";
import {grove} from "./groves.js";
import {Ink, acid, cream, ink, plum} from "./ink.js";
import {GROVES, LANES, KEEP_X, EDGE, KEEP_HP, BUFF, direction} from "./battle.js";
import {bridgeHeight,contactShadow} from "./land.js";
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
function castle(scene,side) {
  const keepGroup=new T.Group(),root=new T.Group(),x=-direction(side)*KEEP_X;
  keepGroup.add(root,contactShadow(x,0,5.66,.89,5.28));
  keepGroup.visible=false;
  scene.add(keepGroup);
  const lights=stage(root,side),contains=keepPicker(root);
  let keep;
  const animate=(time,battle,portrait)=>{
    keep=battle.keeps[side];
    keepGroup.visible=showKeep(battle,keep);
    if(!keepGroup.visible) return;
    const level=Math.round((keep.max-KEEP_HP)/BUFF.castle);
    const job=battle.research[side];
    const work=side===battle.player && job?.type==="castle" ? 1-job.remaining/job.duration : 0;
    root.rotation.y=portrait?-Math.PI/2+(side?-.195:.195):direction(side)*.257;
    // The near keep projects into its own garrison in the rotated view.
    // Clear the soldiers without making them start farther from home.
    const foreground=portrait && !side;
    const growth=level+(reduce.matches?0:work);
    root.position.x=x-(foreground?1.48+growth*.49:0);
    root.scale.y=keep.hp?(foreground?.875-.037*growth:portrait?1-.043*growth:1):Math.max(.12,root.scale.y*.84);
    lights(time,level,portrait,work);
  };
  return {animate,pick:(world,x,y,touch,modelOnly)=>
    keepGroup.visible && keep.hp>0 && contains(world,keep,x,y,touch,modelOnly)?keep:null};
}

export function strongholds(scene,_material,shade) {
  const castles=[0,1].map(side=>castle(scene,side));
  // Keep the same indices as Battle.towers for direct model picking.
  const towers=LANES.filter(Boolean).map(z=>outpost(scene,z))
    .concat(GROVES.map(p=>grove(scene,p,shade)));
  const k=new Ink();
  for (const lane of LANES) {
    const main=lane===0, width=main?3.9:3.1, n=main?13:15, step=2*EDGE/n;
    shade(0,lane,6.1,.77,width*.86);
    k.pen=.056;
    for (let i=0;i<n;i++) {
      const x=-EDGE+step*(i+.5);
      const colors=main?["#ff889e","#ffa078","#fbd266","#ffe88e","#9bf1ae","#4defd2","#54c8f9"]:["#c880dd","#9664c9"];
      const color=colors[main?Math.min(i,n-i-1):i%2];
      const tilt=main?-.243*Math.sin(x/EDGE*Math.PI/2):0;
      const y=bridgeHeight(x,lane);
      k.box(plum,x,y-.336,lane,step,.51,width+.235,0,0,tilt);
      k.box(color,x,y-.101,lane,step-.018,.223,width,0,0,tilt);
      for(const s of [-1,1]) {
        k.orb(main?cream:"#ffae90",x,y+.066,lane+s*(width/2-.16),.093);
      }
    }
    for(const s of [-1,1]) {
      const z=lane+s*width*.5;
      const pts=Array.from({length:11},(_,i)=>{
        const x=(i-5)/5*(EDGE-.12);return [x,bridgeHeight(x,lane)+.41,z];
      });
      k.stem(main?cream:"#ffacb0",pts,.095,.095,6,18);
      for(const j of [-1,1]) {
        const x=j*(EDGE-.12);
        k.drum(ink,x,.277,z,.15,.188,1.224);
        k.orb(acid,x,.94,z,.229);
      }
    }
  }
  k.finish(scene);
  return {
    animate(time,battle,portrait){
      castles.forEach(c=>c.animate(time,battle,portrait));
      towers.forEach((tower,i)=>tower.animate(time,battle.towers[i],portrait));
    },
    pick:(world,x,y,touch,modelOnly)=>castles[0].pick(world,x,y,touch,modelOnly) || castles[1].pick(world,x,y,touch,modelOnly),
    pickPost:(world,x,y,touch)=>towers.findIndex(tower=>tower.pick(world,x,y,touch))
  };
}
