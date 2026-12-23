// The old models have a single continuous leg mesh. A two-link solve
// bends it through the existing knee and ankle instead of moving the whole
// leg as a pendulum. Distances are in the model's local, unscaled frame.
import * as T from "three";
import {clamp} from "./battle.js";

const pi=Math.PI,tau=pi*2;
const {sin,sqrt,acos,atan2}=Math;
function limb(knee,ankle,kneeZ,ankleZ,toe) {
  const thigh=Math.hypot(knee,kneeZ),shin=Math.hypot(ankle-knee,ankleZ-kneeZ);
  return {thigh,shin,toe,
    restUpper:atan2(-kneeZ,knee),restLower:atan2(kneeZ-ankleZ,ankle-knee)};
}
const small=limb(.284,.51,.058,-.014,.088);
const tall=limb(.506,.915,.071,-.043,.106);
const stride={briar:1.85,vesper:2.16,khepri:1.877,marina:1.656,sage:1.52,smith:2.074,spore:1.278};
const rankStep=[1.294,1.366,1.537,1.353],mounted=[2.554,2.817,1.645,1.741];
export function stepLength(type,faction){
  return type==="horse"?mounted[faction]:stride[type]??rankStep[faction];
}
export function flexes(type,part) {
  return part==="leg"&&type!=="horse"&&type!=="sage"&&type!=="smith"||
    part==="wingL"||part==="wingR"||part==="scarf"||part==="cape"||part==="robe"||
    part==="flail"||part==="weapon"&&type==="bow";
}
export function flex(mesh,kind,a,b=0,c=0) {
  mesh.geometry.attributes.articulation.setXYZW(mesh.count,kind,a,b,c);
}

// During stance the foot travels backwards exactly as fast as the squad
// travels forward. Smooth acceleration at toe-off and heel strike keeps
// the foot planted, including on the first frame of a new gait cycle.
const cycle={};
export function tread(p,side,duty=.43,lag=0) {
  let t=p.phase/tau+(side>0?.5:0)+lag;
  t-=Math.floor(t);
  const swing=Math.max(0,(t-duty)/(1-duty));
  cycle.z=(duty*.5-t+swing*swing*(3-2*swing))*p.stride*p.drive;
  cycle.lift=sin(swing*pi)**2*p.drive;
  cycle.roll=sin(swing*tau)*sin(swing*pi)*p.drive;
  cycle.stance=t<.5;
  return cycle;
}
const local=new T.Matrix4(),rot=new T.Euler(),leg=new T.Matrix4();
export function plant(base,mesh,p,i,stance,shift,heave,reach,hero=false,human=false) {
  const {thigh,shin,toe,restUpper,restLower}=hero?tall:small;
  const {z,lift,roll,stance:weight}=tread(p,i,p.glide?.375:hero?.438:.426);
  const pace=p.drive,step=z-i*stance*(1-pace);
  const offset=hero?.209:.157;
  const hipX=i*offset+(human?1:.62)*shift;
  let hipZ=human?reach:.49*reach-.034*step;
  let ankleY=toe+.052*p.fall+lift*(hero?.232:p.glide?.082:p.highKnee?.184:.145);
  const low=(hero?.988:.578)+.039*p.fall;
  const dz=step-hipZ;
  const length=thigh+shin-.001;
  // Lower the hip a little before a wide step. This prevents a hyperextended
  // knee or a sliding heel when a warrior drives into a sword stroke.
  const spread=human?.117*i-shift:0;
  let hipY=Math.min(low+(human?1:.52)*heave,ankleY+sqrt(Math.max(.085,length*length-dz*dz-spread*spread)));
  let h=human?Math.hypot(hipY-ankleY,spread):hipY-ankleY;
  const d=Math.min(length,Math.hypot(h,dz));
  const target=atan2(-dz,h);
  let upper=target-acos(clamp((d*d+thigh*thigh-shin*shin)/(2*d*thigh),-1,1))-restUpper;
  let lower=target+acos(clamp((d*d+shin*shin-thigh*thigh)/(2*d*shin),-1,1))-restLower;
  let outward=human?atan2(spread,hipY-ankleY):i*(hero?.138:.127)-shift*.84;
  let foot=.51*roll+.18*lift;
  let tz=step+(hero?.095:.063);
  if(human && p.swim) {
    // A flutter kick releases the heel as buoyancy takes over. Blend
    // joint angles so the knees keep the same arc at the waterline.
    const blend=p.swim,kick=i*pace*sin(p.phase);
    hipY+=(p.swimY-hipY)*blend;
    hipZ+=(p.swimZ-hipZ)*blend;
    upper+=(.64+.446*pace+.204*kick-restUpper-upper)*blend;
    lower+=(1.687+.161*pace-.148*kick-restLower-lower)*blend;
    outward+=(.091*i-outward)*blend;
    foot+=(1.16+.22*kick-foot)*blend;
    h=thigh*Math.cos(upper+restUpper)+shin*Math.cos(lower+restLower);
    ankleY=hipY-h*Math.cos(outward);
    tz=hipZ-thigh*sin(upper+restUpper)-shin*sin(lower+restLower)+.095*Math.cos(foot);
  }
  flex(mesh,hero?2:1,lower-upper,foot-lower);
  local.makeRotationFromEuler(rot.set(upper,0,outward,human?"ZXY":"YXZ")).setPosition(hipX,hipY,hipZ);
  leg.multiplyMatrices(base,local);
  const m=base.elements;
  const tx=hipX+sin(outward)*h;
  const x=m[12]+m[0]*tx+m[4]*ankleY+m[8]*tz;
  const y=m[13]+m[1]*tx+m[5]*ankleY+m[9]*tz;
  const footZ=m[14]+m[2]*tx+m[6]*ankleY+m[10]*tz;
  if(weight) {p.footX=x;p.footZ=footZ}
  if(i<0){p.lx=x;p.ly=y;p.lz=footZ}
  else {p.rx=x;p.ry=y;p.rz=footZ}
  return leg;
}

// Keep all deformations in one auxiliary shader. The untouched joints,
// including Canta's animated gold inlays, retain the smaller vertex path.
export const articulationShader=`
#ifdef ARTICULATED
  attribute vec4 articulation;
  void hinge(inout vec2 p,inout vec2 n,vec2 pivot,float angle) {
    float s=sin(angle),c=cos(angle);
    mat2 r=mat2(c,s,-s,c);
    p=pivot+r*(p-pivot);
    n=r*n;
  }
  void articulate(inout vec3 point,inout vec3 axis) {
    float part=articulation.x;
    vec3 k=articulation.yzw;
    if(part<2.5) {
      bool hero=part>1.5;
      vec2 knee=hero?vec2(-.506,.071):vec2(-.284,.058);
      vec2 ankle=hero?vec2(-.915,-.043):vec2(-.51,-.014);
      float boot=1.-smoothstep(ankle.x-.036,ankle.x+.074,point.y);
      float shin=1.-smoothstep(knee.x-.097,knee.x+.097,point.y);
      hinge(point.yz,axis.yz,ankle,k.y*boot);
      hinge(point.yz,axis.yz,knee,k.x*shin);
    } else if(part<3.5) {
      // Outer feathers lag a downstroke and turn edge-on during recovery.
      float span=abs(point.x),tip=smoothstep(.48,2.21,span);
      hinge(point.yz,axis.yz,vec2(0.,-.16),k.y*tip);
      hinge(point.xy,axis.xy,vec2(sign(point.x)*.78,0.),k.x*tip);
    } else if(part<4.5) {
      // The cape is attached along the upper hem. The scarf trails on -Z.
      float lengthwise=k.z>0.?-point.z:-point.y;
      float end=smoothstep(.08,1.32,lengthwise);
      float wave=k.x-2.82*lengthwise;
      point.x+=k.y*end*sin(wave);
      float height=k.y*end*cos(wave-.36)*.63;
      if(k.z>0.) point.y+=height;else point.z+=height;
    } else if(part<5.5) {
      // Cable sag vanishes as the chain goes taut under load.
      float u=clamp(point.z/1.023,0.,1.);
      point.y-=4.*k.x*u*(1.-u);
    } else if(part<6.5) {
      // Draw the rear grip and string while the front grip stays braced.
      float draw=smoothstep(.213,.344,-point.z);
      point.z-=k.x*draw;
    } else {
      // Briar's tied waist stays pinned. A travelling wave reaches the
      // two open sides at different times and rotates their normals too.
      float drop=.355-point.y;
      float hem=smoothstep(.02,1.042,drop);
      float side=clamp(point.x*2.451,-1.,1.);
      float wave=k.x-4.17*drop+side*1.432;
      float sweep=k.z+k.y*(sin(wave)+.351*sin(wave*1.738));
      float flare=side*(.118*k.z+.379*k.y)+.531*k.y*cos(wave-.695);
      hinge(point.xy,axis.xy,vec2(0.,.355),hem*flare);
      hinge(point.yz,axis.yz,vec2(.355,-.081),hem*sweep);
    }
  }
#endif
`;
