import {teamColors} from "./team-colors.js";
import {bodyHeight} from "./targeting.js";
import {postZ} from "./sites.js";
import {clamp, ROSTER} from "./battle.js";
import {floorAt} from "./land.js";

// The same ink and jewel colours as the soldiers and spell buttons. All
// projectile paths are drawn once at a nominal 18 screen pixels per tile.
const {cos,sin,PI}=Math;
const ink="#351340", ivory="#fff9e0", amber="#ffb215", gold="#fff44a";
const acid="#b4ff21",leaf="#36e34b", mint="#63ffdf",blue="#60d9ff",pink="#ff78df";
const ember="#ff4157",fire="#ff882d",lilac="#d292ff";
const peony="#ff619e",petal="#ffb5d1",opal="#7af6ff";
const glyph={
  spark:new Path2D("M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9Z"),
  dart:new Path2D("M6 0L-3 3.5L-1 0L-3-3.5Z"),
  flight:new Path2D("M-8 0L-12-2.3H-15L-13 0L-15 2.3H-12Z"),
  thorn:new Path2D("M8-6Q6 2-1 5L0 2Q-4 6-8 6Q-7 0-2-4L-2-1Q0-5 8-6Z"),
  hex:new Path2D("M0-10L3-4 7 0 3 4 0 10-3 4-7 0-3-4ZM0-4L-2 0 0 4 2 0Z"),
  fork:new Path2D("M6-10L0-2 7-4-6 10-2 2-8 4-2-7-2-2Z"),
  cinder:new Path2D("M1-9Q2-3 6 0L5-4C12 7 1 10-4 6Q-9 3-4-5L-3-1Z"),
  prism:new Path2D("M9 0L0-5.5-10 0 0 5.5Z"),
  leaf:new Path2D("M1 0Q-6-8-17-5Q-11 3 1 0Z"),
  bud:new Path2D("M0-5C3-10 8-6 6-2C11 0 8 6 4 5C4 10-4 10-4 5C-8 6-11 0-6-2C-8-6-3-10 0-5Z"),
  petal:new Path2D("M-5 0Q-1-8 5-5Q10-1 6 0Q10 4 5 5Q0 7-5 0Z"),
  guard:new Path2D("M-6-5L0-7 6-5Q6 4 0 7Q-6 4-6-5Z"),
  bolt:new Path2D("M9 0L-3 6L-1 2L-10 2L-14 5L-13 0L-14-5L-10-2L-1-2L-3-6Z"),
  drop:new Path2D("M0-8C0-5-4 0-4 2A4 4 0 0 0 4 2C4 0 0-5 0-8Z"),
  fire:new Path2D("M7 0C7-8-6-6-10-10L-7-5Q-19-5-25-10Q-22-4-16-2L-33-1Q-27 4-20 3L-24 6Q-15 6-9 4L-12 8C-7 5 7 8 7 0Z"),
  crescent:new Path2D("M6-8A10 10 0 1 0 7 7Q-7 1 6-8Z"),
  sting:new Path2D("M9 0L-2-5L-1-1L-10-2L1 5L0 1Z"),
  wave:new Path2D("M-21 8C-3 7-19-12-1-11C5-11 8-5 5 0C5-4 0-5-2-2Q-5 4 6 4L-1 8Q-11 5-21 8Z"),
  feather:new Path2D("M7 0Q4-6-5-6L-2-4L-9-6L-7-3L-20-4L-11 1L-13 2L-5 3L-8 5Q4 7 7 0Z"),
  star:new Path2D("M-2-14Q0-18 2-14L6-7L14-6Q18-5 15-2L9 4L10 11Q11 16 7 14L0 10L-7 14Q-11 16-10 11L-9 4L-15-2Q-18-5-14-6L-6-7Z"),
  tail:new Path2D("M2 0Q-9-15-23-11L-18-7Q-36-11-55-3Q-40-5-31 0L-39 4Q-27 2-16 7L-21 11Q-9 11 2 0Z")
};
function icon(c,path,x,y,r,color,border,angle=0) {
  c.save();
  c.translate(x,y);c.rotate(angle);c.scale(r,r);
  c.fillStyle=color;c.fill(path);
  if(border) {c.strokeStyle=border;c.lineWidth=1.33;c.stroke(path)}
  c.restore();
}
function dot(c,x,y,r,color,rim) {
  c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=color;c.fill();
  if(rim) {c.strokeStyle=rim;c.lineWidth=1;c.stroke()}
}
function shine(c,x,y,r,tint) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,ivory);g.addColorStop(.23,tint+"aa");g.addColorStop(1,tint+"00");
  dot(c,x,y,r,g);
}
function streak(c,len,width,tint) {
  const g=c.createLinearGradient(-len,0,0,0);
  g.addColorStop(0,tint+"00");g.addColorStop(1,tint);
  c.fillStyle=g;
  c.beginPath();c.moveTo(-len,0);c.lineTo(0,-width);c.lineTo(0,width);c.fill();
}
// Edge, light, and the small fleck shed by the center arrow and its impact.
// The two ranks match the feathers fitted to each faction's own bows.
const arrowArt=[
  [["#11bb71","#8fff75",glyph.thorn,4],["#41e340","#d4ff42",glyph.drop,4]],
  [["#9757e9","#eddaff",glyph.crescent,4],["#6f34ff","#ffc5ff",glyph.hex,5]],
  [["#2289ef","#8beaff",glyph.sting,4],["#075bff","#30fff7",glyph.fork,5]],
  [["#ff6f29","#ffc343",glyph.spark,5],["#ff3035","#ff9918",glyph.cinder,4]]
];
const arrowStyle=(faction,rank)=>(arrowArt[faction]??arrowArt[0])[rank-1];
export const arrowLight=(faction,rank)=>arrowStyle(faction,rank)[1];
const lightning=arrowArt[2][1],hexLight=arrowArt[1][1][1];
function arrow(c,style,phase,center,rank) {
  const tint=style?.[1]??ivory;
  // The shaft, point and trail keep the same length on every flight.
  // Leave the bright fletching clear of the dark outline at phone scale.
  const pulse=sin(phase);
  if(center && style) shine(c,-6,0,9+.8*pulse,style[0]);
  streak(c,22,style?2.65:1.86,style?style[0]:ivory);
  c.beginPath();c.moveTo(-14,0);c.lineTo(1,0);
  c.lineWidth=3.15;c.strokeStyle=style?"#30124280":"#301242ae";c.stroke();
  c.lineWidth=1.6;c.strokeStyle=tint;c.stroke();
  icon(c,glyph.dart,0,0,.96,tint,ink);
  if(!style) return;
  c.strokeStyle=style[0];c.lineWidth=1.55;c.stroke(glyph.flight);
  c.fillStyle=tint;c.fill(glyph.flight);
  dot(c,.35,-.25,1.1,ivory);
  // One fleck per rank keeps the upgrades distinct against bright bridges.
  if(center) {
    icon(c,style[2],-17,-2.6+.91*pulse,.43,tint,ink,.22*pulse);
    if(rank===2) icon(c,style[2],-15.6,3.4-.63*pulse,.32,tint,ink,-.22*pulse);
  }
}

const shotTint=(w,side)=>teamColors(w)[side??0]??ivory;
function bolt(c,tint) {
  streak(c,36,4.8,tint);
  icon(c,glyph.bolt,0,0,1,tint,ink);
  icon(c,glyph.dart,.27,0,1,ivory);
}
function dragonFire(c,phase) {
  shine(c,-4,0,26,ember);
  icon(c,glyph.fire,0,0,1.25+.096*sin(phase),ember,"#832352");
  icon(c,glyph.fire,2,0,1,fire,0,.081*cos(phase));
  icon(c,glyph.fire,3,0,.664,gold,0,-.12*sin(phase));
  dot(c,5,0,3.5,ivory);
  for(let i=0;i<3;i++) dot(c,-19-i*6,(i%2?-1:1)*(6+sin(phase+i)*2),2-i*.38,i===1?gold:fire);
}
function moon(c,phase) {
  shine(c,0,0,22,blue);
  for(let i=0;i<2;i++) {
    const s=i?1:-1;
    c.strokeStyle=i?pink:blue;c.lineWidth=1.8;
    c.beginPath();c.moveTo(-32,0);
    c.bezierCurveTo(-21,s*(10+2*sin(phase)),-14,-s*14,-2,0);
    c.stroke();
  }
  dot(c,0,0,8.4,"#7146dc",pink);
  icon(c,glyph.crescent,.34,0,.97,blue,ink,PI+.2*sin(phase));
  icon(c,glyph.spark,-4,-.21,.49,ivory);
}
function sting(c,phase,chain=false) {
  const edge=chain?lightning[0]:"#3981ef",light=chain?lightning[1]:mint;
  shine(c,0,0,18,chain?light:blue);
  c.beginPath();
  c.moveTo(-35,0);
  for(let i=0;i<5;i++) c.lineTo(-31+i*6,(i%2?-1:1)*(2+2.3*sin(phase+i)));
  c.lineTo(0,0);
  c.strokeStyle=edge;c.lineWidth=4.3;c.stroke();
  c.strokeStyle=light;c.lineWidth=2.14;c.stroke();
  icon(c,glyph.sting,0,0,1.19,light,ink,.141*cos(phase));
  icon(c,glyph.sting,.31,0,.79,ivory,0,.141*cos(phase));
  icon(c,chain?glyph.fork:glyph.spark,-18,-4.7,.58,chain?ivory:gold);
}
function surge(c,phase) {
  shine(c,-3,0,26,blue);
  icon(c,glyph.wave,-13,1,1.12,blue,ink,.074*cos(phase));
  icon(c,glyph.wave,-1,0,1.19,mint,ink,.11*sin(phase));
  icon(c,glyph.wave,-2,-.97,.95,ivory,0,.11*sin(phase));
  icon(c,glyph.wave,-3,.22,.81,"#197bd6",0,.11*sin(phase));
  for(let i=0;i<4;i++) dot(c,-7-i*6,Math.sin(i+phase*.58)*3-10,2.42-i*.34,i%2?blue:ivory);
}
function flare(c,phase) {
  shine(c,-5,0,24,fire);
  streak(c,37,6.5,ember);
  for(let j=-1;j<=1;j++) {
    const tilt=.149*sin(phase+j)+j*.429;
    icon(c,glyph.feather,-Math.abs(j)*6,-j*4,1.126,j?ember:fire,ink,tilt);
    icon(c,glyph.feather,-Math.abs(j)*6,-j*4,.742,j?fire:gold,0,tilt);
  }
  icon(c,glyph.spark,1.7,0,.917,ivory,0,.137*cos(phase));
}
function spores(c,phase) {
  for(let i=0;i<3;i++) dot(c,-(12+i*5),sin(phase+i*2)*2,2.5-i*.65,i%2?pink:lilac);
  dot(c,0,0,6.98,"#632377",ink);
  dot(c,.88,0,5.23,"#ff5b89");
  for(let j=0;j<3;j++) {
    const a=phase*.24+j*2.094;
    dot(c,.89+cos(a)*3.05,sin(a)*3.05,1.42,ivory);
  }
  c.beginPath();c.moveTo(-3,-6);c.quadraticCurveTo(-3,-10,-10,-7);
  c.strokeStyle=amber;c.lineWidth=1.92;c.stroke();
  icon(c,glyph.spark,-10,-6.75,.52+.09*sin(phase),gold);
}
function sage(c,phase) {
  streak(c,31,4.4,mint);
  shine(c,0,0,17,mint);
  dot(c,0,0,6.8,"#0ac8b5",ink);
  icon(c,glyph.spark,0,0,1.03,gold,0,phase*.23);
  icon(c,glyph.spark,-.16,0,.75,ivory,0,phase*.23+.785);
  for(let i=0;i<3;i++) dot(c,-(9+i*6),4*cos(phase+i*2),2.43-i*.4,i%2?gold:mint);
}
function bud(c,phase) {
  streak(c,34,5,mint);
  shine(c,-2,0,21,peony);
  const sway=.083*sin(phase*.61);
  icon(c,glyph.leaf,-3,-.7,1.14,leaf,ink,.172+sway);
  icon(c,glyph.leaf,-3,.7,1.14,mint,ink,-.774-sway);
  // Only the flower spins. The golden thorn tracks the flight tangent.
  icon(c,glyph.dart,5,0,1.39,gold,ink);
  icon(c,glyph.bud,-2,0,.929,peony,ink,phase*.152);
  icon(c,glyph.bud,-2,0,.649,petal,0,phase*.152);
  dot(c,-2,0,3,amber);
  icon(c,glyph.spark,-2,0,.526,ivory);
  icon(c,glyph.petal,-22,3+sin(phase*.61),.409,petal,ink,.619);
}
function bubble(c,x,y,r,tint) {
  dot(c,x,y,r,"#624ae279",tint);
  dot(c,x-r*.342,y-r*.384,r*.292,ivory);
}
function pearl(c,phase,angle) {
  streak(c,31,6.2,opal);
  shine(c,-1,0,23,blue);
  for(let j=0;j<3;j++) {
    const dx=-13-j*6,dy=cos(phase*.471+j*2.4)*4.3;
    bubble(c,dx,dy,3.72-j*.743,j===1?pink:opal);
  }
  // Keep the reflected light on top, including on the portrait map.
  c.rotate(-angle);
  const g=c.createRadialGradient(-3,-4,1,-1,-1,11);
  g.addColorStop(0,ivory);g.addColorStop(.4,opal);
  g.addColorStop(.716,lilac);g.addColorStop(.938,petal);g.addColorStop(1,opal);
  dot(c,0,0,9.35,g,ink);
  dot(c,-2.84,-3.51,3.14,ivory);
  icon(c,glyph.spark,5.23,4.31,.546+.093*sin(phase*.73),ivory);
}
function meteor(c,phase,angle) {
  shine(c,-6,0,38,fire);
  for(const [i,hue] of [ember,fire,gold,mint,"#843add"].entries()) {
    icon(c,glyph.tail,-1,0,1.25-i*.195,hue,i===0?ink:null,.069*sin(phase+i*.61));
  }
  // Keep the face upright even when the battle rotates into phone layout.
  c.rotate(-angle+.16*sin(phase));
  icon(c,glyph.star,0,0,1.06,amber,ink);
  icon(c,glyph.star,0,-.93,.94,gold);
  for(const x of [-4.55,4.55]) {
    dot(c,x,-1.86,3.15,ivory,ink);dot(c,x,-1.24,1.94,"#008b86");
    dot(c,x-.63,-2.08,.79,ivory);
  }
  c.beginPath();c.arc(0,2.5,3.63,0,PI);c.fillStyle=ink;c.fill();
  dot(c,0,4.32,1.18,pink);
}

const launch={
  // height, forward offset from the source, arc relative to ground distance
  arrows:[1.028,.84,.164], bolt:[4.16,.79,.083], stone:[4.12,0,.14], tower:[3.48,0,.061], breath:[2.68,2.08,.045],
  moon:[2.77,1,.108], sage:[2.01,.86,.122], spores:[1.16,.64,.362], meteor:[15,0,0],
  sting:[1.72,.78,.046], arc:[1.02,.12,.046], surge:[1.48,1.18,.06], flare:[2.27,.84,.126],
  bud:[2.16,1.41,.089], pearl:[2.09,1.37,.161]
};
const scale=w=>clamp(w.ppu/18,.63,2.15);

// The multiplayer packet for Castle I still calls this "stone". One
// simulation event launches a fan of slim arrows through a single slit.
// Spread is along the ground at the target, even on a rotated map. A
// flying opponent takes the center arrow alone, with no splash below it.
const fan=[[0,0,0,0],[-.21,-1.16,.074,.53],[.34,1.26,.139,.62],
  [1.22,-.55,.186,.22],[-1.37,.57,.228,.42]];
function volley(c,w,s,target,x0,y0,x1,y1,f,peak) {
  const tint=shotTint(w,s.side), flight=scale(w);
  const single=ROSTER[target.type]?.flying||target.type==="watch"||target.type==="site";
  const acrossX=x1-x0,acrossY=(y1-y0)/w.sine;
  const span=Math.max(1,Math.hypot(acrossX,acrossY));
  const xx=acrossX/span,yy=acrossY/span;
  const amount=Math.min(.92,span/(w.ppu*4.3));
  c.save();
  c.lineCap="round";c.lineJoin="round";
  for(let i=0;i<(single?1:fan.length);i++){
    const [along,across,delay,height]=fan[i];
    if(f<delay)continue;
    const u=(f-delay)/(1-delay);
    const dx=acrossX+(xx*along-yy*across)*w.ppu*amount;
    const dy=y1-y0+(yy*along+xx*across)*w.sine*w.ppu*amount;
    const arc=peak+height*w.ppu*w.cosine;
    const tx=x0+u*dx,ty=y0+u*dy-4*u*(1-u)*arc;
    const angle=Math.atan2(dy-(4-8*u)*arc,dx);
    const size=flight*(i?.78:.93);
    c.save();c.translate(tx,ty);c.rotate(angle);c.scale(size,size);
    c.globalAlpha*=clamp(u*13,0,1);
    streak(c,23,i?1.33:2.1,tint);
    c.beginPath();c.moveTo(-14,0);c.lineTo(.2,0);
    c.strokeStyle="#29123ccd";c.lineWidth=3.2;c.stroke();
    c.strokeStyle=ivory;c.lineWidth=1.37;c.stroke();
    icon(c,glyph.flight,0,0,.9,tint,ink);
    icon(c,glyph.dart,0,0,.81,i?ivory:tint,ink);
    c.restore();
  }
  c.restore();
}

// Project into screen space once per salvo. The derivative of the parabola
// orients the glyphs along their course in both camera orientations.
export function projectile(c,w,s,progress,time,faction=0,target=s.to) {
  const {kind,to}=s;
  const origin=kind==="stone" && w.castles?.[s.side]?.muzzle(s.arm);
  const from=origin || (kind==="tower"?{x:s.from.x,z:postZ(s.from.z,w.portrait)}:s.from);
  if(!Array.isArray(launch[kind])) return;
  const [height,offset,lift]=launch[kind];
  const length=Math.hypot(to.x-from.x,to.z-from.z),ahead=Math.min(.56,offset/(length||1));
  const h=kind==="meteor"?.21:target.type==="keep"?2.8:bodyHeight(target.type,floorAt(to.x,to.z,w.terrain));
  const [x0,y0]=w.screen(from.x+(to.x-from.x)*ahead,from.z+(to.z-from.z)*ahead,origin?origin.y:height);
  const [x1,y1]=w.screen(to.x,to.z,h);
  const f=progress,peak=lift*length*w.ppu*w.cosine;
  if(kind==="stone")return volley(c,w,s,target,x0,y0,x1,y1,f,peak);
  // Opposing flying spells curve past one another and around the squad
  // badges, which sit directly in their line of fire on upright phones.
  const airborne=kind==="moon"||kind==="breath"||kind==="flare"||kind==="bud"||kind==="pearl";
  const bend=w.portrait && airborne?((s.side&1)?1:-1)*w.ppu*Math.min(1.59,length*.22):0;
  const x=x0+(x1-x0)*f+4*f*(1-f)*bend,y=y0+(y1-y0)*f-4*f*(1-f)*peak;
  const a=Math.atan2(y1-y0-(4-8*f)*peak,x1-x0+(4-8*f)*bend),r=scale(w);
  const phase=w.reduceMotion?.matches?0:time*16+s.start*2;
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(a);
  c.lineJoin="round";c.lineCap="round";
  if(kind==="arrows") {
    const style=arrowStyle(faction,s.arrow);
    for(let i=-1;i<=1;i++) {
      c.save();c.translate(i===0?0:i===1?-8:-5,i*8.96);c.scale(i===0?1:.764,i===0?1:.764);
      arrow(c,style,phase+i*2,!i,s.arrow);
      c.restore();
    }
  } else if(kind==="tower") {
    const tint=shotTint(w,s.side);
    streak(c,29,3.75,tint);
    shine(c,0,0,14,tint);
    icon(c,glyph.prism,0,0,1,tint,ink);
    icon(c,glyph.prism,1,0,.5,ivory);
  } else if(kind==="bolt") bolt(c,shotTint(w,s.side));
  else if(kind==="breath") dragonFire(c,phase);
  else if(kind==="moon") moon(c,phase);
  else if(kind==="sting") sting(c,phase);
  else if(kind==="arc") sting(c,phase,true);
  else if(kind==="surge") surge(c,phase);
  else if(kind==="flare") flare(c,phase);
  else if(kind==="spores") spores(c,phase);
  else if(kind==="sage") sage(c,phase);
  else if(kind==="bud") bud(c,phase);
  else if(kind==="pearl") pearl(c,phase,a);
  else meteor(c,phase,a);
  c.restore();
}

const impacts={
  bud:[peony,petal,glyph.petal,5],pearl:[opal,lilac,glyph.spark,6],
  arrows:[ivory,amber,glyph.dart,3], arc:lightning, moon:[blue,pink,glyph.crescent,4],
  breath:[ember,fire,glyph.fire,5], spores:[pink,lilac,null,6],
  sting:[mint,ivory,glyph.sting,4], surge:[blue,mint,glyph.drop,7], flare:[fire,gold,glyph.feather,5],
  sage:[mint,ivory,glyph.spark,4], bolt:[ivory,null,glyph.bolt,3], tower:[ivory,null,glyph.prism,3], stone:[ivory,null,glyph.dart,5]
};
export function impact(c,w,e,x,y,f,rank,faction=0) {
  const kind=e.source;
  const style=kind==="arrows" && arrowStyle(faction,rank);
  const [color,accent,shape,count]=style||impacts[kind]||impacts.arrows;
  const hue=accent||shotTint(w,e.side),spread=kind==="stone"?1.33:kind==="breath"||kind==="spores"||kind==="surge"||kind==="flare"?1.75:1;
  const reach=Math.sqrt(f)*spread;
  c.save();c.translate(x,y);c.scale(scale(w),scale(w));
  c.lineJoin="round";
  shine(c,0,0,spread*23*(1-.66*f),color);
  if(kind==="bud"||kind==="pearl") {
    const still=w.reduceMotion?.matches;
    if(kind==="bud") {
      icon(c,glyph.bud,0,0,still?.885:1.306-.689*f,peony,ink);
      icon(c,glyph.spark,0,0,.694,gold);
    } else {
      c.strokeStyle=opal;c.lineWidth=1.725;
      c.beginPath();c.arc(0,0,still?8:8+11*f,0,2*PI);c.stroke();
      icon(c,glyph.spark,0,0,.827,ivory);
    }
    if(still) {c.restore();return}
  }
  for(let i=0;i<count;i++) {
    const a=i*2.399+e.x*3.12+e.z,d=(17+(i%3)*5)*reach;
    const dx=cos(a)*d,dy=sin(a)*d*.73-f*(1-f)*27;
    const r=(1-f*.68)*(i%2?.63:.86),tint=i%2?color:hue;
    if(kind==="pearl") bubble(c,dx,dy,7.21*r,tint);
    else if(kind==="bud") icon(c,shape,dx,dy,r,i===2?mint:tint,ink,a+.791*f);
    else if(kind==="spores") dot(c,dx,dy,5*r,tint,ink);
    else if(shape===glyph.drop || shape===glyph.cinder) {
      icon(c,shape,dx,dy,r,tint,ink,-sin(a)*.46);
      dot(c,dx-.47,dy,1.7*r,shape===glyph.cinder?gold:ivory);
    } else if(style || kind==="arc") {
      icon(c,shape,dx,dy,r,tint,ink,shape===glyph.crescent?-.35+.6*f:a);
    } else {
      const angle=a+(kind==="moon"?f*2:0);
      icon(c,shape,dx,dy,kind==="breath"?r*.459:r,tint,null,angle);
    }
  }
  c.restore();
}

// Place the leading edge of a golden ward below the face. Its span
// tracks world scale and the small turquoise enamel stays legible on phones.
function sandVeil(c,w,u,t,phase,r,wide) {
  const unit=w.ppu/r,span=Math.max(13,unit*1.34)*wide;
  const sy=span*.53,h=unit*(ROSTER[u.type].hero?.81:.56);
  c.save();
  c.globalAlpha*=Math.min(.89,u.veil*4);
  c.beginPath();c.ellipse(0,h,span,sy,0,.16,PI-.16);
  c.lineCap="round";c.strokeStyle="#ffb42955";c.lineWidth=4.8;c.stroke();
  c.strokeStyle="#ffe38b";c.lineWidth=1.44;c.stroke();
  const a=PI/2+.96*sin(phase+t*1.63);
  icon(c,glyph.spark,span*cos(a),h+sy*sin(a),.41,ivory);
  icon(c,glyph.guard,0,h+sy,.86,amber,ink);
  icon(c,glyph.guard,0,h+sy,.58,mint);
  c.restore();
}

// These orbit the actual affected squad, not the point of impact. Called
// only from the visible-marker loop, so no particles survive a lost sighting.
export function ailments(c,w,u,x,y,time) {
  if(!(u.acid>0 || u.hex>0 || u.slow>0 || u.burn>0 || u.veil>0)) return;
  const t=w.reduceMotion?.matches?0:time,phase=u.id*.628;
  const r=scale(w),wide=ROSTER[u.type].flying?1.26:1;
  c.save();c.translate(x,y);c.scale(r,r);
  if(u.veil>0) sandVeil(c,w,u,t,phase,r,wide);
  if(u.slow>0) {
    c.globalAlpha=Math.min(.82,u.slow*3);
    c.lineWidth=1.6;
    for(let i=0;i<2;i++) {
      const a=t*2.1+i*PI+phase;
      c.strokeStyle=i?pink:blue;
      c.beginPath();c.ellipse(0,7,24*wide,12,0,a,a+2.06);c.stroke();
      icon(c,glyph.spark,24*wide*cos(a),7+12*sin(a),.544,i?pink:blue);
    }
  }
  if(u.acid>0) {
    for(let i=0;i<4;i++) {
      const p=(t*1.43+phase+i*.237)%1;
      const dx=(i%2?1:-1)*(14*wide+2.7*i+sin(6*p+i)*2.3);
      const dy=9-27*p,size=2.07+1.76*p;
      c.globalAlpha=Math.min(1,u.acid*2.7,Math.sin(p*PI)*2);
      dot(c,dx,dy,size,acid,"#116930");
      dot(c,dx-.61,dy-.76,size*.339,ivory);
    }
  }
  if(u.hex>0) {
    const dx=17*wide,dy=-12+1.7*sin(t*2.7+phase);
    c.globalAlpha=Math.min(1,u.hex*3);
    icon(c,glyph.crescent,dx,dy,.74,hexLight,ink,-.35);
    icon(c,glyph.spark,dx+3,dy-2.4,.32,ivory);
  }
  if(u.burn>0) {
    for(let i=0;i<4;i++) {
      const p=(t*1.33+phase+i*.237)%1;
      const dx=(i-1.5)*8.7+1.9*sin(5*p+i),dy=8-19*p;
      c.globalAlpha=Math.min(1,u.burn*2.8,Math.sin(p*PI)*1.56);
      icon(c,glyph.drop,dx,dy,.782-.23*p,ember,ink,.273*sin(p*4+i));
      icon(c,glyph.drop,dx,dy+.32,.569-.18*p,i%2?gold:fire);
      dot(c,dx+1.96,dy-8,.986,gold);
    }
  }
  c.restore();
}
