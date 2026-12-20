import * as T from "three";
import {Ink,cream} from "./ink.js";
import {ease} from "./fortify.js";

const colors=[
  ["#24184b","#185780","#92ff53","#29f4cb"],
  ["#492255","#c63d82","#ffe482","#fff7ff"],
  ["#143374","#5479c4","#f9af8d","#8dfff2"],
  ["#402139","#b75136","#fabe5a","#17b7a9"]
];

// A torsion catapult, mounted on a turntable. The fork, throwing arm and
// stone have distinct transforms, all driven by the actual battle clock.
function engine(parent,faction,sign) {
  const [dark,paint,rim,light]=colors[faction],pot=new T.Group();
  parent.add(pot);
  const stand=new Ink(),beam=new Ink(),shot=new Ink();
  stand.pen=beam.pen=.04;
  stand.drum(dark,0,.085,0,.918,1.014,.22,12);
  stand.drum(rim,0,.21,0,.887,.912,.108,12);
  stand.drum(paint,0,.302,0,.788,.858,.14,12);
  for(const s of [-1,1]) {
    stand.box(dark,.452*s,.466,0,.229,.28,1.673);
    stand.box(paint,.452*s,.593,0,.176,.1,1.66);
    stand.box(rim,.452*s,.549,.69,.26,.25,.209);
    for(const z of [-1,1]) stand.box(paint,.449*s,.91,.318*z,.205,1.092,.206,.604*-z);
    stand.drum(dark,s*.538,1.24,0,.32,.32,.345,10,0,0,Math.PI/2);
    stand.drum(rim,s*.724,1.24,0,.214,.214,.112,8,0,0,Math.PI/2);
    stand.box(light,s*.801,1.24,0,.104,.18,.18,Math.PI/4);
    stand.box(dark,0,.52,.746*s,.98,.21,.136);
  }
  stand.drum(rim,0,1.24,0,.153,.153,1.29,8,0,0,Math.PI/2);
  stand.finish(pot);
  beam.box(dark,0,.399,0,.226,1.982,.244);
  beam.box(rim,0,.54,.104,.111,1.465,.096);
  beam.box(paint,0,-.467,0,.487,.368,.445);
  beam.box(light,0,-.464,.201,.256,.207,.074);
  beam.drum(rim,0,1.084,0,.185,.16,.174,8);
  beam.orb(paint,0,1.366,0,.484,.402,.264,0,0,0,8);
  beam.ring(rim,0,1.379,.16,.377,.085,0,0,0,11);
  const arm=beam.finish(pot);
  arm.position.y=1.24;
  shot.pen=.042;
  shot.orb(dark,0,0,0,.376,.366,.364,0,0,0,7);
  shot.ring(light,0,0,0,.354,.061,.52,.04,.1,10);
  shot.orb(cream,-.102,.154,.276,.105,.074,.07);
  const ball=shot.finish(arm);
  ball.position.set(0,1.383,.314);
  // An upright release gives a consistent projectile origin, even on
  // clients that receive the first shot a few frames after release.
  const origin=new T.Vector3(),target=new T.Vector3();
  let firedAt=-Infinity,heading=sign*.92;
  return {
    origin:()=>pot.localToWorld(origin.set(0,2.57,.36)),
    animate(pose,portrait,clock,missile,quiet) {
      const progress=ease((pose.engines-(sign>0?.14:0))/.86);
      pot.visible=progress>0;
      if(!pot.visible) return;
      pot.position.set(3.65*sign,2.5+pose.wallY,portrait&&faction===2?1.15:2.25);
      pot.scale.setScalar(.125+.875*progress);
      if(missile) {
        firedAt=missile.start;
        target.set(missile.to.x,0,missile.to.z);
        parent.worldToLocal(target);
        heading=Math.atan2(target.x-pot.position.x,target.z-pot.position.z);
      }
      if(clock<firedAt) firedAt=-Infinity;
      const age=clock-firedAt;
      const rest=ease((age-1.42)/.9);
      pot.rotation.y=quiet?sign*.92:heading+(sign*.92-heading)*rest;
      const pull=quiet?1:ease((age-.17)/.72);
      arm.rotation.x=-(1.42-.61*progress)*pull+(quiet?0:.23*Math.sin(Math.min(1,age/.23)*Math.PI));
      ball.visible=quiet || age>.77;
    }
  };
}

export function artillery(parent,faction) {
  const left=engine(parent,faction,-1),right=engine(parent,faction,1);
  return {
    muzzle:sign=>(sign<0?left:right).origin(),
    animate(pose,portrait,clock,missile,quiet) {
      left.animate(pose,portrait,clock,missile?.arm===-1?missile:null,quiet);
      right.animate(pose,portrait,clock,missile?.arm===1?missile:null,quiet);
    }
  };
}
