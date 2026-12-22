import {siteAnchor} from "./sites.js";
import {clamp} from "./battle.js";
import {teamColors} from "./team-colors.js";

// Local x, depth, elevation, lateral kick, lift, radius and tumble speed.
// A broken guard drops masonry. Only a finished tower scatters prism panes.
const rubble=[
  [-.79,.72,1.02,-1.41,2.22,.227,-4.5],
  [.74,.68,.93,1.98,1.29,.19,5.2],
  [-.38,1.06,.94,-1.11,1.45,.145,6.7],
  [.33,1.11,.76,.83,2.33,.174,-5.9],
  [-1.01,.08,.83,-2.25,1.38,.132,6.2],
  [.95,.11,1.06,1.26,2.61,.125,4.1],
  [-.58,.06,3.49,-2.08,1.82,.395,-5.5],
  [.61,.04,3.5,2.22,.41,.37,4.4],
  [-.21,-.93,4.92,-1.26,1.06,.231,6.4],
  [.31,.84,2.01,1.23,2.03,.245,-6.3]
];
const block=new Path2D("M-1-.56L.5-.95 1-.28 .82.61-.44.85-1.07.21Z");
const bevel=new Path2D("M-1-.56L.5-.95 1-.28-.43.1Z");
const shard=new Path2D("M-.56-1.31L1 .18 .12 1.24-.77 .65Z");
const facet=new Path2D("M-.56-1.31L-.16 .02 .12 1.24 1 .18Z");
const glint=new Path2D("M-.56-1.31L.18-.3-.16 .02Z");

function fragment(c,i,size,ink,tint) {
  const glass=i>=6;
  c.scale(i===6?-size:size,size);
  c.lineWidth=ink/size;c.strokeStyle="#31143f";c.lineJoin="round";
  c.stroke(glass?shard:block);
  c.fillStyle=glass?i%2?"#8558ff":"#fe628c":i%3===2?"#c67c55":"#735486";
  c.fill(glass?shard:block);
  c.fillStyle=glass?tint:i%3===2?"#ffda74":"#b189d6";
  c.fill(glass?facet:bevel);
  if(glass) {c.fillStyle="#fffad7";c.fill(glint)}
}

function scatter(c,w,piece,i,t,tint) {
  const [x,z,y,vx,vy,size,spin]=piece;
  const gravity=34,impact=(vy+Math.sqrt(vy*vy+2*gravity*y))/gravity;
  const after=Math.max(0,t-impact),flight=Math.min(impact,t);
  // A low rebound loses most of its speed on the deck. A few puffs lift
  // from the landing spots, leaving the new flag and coin easy to see.
  const lift=after?Math.max(0,after*((gravity*impact-vy)*.22-gravity*.5*after)):
    y+flight*(vy-gravity*.5*flight);
  const slide=flight+.105*(1-Math.exp(-after*4));
  const px=x+vx*slide,py=(z+slide*(i%3===1?.83:.34))*w.sine;
  const r=size*clamp(15/w.ppu,1,1.66);
  c.save();
  c.translate(px,py);
  c.fillStyle="#34124146";c.beginPath();c.ellipse(0,0,r*1.06,r*.36,0,0,Math.PI*2);c.fill();
  if(after && after<.28 && i%2===0) {
    const k=after/.28;
    c.save();c.globalAlpha*=Math.sin(k*Math.PI)*.44;
    c.fillStyle="#ffd49d";
    for(let j=-1;j<=1;j++){
      c.beginPath();
      c.arc(j*(.12+.23*k),-.27*k-(j?0:.13),(.13+k*.21)*(j?.72:1),0,Math.PI*2);
      c.fill();
    }
    c.restore();
  }
  c.translate(0,-(lift+r*.49)*w.cosine);
  c.rotate(spin*(slide+.066));
  fragment(c,i,r,clamp(1.5/w.ppu,.048,.135),tint);
  c.restore();
}

export function breach(c,w,b,e,f) {
  const site=b.towers.find(s=>s.x===e.x && s.z===e.z);
  // A public flag is visible at a distance. The state of its garrison
  // isn't. Forget the collapse immediately if our scout leaves.
  if(!site || !b.siteInSight(b.player,site) || f>=1)return false;
  const [x,y]=w.screen(...siteAnchor(site,w.portrait));
  const still=w.reduceMotion.matches,t=(still?.88:f)*e.duration;
  const tint=teamColors(b)[e.side];
  c.save();
  c.translate(x,y);c.scale(w.ppu,w.ppu);
  c.globalAlpha*=Math.min(1,(1-f)*(still?1.3:4));
  for(let i=0;i<(e.built?rubble.length:6);i++)scatter(c,w,rubble[i],i,t,tint);
  c.restore();
  return true;
}
