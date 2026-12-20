import {SEAT_COLORS} from "./team-colors.js";
import * as T from "three";
import {bodyHeight} from "./targeting.js";
import {floorAt} from "./land.js";
import {ROSTER, members, MAX_SQUADS, clamp} from "./battle.js";
import {creature, creaturePaint, equip} from "./creatures.js";

// First entries are the formation center so casualties leave a coherent group.
const six=[[0,.817],[0,-.575],[-1.23,.431],[1.237,.488],[-1.211,-.966],[1.215,-.873]];
const layouts={
  sword:six,pike:six,
  horse:[[0,.786],[-1.29,-.588],[1.29,-.588]],
  bow:[[0,.635],[-.627,-.663],[.627,-.663],[-1.186,.584],[1.186,.559]],
  spore:[[0,.62],[-1.024,-.536],[1.024,-.536]],
  smith:[[0,0]],
  sage:[[0,0]],dragon:[[0,0]],moth:[[0,0]],jelly:[[0,0]],leviathan:[[0,0]],phoenix:[[0,0]]
};
const amount={sword:1.019,pike:1.01,horse:1.015,bow:1.067,spore:1.064,sage:1.06,dragon:1.003,moth:1.003,
  smith:1,jelly:1.032,leviathan:1,phoenix:1};
const radii={sword:.626,pike:.629,horse:.796,bow:.608,spore:.716,sage:1.28,dragon:1.359,moth:1.469,
  smith:1.686,jelly:1.152,leviathan:1.674,phoenix:1.088};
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

function footsoldier(g,u,idle,walk,lift,strike,lean,look,turn,facing) {
  const w=(u.side&1)?1:-1;
  const breathe=.036*Math.sin(idle);
  const lunge=u.type==="bow"?-.089:.211;
  const pike=u.type==="pike",sage=u.type==="sage",spore=u.type==="spore";
  const hop=Math.abs(lift);
  const bounce=sage?.227*hop:spore?.156*hop:.072*hop;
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
        pose(base,i*.181,.381-.048*gait*gait+.127*Math.max(0,lift*i),-.03*gait,0,gait*.615);
    place(g.leg,leg);
  }
  const nod=look+.046*Math.sin(idle*1.18)+.074*strike;
  const twirl=turn+.102*Math.sin(idle*.413);
  if (sage) {
    place(g.head,pose(torso,0,1.796,.062,twirl*1.263,nod*.976,.028*Math.sin(idle)));
    place(g.weapon,pose(torso,w*1.081,1.126,.553,turn*.85,.217+strike*.48,-w*.157+.055*Math.cos(idle),1,attach));
    place(g.orb,pose(attach,0,1.667,.067,.51*Math.sin(idle),.03*Math.sin(idle),idle*.48));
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
    place(g.weapon,pose(torso,w*(braced?.449:.357),.793,(braced?.94:.732)+.136*strike,0,
      (braced?.329:.164)+.046*Math.sin(idle)+.137*strike,w*(.1-.627*Math.abs(facing))));
  } else {
    place(g.head,pose(torso,0,1.163,.037,twirl-w*.35*strike,nod,.071*walk+.146*Math.sin(idle*.865)));
    // Turn the wrist towards the camera to show the crescent edge head-on.
    pose(torso,w*.438,.697,.515+strike*.212,-w*.476*strike,
      .52+strike*.934+.094*Math.sin(idle)+.53*Math.max(0,facing)*(1-strike),-w*(.19+.133*strike));
    place(g.weapon,tmp.multiply(local.makeRotationY(-w*.838*Math.abs(facing))));
  }
}

// Strides are measured in world units. The shell glides, the frog bounds,
// the crab walks on alternating tripods and the boar leads with one hoof.
const pace=[2.46,2.36,4.37,3.133],footWidth=[.52,.768,.959,1,.991,.833,.58];
function cavalry(g,u,idle,walk,lift,drive,spin,strike,lean,look,turn,faction) {
  const w=(u.side&1)?1:-1;
  const jump=faction===1?Math.max(0,.317*drive-.683*walk):0;
  const bound=faction===3?.5*(drive-walk):0;
  const bob=.02*Math.sin(idle)+.453*jump+.143*bound+.034*Math.abs(lift);
  const pitch=faction===1?-.213*jump*lift:faction===3?-.137*lift:.023*walk;
  const sway=faction===2?.071*walk:0;
  pose(base,sway,bob,.218*strike,.034*walk,pitch+.074*strike,.029*walk-sway,1,torso);
  place(g.body,torso);
  if(!faction) {
    // The sole rolls from tail to head. Keep its underside on the path
    // while the center of pressure moves forward beneath the rider.
    for(let k=0;k<footWidth.length;k++) {
      const wave=walk*Math.cos(1.248*k)+lift*Math.sin(1.248*k);
      const width=footWidth[k]*(1+.117*wave);
      pose(base,.039*wave,.211+.044*wave,.299*k-.981+.19*strike);
      place(g.foot,tmp.scale(scale.set(width,1+.183*wave,1)));
    }
    for(const i of sides) {
      place(g.stalk,pose(torso,.192*i,.854,.932,0,-.16+.127*Math.cos(idle*1.85+i)+.223*lift-.317*strike,
        -i*(.304+.079*Math.cos(idle+i))+.108*walk));
    }
  } else if(faction===2) {
    for(const i of sides) for(let j=-1;j<=1;j++) {
      const tripod=i*(j===0?1:-1),raise=Math.max(0,tripod*lift);
      place(g.leg,pose(base,.566*i+sway,.448+.078*raise,.286*j-.182-.044*walk*tripod+.212*strike,
        i*(1.572-j*.59+.435*walk*tripod),-.19*raise));
    }
  } else if(faction===1) {
    // Kick both webbed hind feet back on takeoff. Reach with the front
    // pair on descent, then pull the hind feet under the haunches.
    const kick=Math.max(0,lift)*(.24+.76*jump),reach=Math.min(0,lift)*jump;
    for(const i of sides) {
      place(g.leg,pose(torso,i*.482,.461,.41-.122*reach,i*.217,.207*jump+.649*reach));
      place(g.leg,pose(torso,i*.482,.497,-.514-.254*kick,i*.236,1.582*kick+.81*reach,0,1.152));
    }
  } else {
    for(const i of sides) for(const j of sides) {
      const swing=j*(walk*.958-lift*.287*i),raise=Math.max(0,j*(lift*.958+walk*.287*i));
      place(g.leg,pose(base,i*.344,.461-.042*swing*swing+.127*raise+.063*bound,
        j*.46-.054-.098*swing+.218*strike,i*.217,.618*swing));
    }
  }
  place(g.head,pose(torso,0,1.942-.062*jump,-.093,turn+.081*Math.sin(idle),
    look*.872+lean+.18*strike-.65*pitch,-.073*walk,.831));
  // Lead the weight with the wrist. The chain circles outside the mount's
  // shoulder, extends through contact, then trails the hand back to guard.
  const orbit=Math.sin(spin)*drive,near=Math.max(0,w*turn);
  place(g.weapon,pose(torso,w*(.465+.093*drive),1.801-.231*strike-.069*orbit,
    .538+.369*strike+.065*orbit+.06*tint.g,-w*.141*strike,.051*lift+.223*strike,w*.069,1,attach));
  const arc=(1.191+.817*orbit+.089*Math.sin(idle))*(1-.83*Math.abs(turn));
  const whip=-.811-.47*near+drive*(.33+.632*Math.cos(spin))+.078*Math.cos(idle*1.792);
  place(g.flail,pose(attach,0,.238,.212,w*(arc*(1-strike)-.166*strike),
    whip*(1-strike)+.351*strike,.299*Math.sin(idle)+strike*1.12+.53*orbit));
  place(g.scarf,pose(torso,0,1.622,-.354,.126*Math.sin(idle*1.234)-.137*lift,
    .083+.213*drive+.128*Math.sin(idle*1.935)+.11*walk,w*(.411+.193*Math.cos(idle))));
}

function titan(g,u,idle,walk,hop,strike,lean,look,turn) {
  const w=(u.side&1)?1:-1;
  // Weight settles on the leading foot as the hammer comes down.
  const blow=strike*strike,near=Math.max(0,w*turn);
  pose(base,0,.026*Math.sin(idle)+.079*hop-.099*blow,.227*blow,
    .117*walk+w*.143*strike,lean+.125*blow,.069*walk,1,torso);
  place(g.body,torso);
  for(const i of sides) place(g.leg,pose(base,i*.326,.532+.119*hop,.127*walk*i,0,.533*walk*i));
  place(g.head,pose(torso,0,1.609,.283,turn-w*.246*strike,look*.867+.19*strike,.076*walk));
  place(g.weapon,pose(torso,w*(.968+.249*near),.832-.239*near+.203*strike,.91+.214*near+.167*blow,
    -w*.338*strike,.348+1.45*blow+.511*near*(1-blow)+.092*walk,-w*(.244+.074*Math.sin(idle))));
}

function jelly(g,idle,walk,strike,turn,facing) {
  const pulse=Math.sin(idle*1.46);
  pose(base,0,1.782+.149*pulse+.137*strike,.221*strike,turn*1.22,
    -.341-.329*Math.max(0,-facing)+.112*strike,.05*walk,1,torso);
  const swell=1+.061*pulse-.058*strike;
  torso.scale(scale.set(swell,1-.073*pulse,swell));
  place(g.body,torso);
  for(let j=0;j<6;j++) {
    const a=j*Math.PI/3,shiver=Math.sin(idle*1.316+a);
    place(g.thread,pose(torso,.513*Math.sin(a),-.262,.504*Math.cos(a),a,
      .099*pulse+.14*shiver-.494*strike,.158*shiver,.967-.137*pulse-.23*strike));
  }
}

function swim(g,u,idle,strike,turn,facing,map) {
  const phase=idle*1.156+u.walk*.327,pulse=Math.sin(phase);
  // The visible water lies below the bridges, so the floor height
  // gives us a continuous transition at both banks.
  const immersion=clamp(-base.elements[13]*3,0,1);
  const surge=u.moving?1:.38;
  place(g.wave,pose(base,0,.037,.198*strike+.031*pulse,0,0,0,.957+.094*surge+.211*immersion+.115*strike));
  pose(base,0,.714+.052*pulse+.092*strike-.188*immersion,.228*strike,
    .091*Math.cos(phase),-.026*pulse+.106*strike,.064*pulse,1,torso);
  place(g.body,torso);
  for(const i of sides) {
    const fan=i===1?g.wingR:g.wingL;
    place(fan,pose(torso,.349*i,.213,.037,i*(.188*pulse+.143*surge),
      -.11*pulse,i*(.124+.199*Math.sin(phase-.77))));
  }
  place(g.head,pose(torso,0,1.762,1.122,turn*.631+.139*Math.sin(idle*.898),
    -.507-.313*Math.max(0,-facing)+.321*strike,.067*Math.sin(idle),1.127,head));
  place(g.jaw,pose(head,0,-.317,.318,0,.259+.063*Math.sin(idle)+.481*strike));
  // Swim through the banks. Each vertebra follows the terrain with a
  // limited rise so that crossing a raised bridge can't tear the body.
  spine.copy(torso);
  let size=1;
  for(let j=0;j<8;j++) {
    const wave=phase-.911*j;
    pose(spine,0,0,j?-.487:-.818,(.411+.206*surge+.081*immersion)*Math.sin(wave),
      0,.086*Math.cos(wave),.9,spine);
    size*=.9;
    const m=spine.elements;
    const floor=Math.max(-.327,floorAt(m[12],m[14],map));
    m[13]+=clamp(floor+size*(.548+.079*Math.sin(wave))-m[13],-.211,.211);
    place(g.tail,spine);
  }
  place(g.fin,pose(spine,0,.016,-.266,.271*Math.sin(phase),.144,.154*Math.cos(phase),1.143));
}

function flier(g,u,idle,travel,strike,bank,turn,facing) {
  const dragon=u.type==="dragon",bird=u.type==="phoenix";
  const phase=idle*(dragon?1.881:bird?3.359:2.812);
  const lift=Math.cos(phase);
  const glide=u.moving?1:.42;
  const height=(dragon?2.465:bird?1.993:2.243)+Math.sin(idle*.657)*.17-.182*lift-(bird?.659:.38)*strike;
  pose(base,0,height,.393*strike,.081*Math.cos(idle+travel),.029*lift+.163*strike,bank,bird?.668:1,torso);
  place(g.body,torso);
  const flap=Math.sin(phase)*(dragon?.562:bird?.465:.79)+(bird?.091:.25);
  for(const i of sides) {
    const wing=i===1?g.wingR:g.wingL;
    place(wing,pose(torso,i*.258,.181,-.094,i*(.046*lift+.13*glide),-lift*.12,i*flap));
  }
  if(dragon) {
    place(g.head,pose(torso,0,1.074,1.218,turn*.38+.135*Math.sin(idle*.898),-.398+.448*strike,
      .078*Math.sin(idle),1.097,head));
    place(g.jaw,pose(head,0,-.327,.316,0,.222+.078*Math.sin(idle)+.532*strike));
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
  } else if(bird) {
    place(g.head,pose(torso,0,.892,.868,turn*.69+.081*Math.sin(idle),
      -.461-.322*Math.max(0,-facing)+.423*strike,.096*lift,1.24));
    for(let k=-1;k<=1;k++) {
      place(g.tail,pose(torso,.22*k,.047,-.637,-.421*k+.159*Math.sin(idle*.98+k),
        .181*Math.sin(idle*1.229+k)-.092,.163*Math.sin(idle+k),k?.841:1.046));
    }
  } else {
    place(g.tail,pose(torso,0,-.039,-.545,.125*Math.sin(idle*.832),.23*lift-.186));
    place(g.head,pose(torso,0,.399,.733,turn*.72+.115*Math.sin(idle*.644),-.615+.338*strike,
      .092*lift,1.066,head));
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
  const shadows=new T.InstancedMesh(shape,soft,6*MAX_SQUADS*SEAT_COLORS.length);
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

function copies(type,part,faction) {
  if(part==="tail") return {dragon:5,leviathan:8,phoenix:3}[type]??1;
  if(part==="thread") return 6;
  if(part==="foot") return footWidth.length;
  if(part==="leg"&&type==="horse") return faction===2?6:4;
  return ["leg","ear","stalk","feelers"].includes(part)?2:1;
}

export function troops(scene,world) {
  const material=creaturePaint();
  const groups=SEAT_COLORS.map(()=>({})),factions=[],meshes=new Set(),people=new Map();
  const {shadows,rings}=groundMarks(scene);
  // Allocate only the squads this match actually sees. Discard cached
  // geometry when a player changes faction, preserving other-side batches.
  function assemble(side,type,faction) {
    const group=groups[side][type]={};
    for(const [part,geo] of Object.entries(creature(side,type,faction))) {
      const capacity=MAX_SQUADS*ROSTER[type].count*copies(type,part,faction);
      const mesh=group[part]=new T.InstancedMesh(geo,material,capacity);
      mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0,tint);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
      meshes.add(mesh);
    }
    return group;
  }
  return function update(battle,time,dt,selection,portrait=false) {
    material.uniforms.time.value=time;
    for(let side=0;side<groups.length;side++) {
      const faction=battle.factions[side];
      if(factions[side]===faction) continue;
      for(const group of Object.values(groups[side])) for(const mesh of Object.values(group)) {
        scene.remove(mesh);meshes.delete(mesh);mesh.geometry.dispose();mesh.dispose();
      }
      groups[side]={};factions[side]=faction;
    }
    for(const mesh of meshes) mesh.count=0;
    rings.count=shadows.count=0;
    const active=new Set();
    for(const u of battle.units) {
      if(world && !world.inFrame(u)) continue;
      if(!battle.visible(battle.player,u)) continue;
      const {type,side}=u;
      const upgrades=battle.upgrades[side];
      // Network snapshots publish appearance ranks only for visible units.
      // A local battle shares each piece of equipment across its entire army.
      const melee=type==="sword"||type==="pike"||type==="horse"||type==="smith";
      const weapon=melee ? u.weapon??upgrades?.weapon??0 :
        type==="bow" ? u.arrow??upgrades?.arrow??0 : 0;
      tint.setRGB(clamp(u.hit/.19,0,1)*.74,weapon,type==="bow"?0:u.armor??upgrades?.armor??0);
      const faction=factions[side],g=groups[side][type]??assemble(side,type,faction);
      const mounted=type==="horse",{flying,amphibious}=ROSTER[type];
      const poses=layouts[type], n=members(u);
      const moving=u.moving?1:0;
      if(!people.has(u)) people.set(u,{angle:u.angle,points:[],walk:u.walk,drive:moving});
      const record=people.get(u);
      // Blend between steps across network snapshots and let the weight
      // settle over the feet when a formation comes to a sudden stop.
      record.walk+=(u.walk-record.walk)*Math.min(1,dt*13);
      record.drive+=(moving-record.drive)*Math.min(1,dt*14);
      record.points.length=n;
      active.add(u);
      const delta=u.angle-record.angle;
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
      record.angle+=turn*Math.min(1,dt*(flying?7:11));
      const angle=record.angle;
      const a=Math.cos(angle),b=Math.sin(angle);
      const facing=portrait?-b:a,look=gaze(facing);
      const glance=.576*Math.sin((portrait?-Math.PI/2:0)-angle);
      const lane=!flying && !amphibious && battle.nav.laneAt(u),span=lane?.main?1.44:1.16;
      const margin=battle.nav.margin(u);
      const tight=1-clamp((.75-margin)*.59,0,.233);
      // Leave room for shields and shoulder guards along the banks.
      const room=1+.074*tint.b*clamp(margin/2,0,1);
      for(let j=0;j<n;j++) {
        const [w,l]=poses[j];
        const x=u.x+(w*a*tight+l*b)*room, z=u.z+(-w*b*tight+l*a)*room;
        const prev=record.points[j]??={x,z};
        prev.x+=(x-prev.x)*Math.min(1,dt*13);
        prev.z+=(z-prev.z)*Math.min(1,dt*13);
        const px=prev.x;
        const pz=lane && Math.abs(u.z-lane.z)<2.1
          ?clamp(prev.z,lane.z-span,lane.z+span):prev.z;
        const y=Math.max(flying||amphibious?-.327:-.13,floorAt(px,pz,battle.map));
        // Retain the rendered positions for picking. A turning formation
        // can be a full body width behind the simulation for a few frames.
        prev.renderZ=pz;
        prev.height=bodyHeight(type,y);
        prev.radius=radii[type];
        const phase=record.walk*(type==="smith"?2.986:mounted?pace[faction]:5.13)+j*4.04+u.id*7;
        const idle=time*2.85+j*45+u.id*29;
        const walk=record.drive*Math.cos(phase),lift=record.drive*Math.sin(phase);
        const remaining=clamp(u.attack/.42,0,1);
        const strike=Math.sin(Math.PI*remaining*remaining);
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
          flier(g,u,idle,u.walk,strike,clamp(-turn*.32,-.37,.37),glance,facing);
        } else if(mounted) cavalry(g,u,idle,walk,lift,record.drive,record.walk*1.678+j*2.053+u.id,strike,lean,look,glance,faction);
        else if(type==="jelly") jelly(g,idle,walk,strike,glance,facing);
        else if(type==="leviathan") swim(g,u,idle,strike,glance,facing,battle.map);
        else if(type==="smith") {
          base.scale(scale.setScalar(1.647));
          titan(g,u,idle,walk,Math.abs(walk),strike,lean,look,glance);
        }
        else footsoldier(g,u,idle,walk,lift,strike,lean,look,glance,facing);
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
