import {SEAT_COLORS,paletteSlots} from "./team-colors.js";
import * as T from "three";
import {humanHeroes} from "./hero-mode.js";
import {bodyHeight} from "./targeting.js";
import {floorAt} from "./land.js";
import {ROSTER, members, MAX_SQUADS, clamp, ATTACK_TIME, KNOCKDOWN, MAGIC} from "./battle.js";
import {creature, creaturePaint, equip} from "./creatures.js";
import {flexes,flex,plant,tread,stepLength} from "./unit-motion.js";
import {unitShadows} from "./unit-shadows.js";
import {furyAttribute,furyPaint} from "./fury-paint.js";

// First entries are the formation center so casualties leave a coherent group.
const six=[[0,.817],[0,-.575],[-1.23,.431],[1.237,.488],[-1.211,-.966],[1.215,-.873]];
const solo=[[0,0]];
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

// One simulation hit per squad. Give each member its own wind-up, contact
// and follow-through within that hit's animation window. The end time stays
// fixed across ticks, so the order varies from blow to blow without jitter.
const fraction=x=>x-Math.floor(x);
// Time within an individual fighter's movement, after their stagger. The
// shorter bow draw leaves room for a long recoil while the volley is flying.
// Tide ripples across a rank, Canta pauses overhead before a decisive drop.
const cuts=[
  // stagger, end of wind-up, contact
  [.158,.195,.478],[.161,.171,.361],[.18,.133,.524],[.137,.352,.603]
];
const shots=[
  [.115,.122,.269],[.113,.089,.207],[.151,.123,.32],[.117,.19,.357]
];
// Formation indices start in the center. Order them by lateral position
// so the Tide release can run all the way from one flank to the other.
const ripple={sword:[2,3,0,4,1,5],bow:[2,1,3,0,4],horse:[1,0,2]};
// Separate the two short crescent cuts. The heavy sun mace needs a
// longer downswing. Every movement stays inside the same hit window.
const heroBeats={briar:[.189,.532],vesper:[.156,.394],marina:[.197,.517],khepri:[.226,.61]};
function swing(u,j,clock,style,point,human) {
  point.windup=point.follow=0;
  if(!(u.attack>0) || u.knockdown>0) return 0;
  const remaining=clamp(u.attack/ATTACK_TIME,0,1);
  if(ROSTER[u.type].count===1) {
    const t=1-remaining,hammer=u.type==="smith";
    const beat=human && heroBeats[u.type];
    const brace=beat?beat[0]:hammer?.302:u.type==="vesper"?.182:.231;
    const impact=beat?beat[1]:hammer?.557:u.type==="vesper"?.391:.449;
    const lift=ease((t-brace)/(impact-brace));
    const recover=ease((t-impact-.044)/(1-impact-.044));
    point.windup=ease(t/brace)*(1-lift);
    const trail=human && u.type==="vesper"?.245:.18;
    point.follow=ease((t-impact)/trail)*(1-ease((t-impact-trail)/(1-impact-trail)));
    return lift*(1-recover);
  }
  const beat=Math.round((clock+u.attack)*10);
  const seed=u.id*.371+beat*.137;
  const speed=fraction(seed*.72+j*.413);
  if(style>=0) {
    const bow=u.type==="bow";
    const [stagger,wind,hit]=(bow?shots:cuts)[style];
    let order=fraction(seed+j*.618034);
    if(style===2) {
      order=((ripple[u.type]??ripple.sword)[j]+fraction(seed))/ROSTER[u.type].count;
      if(Math.floor(seed)&1)order=1-order;
    }
    const delay=stagger*order;
    const t=(ATTACK_TIME-u.attack-delay)/(ATTACK_TIME-stagger);
    if(t<=0 || t>=1) return 0;
    const contact=hit+.076*(speed-.5);
    point.windup=ease(t/wind)*(1-ease((t-wind)/(contact-wind)));
    point.follow=ease((t-contact)/.23)*(1-ease((t-contact-.23)/(.77-contact)));
    return ease((t-wind)/(contact-wind))*(1-ease((t-contact)/(1-contact)));
  }
  const delay=.18*fraction(seed+j*.618034);
  const duration=Math.min(ATTACK_TIME-delay,.255+.09*speed);
  const phase=(ATTACK_TIME-u.attack-delay)/duration;
  if(phase<=0 || phase>=1) return 0;
  return Math.sin(Math.PI*(1-phase)**(1.35+speed))*(.93+.07*speed);
}
function ease(x) {
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}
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
// A slight upward gaze keeps the face legible at the strategy camera's
// elevation. Looking away no longer tips the whole chin into the sky.
function gaze(facing) {
  return -.548-.163*Math.max(0,-facing)+.097*Math.max(0,facing);
}

function sleeve(g,sx,sy,sz,x,y,z,width=1) {
  const dx=x-sx,dy=y-sy,dz=z-sz;
  pose(torso,sx,sy,sz,Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)));
  place(g.arm,tmp.scale(scale.set(width,width,Math.hypot(dx,dy,dz))));
}

// Keep both arms on the weapon as it moves. The grip coordinates below
// are in weapon space, so tilting a bow also brings the string hand back.
const grip=new T.Vector3();
function hold(g,i,x=0,y=0,z=0) {
  grip.set(x,y,z).applyMatrix4(attach);
  sleeve(g,i*.25,.781,.081,grip.x,grip.y,grip.z);
}

// Contact for foot trails, separate from the unchanged picking center.
// The sole and claw coordinates are in the animated leg's local frame.
function contact(point,matrix,y,z) {
  const m=matrix.elements;
  point.footX=m[12]+m[4]*y+m[8]*z;
  point.footZ=m[14]+m[6]*y+m[10]*z;
}

function footsoldier(g,u,idle,walk,lift,lean,look,turn,facing,faction,style,point) {
  const {strike,windup,follow,fall}=point;
  const w=(u.side&1)?1:-1;
  const bow=u.type==="bow",pike=u.type==="pike",sage=u.type==="sage",spore=u.type==="spore";
  const hop=Math.abs(lift),pulse=Math.sin(idle);
  const stance=sage||spore?0:(pike?.201:bow?-.284:.226)*w;
  const bloom=style===0,gloam=style===1,tide=style===2,dune=style===3;
  // The center of mass travels over a planted foot and dips just before
  // the opposite heel takes the weight. Each court keeps its own stance.
  const load=-point.drive*Math.cos(point.phase*2-.381);
  const breath=point.reduced?.004:.015,press=bow?.013:.047;
  let bob=breath*pulse+load*(sage?.033:.022)-press*strike-.021*windup;
  let shift=-.042*lift,reach=(bow?-.067:.143)*strike;
  let yaw=.113*walk+stance*(1-strike),roll=.023*lift;
  let tilt=0,scan=0;
  if(bloom) {
    bob+=.012*load-.024*follow;
    tilt=.034*Math.cos(idle)-.043*hop+.047*follow;
    yaw+=.056*walk+w*(.23*windup-.19*follow);
    reach+=.069*strike-.091*windup;
    lean+=.058*strike-.052*windup;
    roll+=.03*lift;
  } else if(gloam) {
    const stalk=.091+.021*pulse+.057*point.drive;
    bob-=.038+.021*windup;
    lean+=stalk+.089*strike;
    tilt=-.77*stalk;
    scan=.126*Math.sin(idle*.821);
    reach+=(bow?-.054:.127)*strike-.134*windup;
    roll+=.036*walk+w*(.097*windup-.128*strike);
    yaw+=.081*w+.065*walk+w*(.223*windup-.262*strike);
  } else if(tide) {
    shift=-.09*lift-.022*pulse;
    bob-=.028*windup+.012*load;
    roll=.082*lift+.032*pulse+.094*w*(windup-follow);
    yaw+=.122*walk+w*(.246*windup-.197*follow);
    scan=-.13*walk;
    reach+=.082*follow-.078*windup;
  } else if(dune) {
    bob+=.052*windup-.028*strike+.008*load;
    shift=-.052*lift;
    lean+=.028*hop-.089*windup+.091*strike;
    yaw=.079*walk+stance*(1-strike)+w*(.239*windup-.161*strike);
    reach+=.101*strike-.138*windup;
  }
  pose(base,shift,bob+(sage?0:.22),reach,yaw,lean,roll,1,torso);
  pose(torso,0,sage?0:-.052,0);
  // Fold the leafy mantle, desert scarf and armored cape against the back
  // before the shoulders meet the ground. Unfurl on the last part of the rise.
  const fold=ease(fall*1.85);
  const cloth=u.type==="bow"?.38:faction===3?.4:0;
  place(g.body,tmp.scale(sage?scale.set(.816,1.135,.849):scale.set(.891,1.195,.873-cloth*fold)));
  if(tint.b && g.cape) {
    const wind=.024+.228*point.drive,heavy=tint.b===2;
    pose(torso,0,.939,-.213,.062*Math.sin(idle),
      (.734+wind+.097*Math.sin(idle*1.939)+.063*walk)*(1-fold)-.12*fold,.087*Math.cos(idle),heavy?.89:.794);
    flex(g.cape,4,idle*1.92+lift,point.reduced?0:(.039+.086*point.drive)*(1-fold),0);
    place(g.cape,tmp.scale(scale.set(1,1-.19*fold,1-.66*fold)));
    if(g.shield) {
      const guard=pike?.721:.842;
      const x=-w*.484,y=.701+.113*strike,z=.426+.191*strike;
      place(g.shield,pose(torso,x,y,z,-.56*w+.21*turn,-.348-.116*strike,
        w*(.124+.096*walk),guard));
      sleeve(g,-w*.251,.762,0,x,y,z-.063);
    }
  }
  for(const i of sides) {
    if(sage) {
      const step=tread(point,i,.432);
      const leg=pose(base,i*.658,.004+.107*step.lift,step.z,0,.194*step.roll);
      place(g.leg,leg);
      if(step.stance)contact(point,leg,.017,.136);
    }else{
      const guard=.526*stance+.069*w*strike;
      place(g.leg,plant(base,g.leg,point,i,guard,shift,bob,reach));
    }
  }
  const nod=look*(1-fall)+.029*Math.sin(idle*1.18)+.049*strike+tilt-.31*lean;
  const twirl=turn*(1-fall)*(.97-.397*strike)+.057*Math.sin(idle*.413)-stance*.75+scan;
  if (sage) {
    place(g.head,pose(torso,0,1.956,.104,twirl*1.263,nod*.976,.028*Math.sin(idle),.688));
    sleeve(g,w*.496,1.23,.197,w*.966,1.126,.559,1.55);
    place(g.weapon,pose(torso,w*.966,1.126,.553,turn*.85,.217+strike*.48,-w*.157+.055*Math.cos(idle),1,attach));
    place(g.orb,pose(attach,0,1.667,.067,.51*Math.sin(idle),.03*Math.sin(idle),idle*.48));
  } else if (spore) {
    place(g.head,pose(torso,0,1.307,.029,twirl*1.185,nod*.984,.048*Math.sin(idle),.738));
    pose(null,0,.613+.567*strike,.513+.228*strike,.11*walk,.793*strike,0,1,attach);
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    for(const i of sides) hold(g,i,i*.269,-.019,.116);
  } else if(pike) {
    place(g.head,pose(torso,0,1.199,.026,twirl,nod,.046*Math.sin(idle),.707,head));
    for(const i of sides) {
      const flick=bloom?.26*hop-.217*strike:gloam?-.228*strike-.149*hop:tide?.123*lift:dune?.091*windup:0;
      place(g.ear,pose(head,i*.202,.252,-.107,i*.285,.194+.195*Math.sin(idle*1.516+i)+.184*walk+flick,
        -i*(.399+.085*Math.sin(idle*1.938+i))));
    }
    // Avoid a nearly end-on view of the lance in the portrait camera.
    const ready=.712+.543*Math.max(0,facing)+.028*Math.sin(idle);
    const pitch=ready+(1.26-ready)*point.brace;
    const dip=bloom?.133*pulse-.216*windup:gloam?.079*(1-strike)-.317*strike:
      tide?.159*pulse-.131*follow:dune?-.247*windup-.104*strike:0;
    const arc=tide?.293*windup-.163*follow:gloam?.148*strike:0;
    pose(null,w*.391,.762+.092*windup,.384+.351*strike-.198*windup,-stance*(1-strike)+w*arc,pitch+.121*strike+dip,
      -w*(.076+.192*Math.max(0,facing)*(1-strike)),1,attach);
    // Thinner tines leave the faces behind the first rank visible.
    if(tint.g) attach.scale(scale.set(.691,.918,.711));
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    hold(g,w);
    if(!tint.b) hold(g,-w,0,-.196,0);
  } else if (bow) {
    place(g.head,pose(torso,0,1.203,.024,twirl,nod*.886,.039*walk,.716));
    // The leaf bow opens upwards, the hunter shoots across a low shoulder,
    // the shell bow rolls through release and the owl braces for recoil.
    const cant=bloom?.146*pulse+.34*windup-.294*follow:
      gloam?-.933+.228*strike:tide?.386*pulse+.526*(windup-follow):dune?.087*strike:0;
    const aim=bloom?-.173*strike-.136*windup:gloam?-.327*strike-.123:
      tide?-.203*strike+.161*follow:dune?-.352*strike+.234*follow:0;
    const brace=gloam?-.102+.096*strike:bloom?.101*strike:tide?.069*pulse:dune?.094*windup:0;
    pose(null,w*(.322+.084*windup),.812+brace,.72+(style<0?.136:.215)*strike-.162*windup-.101*follow,
      -yaw+.124*walk,.153+.046*pulse+.137*strike+aim,w*(.1-.627*Math.abs(facing)+cant),1,attach);
    const draw=.143*windup-.077*strike-.035*follow;
    flex(g.weapon,6,draw);
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    hold(g,w,0,-.083,.149);
    hold(g,-w,0,0,-.386-draw);
  } else {
    place(g.head,pose(torso,0,1.218,.037,twirl-w*.35*strike,nod,.055*walk+.066*Math.sin(idle*.865),.681));
    // Turn the wrist towards the camera to show the crescent edge head-on.
    const sweep=bloom?.313*windup-.197*follow:gloam?.262*windup-.468*strike:
      tide?.311*windup-.436*follow:dune?.167*strike:0;
    const arc=bloom?-.341*windup+.133*strike:gloam?.173*(1-strike)-.256*windup:
      tide?.143*pulse-.12*windup:dune?-.476*windup+.261*strike:0;
    const wrist=gloam?.378+.154*windup:tide?.254*pulse+.462*follow:dune?-.164*windup:0;
    pose(null,w*(.467+.092*windup),.713+.163*windup,.46+strike*.272-.114*windup,w*(sweep-.476*strike),
      .431+strike*1.013+.052*pulse+.226*Math.max(0,facing)*(1-strike)+arc+.187*follow,-w*(.286+.107*strike+wrist),1,attach);
    attach.multiply(local.makeRotationY(-w*.838*Math.abs(facing)));
    if(tint.g) attach.scale(scale.set(.721,.844,.67));
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    hold(g,w);
  }
}

// Strides are measured in world units. The shell glides, the frog bounds,
// and both six-legged mounts move in alternating tripods.
const breath=[2.52,2.17,2.37,1.97];
const footWidth=[.52,.768,.959,1,.991,.833,.58];
function cavalry(g,u,idle,walk,lift,drive,spin,lean,look,turn,faction,style,point) {
  const {strike,windup,follow}=point;
  const w=(u.side&1)?1:-1;
  const tide=style===2,beetle=style===3;
  const cycle=fraction(point.phase/(2*Math.PI));
  const air=clamp((cycle-.167)/.648,0,1);
  const spring=faction===1?drive:0;
  const jump=point.air=4*air*(1-air)*spring;
  const gathering=spring*Math.sin(Math.PI*clamp(cycle/.167,0,1))**2;
  const landing=spring*Math.sin(Math.PI*clamp((cycle-.815)/.185,0,1))**2;
  const pulse=Math.sin(idle);
  let bob=.011*pulse+.393*jump-.08*gathering-.072*landing;
  let pitch=faction===1?.213*(2*air-1)*jump-.074*gathering+.087*landing:
    faction===3?-.039*lift:.017*walk;
  let sway=faction===2?.034*walk:0;
  let bank=.023*walk-sway,yaw=.029*walk;
  if(style===0) {
    bob+=.011*pulse+.017*walk*walk-.036*strike;
    pitch+=.027*walk-.052*windup;
    bank+=.024*lift;
  } else if(style===1) {
    pitch+=.032*(1-jump)-.083*windup+.055*strike;
    bank+=.033*lift;
    bob-=.038*strike;
  } else if(tide) {
    // The crab banks into the swell. Its rider looks up the lane and
    // swings outside the leading claw before pulling the chain across.
    const wave=Math.sin(spin)*drive;
    sway=.068*wave+.021*pulse;
    bank=-.091*wave-.025*pulse+w*(.079*windup-.063*follow);
    pitch=-.042*lift-.033*drive+.042*strike;
    yaw=.089*wave+w*(.148*windup-.196*strike);
    bob=.019*Math.cos(idle)+.029*lift*lift;
  } else if(beetle) {
    bob=.013*pulse+.032*lift*lift-.027*strike;
    pitch-=.096*windup;
    yaw+=w*(.153*windup-.197*strike);
  }
  pose(base,sway,bob,.139*strike,yaw,pitch+.074*strike,bank,1,torso);
  place(g.body,torso);
  if(!faction) {
    // The sole rolls from tail to head. Keep its underside on the path
    // while the center of pressure moves forward beneath the rider.
    for(let k=0;k<footWidth.length;k++) {
      const wave=walk*Math.cos(1.248*k)+lift*Math.sin(1.248*k);
      pose(base,.021*wave,.19+.011*wave,.299*k-.981+.108*strike+.052*wave);
      place(g.foot,tmp.scale(scale.set(footWidth[k],1,1)));
      if(k===3)contact(point,tmp,-.19,0);
    }
    for(const i of sides) {
      place(g.stalk,pose(torso,.192*i,.854,.932,0,-.16+.127*Math.cos(idle*1.85+i)+.223*lift-.317*strike,
        -i*(.304+.079*Math.cos(idle+i))+.108*walk));
    }
  } else if(faction>=2) {
    const scarab=faction===3;
    const span=scarab?.683:.437,socket=scarab?.479:.566;
    // Each tripod is in stance for almost half a gait cycle. Derive
    // the angle from the planted toe, so the middle leg doesn't skate
    // backwards and the outer two can swing around it on recovery.
    for(const i of sides) for(let j=-1;j<=1;j++) {
      const tripod=i*(j===0?1:-1),step=tread(point,tripod,.416,.017*i*j);
      const angle=j*(scarab?.727:.59);
      const width=span*Math.cos(angle)-.053*step.lift;
      const reach=span*Math.sin(angle)+step.z;
      const bearing=Math.atan2(width,reach);
      const posX=socket+width-span*Math.sin(bearing);
      const posZ=(scarab?.372:.286)*j-.182+reach-span*Math.cos(bearing);
      place(g.leg,pose(base,i*posX+.47*sway,.43+.036*step.lift,
        posZ+.067*strike,i*bearing,-.213*step.lift));
      if(!j && step.stance)contact(point,tmp,-.425,span);
    }
  } else {
    const kick=jump*(1-ease((air-.45)/.48));
    const reach=jump*ease((air-.19)/.49);
    // Front feet reach ahead on descent while the hind pair fold under
    // the haunches. Rock over the toes only once the webbing has landed.
    for(const i of sides) {
      for(let j=0;j<2;j++) {
        const radius=j?1.152:1;
        const start=j?-.527:.413;
        pose(torso,i*.482,j?.484:.42,start+(j?-.281*kick+.16*reach:.164*reach-.039*kick),
          i*(j?.236:.217),j?1.324*kick-.554*reach:.14*kick-.669*reach,0,radius);
        const m=tmp.elements;
        const lowest=m[13]+Math.min(-.42*m[5]+.086*m[9],-.404*m[5]+.417*m[9]);
        const correct=point.floor-lowest;
        m[13]+=correct>0?correct:correct*(1-ease(jump*4));
        place(g.leg,tmp);
        if(!j && i===(lift>0?-1:1))contact(point,tmp,-.353,.417);
      }
    }
  }
  place(g.head,pose(torso,0,2.048-.062*jump,-.045,turn+.064*pulse-(tide?yaw:0),
    look*.872+lean+.18*strike-.65*pitch,-.051*walk-(tide?.67*bank:0),.592));
  // Lead the weight with the wrist. The chain circles outside the mount's
  // shoulder, extends through contact, then trails the hand back to guard.
  const orbit=Math.sin(spin)*drive,near=Math.max(0,w*turn);
  const x=w*(.527+.084*drive+(tide?.144+.166*drive:0)+.061*windup);
  const y=1.701-.167*strike-.071*orbit+.239*windup-(tide?.064*drive:0)-.083*jump;
  const z=.492+.369*strike+.065*orbit+.06*tint.g-.142*windup;
  sleeve(g,w*.267,1.697,-.038,x,y,z);
  sleeve(g,-w*.267,1.697,-.038,-w*.276,1.444,.414);
  place(g.weapon,pose(torso,x,y,z,-w*.141*strike,.051*lift+.223*strike,w*.069,1,attach));
  // At rest gravity carries the iron ball below the hand. During a
  // charge it trails the rider, winds up and whips past the target.
  const arc=1.496+.138*drive+.434*orbit+.047*pulse-.242*near;
  const whip=.767+(tide?-.194:0)+drive*(-.358+.228*Math.cos(spin))+.067*Math.cos(idle*1.071);
  flex(g.flail,5,(1-strike)*(.067+.029*windup-.04*drive));
  place(g.flail,pose(attach,0,.238,.212,
    w*(arc*(1-strike)+.362*windup-.161*strike-1.049*follow),
    whip*(1-strike)+.279*strike-1.084*windup+.286*follow,
    .117*pulse+strike*1.12+.529*orbit,tint.g?.819:1));
  const streamer=(faction===1 || faction===3)?.371:0;
  flex(g.scarf,4,idle*2.21+.32*lift,point.reduced?0:.049+.104*drive,1);
  place(g.scarf,pose(torso,0,1.769,-.282,.126*Math.sin(idle*1.234)-.137*lift+streamer*w,
    .083+.213*drive+.128*Math.sin(idle*1.935)+.11*walk-streamer*.651,w*(.411+.193*Math.cos(idle))));
}

// Stretch the sleeve along the shoulder-to-grip vector. Both grips of
// the moon cat stay attached through the full sweep of each attack.
function wield(g,side,x,y,z,yaw,pitch,roll) {
  sleeve(g,.389*side,1.194,.123,x,y,z,.829);
  place(g.weapon,pose(torso,x,y,z,yaw,pitch,roll));
}

// Heroes move independently of squad gear. The queen swims with six
// moving arms under her skirt and two raised arms, including the wand.
function heroPose(g,u,idle,walk,lift,drive,strike,lean,look,turn,facing,point) {
  const cat=u.type==="vesper",queen=u.type==="marina",stag=u.type==="briar";
  const jackal=u.type==="khepri";
  const w=(u.side&1)?-1:1,pulse=Math.sin(idle);
  const {windup,follow}=point;
  const heave=queen?.069*pulse:.017*pulse-.037*drive*Math.cos(point.phase*2-.36);
  const twist=cat?.498:queen?.099:stag?.137:.316;
  // Keep the pelvis over the planted leg. The shoulders rotate against
  // the leading foot, with a low, forward finish on the weapon side.
  const rise=queen?.339:cat?.402:.467;
  const guard=cat?.295:jackal?-.344:.118;
  pose(base,-.054*lift,rise+heave-.078*strike-.045*windup,(cat?.228:.139)*strike-.118*windup,
    .137*walk+w*(guard*(1-strike)-twist*strike+.197*windup-.091*follow),
    lean+.132*strike-.096*windup+(cat?.068:0),.026*walk-w*(cat?.063:jackal?-.029:0),1,torso);
  place(g.body,pose(torso,0,-.086,0).scale(scale.set(.819,1.182,.771)));
  if(queen) {
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3+.49,k=idle*1.33+a;
      const flow=.121*Math.sin(k)+.149*walk;
      place(g.tentacle,pose(torso,.294*Math.sin(a),.593,.294*Math.cos(a),a+flow,
        .071*pulse+.102*Math.sin(k-.746)-.159*strike-.095*drive,.18*Math.cos(k)));
    }
  } else {
    for(const i of sides) {
      const guard=w*(jackal?-1:1)*((cat?.23:jackal?.187:.142)+.119*strike);
      place(g.leg,plant(base,g.leg,point,i,guard,.033*lift,heave,.194*strike,true));
    }
    if(cat) place(g.tail,pose(torso,0,.517,-.318,-.574-.441*Math.sin(idle*1.227),
      .223*walk-.227*strike,.376*Math.cos(idle)));
  }
  const nod=Math.max(-.467,look*.763)+.193*Math.max(0,-facing)
    +.033*Math.cos(idle*1.293)+.096*strike;
  place(g.head,pose(torso,0,queen?1.838:1.897,.072,turn*.876+.053*pulse+w*(.147*strike-guard*.807),nod,
    .037*Math.sin(idle*1.48)+.031*walk,queen?.543:stag?.637:.615));
  if(cat) {
    for(const i of sides) {
      const cut=i===w?strike:Math.min(1,.585*strike*strike+.592*follow);
      const near=Math.max(0,i*turn)*(1-cut);
      const low=i===w?1-cut:0;
      wield(g,i,i*(.841-.36*cut),1.142+.176*walk*i-.136*cut-.387*low,.575+.625*cut-.198*low,
        -i*(.785*Math.abs(facing)+.074+.49*cut+near*.337-.473*low),
        .141+.932*low+.062*pulse+1.552*cut-.59*windup,-i*(.337+.292*low+.193*cut+near*.519));
    }
  } else if(stag||queen) {
    const near=Math.max(0,w*turn)*(1-strike);
    wield(g,w,w*((queen?.957:.891)+.181*near),1.081+.046*pulse+.171*windup,.547+.303*strike-.341*near-.082*windup,
      .087*walk+.277*turn,.141+.068*Math.abs(turn)+.047*pulse+.748*strike-.648*near-.353*windup+.077*follow,
      -w*(.104+.062*Math.cos(idle)+.398*near));
  } else {
    const near=Math.max(0,w*turn)*(1-strike);
    wield(g,w,w*(.927-.381*strike),1.041+.061*pulse+.173*windup,.528+.633*strike-.136*windup,
      -w*(.634*Math.abs(facing)+.122+.827*strike+.34*near),-.211+.166*walk+1.747*strike-.565*windup+.211*follow,
      -w*(.476-.121*strike+.477*near));
  }
}


// Solve the bend in the shoulder-to-grip plane. Both sleeves are built
// along +Z with their cuff at 1. Only the length axis needs a scale.
const upperArm=.463,lowerArm=.434;
const shoulder=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3();
const boneX=new T.Vector3(),boneY=new T.Vector3(),boneZ=new T.Vector3();
const reachDir=new T.Vector3(),bend=new T.Vector3(),shaft=new T.Vector3();
function segment(mesh,start,end,gripping=false) {
  boneZ.subVectors(end,start);
  const length=boneZ.length();
  boneZ.multiplyScalar(1/length);
  boneY.crossVectors(boneZ,boneX);
  if(gripping) {
    // A little pronation tracks the shaft. Keep the bend plane as a
    // reference even as the forearm points straight down the weapon.
    boneY.addScaledVector(shaft,.8);
    boneX.crossVectors(boneY,boneZ).normalize();
    boneY.crossVectors(boneZ,boneX);
  }
  local.makeBasis(boneX,boneY,boneZ.multiplyScalar(length)).setPosition(start);
  place(mesh,tmp.multiplyMatrices(torso,local));
}
function heroArm(g,i,x,y,z,yaw,pitch,roll) {
  shoulder.set(i*.365,.792,.022);
  wrist.set(i*x,y,z);
  reachDir.subVectors(wrist,shoulder);
  const distance=reachDir.length();
  reachDir.multiplyScalar(1/distance);
  // Ease into full extension so the elbow never snaps straight.
  const limit=upperArm+lowerArm-.002;
  const d=distance<limit-.06?distance:limit-.06+.06*Math.tanh((distance-limit+.06)/.06);
  wrist.copy(shoulder).addScaledVector(reachDir,d);
  // Down and back while the hand is low. Keep elbows outside the ribs.
  bend.set(.48*i,-reachDir.z,reachDir.y);
  bend.addScaledVector(reachDir,-bend.dot(reachDir)).normalize();
  boneX.crossVectors(reachDir,bend);
  const along=(upperArm*upperArm-lowerArm*lowerArm+d*d)/(2*d);
  elbow.copy(shoulder).addScaledVector(reachDir,along)
    .addScaledVector(bend,Math.sqrt(upperArm*upperArm-along*along));
  if(yaw!==undefined) {
    place(g.weapon,pose(torso,wrist.x,wrist.y,wrist.z,yaw,pitch,roll,1,attach));
    shaft.setFromMatrixColumn(local,1);
  }
  segment(g.arm,shoulder,elbow);
  segment(g.forearm,elbow,wrist,yaw!==undefined);
}

// The blades cross the target at different times. The second wrist
// remains on guard until the first has started to pass the centerline.
function crescents(g,w,turn,walk,pulse,point) {
  const {windup,strike,follow,drive}=point;
  for(const sign of sides) {
    const i=sign*w;
    const first=i===w;
    const cut=first?strike*(1-.89*follow):follow;
    const load=first?windup:strike*(1-follow);
    const near=Math.max(0,i*turn)*(1-cut);
    const high=first?0:1;
    heroArm(g,i,.69+.19*load-(first?.298:.39)*cut+.093*near,
      .417+.228*high+.16*load+(.316-.51*high)*cut+.052*walk*i+.021*pulse,
      .497+.089*high+.359*cut-.24*load+.113*walk*i-.226*near-(first?.146*follow:0),
      .881*turn*(1-cut)-i*(.12+(first?.215:.465)*cut+.17*load),
      .046-.318*high+.091*drive+(1.295+.657*high)*cut-.294*load-.262*near,
      -i*(.739-.318*high+.414*near-.811*cut+.154*load));
  }
}
function humanPose(g,u,idle,walk,lift,lean,turn,point) {
  const swift=u.type==="vesper",sea=u.type==="marina",sun=u.type==="khepri";
  const w=(u.side&1)?-1:1;
  const {windup,strike,follow,drive,brace,swim,phase,reduced}=point;
  const motion=reduced?0:1;
  const pulse=motion*Math.sin(idle),sway=motion*Math.sin(idle*.579+.83);
  const dry=1-swim,step=walk*dry,weight=lift*dry;
  const guard=(swift?.249:sun?.223:.112)*(1-strike);
  // The hips travel over the supporting foot. Shoulders lead contact,
  // then begin to unwind before the heavy part of the weapon settles.
  const shift=-.049*weight+.018*sway*(1-drive)+w*(.042*windup-.066*strike);
  const heave=.009*pulse-.039*drive*Math.cos(phase*2-.32)-.073*strike-.035*windup-.026*brace;
  const reach=((swift?.179:sun?.144:.085)*strike-.079*windup)*(1-.83*drive);
  const twist=w*(guard+.21*windup-(swift?.409:sun?.424:.247)*strike+(swift?.341:-.068)*follow)
    -.169*step+.025*sway+.134*lift*swim;
  const tilt=dry*(lean+(swift?.047:0)+.125*strike-.086*windup+.038*brace+.011*pulse)
    +swim*(.428+.441*drive-.225*strike);
  const roll=.033*weight+w*(.036*strike-.047*windup+(swift?.042*(1-drive):0))+.017*sway+.121*swim*walk;
  point.swimY=-.194-.021*drive+.03*pulse;
  point.swimZ=-.173-.22*drive;
  pose(base,shift,dry*(.988+heave)+swim*point.swimY,
    dry*reach+swim*point.swimZ,twist,tilt,roll,1,torso);
  place(g.body,torso);
  const stance=w*(swift?.194:sun?.171:.126);
  for(const i of sides) place(g.leg,plant(base,g.leg,point,i,stance,shift,heave,reach,true,true));

  // Track the opponent independently of the shoulder twist. At ease the
  // eyes follow the elevated camera without tipping the entire figure.
  grip.set(0,1.37,.03).applyMatrix4(torso);
  place(g.head,pose(base,0,0,0,turn*(1-.64*drive-.86*brace+.55*drive*brace)+.039*sway,
    -.501+.125*drive+.136*brace+.101*strike-.064*windup+.012*pulse,
    -.019*weight+.016*sway,1,head).setPosition(grip));
  // Glass follows the exact head matrix but never inherits the packed
  // damage flash and equipment channels of the opaque face.
  if(g.lenses) g.lenses.setMatrixAt(g.lenses.count++,head);
  if(g.robe) {
    // Drag increases with speed. The hem follows through after a cast.
    flex(g.robe,7,idle*1.42+.327*lift,
      motion*(.071+.074*drive+.065*follow),.123+.419*drive+.068*windup+.106*strike+.134*follow);
    place(g.robe,torso);
  }
  if(sun) {
    flex(g.scarf,4,idle*2.15+lift*.27,motion*(.046+.115*drive+.075*follow));
    place(g.scarf,pose(torso,-.26,.872,-.23,.111*sway+.08*step,
      .368+.642*drive+.218*strike+.318*follow+.057*pulse,-.164-.042*sway));
  }
  if(swift) return crescents(g,w,turn,step,pulse,point);

  // Counterbalance the forward drive. Marina sculls in an oval path
  // with her free hand while keeping the pearl above the surface.
  const stroke=w*walk,scull=swim*(1-drive)*motion*Math.sin(idle*1.581);
  heroArm(g,-w,.507+(g.robe?.051+.081*drive:0)+.071*brace+.142*strike+.133*windup+.047*sway
      +swim*(.344+.222*lift*w)+.126*scull,
    .081+.173*brace-(sun?.099:.049)*strike+.236*windup+.117*drive-.117*stroke*dry+.024*pulse
      +swim*(.215-.184*brace+.421*stroke)+.064*scull,
    .228+.341*brace-(sun?.74:.577)*strike+.203*windup-.42*stroke*dry+.031*pulse
      +swim*(.029-.29*brace+.345*stroke+.261*lift*w)+.084*scull);
  // Carry the larger ornaments beside the brim. Rotate a near-side
  // staff slightly outboard so the face stays open in either camera.
  const near=Math.max(0,w*turn)*(1-strike);
  if(sun) {
    heroArm(g,w,.711+.162*windup-.245*strike+.144*near,
      .496+.627*windup+.024*strike-.168*follow+.024*pulse+.064*w*step,
      .561-.233*windup+.341*strike-.161*near+.114*w*step,
      .779*turn*(1-strike)-w*(.16-.332*strike),
      -.128-.276*windup+1.723*strike+.427*follow+.103*w*step-.206*near,
      -w*(.384+.216*windup-.303*strike+.474*near));
  } else {
    const far=swim*Math.max(0,-w*turn)*(1-strike);
    heroArm(g,w,.711+.119*windup-(sea?.137:.023)*strike+.127*near,
      .514+.198*windup+.146*strike+.035*pulse+.058*w*step+.315*swim+.989*far,
      .509-.182*windup+.319*strike-.221*near+.134*w*step
        +swim*(-.207+.136*windup+.209*near)+.384*far,
      .62*turn*(1-strike)**2-w*(.121-.183*strike),
      .092+.073*w*step-.381*windup+(sea?.854:.981)*strike+.146*follow-.482*near-.713*swim+.848*far,
      -w*(.283+.149*windup-(sea?.188:.328)*strike+.371*near+.024*pulse+.197*swim));
  }
}

function titan(g,u,idle,walk,hop,strike,lean,look,turn,point) {
  const w=(u.side&1)?1:-1,weight=Math.sin(point.phase)*point.drive;
  const {windup,follow}=point;
  const near=Math.max(0,w*turn);
  const breath=.017*Math.sin(idle);
  const crouch=.054*windup+.158*strike+.073*follow;
  const rest=(1-point.drive)*(1-point.brace)*near;
  // On the far side of the body the hammer needs to sit below the
  // crest. Choke up the grip just enough to keep the diamond in view.
  const low=Math.max(0,-w*turn)*(1-point.brace);
  // An inertial turn across two planted feet drives the hammer. Its broad
  // carved face stays visible from high above during the ready stance.
  pose(base,-.069*weight,.231+breath+.046*hop-crouch,.144*strike,
    .093*walk+w*(.433*windup-.456*strike-.328*follow-.116)+turn*rest*1.196,
    lean-.179*windup+.231*strike+.079*follow-.069,
    .043*weight+w*(.071*windup-.097*strike),1,torso);
  place(g.body,pose(torso,0,-.039,0).scale(scale.set(.932,1.063,.926)));
  for(const i of sides) {
    const step=tread(point,i,.492);
    const z=step.z-.136*i*w*(1-point.drive)-.069*i*w*strike;
    const foot=pose(base,i*.327,.775+.108*step.lift,z,.135*i,.122*step.roll);
    place(g.leg,foot);
    if(step.stance)contact(point,foot,-.728,.081);
  }
  place(g.head,pose(torso,0,1.759,.131,turn*(.529+.52*rest)+w*(.27*strike-.291*windup+.091*follow),
    look*1.104-.071+.155*strike+.04*windup-.44*lean,.032*weight,.853));
  const x=w*(1.084+.223*near+.071*windup-.231*strike-.245*low);
  let y=1.024+.049*Math.sin(idle-.719)-.067*walk*w+.392*windup-.223*strike-.094*follow-.303*near-(.196+.168*tint.g)*low;
  const z=.819+.061*walk*w-.164*windup+.461*strike+.237*follow+.438*near;
  const pitch=-.326-.935*windup+1.779*strike+.418*follow+.058*walk+.877*near*(1-strike)+.227*low;
  pose(torso,x,y,z,turn*.907-w*.121-w*.438*strike,pitch,
    -w*(.209+.04*Math.cos(idle)+.19*windup)*(1-.877*strike),1,attach);
  if(strike>.2){
    // Ease the hammer's lower face against the ground even at the larger
    // equipment tiers. Keep the gripping fingers and bracer joined to it.
    const m=attach.elements,t=torso.elements;
    const r=tint.g===2?1.178:tint.g===1?1.082:1;
    const bottom=m[13]+m[5]*(.969+.046*tint.g)
      -r*(Math.abs(m[1])*.727+Math.abs(m[5])*.363+Math.abs(m[9])*.344);
    const diff=base.elements[13]+.029-bottom;
    const push=Math.max(diff,diff*ease((strike-.74)/.26));
    const dy=push/Math.max(.18,t[5]);
    y+=dy;
    m[12]+=t[4]*dy;m[13]+=push;m[14]+=t[6]*dy;
  }
  sleeve(g,w*.923,.891,.047,x,y,z,.938);
  place(g.weapon,attach);
  const x2=-w*(.976+.047*walk),y2=.479+.104*walk*w+.124*windup+.143*strike;
  const z2=.572-.072*walk*w+.107*windup-.093*strike;
  sleeve(g,-w*.913,.922,-.043,x2,y2,z2,.938);
  place(g.fist,pose(torso,x2,y2,z2,-w*.256,.23*strike,w*(.62+.098*walk)));
}

function jelly(g,idle,walk,strike,turn,facing) {
  const pulse=Math.sin(idle*1.46);
  pose(base,0,1.979+.142*pulse+.137*strike,.221*strike,turn*1.22,
    -.264-.203*Math.max(0,-facing)+.112*strike,.05*walk,1,torso);
  const swell=1+.061*pulse-.058*strike;
  place(g.body,pose(torso,0,0,0).scale(scale.set(.777*swell,.694-.062*pulse,.777*swell)));
  for(let j=0;j<6;j++) {
    const a=j*Math.PI/3,shiver=Math.sin(idle*1.316+a);
    // The bell compresses as the longer tentacles unfurl behind it.
    pose(torso,.389*Math.sin(a),-.213,.389*Math.cos(a),a+.172*shiver,
      .099*pulse+.14*shiver-.494*strike,.188*shiver);
    place(g.thread,tmp.scale(scale.set(.893,(j%2?1.068:1.271)-.103*pulse-.18*strike,.949)));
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
    flex(fan,3,i*.14*Math.sin(phase-1.42),.117*pulse);
    place(fan,pose(torso,.349*i,.213,.037,i*(.188*pulse+.143*surge),
      -.11*pulse,i*(.124+.199*Math.sin(phase-.77))));
  }
  place(g.head,pose(torso,0,1.964,1.194,turn*.631+.139*Math.sin(idle*.898),
    -.417-.241*Math.max(0,-facing)+.321*strike,.067*Math.sin(idle),.852,head));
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
  pose(base,0,height,.393*strike,.081*Math.cos(idle+travel),.029*lift+.163*strike,bank,bird?.732:1,torso);
  place(g.body,torso);
  const flap=Math.sin(phase)*(dragon?.562:bird?.465:.79)+(bird?.091:.25);
  for(const i of sides) {
    const wing=i===1?g.wingR:g.wingL;
    flex(wing,3,-i*(dragon?.285:.224)*lift,.171*Math.sin(phase-1.13));
    place(wing,pose(torso,i*.258,.181,-.094,i*(.046*lift+.13*glide),-lift*.12,i*flap));
  }
  if(dragon) {
    place(g.head,pose(torso,0,1.223,1.323,turn*.38+.135*Math.sin(idle*.898),-.333+.448*strike,
      .078*Math.sin(idle),.821,head));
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
    place(g.head,pose(torso,0,.936,.997,turn*.69+.081*Math.sin(idle),
      -.421-.281*Math.max(0,-facing)+.423*strike,.096*lift,.92));
    for(let k=-1;k<=1;k++) {
      place(g.tail,pose(torso,.22*k,.047,-.637,-.421*k+.159*Math.sin(idle*.98+k),
        .181*Math.sin(idle*1.229+k)-.092,.163*Math.sin(idle+k),k?.841:1.046));
    }
  } else {
    place(g.tail,pose(torso,0,-.039,-.545,.125*Math.sin(idle*.832),.23*lift-.186)
      .scale(scale.set(.941,.941,1.261)));
    place(g.head,pose(torso,0,.413,.821,turn*.72+.115*Math.sin(idle*.644),-.511+.338*strike,
      .092*lift,.732,head));
    for(const i of sides) {
      // Turn one of the model's right antennae around the Y axis for the left.
      place(g.feelers,pose(head,i*.247,.481,.012,i===1?0:Math.PI,-.142*i+.129*lift,
        -.135+.178*Math.sin(idle+i)));
    }
  }
}

function groundMarks(scene) {
  const ringGeo=new T.RingGeometry(.857,1,32);
  ringGeo.rotateX(-Math.PI/2);
  const rings=new T.InstancedMesh(ringGeo,new T.MeshBasicMaterial({color:0xfeff81,depthWrite:false,transparent:true,opacity:.96}),6*MAX_SQUADS);
  rings.frustumCulled=false;rings.count=0;
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(rings);
  return rings;
}

function copies(type,part,faction) {
  if(part==="tentacle") return 6;
  if(part==="arm" || part==="forearm" || part==="weapon" && type==="vesper") return 2;
  if(part==="tail") return {dragon:5,leviathan:8,phoenix:3}[type]??1;
  if(part==="thread") return 6;
  if(part==="foot") return footWidth.length;
  if(part==="leg"&&type==="horse") return faction>=2?6:4;
  return ["leg","ear","stalk","feelers"].includes(part)?2:1;
}

export function troops(scene,world,humans=humanHeroes) {
  const material=creaturePaint();
  const movingMaterial=material.clone();
  movingMaterial.defines={ARTICULATED:1};
  movingMaterial.uniforms=material.uniforms;
  const groups=SEAT_COLORS.map(()=>({})),factions=[],meshes=new Set(),people=new Map();
  const shade=unitShadows(scene,6*MAX_SQUADS*SEAT_COLORS.length);
  const {shadows}=shade,rings=groundMarks(scene);
  const falling=[];
  let currentBattle,gold,glass,slots=[],useHumans;
  function release(group) {
    for(const mesh of Object.values(group)) {
      scene.remove(mesh);meshes.delete(mesh);mesh.geometry.dispose();mesh.dispose();
    }
  }
  // Allocate only the squads this match actually sees.
  function assemble(side,type,faction) {
    const group=groups[side][type]={};
    const fury=faction===3 && !ROSTER[type].shot ? furyAttribute(MAX_SQUADS*ROSTER[type].count) : null;
    for(const [part,geo] of Object.entries(creature(side,type,faction,slots[side],useHumans))) {
      const capacity=MAX_SQUADS*ROSTER[type].count*copies(type,part,faction);
      const inlay=fury && (part==="body" || part==="head");
      if(inlay)geo.setAttribute("fury",fury);
      const moving=flexes(type,part);
      if(moving)geo.setAttribute("articulation",new T.InstancedBufferAttribute(
        new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage));
      const lenses=part==="lenses";
      if(lenses) glass??=new T.MeshBasicMaterial({
        color:0xff138d,opacity:.748,transparent:true,depthWrite:false,side:T.FrontSide
      });
      const paint=lenses?glass:inlay?(gold??=furyPaint(material)):moving?movingMaterial:material;
      const mesh=group[part]=new T.InstancedMesh(geo,paint,capacity);
      if(ROSTER[type].hero) mesh.name=type+"-"+part;
      mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if(lenses) mesh.renderOrder=.5;
      else {
        mesh.setColorAt(0,tint);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      }
      scene.add(mesh);
      meshes.add(mesh);
    }
    return group;
  }
  return function update(battle,time,dt,selection,portrait=false) {
    const reduced=world?.reduceMotion?.matches;
    // Changing costumes preserves the walking clock, selection and all
    // ordinary troop batches. Rebuild only visible heroes, on demand.
    const next=humans();
    if(next!==useHumans) {
      for(const group of groups) for(const type of Object.keys(group)) if(ROSTER[type].hero) {
        release(group[type]);
        delete group[type];
      }
      useHumans=next;
    }
    if(currentBattle!==battle) {
      currentBattle=battle;
      people.clear();
      falling.length=0;
    }
    material.uniforms.time.value=time;
    material.uniforms.lightsTime.value=reduced?-1:time;
    // A rival changing faction can reassign a mirror player's uniform.
    // Keep a separate copy of the lineup to catch in-place changes, too.
    if(groups.some((_,i)=>factions[i]!==battle.factions[i])) {
      const next=paletteSlots(battle.factions);
      for(let side=0;side<groups.length;side++) {
        const faction=battle.factions[side];
        if(factions[side]===faction && slots[side]===next[side]) continue;
        for(const group of Object.values(groups[side])) release(group);
        groups[side]={};factions[side]=faction;
      }
      slots=next;
    }
    for(const mesh of meshes) mesh.count=0;
    rings.count=shadows.count=0;
    const active=new Set();
    // The simulation removes casualties on impact. Let the last visible
    // fighters finish falling, even when no one in the squad survived.
    // These poses have no orders, selection rings, sight or hit targets.
    for(const [u,record] of people) {
      if(!u.knockdown || u.knockdown<KNOCKDOWN-.32) continue;
      const first=members(u);
      if(first>=record.points.length) continue;
      const {id,side,type,x,z,angle,walk,knockAngle,weapon,arrow,armor}=u;
      falling.push({id,side,type,x,z,angle,walk,knockAngle,weapon,arrow,armor,
        lastPose:{...record,first,points:record.points.slice()},start:time-(KNOCKDOWN-u.knockdown)});
    }
    for(let i=falling.length-1;i>=0;i--) {
      const u=falling[i],age=time-u.start;
      if(age>=.63 || !battle.visible(battle.player,u)) { falling.splice(i,1);continue; }
      u.knockdown=KNOCKDOWN-age;
      u.hit=Math.max(0,.19-age);
    }
    // Fill the fixed-size batches with living troops first.
    for(const u of falling.length?battle.units.concat(falling):battle.units) {
      if(world && !world.inFrame(u)) continue;
      if(!battle.visible(battle.player,u)) continue;
      const {type,side}=u;
      const upgrades=battle.upgrades[side];
      // Network snapshots publish appearance ranks only for visible units.
      // A local battle shares each piece of equipment across its entire army.
      const melee=type==="sword"||type==="pike"||type==="horse"||type==="smith";
      const {flying,amphibious,hero}=ROSTER[type];
      // Heroes use the weapon channel for level milestones. A regular
      // troop upgrade cannot change the silhouette of a hero.
      const weapon=hero ? (u.level>=5?2:u.level>=3?1:0) : melee ? u.weapon??upgrades?.weapon??0 :
        type==="bow" ? u.arrow??upgrades?.arrow??0 : 0;
      tint.setRGB(clamp(u.hit/.19,0,1)*.74,weapon,hero||type==="bow"?0:u.armor??upgrades?.armor??0);
      const faction=factions[side],g=groups[side][type]??assemble(side,type,faction);
      const human=hero && !!g.forearm;
      const fury=g.body.geometry.attributes.fury;
      const wounded=fury && u.hp>0 && u.hp<u.max*.5;
      const mounted=type==="horse";
      const basic=mounted||type==="sword"||type==="pike"||type==="bow";
      const style=basic&&!reduced&&!u.knockdown&&!u.stun?faction:-1;
      const stride=stepLength(type,faction);
      const poses=hero?solo:layouts[type], n=u.lastPose?.points.length??members(u);
      const moving=u.moving?1:0;
      // Rest side-on so a portrait camera can see the hero's face and
      // weapon. The first order or threat turns them back into the fight.
      let heading=u.angle,record=u.lastPose??people.get(u);
      if(hero && !moving && !u.target && !u.order && u.attack<=0 && u.stun<=0 && time>=(record?.idleAt??0)) {
        const camera=portrait?-Math.PI/2:0,diff=heading-camera;
        const rest=human?.986:1.14;
        heading=camera+clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-rest,rest);
      }
      if(!record) {
        record={angle:heading,points:[],walk:u.walk,drive:moving};
        people.set(u,record);
      }
      // Opponent orders and targets are private. Keep the fighting stance
      // for one attack interval so remote heroes don't spin between blows.
      if(hero && u.attack>0) record.idleAt=time+ROSTER[type].period;
      // Blend between steps across network snapshots and let the weight
      // settle over the feet when a formation comes to a sudden stop.
      record.walk+=(u.walk-record.walk)*Math.min(1,dt*13);
      record.drive+=(moving-record.drive)*Math.min(1,dt*14);
      record.points.length=n;
      if(!u.lastPose) active.add(u);
      const delta=heading-record.angle;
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
      const left=(u.effects?.kindle??0)-battle.time;
      let glow=0;
      if(left>0) {
        const age=MAGIC.kindle.duration-left;
        glow=reduced ? .87 :
          (.87+.08*Math.cos(age*3.6))*clamp(Math.min(age/.16,left/.36),0,1);
      }
      for(let j=u.lastPose?.first??0;j<n;j++) {
        if(u.lastPose && (g.body.count>=g.body.instanceMatrix.count || shadows.count>=shadows.instanceMatrix.count)) break;
        const [w,l]=poses[j];
        const x=u.x+(w*a*tight+l*b)*room, z=u.z+(-w*b*tight+l*a)*room;
        const prev=record.points[j]??={x,z};
        prev.x+=(x-prev.x)*Math.min(1,dt*13);
        prev.z+=(z-prev.z)*Math.min(1,dt*13);
        const px=prev.x;
        const pz=lane && Math.abs(u.z-lane.z)<2.1
          ?clamp(prev.z,lane.z-span,lane.z+span):prev.z;
        const ground=floorAt(px,pz,battle.map);
        let y=Math.max(flying||amphibious?-.327:-.13,ground);
        if(human && type==="marina") {
          // Sample the approaching bank under the shoulders as well as
          // the hips so she can start to stand before her chin lands.
          const reach=.54*record.drive*ease((-ground-.08)/.34);
          const ahead=reach?Math.min(0,floorAt(px+reach*b,pz+reach*a,battle.map)):ground;
          const depth=ease((-.67*ground-.33*ahead-.171)/.706);
          prev.swim??=depth;
          prev.swim+=(depth-prev.swim)*Math.min(1,dt*10);
          if(prev.floor!==undefined) y=prev.floor+(y-prev.floor)*Math.min(1,dt*21);
        } else if(hero) prev.swim=human?0:undefined;
        // Retain the rendered positions for picking. A turning formation
        // can be a full body width behind the simulation for a few frames.
        prev.renderZ=pz;
        prev.height=bodyHeight(type,y)-(human?.96*prev.swim:0);
        const r=hero?1.25:radii[type];
        prev.radius=r;
        // Half strides cross multiples of PI. Keep the actual planted foot
        // available to ground effects even while the squad is turning.
        const gait=stride*(1+.058*(fraction(u.id*.817+j*.609)-.5));
        const phase=prev.phase=record.walk*(Math.PI*2/gait)+j*4.04+u.id*7;
        prev.floor=y;prev.footX=px;prev.footZ=pz;
        const ready=!!u.target||u.attack>0;
        prev.brace??=ready?1:0;
        prev.brace+=((ready?1:0)-prev.brace)*Math.min(1,dt*(ready?13:4));
        const idle=time*(basic?reduced?1.6:breath[faction]:2.57)
          *(.944+.112*fraction(u.id*.363+j*.744))+j*45+u.id*29;
        const strike=prev.strike=swing(u,j,battle.time,style,prev,human);
        const lean=u.knockdown>0?0:u.stun>0?-.219:record.drive*.084;
        const facingAngle=human?angle:angle+.032*Math.sin(idle*.412);
        const vanish=u.lastPose?ease((time-u.start-.33-.09*fraction(j*.618034))/.21):0;
        if(vanish>=1) continue;
        if(fury) {
          const strength=wounded ? reduced?.93:.86+.14*Math.sin(time*4.32+j*.84+u.id) : 0;
          fury.setX(g.body.count,strength);
        }
        const modelScale=human?1:hero?1.075:amount[type];
        const size=modelScale*(1-vanish);
        pose(null,px,y,pz,facingAngle,0,0,size,base);
        if (selection.has(u)) {
          pose(base,0,.118,0,0,0,0,r);
          rings.setMatrixAt(rings.count++,tmp);
        }
        // Fall along the path of the charge, regardless of which way the
        // soldier is looking. Ground shadows and selection rings stay put.
        prev.fall=0;
        prev.renderX=px;
        if(u.knockdown>0) {
          const offset=fraction(u.id*.27+j*.618034);
          const dir=u.knockAngle??angle+Math.PI,dx=Math.sin(dir),dz=Math.cos(dir);
          const across=(px-u.x)*dz-(pz-u.z)*dx;
          const depth=(px-u.x)*dx+(pz-u.z)*dz;
          const age=KNOCKDOWN-u.knockdown-.04*offset-.09*clamp(.5+depth*.34,0,1);
          const drop=ease(age/.18);
          const rise=ease((age-.663)/.35);
          const fall=prev.fall=drop*(1-rise);
          // Front rank goes first. Shoulders roll outwards, leaving a
          // visible path between the two files the riders just crossed.
          const spread=clamp(across+.33*(offset-.5),-1,1);
          const axis=dir+.33*spread;
          const hop=.23*Math.sin(drop*Math.PI);
          const tilt=fall*(1.286+.065*offset);
          const shift=-.25*fall,side=.36*spread*fall;
          const bx=px+shift*dx+side*dz,bz=pz+shift*dz-side*dx;
          pose(null,bx,y+(.36*fall+hop)*(1-vanish),bz,axis,tilt,0,size,base);
          // Even a flank hit ends on the back, weapon arm uppermost. Start
          // the twist before landing and unwind it as the feet take weight.
          const relative=facingAngle-axis-Math.PI;
          const roll=Math.atan2(Math.sin(relative),Math.cos(relative))*ease(fall*1.5);
          pose(base,0,0,0,facingAngle-axis-roll,0,.13*(offset-.5)*fall,1,base);
          prev.renderX=bx+.87*Math.sin(tilt)*Math.sin(axis);
          prev.renderZ=bz+.87*Math.sin(tilt)*Math.cos(axis);
          prev.height=y+.36*fall+hop+.87*Math.cos(tilt);
          prev.radius+=.34*fall;
        }
        const drive=prev.drive=record.drive*(1-prev.fall);
        prev.stride=gait/modelScale/(type==="smith"?1.556:1);
        prev.glide=style===2;
        prev.highKnee=style===3;
        prev.reduced=reduced;
        const walk=drive*Math.cos(phase),lift=drive*Math.sin(phase);
        if(human) humanPose(g,u,idle,walk,lift,lean,glance,prev);
        else if(hero) heroPose(g,u,idle,walk,lift,record.drive,strike,lean,look,glance,facing,prev);
        else if(flying){
          // A smooth altitude independent of the cliffs and banks below.
          base.elements[13]=0;
          flier(g,u,idle,u.walk,strike,clamp(-turn*.32,-.37,.37),glance,facing);
        } else if(mounted) cavalry(g,u,idle,walk,lift,record.drive,record.walk*1.678+j*2.053+u.id,lean,look,glance,faction,style,prev);
        else if(type==="jelly") jelly(g,idle,walk,strike,glance,facing);
        else if(type==="leviathan") swim(g,u,idle,strike,glance,facing,battle.map);
        else if(type==="smith") {
          base.scale(scale.setScalar(1.556));
          titan(g,u,idle,walk,Math.abs(walk),strike,lean,look,glance,prev);
        }
        else footsoldier(g,u,idle,walk,lift,lean,look,glance,facing,faction,style,prev);
        shade.add(g,u,prev,angle,r,size,glow,battle.map,tint.g,tint.b);
      }
    }
    for(const u of people.keys()) if(!active.has(u)) people.delete(u);
    shade.finish();
    for (const mesh of [...meshes,shadows,rings]) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) {
        const flex=mesh.geometry.attributes.articulation;
        if(flex) {
          flex.clearUpdateRanges();flex.addUpdateRange(0,mesh.count*4);flex.needsUpdate=true;
        }
        if(mesh.geometry.attributes.fury)mesh.geometry.attributes.fury.needsUpdate=true;
        equip(mesh.geometry,mesh.userData.rank);
        mesh.instanceColor.needsUpdate=true;
      }
    }
    return people;
  };
}
