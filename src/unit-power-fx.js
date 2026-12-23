// Magic that travels with a formation. Body effects use the actual squad
// center. Runes use the displaced health badge so they stay readable in a crowd.
import {MAGIC,clamp} from "./battle.js";
import {magicCue} from "./terms.js";

const ink="#26103f",paper="#fff9cc",tau=2*Math.PI;
const signs={
  heal:["#64ffb4","M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z"],
  ward:["#97dcff","M0-9Q4-6 8-6L7 2Q6 7 0 10Q-6 7-7 2L-8-6Q-4-6 0-9Z"],
  current:["#4dfff6","M-10-7H-4L1 0L-4 7H-10L-5 0ZM0-7H6L11 0L6 7H0L5 0Z"],
  kindle:["#ffb332","M-4 10V2H-10L0-10L10 2H4V10Z"],
  siege:["#ff83bb","M-6 2V-7L8-10V3C8 9-1 9 1 4Q2 1 5 1V-4L-3-2V5C-3 11-12 11-10 6Q-10 3-6 2Z"],
  mirage:["#eea0ff","M-9 7V-1C-9-12 9-12 9-1V8L5 5L1 9L-3 5L-6 8Z"]
};
const order=Object.keys(signs);
const paths=Object.fromEntries(Object.entries(signs).map(([k,[,d]])=>[k,new Path2D(d)]));
const pip=new Path2D("M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9Z");
const leaf=new Path2D("M0 0Q-11-6-4-13Q0-16 4-13Q11-6 0 0Z");
const crest=new Path2D("M-6 9Q-17-3 1-16L-1-4L6-10Q13 4 4 9L1 11Z");
const shell=new Path2D("M0-16L11-9L11 2L5 10L0 13L-6 10L-11 3L-11-9Z");

function paint(c,path,color,line=2) {
  if(line) {c.lineWidth=line;c.strokeStyle=ink;c.stroke(path)}
  c.fillStyle=color;c.fill(path);
}
function sign(c,id,x,y,r,outline=3) {
  c.save();
  c.translate(x,y);c.scale(r/10,r/10);c.lineJoin="round";
  paint(c,paths[id],signs[id][0],outline);
  if(id==="ward") paint(c,pip,paper,0);
  if(id==="mirage") {
    c.fillStyle=ink;
    c.fillRect(-5,-4,3,5);c.fillRect(2,-4,3,5);
  }
  c.restore();
}

// Badges carry a small emblem and a shrinking time bar. Pack multiple
// effects in two rows, leaving the right side free for hold and level icons.
export function unitRune(c,w,m,markers,time,preview) {
  const {u,x,by:y,r,guard}=m;
  const names=order.filter(name=>name!=="heal" && name!==preview && u.effects?.[name]>time);
  if(preview) names.unshift(preview);
  if(!names.length) return;
  const slot=clamp(r*1.05,10.8,16), rows=names.length===1?1:2;
  const width=slot*Math.ceil(names.length/rows), height=slot*rows;
  const cost=side=>{
    const dx=x+side*(r+width*.5);
    let score=(dx-width*.5<0 || dx+width*.5>w.width)?100:0;
    if(side>0 && (u.hold||u.level) || side<0 && guard) score+=20;
    for(const other of markers) {
      if(m===other) continue;
      const reach=other.r*(other.x<dx && (other.hero || other.u.hold)?1.8:1);
      if(Math.abs(other.x-dx)<width*.5+reach+2 && Math.abs(other.by-y)<height*.5+other.r+3) score+=10;
    }
    return score;
  };
  const side=cost(-1)<=cost(1)?-1:1;
  names.forEach((name,i)=>{
    const aim=name===preview, color=signs[name][0];
    const size=slot*(aim?.51:.43);
    const dx=r+slot*(.48+Math.floor(i/rows))+(side<0 && guard?r*.75:0);
    const dy=(i%rows-(rows-1)*.5)*slot;
    c.save();
    c.translate(x+side*dx,y+dy);c.lineJoin="round";
    if(aim) {
      c.scale(size/10,size/10);
      paint(c,shell,paper,4);
      c.scale(10/size,10/size);
    }
    sign(c,name,0,0,size,3.5);
    if(!aim) {
      const left=clamp((u.effects[name]-time)/MAGIC[name].duration,0,1);
      c.fillStyle=ink;c.fillRect(-size,size-1,2*size,2.9);
      c.fillStyle=color;c.fillRect(-size+.8,size-.4,(2*size-1.6)*left,1.4);
    }
    c.restore();
  });
}

export function unitPowerHint(u,time) {
  return Object.keys(u.effects).filter(id=>id!=="heal" && u.effects[id]>time)
    .map(id=>magicCue(id)+" "+Math.ceil(u.effects[id]-time)+"s").join(" · ");
}

function blossom(c,phase) {
  // One outward burst, with a bright cross on the newly restored squad.
  const open=1-(1-phase)**3;
  c.globalAlpha*=1-Math.max(0,(phase-.55)/.45);
  for(let i=0;i<7;i++) {
    c.save();
    const a=tau*i/7+.5*phase;
    c.translate(Math.sin(a)*26*open,Math.cos(a)*17*open-8*phase);
    c.rotate(Math.PI-a);c.scale(.7,.8);
    paint(c,leaf,i%2?"#ff89c3":"#ffeb61");
    c.restore();
  }
  sign(c,"heal",0,-4-9*phase,8+open*3);
}

function gust(c,u,w,s) {
  // Orient the slipstream behind its moving squad, including rotated maps.
  const dx=Math.sin(u.angle),dz=Math.cos(u.angle);
  c.rotate(Math.atan2(w.sine*(w.portrait?-dx:dz),w.portrait?dz:dx));
  for(let i=0;i<3;i++) {
    const f=(s+i*.33)%1,y=(i-1)*12;
    c.save();
    c.translate(-11-14*f,y);
    c.globalAlpha*=.35+.65*Math.sin(Math.PI*f);
    c.beginPath();
    c.moveTo(0,0);c.quadraticCurveTo(-9,6,-22,0);c.quadraticCurveTo(-8,2,0,-4);
    c.closePath();c.fillStyle=i===1?paper:"#56fff1";c.fill();
    sign(c,"current",0,0,5.6);
    c.restore();
  }
}

function shields(c,s) {
  for(const side of [-1,1]) {
    c.save();
    c.translate(side*(23+Math.sin(s)*2),2);
    c.scale(.57*side,.96);c.rotate(.16);
    paint(c,shell,"#69ccffb0",3);
    c.strokeStyle=paper;c.lineWidth=1.6;c.stroke(shell);
    paint(c,pip,"#efffff",0);
    c.restore();
  }
}

function embers(c,s) {
  for(let i=0;i<5;i++) {
    const f=(s+i*.4)%1;
    c.save();c.translate((i-2)*10,17-23*f);
    c.globalAlpha*=Math.sin(f*Math.PI);
    c.scale(.46,.53);c.rotate(.15*Math.sin(i+s));
    paint(c,crest,"#ff7336",3.1);
    c.scale(.63,.66);paint(c,crest,"#ffe450",0);
    c.restore();
  }
}

// Phase offsets keep neighboring squads out of lockstep. Simulation time
// pauses naturally in menus. Nothing here creates vision or affects orders.
export function unitMagic(c,w,u,x,y,time) {
  const scale=clamp(w.ppu/20,.62,2.1);
  const still=w.reduceMotion?.matches;
  const count=Object.keys(u.effects).length;
  for(const name in u.effects) {
    const left=u.effects[name]-time;
    if(left<=0) continue;
    const age=(MAGIC[name].flash??MAGIC[name].duration)-left;
    const motion=still?.42:age;
    const s=motion+u.id*.371;
    c.save();
    c.translate(x,y);
    c.scale(scale,scale);
    c.lineJoin="round";
    // Keep dense battles legible as several timed powers overlap.
    c.globalAlpha*=clamp(left*4,0,1)*(count<2 || name==="heal"?1:Math.max(.49,1-count*.135));
    if(name==="heal") blossom(c,clamp(motion/MAGIC.heal.flash,0,1));
    if(name==="ward") shields(c,s*3);
    if(name==="current") gust(c,u,w,s*1.36);
    if(name==="kindle") embers(c,s*1.2);
    if(name==="mirage") {
      for(const side of [-1,1]) {
        const a=s*2.4+(side===1?Math.PI:0);
        const f=Math.sin(a);
        c.save();c.globalAlpha*=.72+.24*f;
        sign(c,name,25*Math.cos(a),-11+14*f,7.6+2*f);
        c.restore();
      }
    }
    if(name==="siege") {
      for(let i=0;i<3;i++) {
        const f=(s*.85+i/3)%1;
        c.save();c.globalAlpha*=Math.sin(f*Math.PI);
        sign(c,name,(i-1)*22+4*Math.sin(tau*f),19-40*f,8.4);
        c.restore();
      }
    }
    c.restore();
  }
}
