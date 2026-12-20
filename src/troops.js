import * as T from "three";
import {floorAt} from "./land.js";
import {ROSTER, members, MAX_SQUADS, rosterFor, clamp, laneOf, EDGE} from "./battle.js";
import {creature, creaturePaint, equip} from "./creatures.js";

// First entries are the formation center so casualties leave a coherent group.
const six=[[0,.817],[0,-.575],[-1.23,.431],[1.237,.488],[-1.211,-.966],[1.215,-.873]];
const layouts={
  sword:six,pike:six,
  horse:[[0,.786],[-1.29,-.588],[1.29,-.588]],
  bow:[[0,.635],[-.627,-.663],[.627,-.663],[-1.186,.584],[1.186,.559]],
  spore:[[0,.62],[-1.024,-.536],[1.024,-.536]],
  sage:[[0,0]],dragon:[[0,0]],moth:[[0,0]]
};
const amount={sword:1.019,pike:1.01,horse:1.015,bow:1.067,spore:1.064,sage:1.06,dragon:1.003,moth:1.003};
const radii={sword:.626,pike:.629,horse:.796,bow:.608,spore:.716,sage:1.28,dragon:1.359,moth:1.469};
const pos=new T.Vector3(), scale=new T.Vector3(), q=new T.Quaternion(), e=new T.Euler();
const local=new T.Matrix4(),tmp=new T.Matrix4(),base=new T.Matrix4(),torso=new T.Matrix4(),head=new T.Matrix4();
const attach=new T.Matrix4(),spine=new T.Matrix4(),tint=new T.Color(),sides=[-1,1];
function pose(parent,x,y,z,angle=0,pitch=0,roll=0,s=1,out=tmp) {
  local.compose(pos.set(x,y,z),q.setFromEuler(e.set(pitch,angle,roll,"YXZ")),scale.setScalar(s));
  return parent?out.multiplyMatrices(parent,local):out.copy(local);
}
function place(mesh,matrix) {
  const rank=tint.g+tint.b*3;
  if(!mesh.count) mesh.userData.rank=rank;
  else if(mesh.userData.rank!==rank) mesh.userData.rank=-1;
  mesh.setMatrixAt(mesh.count,matrix);
  mesh.setColorAt(mesh.count++,tint);
}
// Lift the gaze when viewed from behind so the defining giant eyes remain
// visible from both camera directions, including upright phone layouts.
function gaze(facing) {
  return -.664-.525*Math.max(0,-facing)+.158*Math.max(0,facing);
}

function footsoldier(g,u,idle,walk,hop,strike,lean,look,turn,facing) {
  const w=u.side?1:-1;
  const breathe=.036*Math.sin(idle);
  const lunge=u.type==="bow"?-.089:.211;
  const pike=u.type==="pike",sage=u.type==="sage",spore=u.type==="spore";
  const bounce=sage?.227*hop:spore?.156*hop:.117*hop;
  const bob=breathe+bounce+.087*strike;
  pose(base,0,bob,lunge*strike,.073*walk,lean,.056*walk,1,torso);
  place(g.body,torso);
  if(tint.b && g.cape) {
    const wind=u.moving?.29:.029,heavy=tint.b===2;
    place(g.cape,pose(torso,0,.914,-.213,.062*Math.sin(idle),
      1.023+wind+.097*Math.sin(idle*1.939)+.063*walk,.087*Math.cos(idle),heavy?1.045:.886));
    if(g.shield) {
      const guard=pike?.837:1;
      place(g.shield,pose(torso,-w*.525,.67+.148*strike,.5+.254*strike,
        -.56*w+.21*turn,-.451-.116*strike,w*(.124+.096*walk),guard*(heavy?1.128:1)));
    }
  }
  for(const i of sides) {
    const gait=walk*i;
    const leg=sage?pose(base,i*.795,bob*.64,gait*.192,0,-.185*hop):
        pose(base,i*.181,.381+.046*hop,0,0,gait*.81);
    place(g.leg,leg);
  }
  const nod=look+.046*Math.sin(idle*1.18)+.074*strike;
  const twirl=turn+.102*Math.sin(idle*.413);
  if (sage) {
    place(g.head,pose(torso,0,1.796,.062,twirl*1.263,nod*.976,.028*Math.sin(idle)));
    place(g.weapon,pose(torso,w*.916,1.126,.823,turn*1.319,.286+strike*.48,.072*Math.cos(idle),1,attach));
    place(g.orb,pose(attach,0,1.593,.071,idle,.03*Math.sin(idle),idle*.48));
  } else if (spore) {
    place(g.head,pose(torso,0,1.296,0,twirl*1.185,nod*.984,.1*Math.sin(idle)));
    place(g.weapon,pose(torso,0,.628+.678*strike,.44+.212*strike,.11*walk,.793*strike));
  } else if(pike) {
    place(g.head,pose(torso,0,1.088,.026,twirl,nod,.072*Math.sin(idle),1,head));
    for(const i of sides) {
      place(g.ear,pose(head,i*.202,.252,-.107,i*.285,.194+.195*Math.sin(idle*1.516+i)+.184*walk,
        -i*(.399+.085*Math.sin(idle*1.938+i))));
    }
    // Avoid a nearly end-on view of the lance in the portrait camera.
    const pitch=u.target?1.323:.646+.62*Math.max(0,facing)+.042*Math.sin(idle);
    place(g.weapon,pose(torso,w*.387,.753,.397+.351*strike,0,pitch+.121*strike,-w*.093));
  } else if (u.type==="bow") {
    place(g.head,pose(torso,0,1.13,.024,twirl,nod*.886,.056*walk));
    const braced=tint.g>0;
    place(g.weapon,pose(torso,w*(braced?.449:.357),.815,(braced?.94:.57)+.136*strike,0,
      (braced?.329:-.1)+.046*Math.sin(idle)+.137*strike,w*(.1-.627*Math.abs(facing))));
  } else {
    place(g.head,pose(torso,0,1.163,.037,twirl-w*.35*strike,nod,.071*walk+.146*Math.sin(idle*.865)));
    // Turn the wrist towards the camera to show the crescent edge head-on.
    pose(torso,w*.438,.697,.515+strike*.212,-w*.476*strike,
      .52+strike*.934+.094*Math.sin(idle)+.53*Math.max(0,facing)*(1-strike),-w*(.19+.133*strike));
    place(g.weapon,tmp.multiply(local.makeRotationY(-w*.838*Math.abs(facing))));
  }
}

function snail(g,u,idle,walk,hop,strike,lean,look,turn) {
  const w=u.side?1:-1;
  const bob=.067*hop+.025*Math.sin(idle);
  // The foot stays on the ground as the shell nods and the rider leans in.
  pose(base,0,bob,.213*strike,.04*walk,.052*walk+.047*strike,.038*walk,1,torso);
  place(g.body,torso);
  for(const i of sides) {
    place(g.stalk,pose(torso,.192*i,.854,.932,0,-.16+.127*Math.cos(idle*1.85+i)+.113*walk,
      -i*(.304+.079*Math.cos(idle+i))));
  }
  place(g.head,pose(torso,0,1.942,-.093,turn+.081*Math.sin(idle),look*.872+lean+.18*strike,-.073*walk,.831));
  place(g.weapon,pose(torso,w*.379,1.801-.221*strike,.393+.278*strike,.039*walk,
    .034*walk+.204*strike,w*.069,1,attach));
  // Raise the chain into a charge, then whip it down against the target.
  const wind=u.moving?.126:0;
  const swing=1.134-2.386*Math.abs(turn);
  place(g.flail,pose(attach,0,.238,.212,w*(swing*(1-strike)+.108*Math.sin(idle)),
    -.937-wind+.118*Math.cos(idle*1.792)+1.155*strike,.299*Math.sin(idle)+strike*1.12));
  place(g.scarf,pose(torso,0,1.622,-.354,.126*Math.sin(idle*1.234),
    .083+wind+.128*Math.sin(idle*1.935)+.08*walk,w*(.411+.193*Math.cos(idle))));
}

function flier(g,u,idle,travel,strike,bank,turn) {
  const dragon=u.type==="dragon";
  const phase=idle*(dragon?1.881:2.812);
  const lift=Math.cos(phase);
  const glide=u.moving?1:.42;
  const height=(dragon?2.465:2.243)+Math.sin(idle*.657)*.17-.182*lift-.38*strike;
  pose(base,0,height,.393*strike,.081*Math.cos(idle+travel),.029*lift+.163*strike,bank,1,torso);
  place(g.body,torso);
  const flap=Math.sin(phase)*(dragon?.562:.79)+.25;
  for(const i of sides) {
    const wing=i===1?g.wingR:g.wingL;
    place(wing,pose(torso,i*.258,.181,-.094,i*(.046*lift+.13*glide),-lift*.12,i*flap));
  }
  if(dragon) {
    place(g.head,pose(torso,0,.954,1.127,turn*.27+.126*Math.sin(idle*.898),-.324+.362*strike,
      .078*Math.sin(idle),1,head));
    place(g.jaw,pose(head,0,-.317,.318,0,.072+.054*Math.sin(idle)+.628*strike));
    // Each tail joint follows the preceding joint. Phase lags create a
    // traveling S curve without stretching the seams between the segments.
    spine.copy(torso);
    for(let i=0;i<5;i++) {
      const wave=idle*.986+travel*.144-i*.811;
      pose(spine,0,0,i?-.582:-.961,(.206+.101*glide)*Math.sin(wave),
        -.031+Math.cos(wave*.91)*.149,.048*Math.cos(wave),i?.873:.895,spine);
      place(g.tail,spine);
    }
    place(g.fin,pose(spine,0,.013,-.352,.116*Math.sin(idle),0,.199*Math.cos(idle),1.266));
  } else {
    place(g.tail,pose(torso,0,-.039,-.545,.125*Math.sin(idle*.832),.23*lift-.186));
    place(g.head,pose(torso,0,.323,.716,turn*.7+.115*Math.sin(idle*.644),-.558+.307*strike,
      .092*lift,1,head));
    for(const i of sides) {
      // Turn one of the model's right antennae around the Y axis for the left.
      place(g.feelers,pose(head,i*.247,.481,.012,i===1?0:Math.PI,-.142*i+.129*lift,
        -.135+.178*Math.sin(idle+i)));
    }
  }
}

function groundMarks(scene) {
  const shape=new T.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const soft=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.096,.018,.176,.59*(1.-smoothstep(.11,.5,length(v))));}`
  });
  const shadows=new T.InstancedMesh(shape,soft,12*MAX_SQUADS);
  const ringGeo=new T.RingGeometry(.857,1,32);
  ringGeo.rotateX(-Math.PI/2);
  const rings=new T.InstancedMesh(ringGeo,new T.MeshBasicMaterial({color:0xfeff81,depthWrite:false,transparent:true,opacity:.96}),6*MAX_SQUADS);
  for(const mesh of [rings,shadows]) {
    mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  return {shadows,rings};
}

export function troops(scene) {
  const material=creaturePaint();
  const groups=[{},{}],meshes=[],people=new Map();
  const {shadows,rings}=groundMarks(scene);
  for(const side of [0,1]) for(const type of rosterFor(side)){
    const group=groups[side][type]={};
    for(const [part,geo] of Object.entries(creature(side,type))) {
      const copies=part==="tail"&&type==="dragon"?5:
        ["leg","ear","stalk","feelers"].includes(part)?2:1;
      const mesh=group[part]=new T.InstancedMesh(geo,material,MAX_SQUADS*ROSTER[type].count*copies);
      mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0,tint);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
      meshes.push(mesh);
    }
  }
  return function update(battle,time,dt,selection,portrait=false) {
    material.uniforms.time.value=time;
    for(const mesh of meshes) mesh.count=0;
    rings.count=shadows.count=0;
    const active=new Set();
    for(const u of battle.units) {
      if(!battle.visible(battle.player,u)) continue;
      const {type,side}=u;
      const upgrades=battle.upgrades[side];
      // Network snapshots publish appearance ranks only for visible units.
      // A local battle shares each piece of equipment across its entire army.
      const melee=type==="sword"||type==="pike"||type==="horse";
      const weapon=melee ? u.weapon??upgrades?.weapon??0 :
        type==="bow" ? u.arrow??upgrades?.arrow??0 : 0;
      tint.setRGB(clamp(u.hit/.19,0,1)*.74,weapon,u.armor??upgrades?.armor??0);
      const g=groups[side][type],mounted=type==="horse",flying=ROSTER[type].flying;
      const poses=layouts[type], n=members(u);
      if(!people.has(u)) people.set(u,{angle:u.angle,points:[]});
      const record=people.get(u);
      record.points.length=n;
      active.add(u);
      const delta=u.angle-record.angle;
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
      record.angle+=turn*Math.min(1,dt*(flying?7:11));
      const angle=record.angle;
      const a=Math.cos(angle),b=Math.sin(angle);
      const facing=portrait?-b:a,look=gaze(facing);
      const glance=.576*Math.sin((portrait?-Math.PI/2:0)-angle);
      for(let j=0;j<n;j++) {
        const [w,l]=poses[j];
        const tight=1-clamp((5.3-Math.abs(u.x))*.59,0,.233);
        // Leave air around the larger bucklers, plume and shoulder guards
        // away from the narrow bridges, without altering collision radii.
        const room=1+.074*tint.b*clamp((Math.abs(u.x)-4.5)/2,0,1);
        const x=u.x+(w*a*tight+l*b)*room, z=u.z+(-w*b*tight+l*a)*room;
        const prev=record.points[j]??={x,z};
        prev.x+=(x-prev.x)*Math.min(1,dt*13);
        prev.z+=(z-prev.z)*Math.min(1,dt*13);
        const px=prev.x,lane=laneOf(u.z),span=lane===0?1.44:1.16;
        const pz=!flying && Math.abs(px)<EDGE && Math.abs(u.z-lane)<2.1
          ?clamp(prev.z,lane-span,lane+span):prev.z;
        const y=Math.max(flying?-.327:-.13,floorAt(px,pz));
        // Retain the rendered positions for picking. A turning formation
        // can be a full body width behind the simulation for a few frames.
        prev.renderZ=pz;
        prev.height=flying?2.68:y+(mounted?1.21:type==="sage"?1.5:.87);
        prev.radius=radii[type];
        const phase=u.walk*(mounted?3.7:5.43)+j*4.04+u.id*7;
        const idle=time*2.85+j*45+u.id*29;
        const walk=u.moving?Math.cos(phase):0;
        const strike=Math.sin(Math.PI*clamp(u.attack/.42,0,1));
        const lean=u.stun>0?-.274:u.moving?.089:0;
        const r=radii[type];
        pose(null,px,y,pz,angle+.032*Math.sin(idle*.412),0,0,amount[type],base);
        pose(base,.069,.073,-.06).scale(scale.set(r*2.25,1,r*(mounted?3.5:2.62)));
        shadows.setMatrixAt(shadows.count++,tmp);
        if (selection.has(u)) {
          pose(base,0,.118,0,0,0,0,r);
          rings.setMatrixAt(rings.count++,tmp);
        }
        if(flying){
          // A smooth altitude independent of the cliffs and banks below.
          base.elements[13]=0;
          flier(g,u,idle,u.walk,strike,clamp(-turn*.32,-.37,.37),glance);
        } else if(mounted) snail(g,u,idle,walk,Math.abs(walk),strike,lean,look,glance);
        else footsoldier(g,u,idle,walk,Math.abs(walk),strike,lean,look,glance,facing);
      }
    }
    for(const u of people.keys()) if(!active.has(u)) people.delete(u);
    for (const mesh of [...meshes,shadows,rings]) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) {
        equip(mesh.geometry,mesh.userData.rank);
        mesh.instanceColor.needsUpdate=true;
      }
    }
    return people;
  };
}
