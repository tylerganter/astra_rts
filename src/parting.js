import {floorAt} from "./land.js";
import {clamp} from "./battle.js";

// A formation loses its outermost models first. Keep references to their
// last rendered positions, keyed by the continuously visible pose. Dropping
// out of sight, leaving the camera or starting a new match is not a casualty.
export function losses() {
  const previous=new WeakMap();
  return (people,emit)=>{
    for(const [u,pose] of people) {
      const points=pose.points,old=previous.get(pose);
      if(old?.length===points.length) continue;
      if(old && u.hp>0 && !u.knockdown && old.length>points.length) {
        // Several losses on one hit get one accent. A whole squad's
        // defeat is announced separately by the authoritative fall event.
        const p=old[points.length];
        emit({kind:"fall",single:true,side:u.side,x:p.renderX,z:p.renderZ});
      }
      previous.set(pose,points.slice());
    }
  };
}

const ink="#2d123e",white="#fffde7",pi=Math.PI;
const paths=new Map();
function paint(c,d,color,stroke,width=.105) {
  if(!paths.has(d)) paths.set(d,new Path2D(d));
  const path=paths.get(d);
  c.fillStyle=color;c.fill(path);
  if(stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path)}
}

function moth(c,t) {
  const open=.72+.28*Math.sin(t);
  c.save();
  c.scale(open,1);
  for(let i=0;i<2;i++) {
    paint(c,"M0 0Q.28-.72 1-.64Q1.07-.12 .59.04Q.88.34 .41.68Q.05.65 0 0","#ff81cd",ink);
    paint(c,"M.11-.04Q.41-.58 .9-.55Q.72-.12 .11-.04","#ead5ff");
    paint(c,"M.21.12Q.73.01 .43.5Z","#ffef8e");
    c.scale(-1,1);
  }
  c.restore();
  paint(c,"M0 .47Q-.19 .05 0-.51Q.19 .02 0 .47",white,ink,.08);
}
function petal(c,i) {
  const leaf=i%3===1;
  paint(c,leaf?"M-.94.3Q-.99-.48 .94-.58Q.42.73-.94.3":"M-.9.45C-.7-.79.26-.94.31-.45C1.14-.68.8.78-.9.45",
    leaf?"#67ff8e":i%2?"#fff3ac":"#ff87aa",ink);
  paint(c,"M-.85.39L.28-.24L-.08.09Z",white);
}
function bubble(c,f) {
  c.beginPath();c.arc(0,0,1,0,pi*2);
  c.fillStyle="#3cbfff66";c.fill();
  c.strokeStyle="#80faff";c.lineWidth=.15;c.stroke();
  paint(c,"M-.78 0Q-.72-.78 0-.8Q.17-.57-.23-.55Q-.51-.48-.78 0",white);
  paint(c,"M-.51.53Q.08.73.73.23Q.46 1-.51.53","#fb9fe9");
  if(f>.77) {
    c.scale(1+(f-.77)*2,1+(f-.77)*2);
    for(let j=0;j<4;j++) {
      c.rotate(pi/2);
      paint(c,"M0 -1L-.13-1.35L0-1.68L.13-1.35Z",white);
    }
  }
}
function shard(c,i) {
  paint(c,"M-.78.33L-.3-.84L.72-.47L.35.61L-.45.76Z",i%2?"#ff9a47":"#ffd067",ink,.12);
  paint(c,"M-.45.76L0-.06L.72-.47L.35.61Z","#cc563f");
  paint(c,"M0-.06L-.3-.84L.72-.47Z","#fff6ab");
}

// Draw in logical pixels. Only the cluster size has a small-screen floor,
// so the burst stays attached to the fallen squad at every camera scale.
export function parting(c,w,b,e,f) {
  if(b.keeps.some(k=>k.side===e.side && !k.hp && k.x===e.x && k.z===e.z)) return false;
  if(!w.inFrame(e)) return true;
  const id=b.factions[e.side],still=w.reduceMotion.matches;
  const n=still?1:e.single?2:[11,5,9,10][id];
  const [x,y]=w.screen(e.x,e.z,floorAt(e.x,e.z,b.map)+.72);
  const size=clamp(w.ppu,11,50)*(e.single?.57:1);
  c.save();
  c.lineJoin="round";
  c.translate(x,y);c.scale(size,size);
  for(let i=0;i<n;i++) {
    const t=still?.36:(f-(i%4)*.035)*1.13;
    if(t<0 || t>=1) continue;
    const a=i*2.4+e.x*.52+e.z*.86;
    const spread=still?0:(1-(1-t)**3)*(.78+(i%4)*.35);
    let dx=Math.sin(a)*spread,dy=Math.cos(a)*spread*.56;
    let r=(1-.49*t)*(.35+.05*(i%3));
    if(!still) {
      if(id===0) {dy-=Math.sin(pi*t)*1.3;dx+=.3*Math.sin(9*t+i)}
      if(id===1) {dy-=t*(1.55+i*.38);dx+=.38*Math.sin(11*t+i)}
      if(id===2) {dy-=t*(1.15+i%4*.47);dx+=.2*Math.sin(8*t+i)}
      if(id===3) dy+=t*(t*5.4-4.55);
    }
    if(id===1) r*=1.56;
    if(id===2) r*=.75+.56*t;
    if(id===3) r*=.88;
    c.save();
    c.globalAlpha=still?.85*(1-f):clamp((1-t)*3.6,0,1);
    c.translate(dx,dy);c.scale(r,r);
    if(id===0) {c.rotate(a+t*5);petal(c,i)}
    if(id===1) {c.rotate(dx*.37);moth(c,t*29+i*2)}
    if(id===2) bubble(c,t);
    if(id===3) {c.rotate(a+t*9);shard(c,i)}
    c.restore();
  }
  c.restore();
  return true;
}

// Gloam's longer scout reach is most useful for discovering hidden groves.
// Two moths peel away from the pin without covering the resource badge.
export function scoutWings(c,x,y,size,t) {
  for(const side of [-1,1]) {
    c.save();
    c.translate(x+size*side*(1.18+.82*t),y-size*(.19+1.48*t+.2*Math.sin(8*t)));
    c.rotate(side*.46);c.scale(size*.61,size*.61);
    moth(c,t*26);c.restore();
  }
}
