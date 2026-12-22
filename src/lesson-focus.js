import {clamp} from "./battle.js";
import {siteAnchor,FRUIT_HEIGHT} from "./sites.js";

const ink="#200b3b",gold="#fff56f",cream="#fffabe",tau=2*Math.PI;
const scale=w=>clamp(.35+Math.min(w.width,w.height)/790,.7,1.55);

// Use the drawn badge, which can move sideways to clear a neighbour. Keep the
// target radius stable even as the attention ring pulses outside the hit area.
export function focusPoint({w,overlay},target) {
  if(!target) return null;
  const s=target.source??target;
  const m=overlay.markers.find(mark=>mark.u===s);
  if(m) {
    if(s.type==="keep") return {x:m.bx-m.r,y:m.by+m.bar.h/2,r:m.bar.h*2+7};
    return {x:m.x,y:m.by,r:Math.max(20,m.r*2.34+3)};
  }
  const pin=overlay.siteMarks?.find(mark=>mark.site===s);
  if(pin) return {x:pin.x,y:pin.y,r:Math.max(18,pin.r+7)};
  const [x,y]=s.grove?w.screen(...siteAnchor(s,w.portrait),FRUIT_HEIGHT):w.screen(s.x,s.z,.24);
  const r=target.ground?24*scale(w):clamp(1.26*w.ppu+5,18,43);
  return {x,y,r};
}

const fieldPoint=(w,p)=>w.screen(p.x,p.z,.35);

// A soft-edged mask, separate from the battlefield's own fog. The squad and
// its destination can be lit simultaneously without erasing badges beneath.
let mask;
function spotlight(c,w,point,target,waiting) {
  mask??=document.createElement("canvas");
  const width=Math.ceil(w.width/3),height=Math.ceil(w.height/3);
  if(mask.width!==width || mask.height!==height) {mask.width=width;mask.height=height}
  const m=mask.getContext("2d");
  m.setTransform(width/w.width,0,0,height/w.height,0,0);
  m.globalCompositeOperation="copy";
  m.fillStyle="#130828";m.fillRect(0,0,w.width,w.height);
  m.globalCompositeOperation="destination-out";
  const light=(x,y,r)=>{
    const glow=m.createRadialGradient(x,y,r*.32,x,y,r);
    glow.addColorStop(0,"#000");glow.addColorStop(1,"#0000");
    m.fillStyle=glow;m.fillRect(x-r,y-r,2*r,2*r);
  };
  const r=clamp(5.2*w.ppu,60,184);
  light(point.x,point.y,Math.max(point.r*3.8,r));
  if(target) {
    const source=target.source??target;
    if(!target.ground) light(...fieldPoint(w,source),r);
    if(target.from) light(...fieldPoint(w,target.from),r);
    if(target.via) light(...fieldPoint(w,target.via),r);
  }
  c.globalAlpha=waiting?.26:target?.57:.45;
  c.drawImage(mask,0,0,w.width,w.height);
  c.globalAlpha=1;
}

function outline(c,color,width=4) {
  c.lineWidth=width;c.strokeStyle=ink;c.stroke();
  c.fillStyle=color;c.fill();
}
function glint(c,x,y,r,color) {
  c.beginPath();c.moveTo(x,y-r);
  c.quadraticCurveTo(x+1,y-1,x+r,y);c.quadraticCurveTo(x+1,y+1,x,y+r);
  c.quadraticCurveTo(x-1,y+1,x-r,y);c.quadraticCurveTo(x-1,y-1,x,y-r);
  outline(c,color,2.8);
}
function ring(c,{x,y,r},s,pulse) {
  c.beginPath();c.arc(x,y,r,0,tau);
  c.strokeStyle=ink;c.lineWidth=7*s;c.stroke();
  c.strokeStyle=gold;c.lineWidth=3.5*s;c.stroke();
  c.beginPath();c.arc(x,y,r+(4+7*pulse)*s,0,tau);
  c.strokeStyle=cream;c.globalAlpha=.54*(1-pulse);c.lineWidth=2*s;c.stroke();
  c.globalAlpha=1;
}

// A trail leads past the defenders. Its endpoint is a ground order, so the
// flag and arrow stay on the far side even when a rider enters the line.
function charge({w,overlay},target,{x,y,r},s) {
  const c=overlay.c;
  if(target.from) {
    const [a,b]=fieldPoint(w,target.from),dx=x-a,dy=y-b,len=Math.hypot(dx,dy);
    const [tx,ty]=target.via?fieldPoint(w,target.via):[Infinity,Infinity];
    // In portrait the badges can sit right on the path. Leave them readable,
    // and break the line where it passes through the defenders.
    const units=overlay.markers.filter(m=>m.u===target.from || m.u===target.via);
    const clear=(d,pad)=>{
      const px=a+d*dx/len,py=b+d*dy/len;
      return Math.hypot(px-tx,py-ty)>w.ppu+pad &&
        !units.some(m=>Math.hypot(px-m.x,py-m.by)<m.r+pad+2 ||
          Math.abs(px-m.bar.x)<m.bar.w/2+pad && Math.abs(py-m.bar.y-m.bar.h/2)<m.bar.h/2+pad);
    };
    c.save();c.translate(a,b);c.rotate(Math.atan2(dy,dx));
    const start=Math.max(22*s,2.1*w.ppu),end=len-r-8*s;
    c.beginPath();
    for(let d=end;d>start;d-=13*s) if(clear(d-3*s,5*s)) {
      c.moveTo(d-6*s,0);c.lineTo(d,0);
    }
    c.strokeStyle=ink;c.lineWidth=4*s;c.stroke();
    c.strokeStyle=cream;c.lineWidth=2*s;c.stroke();
    for(let d=end;d>start;d-=42*s) {
      if(!clear(d-3*s,9*s)) continue;
      c.beginPath();c.moveTo(d-7*s,-6*s);c.lineTo(d,0);c.lineTo(d-7*s,6*s);
      c.strokeStyle=ink;c.lineWidth=7*s;c.stroke();
      c.strokeStyle=gold;c.lineWidth=3.6*s;c.stroke();
    }
    c.restore();
  }
  c.save();c.translate(x,y);c.scale(r/24,r/24);
  c.beginPath();c.ellipse(-6,11,8,3,0,0,tau);outline(c,"#63ffcf",3);
  c.beginPath();c.moveTo(-7,11);c.lineTo(-7,-13);
  c.quadraticCurveTo(0,-17,12,-11);c.lineTo(7,-6);c.lineTo(12,0);
  c.quadraticCurveTo(3,-3,-5,1);c.lineTo(-5,11);c.closePath();
  outline(c,gold,3.4);c.restore();
}

// Prefer a downward arrow. Near the screen edge, a panel or another squad,
// rotate it into a clear lane. The artwork itself never intercepts input.
const diagonal=Math.SQRT1_2;
const angles=[[0,-1],[diagonal,-diagonal],[-diagonal,-diagonal],[1,0],[-1,0],
  [diagonal,diagonal],[-diagonal,diagonal],[0,1]];
function pointer({w,overlay},point,s,pulse) {
  const {x,y,r,rect}=point;
  const panels=overlay.controls.concat(["cards","orders","all"].map(id=>document.getElementById(id).getBoundingClientRect()));
  let best,penalty=Infinity;
  for(const [dx,dy] of angles) {
    const edge=rect?Math.min(rect.width/Math.abs(2*dx),rect.height/Math.abs(2*dy)):r;
    const d=edge+(rect?11:5)*s;
    const ax=x+(d+24*s)*dx,ay=y+(d+24*s)*dy;
    const half=24*s;
    if(ax<half || ax>w.width-half || ay<half || ay>w.height-half) continue;
    let cost=0;
    for(const h of panels) if(h.width && h.height && h.left<ax+half && h.right>ax-half &&
      h.top<ay+half && h.bottom>ay-half) cost+=10;
    for(const m of overlay.markers) if(Math.hypot(ax-m.x,ay-m.by)<half+m.r ||
      Math.hypot(ax-m.anchor,ay-m.y)<half+m.size) cost++;
    if(cost>=penalty) continue;
    best={dx,dy,d};penalty=cost;
    if(!cost) break;
  }
  if(!best) return;
  const c=overlay.c,{dx,dy,d}=best;
  const gap=d+5*pulse*s;
  c.save();c.translate(x+dx*gap,y+dy*gap);c.rotate(Math.atan2(dx,-dy));c.scale(s,s);
  c.beginPath();c.moveTo(0,0);c.lineTo(-17,-18);c.lineTo(-8,-18);c.lineTo(-8,-34);
  c.lineTo(8,-34);c.lineTo(8,-18);c.lineTo(17,-18);c.closePath();
  outline(c,"#ff789a",5);
  c.beginPath();c.moveTo(0,-5);c.lineTo(-14,-18);c.lineTo(-8,-18);c.lineTo(-8,-34);
  c.lineTo(8,-34);c.lineTo(8,-18);c.lineTo(14,-18);c.closePath();
  c.fillStyle=gold;c.fill();
  c.beginPath();c.moveTo(-5,-21);c.lineTo(-5,-31);c.lineTo(2,-31);
  c.strokeStyle="#ffffe8";c.lineWidth=2;c.stroke();
  glint(c,15,-33,5+2*pulse,"#69ffdb");glint(c,-16,-27,5-pulse,cream);
  c.restore();
}

export function drawFocus(game,target,button,waiting=false,hold=null) {
  const {w,overlay,now}=game,c=overlay.c;
  let point=focusPoint(game,target);
  if(button) {
    const rect=button.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    point={x:rect.x+rect.width/2,y:rect.y+rect.height/2,r:Math.max(rect.width,rect.height)/2,rect};
  }
  if(!point) return;
  const s=scale(w),pulse=w.reduceMotion.matches?.33:.5+.5*Math.sin(now*4.4);
  c.save();c.lineJoin=c.lineCap="round";
  spotlight(c,w,point,target,waiting);
  if(target?.ground && !waiting) charge(game,target,point,s);
  if(!waiting) {
    if(!button) ring(c,point,s,pulse);
    if(hold) {
      const progress=clamp((performance.now()-hold.start)/hold.duration,0,1);
      c.beginPath();c.arc(point.x,point.y,point.r,-tau/4,tau*(progress-.25));
      c.strokeStyle="#58ffd1";c.lineWidth=4.5*s;c.stroke();
    }
    pointer(game,point,s,pulse);
  }
  c.restore();
}
