import {siteAnchor} from "./sites.js";
import {clamp} from "./battle.js";
import {teamColors} from "./team-colors.js";

// Local x, depth, elevation, lateral kick, lift, radius and tumble speed.
// The front rampart falls first, then the two halves of the watchtower bow.
const rubble=[
  [-.79,.72,1.02,-1.41,2.22,.227,-4.5],
  [.74,.68,.93,1.98,1.29,.19,5.2],
  [-.38,1.06,.94,-1.11,1.45,.145,6.7],
  [.33,1.11,.76,.83,2.33,.174,-5.9],
  [-1.01,.08,.83,-2.25,1.38,.132,6.2],
  [.95,.11,1.06,1.26,2.61,.125,4.1],
  [-1.06,.18,3.49,-2.08,1.82,.39,-5.5],
  [1.39,.15,3.5,2.22,.41,.39,4.4],
  [-.87,.41,2.89,-1.26,1.06,.187,6.4],
  [1.15,.84,1.82,1.23,2.03,.196,-6.3]
];
const block=new Path2D("M-1-.56L.5-.95 1-.28 .82.61-.44.85-1.07.21Z");
const bevel=new Path2D("M-1-.56L.5-.95 1-.28-.43.1Z");
const limb=new Path2D("M-1.27-.12Q-.15-.73 1.54.18L1.4.68Q.04-.03-1.37.44L-.97.09Z");
const inlay=new Path2D("M-1-.03Q.18-.44 1.43.31L1.39.48Q.18-.18-1 .18Z");

function fragment(c,i,size,ink,tint) {
  const bow=i===6||i===7;
  c.scale(i===6?-size:size,size);
  c.lineWidth=ink/size;c.strokeStyle="#31143f";c.lineJoin="round";
  c.stroke(bow?limb:block);
  c.fillStyle=bow?"#cd7d49":i%3===2?"#c67c55":"#735486";
  c.fill(bow?limb:block);
  c.fillStyle=bow?tint:i%3===2?"#ffda74":"#b189d6";
  c.fill(bow?inlay:bevel);
  if(bow) {
    c.fillStyle="#ffdb77";c.beginPath();c.arc(1.41,.42,.211,0,Math.PI*2);c.fill();
  }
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
  const tint=teamColors(b.map)[e.side];
  c.save();
  c.translate(x,y);c.scale(w.ppu,w.ppu);
  c.globalAlpha*=Math.min(1,(1-f)*(still?1.3:4));
  for(let i=0;i<(e.built?rubble.length:6);i++)scatter(c,w,rubble[i],i,t,tint);
  c.restore();
  return true;
}
