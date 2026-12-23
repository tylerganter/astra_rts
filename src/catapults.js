import * as T from "three";
import {Ink,cream} from "./ink.js";
import {ease} from "./fortify.js";
import {SEAT_COLORS} from "./team-colors.js";

const metals=[
  {steel:"#12183f",edge:"#24bb96",glint:"#c1ff38",inlay:"#00ffdf"},
  {steel:"#301231",edge:"#cc2274",glint:"#fff0db",inlay:"#c578ff"},
  {steel:"#101635",edge:"#2473d8",glint:"#66fff3",inlay:"#e7fbff"},
  {steel:"#321533",edge:"#df6125",glint:"#ffcf47",inlay:"#23fff2"}
];
const pivot=1.52,load=1.89,lip=.46;
// With the stone directly over the axle, the projectile origin stays
// fixed even while the carriage swivels or a remote client skips frames.
const release=-Math.atan2(lip,load),height=pivot+Math.hypot(load,lip);

// Forge a bent, tapered blade from diamond sections [x,y,z,half width,
// half depth]. A separate bevel down each face keeps the cutting edge
// visible as the whole engine rotates from one bank to the other.
function blade(k,rows,edge,back) {
  const normal=new T.Vector3(),tint=new T.Color(),shade=new T.Color();
  for(let side=0;side<4;side++) {
    tint.set(side<2?edge:back);
    const start=k.positions.length/3;
    for(let j=0;j<rows.length;j++) {
      const [x,y,z,w,d]=rows[j];
      const before=rows[Math.max(j-1,0)],after=rows[Math.min(j+1,rows.length-1)];
      const nx=side===0||side===3?-d:d,nz=side<2?w:-w;
      const ny=-(nx*(after[0]-before[0])+nz*(after[2]-before[2]))/(after[1]-before[1]);
      normal.set(nx,ny,nz).normalize();
      for(let i=side;i<=side+1;i++) {
        k.positions.push(i===2?x+w:i%4===0?x-w:x,y,i===1?z+d:i===3?z-d:z);
        shade.copy(tint).multiplyScalar(i%2===0?.48:1.36);
        k.colors.push(shade.r,shade.g,shade.b);
        k.weights.push(Math.min(k.pen,w,d));
        k.normals.push(normal.x,normal.y,normal.z);
      }
      const a=start+j*2;
      if(j) k.indices.push(a-2,a-1,a,a+1,a,a-1);
    }
  }
}

// Bloom's serrated thorns, Gloam's crescent sickles, Tide's trident
// and Dune's swept khopesh cradle the stone above the common pivot.
function fork(arm,faction,{steel,edge,glint,inlay}) {
  if(faction===2) blade(arm,[[0,.93,-.21,.15,.13],[0,1.81,-.31,.23,.18],[0,2.36,-.36,.15,.16],[0,2.99,-.22,.01,.01]],inlay,edge);
  for(const s of [-1,1]) {
    const prong=(points,face=glint,back=edge)=>blade(arm,points.map(([x,...rest])=>[x*s,...rest]),face,back);
    switch(faction) {
      case 0:
        prong([[.07,.84,-.09,.12,.18],[.39,1.43,-.02,.18,.32],[.71,1.9,.15,.15,.25],[.66,2.33,.57,.1,.13],[.43,2.47,.91,.01,.01]]);
        prong([[.21,1.19,-.11,.11,.24],[.51,1.6,-.38,.16,.24],[.59,2.07,-.73,.01,.01]],inlay,steel);
        break;
      case 1:
        prong([[.05,.81,-.04,.12,.13],[.36,1.3,-.25,.22,.4],[.53,1.84,-.37,.2,.35],[.54,2.24,-.21,.16,.28],[.45,2.57,.23,.11,.2],[.28,2.69,1.05,.01,.01]]);
        prong([[.36,1.24,-.09,.13,.2],[.63,1.5,.19,.08,.21],[.77,1.84,.66,.01,.01]],inlay,edge);
        break;
      case 2:
        prong([[.1,.99,-.12,.11,.2],[.63,1.45,.07,.18,.26],[.74,1.69,.19,.12,.21],[.59,2.1,.32,.11,.12],[.7,2.26,.42,.18,.19],[.75,2.68,.66,.01,.01]]);
        break;
      case 3:
        prong([[.07,.76,-.07,.12,.14],[.35,1.24,.02,.19,.23],[.56,1.68,-.39,.16,.37],[.62,2.26,-.23,.21,.53],[.56,2.55,.37,.11,.44],[.43,2.62,.97,.01,.01]]);
        prong([[.54,1.43,-.04,.12,.14],[.6,1.99,.26,.09,.16],[.6,2.29,.36,.01,.01]],inlay,steel);
        break;
    }
  }
}

function carriage(pot,faction,{steel,edge,glint,inlay}) {
  const stand=new Ink();
  stand.pen=.048;
  stand.drum(steel,0,.115,0,.95,1.04,.23,8);
  stand.drum(inlay,0,.235,0,.892,.967,.11,8);
  stand.drum(steel,0,.306,0,.81,.89,.14,8);
  for(const s of [-1,1]) {
    const x=.578*s;
    blade(stand,[[x,.28,0,.238,1],[x,.67,.04,.219,.897],[x,pivot,0,.2,.35]],edge,steel);
    blade(stand,[[x,.33,.77,.21,.24],[x,.74,.68,.153,.28],[x,1.11,.59,.01,.01]],glint,steel);
    // The cheek guards echo the profile of the corresponding blades.
    const foot=[[x,.33,-.7,.21,.24],[x,.74,-.72,.17,.29]];
    if(faction===0)blade(stand,[...foot,[x,1.25,-.65,.15,.29],[x,1.52,-.99,.008,.008]],edge,inlay);
    if(faction===1)blade(stand,[...foot,[x,1.18,-.84,.16,.21],[x,1.73,-.76,.12,.13],[x,2.17,-.49,.008,.008]],edge,inlay);
    if(faction===2)blade(stand,[...foot,[x,1.14,-.59,.14,.25],[x,1.39,-.65,.1,.16],[x,1.98,-1.08,.008,.008]],edge,inlay);
    if(faction===3)blade(stand,[...foot,[x,1.41,-.78,.16,.293],[x,1.88,-.57,.008,.008]],edge,inlay);
    stand.drum(steel,s*.639,pivot,0,.501,.501,.48,8,0,0,Math.PI/2);
    stand.drum(glint,s*.884,pivot,0,.393,.393,.114,8,0,0,Math.PI/2);
    stand.drum(steel,s*.95,pivot,0,.281,.281,.133,6,0,0,Math.PI/2);
    stand.box(inlay,s*1.03,pivot,0,.107,.259,.259,Math.PI/4);
  }
  stand.drum(edge,0,pivot,0,.16,.16,1.22,8,0,0,Math.PI/2);
  stand.finish(pot);
}

function sling(pot,faction,metal) {
  const {steel,edge,glint,inlay}=metal,beam=new Ink();
  beam.pen=.048;
  blade(beam,[[0,-.63,0,.14,.17],[0,0,0,.335,.31],[0,.6,-.036,.23,.274],[0,1.18,-.1,.327,.3],[0,1.84,-.139,.3,.13]],edge,steel);
  blade(beam,[[0,.033,.246,.138,.084],[0,.61,.204,.088,.09],[0,1.47,.088,.136,.119]],inlay,glint);
  beam.box(steel,0,-.689,.065,.635,.581,.769);
  beam.box(glint,0,-.692,.091,.662,.195,.761);
  beam.box(edge,0,-.689,.464,.304,.304,.127,0,0,Math.PI/4);
  fork(beam,faction,metal);
  beam.drum(steel,0,1.784,.011,.411,.28,.263,8,1.135);
  beam.drum(glint,0,1.837,.135,.401,.447,.12,8,1.135);
  const arm=beam.finish(pot);
  arm.name="throwing-arm";
  arm.position.y=pivot;
  return arm;
}

// A hot inner rim and a star-shaped reflection make the banded stone
// look charged. Keep its dark core and tilted orbit in sync with flight.
function stone(arm,faction) {
  const shot=new Ink();
  shot.pen=.042;
  const energy=new T.Color(SEAT_COLORS[faction]),hot=new T.Color(cream),tint=new T.Color();
  shot.orb("#50335f",0,0,0,.493,.493,.493,0,0,0,8);
  const boundary=shot.positions.length;
  const p=shot.positions,tilt=-1.04,ny=-Math.sin(tilt),nz=Math.cos(tilt);
  shot.ring(energy,0,0,0,.558,.077,tilt,0,0,12);
  for(let j=0;j<p.length;j+=3) {
    if(j<boundary) {
      const heat=Math.max(0,.57-1.9*Math.abs(p[j+1]*ny+p[j+2]*nz));
      tint.fromArray(shot.colors,j).lerp(energy,heat);
    } else tint.copy(energy).lerp(hot,Math.max(0,(.56-Math.hypot(p[j],p[j+1],p[j+2]))*11));
    tint.toArray(shot.colors,j);
  }
  shot.pen=.01;
  blade(shot,[[0,-.027,.505,.006,.006],[0,.18,.48,.074,.06],[0,.392,.324,.006,.006]],cream,cream);
  blade(shot,[[0,.119,.503,.006,.006],[0,.18,.487,.201,.051],[0,.249,.447,.006,.006]],cream,cream);
  const ball=shot.finish(arm);
  ball.name="catapult-stone";
  ball.position.set(0,load,lip);
  return ball;
}

// Three Ink batches per engine. The axle passes through both cheeks
// with clearance for the falling counterweight.
function engine(parent,faction,sign) {
  const metal=metals[faction],pot=new T.Group();
  parent.add(pot);
  carriage(pot,faction,metal);
  const arm=sling(pot,faction,metal),ball=stone(arm,faction);
  const origin=new T.Vector3(),target=new T.Vector3();
  const home=-sign*1.26;
  let firedAt=-Infinity,heading=home,stationary=false;
  return {
    origin:()=>stationary?ball.getWorldPosition(origin):pot.localToWorld(origin.set(0,height,0)),
    animate(pose,portrait,clock,missile,quiet) {
      stationary=quiet;
      const progress=ease((pose.engines-(sign>0?.14:0))/.86);
      pot.visible=progress>0;
      if(!pot.visible) {
        firedAt=-Infinity;
        return;
      }
      pot.position.set(3.65*sign,2.5+pose.wallY,portrait&&faction===2?1.15:2.25);
      pot.scale.setScalar(.125+.875*progress);
      if(missile) {
        firedAt=missile.start;
        target.set(missile.to.x,0,missile.to.z);
        parent.worldToLocal(target);
        const angle=Math.atan2(target.x-pot.position.x,target.z-pot.position.z)-home;
        heading=home+Math.atan2(Math.sin(angle),Math.cos(angle));
      }
      if(clock<firedAt) firedAt=-Infinity;
      const age=clock-firedAt;
      // Keep the fork upright while slewing clear of the castle roof.
      const rest=quiet?1:ease((age-1.13)/.83);
      pot.rotation.y=rest===1?home:heading+(home-heading)*rest;
      const cocked=-1.42+.443*progress;
      const swing=age<.29 ? .64*Math.sin(age*Math.PI/.29) : 0;
      const pull=ease((age-.18)/.79)*(.22+.78*rest);
      arm.rotation.x=rest===1?cocked:release+swing+(cocked-release)*pull;
      ball.visible=quiet || age>.68;
      ball.scale.setScalar(quiet?1:ease((age-.68)/.21));
      ball.rotation.z=quiet?0:.31*Math.sin(clock*1.4+sign*.3);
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
