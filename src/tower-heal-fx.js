import {clamp,distance,TOWER} from "./battle.js";
import {siteAnchor} from "./sites.js";

const cross=new Path2D("M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z");

function plus(c,x,y,r,alpha) {
  c.save();
  c.translate(x,y);c.scale(r/9,r/9);
  c.globalAlpha*=alpha;
  c.lineJoin="round";c.lineWidth=4;
  c.strokeStyle="#311441";c.stroke(cross);
  c.fillStyle="#77ffbf";c.fill(cross);
  c.fillStyle="#eaffd8";c.fillRect(-2,-8,4,7);
  c.restore();
}

function flank(x,width,margin,preferred) {
  if(x<margin)return 1;
  if(x>width-margin)return -1;
  return preferred;
}

// Find the closest visible source independently. Recovering squads don't
// need to reveal which tower helped them if the far bank is under fog.
function source(b,u) {
  let nearest=null,limit=TOWER.healRadius+.002;
  for(const s of b.towers) {
    if(!s.built || s.contested || s.side!==u.side)continue;
    const d=distance(u,s);
    if(d<=limit && b.siteInSight(b.player,s)){nearest=s;limit=d}
  }
  return nearest;
}

export function towerHealEffects() {
  // Both effects use match time, so a pause or repeated network frame
  // doesn't spawn more particles. The source pulses once for a whole group.
  const clocks=new WeakMap(),sources=new Set();
  let previous=0;
  function age(key,t) {
    let beat=clocks.get(key);
    if(!beat || t<beat.last || previous-beat.last>.67){
      beat={start:t};clocks.set(key,beat);
    }
    beat.last=t;
    return t-beat.start;
  }
  return function draw(c,w,b,markers) {
    const t=b.time,still=w.reduceMotion.matches;
    const r=clamp(w.ppu*.265,4.1,9.5),span=Math.max(10,w.ppu*1.32);
    sources.clear();
    for(const {u,x,y} of markers) {
      if(!u.recovering) continue;
      const site=source(b,u);
      if(site)sources.add(site);
      const a=age(u,t);
      const p=still?.47:(a%(1.86+.11*(u.id%4)))/1.24;
      if(p>=1)continue;
      // Lift the mark on the flank facing away from the tower. Its
      // portrait marker may be right over the center of the crossing.
      let side=u.id%2?1:-1;
      if(site) {
        const offset=w.portrait?u.z-siteAnchor(site,true)[1]:u.x-site.x;
        side=offset<0?-1:1;
      }
      side=flank(x,w.width,span*1.14+r,side);
      const dx=side*span*(1+.14*Math.sin(p*Math.PI));
      plus(c,x+dx,y+span*(.48-p*1.25),r,still?.9:Math.min(.97,.28+p*4,(1-p)*3.7));
    }
    for(const site of sources) {
      const a=age(site,t);
      if(a>=1)continue;
      const [x,y]=w.screen(...siteAnchor(site,w.portrait),3.43);
      const offset=Math.max(17,w.ppu*1.08)+r*1.6;
      const side=flank(x,w.width,offset+r,w.portrait && site.z<0?-1:1);
      plus(c,x+side*offset,y-span*(still?.56:.1+.88*a),r*1.26,Math.min(1,.4+a*5,(1-a)*3));
    }
    previous=t;
  };
}
