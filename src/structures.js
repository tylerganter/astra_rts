import {paletteSlots} from "./team-colors.js";
import {showKeep} from "./visibility.js";
import * as T from "three";
import {stage} from "./stages.js";
import {keepPicker} from "./keep-picking.js";
import {outpost} from "./outposts.js";
import {grove} from "./groves.js";
import {Ink, acid, cream, ink, plum} from "./ink.js";
import {KEEP_HP, BUFF, direction} from "./battle.js";
import {bridgeHeight,contactShadow} from "./land.js";
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
function castle(scene,side,faction,map) {
  const keepGroup=new T.Group(),root=new T.Group(),{x,z}=map.starts[side];
  root.position.z=z;
  keepGroup.add(root,contactShadow(x,z,5.66,.89,5.28,map));
  keepGroup.visible=false;
  scene.add(keepGroup);
  const lights=stage(root,faction),contains=keepPicker(root);
  let keep;
  const animate=(time,battle,portrait,showcase=false)=>{
    keep=battle.keeps[side];
    keepGroup.visible=showcase || showKeep(battle,keep);
    if(!keepGroup.visible) return;
    // The start screen previews both keeps before any upgrades.
    const level=showcase?0:Math.round((keep.max-KEEP_HP)/BUFF.castle);
    const job=showcase?null:battle.research[side];
    const work=side===battle.player && job?.type==="castle" ? 1-job.remaining/job.duration : 0;
    root.rotation.y=portrait?-Math.PI/2+direction(side)*.195:direction(side)*.257;
    // The near keep projects into its own garrison in the rotated view.
    // Clear the soldiers without making them start farther from home.
    const foreground=portrait && x<0;
    const growth=level+(reduce.matches?0:work);
    root.position.x=x-(foreground?1.48+growth*.49:0);
    root.scale.y=keep.hp?(foreground?.875-.037*growth:portrait?1-.043*growth:1):Math.max(.12,root.scale.y*.84);
    const missile=level>0 && battle.shots?.find(s=>s.side===side && s.kind==="stone");
    lights(time,level,portrait,work,battle.time,missile);
  };
  return {animate,muzzle:lights.muzzle,pick:(world,x,y,touch,modelOnly)=>
    keepGroup.visible && keep.hp>0 && contains(world,keep,x,y,touch,modelOnly)?keep:null};
}

export function strongholds(scene,map,factions) {
  return factions.map((faction,side)=>castle(scene,side,faction,map));
}

export function crossings(scene,map,shade) {
  // Keep the same indices as Battle.towers for direct model picking.
  const towers=map.sites.map(p=>p.grove?grove(scene,p,shade,map.players):outpost(scene,p,map.players));
  const k=new Ink();
  const sidePanels={
    isle:["#929bea","#8867d2"],fork:["#f0888e","#b4669e"],
    fen:["#74ddbb","#4badb2"],crown:["#ed967b","#e3be7f"],rift:["#a991f2","#717edd"],
    delta:["#ff9a78","#ffca89"],basin:["#65e6ce","#729bcf"]
  };
  for(const c of map.channels) for(const {z:lane,main} of c.lanes) {
    const width=main?3.9:3.1, n=main?13:Math.round(c.width*1.6), step=c.width/n;
    const colors=main?["#ff889e","#ffa078","#fbd266","#ffe88e","#9bf1ae","#4defd2","#54c8f9"]:
      sidePanels[map.slug]||["#c880dd","#9664c9"];
    shade(c.x,lane,c.edge+1.55,.77,width*.86);
    k.pen=.056;
    for (let i=0;i<n;i++) {
      const x=c.x-c.edge+step*(i+.5);
      const color=colors[main?Math.min(i,n-i-1):i%2];
      const tilt=main?-.243*Math.sin((x-c.x)/c.edge*Math.PI/2):0;
      const y=bridgeHeight(x,lane,c);
      k.box(plum,x,y-.336,lane,step,.51,width+.235,0,0,tilt);
      k.box(color,x,y-.101,lane,step-.018,.223,width,0,0,tilt);
      for(const s of [-1,1]) {
        k.orb(main?cream:"#ffae90",x,y+.066,lane+s*(width/2-.16),.093);
      }
    }
    for(const s of [-1,1]) {
      const z=lane+s*width*.5;
      const pts=Array.from({length:11},(_,i)=>{
        const x=c.x+(i-5)/5*(c.edge-.12);return [x,bridgeHeight(x,lane,c)+.41,z];
      });
      k.stem(main?cream:"#ffacb0",pts,.095,.095,6,18);
      for(const j of [-1,1]) {
        const x=c.x+j*(c.edge-.12);
        k.drum(ink,x,.277,z,.15,.188,1.224);
        k.orb(acid,x,.94,z,.229);
      }
    }
    // On the wide maps the majority of bridges can be outside the view.
    if(map.scale>1) k.finish(scene);
  }
  if(map.scale===1) k.finish(scene);
  return {
    animate(time,battle,portrait){
      const slots=paletteSlots(battle.factions);
      towers.forEach((tower,i)=>{
        const site=battle.towers[i];
        // A grove out of sight stays marked, without its owner's colour,
        // production pulse or progress. An undiscovered one has no model.
        const visible=battle.siteVisible(battle.player,site);
        const slot=visible && site.side!==null?slots[site.side]:null;
        tower.animate(time,visible?site:{side:null,x:site.x,z:site.z},portrait,
          battle.knownSite(site),battle.siteInSight(battle.player,site),slot,site.side===battle.player);
      });
    },
    pickPost:(world,x,y,touch)=>towers.findIndex(tower=>tower.pick(world,x,y,touch))
  };
}
