import {paletteSlots} from "./team-colors.js";
import {showKeep} from "./visibility.js";
import * as T from "three";
import {stage} from "./stages.js";
import {ease} from "./fortify.js";
import {KEEP_FALL} from "./keep-fall.js";
import {fracture} from "./fracture.js";
import {keepPicker} from "./keep-picking.js";
import {outpost} from "./outposts.js";
import {grove} from "./groves.js";
import {makeArchitectural} from "./ink.js";
import {bridges} from "./bridges.js";
import {KEEP_HP, BUFF, direction} from "./battle.js";
import {bridgeHeight,contactShadow} from "./land.js";
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
function castle(scene,side,faction,map) {
  const keepGroup=new T.Group(),root=new T.Group(),{x,z}=map.starts[side];
  root.position.z=z;
  const shadow=contactShadow(x,z,5.66,.89,5.28,map);
  keepGroup.add(root,shadow);
  keepGroup.visible=false;
  scene.add(keepGroup);
  const lights=stage(root,faction);
  const illuminate=makeArchitectural(root,faction);
  const contains=keepPicker(root);
  let keep,debris,fall=null,level=0,work=0;
  const animate=(time,battle,portrait,showcase=false)=>{
    const next=battle.keeps[side],seen=keep===next && keepGroup.visible;
    if(keep!==next) lights.reset();
    const visible=showcase || showKeep(battle,next),dead=!showcase && next.hp===0;
    // A defeated seat disappears from sight immediately. Animate only a
    // witnessed loss, using the last visible walls even on a guest snapshot.
    if(!dead || next!==keep) {
      if(fall) debris?.(-1);
      fall=null;
    }
    if(dead && !fall && (seen || visible)) fall={x,z,side,start:time};
    keep=next;
    // In reduced motion the stage and its light rig go dark together.
    // Keep the witnessed loss on its own timer for the static dust overlay.
    if(fall && reduce.matches) fall.settled=true;
    const elapsed=fall?Math.min(1,(time-fall.start)/KEEP_FALL):0;
    const f=fall?.settled?1:elapsed;
    keepGroup.visible=dead?!!fall:visible;
    if(!keepGroup.visible) return;
    // The start screen previews both keeps before any upgrades.
    if(!dead || !seen) {
      level=showcase?0:Math.round((keep.max-KEEP_HP)/BUFF.castle);
      const job=showcase?null:battle.research[side];
      work=side===battle.player && job?.type==="castle" ? 1-job.remaining/job.duration : 0;
    }
    root.rotation.y=portrait?-Math.PI/2+direction(side)*.195:direction(side)*.257;
    // The near keep projects into its own garrison in the rotated view.
    // Clear the soldiers without making them start farther from home.
    const foreground=portrait && x<0;
    const growth=level+(reduce.matches?0:work);
    root.position.x=x-(foreground?1.48+growth*.49:0);
    if(fall) fall.x=root.position.x;
    if(!fall) root.visible=true;
    shadow.material.opacity=1-.25*ease((f-.38)/.51);
    root.scale.y=foreground?.875-.037*growth:portrait?1-.043*growth:1;
    // The dust settles on a witnessed ruin without exposing hidden seats.
    // Its animated overlay expires separately from the low rubble.
    if(fall?.done) return;
    const missile=level>0 && battle.shots?.find(s=>s.side===side && s.kind==="stone");
    lights(time,level,portrait,work,battle.time,missile,1-ease(f/.21));
    illuminate(level,portrait,work,fall?Math.max(.001,f):0,reduce.matches?0:time);
    if(fall) {
      if(!debris) {
        root.updateWorldMatrix(true,true);
        debris=fracture(root,faction);
      }
      debris(f);
      fall.done=elapsed===1;
    }
  };
  return {animate,get fall(){return keepGroup.visible && !fall?.done?fall:null},muzzle:lights.muzzle,pick:(world,x,y,touch,modelOnly)=>
    keepGroup.visible && keep.hp>0 && contains(world,keep,x,y,touch,modelOnly)?keep:null};
}

export function strongholds(scene,map,factions) {
  return factions.map((faction,side)=>castle(scene,side,faction,map));
}

export function crossings(scene,map,shade) {
  // Keep the same indices as Battle.towers for direct model picking.
  const towers=map.sites.map(p=>{
    if(p.grove) return grove(scene,p,shade,map.players);
    const c=map.channels.find(channel=>channel.x===p.x);
    return outpost(scene,p,map.players,c?bridgeHeight(p.x,p.z,c):.16);
  });
  bridges(scene,map,shade);
  return {
    animate(time,battle,portrait){
      const slots=paletteSlots(battle.factions);
      towers.forEach((tower,i)=>{
        const site=battle.towers[i];
        // A grove out of sight stays marked, without its owner's colour,
        // production pulse or progress. An undiscovered one has no model.
        const visible=battle.siteVisible(battle.player,site);
        const slot=visible && site.side!==null?slots[site.side]:null;
        // A mirror opponent changes the enamel but keeps its faction's tower.
        const faction=slot===null?null:battle.factions[site.side];
        tower.animate(time,visible?site:{side:null,x:site.x,z:site.z},portrait,
          battle.knownSite(site),battle.siteInSight(battle.player,site),slot,
          site.grove?site.side===battle.player:faction);
      });
    },
    pickPost:(world,x,y,touch)=>towers.findIndex(tower=>tower.pick(world,x,y,touch))
  };
}
