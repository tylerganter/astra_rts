import {SEAT_COLORS,paletteSlots} from "./team-colors.js";
import * as T from "three";
import {bodyHeight} from "./targeting.js";
import {floorAt} from "./land.js";
import {ROSTER, members, MAX_SQUADS, clamp, ATTACK_TIME, KNOCKDOWN, MAGIC} from "./battle.js";
import {creature, creaturePaint, equip} from "./creatures.js";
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
// Tide ripples across a rank, Dune pauses overhead before a decisive drop.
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
function swing(u,j,clock,style,point) {
  point.windup=point.follow=0;
  if(!(u.attack>0) || u.knockdown>0) return 0;
  const remaining=clamp(u.attack/ATTACK_TIME,0,1);
  if(ROSTER[u.type].count===1) return Math.sin(Math.PI*remaining*remaining);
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
  let bob=.022*pulse+(sage?.162:spore?.107:.059)*hop+.038*strike;
  let shift=0,reach=(bow?-.089:.211)*strike;
  let yaw=.124*walk+stance*(1-strike),roll=.042*walk;
  let tilt=0,scan=0;
  if(bloom) {
    // Compress on landing, rise through the cut and let the head lag.
    bob=.049*pulse+.177*hop-.04*windup+.109*strike-.052*follow;
    tilt=.068*Math.cos(idle)-.12*hop+.082*follow;
    yaw+=.067*walk+w*(.19*windup-.13*follow);
    reach+=.055*strike-.085*windup;
    roll+=.051*lift;
  } else if(gloam) {
    // Low shoulders, a searching glance, then a diagonal pounce.
    const stalk=.126+.055*pulse+.087*hop;
    bob=.024*pulse-.073-.037*hop-.046*windup+.105*strike;
    lean+=stalk+.104*strike;
    tilt=-.78*stalk;
    scan=.148*Math.sin(idle*.83);
    reach+=(bow?-.095:.163)*strike-.116*windup;
    roll+=.052*walk+w*(.129*windup-.139*strike);
    yaw+=.09*w+.082*walk+w*(.21*windup-.28*strike);
  } else if(tide) {
    // Push off one skate, then coast across the leading leg. Counterturn
    // the head so that sighting a target stays steady through the turn.
    shift=-.122*lift-.046*pulse;
    bob=.044*Math.cos(idle)+.026*hop-.042*windup;
    roll=.103*lift+.067*pulse+.107*w*(windup-follow);
    yaw+=.163*walk+w*(.29*windup-.218*follow);
    scan=-.158*walk;
    reach+=.123*follow-.083*windup;
  } else if(dune) {
    // One lifted knee, a short weight drop, then a firm planted guard.
    bob=.018*pulse+.057*hop*hop-.052*strike+.085*windup;
    shift=-.06*lift;
    lean+=.042*hop-.114*windup+.113*strike;
    yaw=.056*walk+stance*(1-strike)+w*(.233*windup-.097*strike);
    reach+=.095*strike-.149*windup;
    roll=.026*lift;
  }
  pose(base,shift,bob+(sage?0:.22),reach,yaw,lean,roll,1,torso);
  pose(torso,0,sage?0:-.052,0);
  // Fold the leafy mantle, desert scarf and armored cape against the back
  // before the shoulders meet the ground. Unfurl on the last part of the rise.
  const fold=ease(fall*1.85);
  const cloth=u.type==="bow"?.38:faction===3?.4:0;
  place(g.body,tmp.scale(sage?scale.set(.816,1.135,.849):scale.set(.891,1.195,.873-cloth*fold)));
  if(tint.b && g.cape) {
    const wind=u.moving?.29:.029,heavy=tint.b===2;
    pose(torso,0,.939,-.213,.062*Math.sin(idle),
      (.734+wind+.097*Math.sin(idle*1.939)+.063*walk)*(1-fold)-.12*fold,.087*Math.cos(idle),heavy?.89:.794);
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
    const gait=walk*i,knee=Math.max(0,lift*i);
    const step=gait*(tide?.317:gloam?.629:.573)+i*stance+.191*i*w*strike;
    const outward=tide?.217*knee:dune?.067:gloam?.035:0;
    const raise=bloom?.205*knee+.074*hop:gloam?.089*knee:tide?.053*knee:dune?.218*knee*knee:.131*knee;
    const leg=sage?pose(base,i*.658,bob*.64,gait*.192,0,-.185*hop):
        pose(base,i*(.143+outward*.42),.594-.053*gait*gait+raise,-.083*step,
          i*(.211+outward),step,i*(.178+outward));
    place(g.leg,leg);
    if(i===(lift>0?-1:1)) contact(point,leg,-.553,.053);
  }
  const nod=look*(1-fall)+.046*Math.sin(idle*1.18)+.074*strike+tilt;
  const twirl=turn*(1-fall)+.072*Math.sin(idle*.413)-stance*.75+scan;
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
    const pitch=u.target?1.323:.688+.642*Math.max(0,facing)+.042*Math.sin(idle);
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
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    hold(g,w,0,-.083,.149);
    hold(g,-w,0,0,-.386);
  } else {
    place(g.head,pose(torso,0,1.218,.037,twirl-w*.35*strike,nod,.055*walk+.066*Math.sin(idle*.865),.681));
    // Turn the wrist towards the camera to show the crescent edge head-on.
    const sweep=bloom?.313*windup-.197*follow:gloam?.262*windup-.468*strike:
      tide?.311*windup-.436*follow:dune?.167*strike:0;
    const arc=bloom?-.177*windup+.116*strike:gloam?.236*(1-strike):
      tide?.143*pulse-.12*windup:dune?-.476*windup+.261*strike:0;
    const wrist=gloam?.378+.154*windup:tide?.254*pulse+.462*follow:dune?-.164*windup:0;
    pose(null,w*(.467+.092*windup),.713+.163*windup,.46+strike*.272-.114*windup,w*(sweep-.476*strike),
      .431+strike*.986+.074*pulse+.272*Math.max(0,facing)*(1-strike)+arc,-w*(.286+.107*strike+wrist),1,attach);
    attach.multiply(local.makeRotationY(-w*.838*Math.abs(facing)));
    if(tint.g) attach.scale(scale.set(.721,.844,.67));
    place(g.weapon,tmp.multiplyMatrices(torso,attach));
    hold(g,w);
  }
}

// Strides are measured in world units. The shell glides, the frog bounds,
// and both six-legged mounts move in alternating tripods.
const pace=[2.46,2.36,3.72,3.424],stride=[4.76,4.13,3.14,3.96],breath=[3.22,2.21,2.49,1.97];
const footWidth=[.52,.768,.959,1,.991,.833,.58];
function cavalry(g,u,idle,walk,lift,drive,spin,lean,look,turn,faction,style,point) {
  const {strike,windup,follow}=point;
  const w=(u.side&1)?1:-1;
  const tide=style===2,beetle=style===3;
  const jump=faction===1?Math.max(0,.317*drive-.683*walk):0;
  const pulse=Math.sin(idle);
  let bob=.02*pulse+.453*jump+.034*Math.abs(lift);
  let pitch=faction===1?-.213*jump*lift:faction===3?-.059*lift:.023*walk;
  let sway=faction===2?.071*walk:0;
  let bank=.029*walk-sway,yaw=.034*walk;
  if(style===0) {
    bob+=.044*pulse+.061*walk*walk+.054*strike;
    pitch+=.073*walk-.086*windup;
    bank+=.041*lift;
  } else if(style===1) {
    pitch+=.065*(1-jump)-.093*windup+.072*strike;
    bank+=.071*lift;
    bob+=.079*strike;
  } else if(tide) {
    // The crab banks into the swell. Its rider looks up the lane, shifts
    // the flail out for balance and follows through over the opposite claw.
    const wave=Math.sin(spin)*drive;
    sway=.123*wave+.04*pulse;
    bank=-.159*wave-.053*pulse+w*(.092*windup-.079*follow);
    pitch=-.061*lift-.043*drive+.054*strike;
    yaw=.128*wave+w*(.11*windup-.164*strike);
    bob=.049*Math.cos(idle)+.067*lift*lift;
  } else if(beetle) {
    bob=.021*pulse+.077*lift*lift-.023*strike;
    pitch-=.121*windup;
    yaw+=w*(.138*windup-.171*strike);
  }
  pose(base,sway,bob,.218*strike,yaw,pitch+.074*strike,bank,1,torso);
  place(g.body,torso);
  if(!faction) {
    // The sole rolls from tail to head. Keep its underside on the path
    // while the center of pressure moves forward beneath the rider.
    for(let k=0;k<footWidth.length;k++) {
      const wave=walk*Math.cos(1.248*k)+lift*Math.sin(1.248*k);
      const width=footWidth[k]*(1+.117*wave);
      pose(base,.039*wave,.211+.044*wave,.299*k-.981+.19*strike);
      place(g.foot,tmp.scale(scale.set(width,1+.183*wave,1)));
      if(k===3)contact(point,tmp,-.19,0);
    }
    for(const i of sides) {
      place(g.stalk,pose(torso,.192*i,.854,.932,0,-.16+.127*Math.cos(idle*1.85+i)+.223*lift-.317*strike,
        -i*(.304+.079*Math.cos(idle+i))+.108*walk));
    }
  } else if(faction>=2) {
    const scarab=faction===3;
    for(const i of sides) for(let j=-1;j<=1;j++) {
      const tripod=i*(j===0?1:-1),raise=Math.max(0,tripod*lift);
      place(g.leg,pose(base,(scarab?.479:.566)*i+sway,.448+(beetle?.147:.078)*raise,
        (scarab?.372:.286)*j-.182-.044*walk*tripod+.212*strike,
        i*(1.572-j*(scarab?.727:.59)+.435*walk*tripod),-.19*raise));
      if(!j && i===(lift>0?-1:1))contact(point,tmp,-.425,scarab?.683:.437);
    }
  } else {
    // Kick both webbed hind feet back on takeoff. Reach with the front
    // pair on descent, then pull the hind feet under the haunches.
    const kick=Math.max(0,lift)*(.24+.76*jump),reach=Math.min(0,lift)*jump;
    for(const i of sides) {
      place(g.leg,pose(torso,i*.482,.461,.41-.122*reach,i*.217,.207*jump+.649*reach));
      if(i===(lift>0?-1:1))contact(point,tmp,-.353,.417);
      place(g.leg,pose(torso,i*.482,.497,-.514-.254*kick,i*.236,1.582*kick+.81*reach,0,1.152));
    }
  }
  place(g.head,pose(torso,0,2.048-.062*jump,-.045,turn+.064*pulse-(tide?yaw:0),
    look*.872+lean+.18*strike-.65*pitch,-.051*walk-(tide?.67*bank:0),.592));
  // Lead the weight with the wrist. The chain circles outside the mount's
  // shoulder, extends through contact, then trails the hand back to guard.
  const orbit=Math.sin(spin)*drive,near=Math.max(0,w*turn);
  const x=w*(.465+.093*drive+(tide?.301*drive:0));
  const y=1.783-.231*strike-.069*orbit+.169*windup-(tide?.144*drive:0);
  const z=.492+.369*strike+.065*orbit+.06*tint.g-.142*windup;
  sleeve(g,w*.267,1.697,-.038,x,y,z);
  sleeve(g,-w*.267,1.697,-.038,-w*.276,1.444,.414);
  place(g.weapon,pose(torso,x,y,z,-w*.141*strike,.051*lift+.223*strike,w*.069,1,attach));
  const arc=(1.191+.817*orbit+.089*Math.sin(idle))*(1-.96*Math.abs(turn));
  const whip=-.811+.30*near+drive*(.33+.632*Math.cos(spin))+.078*Math.cos(idle*1.792);
  place(g.flail,pose(attach,0,.238,.212,w*(arc*(1-strike)-.166*strike-.55*follow),
    whip*(1-strike)+.351*strike-.241*windup,.299*pulse+strike*1.12+.53*orbit,tint.g?.819:1));
  const streamer=(faction===1 || faction===3)?.371:0;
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
  const w=(u.side&1)?-1:1,hop=Math.abs(lift),pulse=Math.sin(idle);
  const heave=queen?.083*pulse:.029*pulse+.067*hop;
  const twist=cat?.498:queen?.099:stag?.137:.316;
  // Keep the pelvis over the planted leg. The shoulders rotate against
  // the leading foot, with a low, forward finish on the weapon side.
  const rise=queen?.339:cat?.402:.467;
  const guard=cat?.295:jackal?-.344:.118;
  pose(base,.033*lift,rise+heave-.09*strike,(cat?.238:.119)*strike,
    .137*walk+w*(guard*(1-strike)-twist*strike),
    lean+.134*strike+(cat?.075:0),.024*walk-w*(cat?.063:jackal?-.029:0),1,torso);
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
      const lead=jackal?-1:1;
      const step=walk*i*(cat?.682:.534)+i*w*lead*((cat?.32:jackal?.221:.166)*(1-drive)+.278*strike);
      place(g.leg,pose(base,i*.209,rise+.56+.112*Math.max(0,lift*i)-.057*strike,
        -.089*step,i*.254,step,i*((cat?.283:jackal?.197:.137)+.043*strike)));
      if(i===(lift>0?-1:1))contact(point,tmp,-.941,.075);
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
      const cut=i===w?strike:.779*strike*strike;
      const near=Math.max(0,i*turn)*(1-cut);
      const low=i===w?1-cut:0;
      wield(g,i,i*(.841-.36*cut),1.142+.176*walk*i-.136*cut-.387*low,.575+.625*cut-.198*low,
        -i*(.785*Math.abs(facing)+.074+.49*cut+near*.337-.473*low),
        .141+.932*low+.088*pulse+1.552*cut,-i*(.337+.292*low+.193*cut+near*.519));
    }
  } else if(stag||queen) {
    const near=Math.max(0,w*turn)*(1-strike);
    wield(g,w,w*((queen?.957:.891)+.181*near),1.062+.051*pulse,.547+.303*strike-.341*near,
      .087*walk+.277*turn,.141+.068*Math.abs(turn)+.059*pulse+.748*strike-.648*near,
      -w*(.104+.062*Math.cos(idle)+.398*near));
  } else {
    const near=Math.max(0,w*turn)*(1-strike);
    wield(g,w,w*(.927-.381*strike),1.041+.081*pulse,.528+.633*strike,
      -w*(.634*Math.abs(facing)+.122+.827*strike+.34*near),-.211+.166*walk+1.747*strike,
      -w*(.476-.121*strike+.477*near));
  }
}

function titan(g,u,idle,walk,hop,strike,lean,look,turn,point) {
  const w=(u.side&1)?1:-1;
  // Weight settles on the leading foot as the hammer comes down.
  const blow=strike*strike,near=Math.max(0,w*turn);
  pose(base,0,.241+.026*Math.sin(idle)+.079*hop-.099*blow,.227*blow,
    .188*walk+w*(.266*strike-.138),lean+.125*blow,.069*walk,1,torso);
  place(g.body,pose(torso,0,-.039,0).scale(scale.set(.931,1.099,.926)));
  for(const i of sides) {
    const step=.533*walk*i-.161*i*w;
    place(g.leg,pose(base,i*.319,.756+.107*Math.max(0,-step),-.086*step,.179*i,step,.097*i));
    if(step>=0)contact(point,tmp,-.726,.111);
  }
  place(g.head,pose(torso,0,1.703,.164,turn-w*.246*strike,look*.827+.19*strike,.06*walk,.721));
  place(g.weapon,pose(torso,w*(.968+.249*near),.832-.239*near+.203*strike,.91+.214*near+.167*blow,
    -w*.338*strike,.348+1.45*blow+.511*near*(1-blow)+.092*walk,-w*(.244+.074*Math.sin(idle))));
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
  const shape=new T.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  // Sun Forge lights the ground under each fighter. Share the contact
  // shadow's pose and depth test so the glow stays behind feet and weapons.
  const capacity=6*MAX_SQUADS*SEAT_COLORS.length;
  const sunlight=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
  sunlight.setUsage(T.DynamicDrawUsage);
  shape.setAttribute("sunlight",sunlight);
  const soft=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      attribute float sunlight;
      varying vec2 v;
      varying float light;
      void main(){
        light=sunlight;
        float size=light>0. ? 2.05 : 1.;
        v=(uv-.5)*size;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*size,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float light;
      void main(){
        float d=length(v);
        vec4 shade=vec4(.096,.018,.176,.59*(1.-smoothstep(.11,.5,d)));
        if(light>0.){
          vec3 gold=mix(vec3(1.,1.,.78),vec3(1.,.79,.13),smoothstep(.15,.64,d));
          float halo=1.-smoothstep(.18,1.,d);
          shade=mix(shade,vec4(gold,halo),light);
        }
        gl_FragColor=shade;
      }`
  });
  const shadows=new T.InstancedMesh(shape,soft,capacity);
  const ringGeo=new T.RingGeometry(.857,1,32);
  ringGeo.rotateX(-Math.PI/2);
  const rings=new T.InstancedMesh(ringGeo,new T.MeshBasicMaterial({color:0xfeff81,depthWrite:false,transparent:true,opacity:.96}),6*MAX_SQUADS);
  for(const mesh of [rings,shadows]) {
    mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  return {shadows,rings,sunlight};
}

function copies(type,part,faction) {
  if(part==="tentacle") return 6;
  if(part==="arm" || part==="weapon" && type==="vesper") return 2;
  if(part==="tail") return {dragon:5,leviathan:8,phoenix:3}[type]??1;
  if(part==="thread") return 6;
  if(part==="foot") return footWidth.length;
  if(part==="leg"&&type==="horse") return faction>=2?6:4;
  return ["leg","ear","stalk","feelers"].includes(part)?2:1;
}

export function troops(scene,world) {
  const material=creaturePaint();
  const groups=SEAT_COLORS.map(()=>({})),factions=[],meshes=new Set(),people=new Map();
  const {shadows,rings,sunlight}=groundMarks(scene);
  const falling=[];
  let currentBattle,gold,slots=[];
  // Allocate only the squads this match actually sees.
  function assemble(side,type,faction) {
    const group=groups[side][type]={};
    const fury=faction===3 && !ROSTER[type].shot ? furyAttribute(MAX_SQUADS*ROSTER[type].count) : null;
    for(const [part,geo] of Object.entries(creature(side,type,faction,slots[side]))) {
      const capacity=MAX_SQUADS*ROSTER[type].count*copies(type,part,faction);
      const inlay=fury && (part==="body" || part==="head");
      if(inlay)geo.setAttribute("fury",fury);
      const paint=inlay?(gold??=furyPaint(material)):material;
      const mesh=group[part]=new T.InstancedMesh(geo,paint,capacity);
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
    const reduced=world?.reduceMotion?.matches;
    if(currentBattle!==battle) {
      currentBattle=battle;
      people.clear();
      falling.length=0;
    }
    material.uniforms.time.value=time;
    // A rival changing faction can reassign a mirror player's uniform.
    // Keep a separate copy of the lineup to catch in-place changes, too.
    if(groups.some((_,i)=>factions[i]!==battle.factions[i])) {
      const next=paletteSlots(battle.factions);
      for(let side=0;side<groups.length;side++) {
        const faction=battle.factions[side];
        if(factions[side]===faction && slots[side]===next[side]) continue;
        for(const group of Object.values(groups[side])) for(const mesh of Object.values(group)) {
          scene.remove(mesh);meshes.delete(mesh);mesh.geometry.dispose();mesh.dispose();
        }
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
      const fury=g.body.geometry.attributes.fury;
      const wounded=fury && u.hp>0 && u.hp<u.max*.5;
      const mounted=type==="horse";
      const basic=mounted||type==="sword"||type==="pike"||type==="bow";
      const style=basic&&!reduced&&!u.knockdown&&!u.stun?faction:-1;
      const cadence=type==="smith"?2.986:mounted?pace[faction]:basic?stride[faction]:5.13;
      const poses=hero?solo:layouts[type], n=u.lastPose?.points.length??members(u);
      const moving=u.moving?1:0;
      // Rest side-on so a portrait camera can see the hero's face and
      // weapon. The first order or threat turns them back into the fight.
      let heading=u.angle,record=u.lastPose??people.get(u);
      if(hero && !moving && !u.target && !u.order && u.attack<=0 && u.stun<=0 && time>=(record?.idleAt??0)) {
        const camera=portrait?-Math.PI/2:0,diff=heading-camera;
        heading=camera+clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-1.14,1.14);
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
        const y=Math.max(flying||amphibious?-.327:-.13,floorAt(px,pz,battle.map));
        // Retain the rendered positions for picking. A turning formation
        // can be a full body width behind the simulation for a few frames.
        prev.renderZ=pz;
        prev.height=bodyHeight(type,y);
        const r=hero?1.25:radii[type];
        prev.radius=r;
        // Half strides cross multiples of PI. Keep the actual planted foot
        // available to ground effects even while the squad is turning.
        const phase=prev.phase=record.walk*cadence+j*4.04+u.id*7;
        prev.floor=y;prev.footX=px;prev.footZ=pz;
        const idle=time*(basic?reduced?1.6:breath[faction]:2.85)+j*45+u.id*29;
        const strike=prev.strike=swing(u,j,battle.time,style,prev);
        const lean=u.knockdown>0?0:u.stun>0?-.274:u.moving?.089:0;
        const facingAngle=angle+.032*Math.sin(idle*.412);
        const vanish=u.lastPose?ease((time-u.start-.33-.09*fraction(j*.618034))/.21):0;
        if(vanish>=1) continue;
        if(fury) {
          const strength=wounded ? reduced?.93:.86+.14*Math.sin(time*4.32+j*.84+u.id) : 0;
          fury.setX(g.body.count,strength);
        }
        const size=(hero?1.075:amount[type])*(1-vanish);
        pose(null,px,y,pz,facingAngle,0,0,size,base);
        pose(base,.069,.073,-.06).scale(scale.set(r*2.25,1,r*(mounted?3.5:2.62)));
        sunlight.setX(shadows.count,glow);
        shadows.setMatrixAt(shadows.count++,tmp);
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
        const drive=record.drive*(1-prev.fall);
        const walk=drive*Math.cos(phase),lift=drive*Math.sin(phase);
        if(hero) heroPose(g,u,idle,walk,lift,record.drive,strike,lean,look,glance,facing,prev);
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
      }
    }
    for(const u of people.keys()) if(!active.has(u)) people.delete(u);
    sunlight.needsUpdate=true;
    for (const mesh of [...meshes,shadows,rings]) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) {
        if(mesh.geometry.attributes.fury)mesh.geometry.attributes.fury.needsUpdate=true;
        equip(mesh.geometry,mesh.userData.rank);
        mesh.instanceColor.needsUpdate=true;
      }
    }
    return people;
  };
}
