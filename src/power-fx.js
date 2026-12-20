// The rim is the exact radius used by Battle. Its bright segment counts down
// in simulation time, including during a paused game or a network catch-up.
import {SEAT_COLORS} from "./team-colors.js";
import {MAGIC,clamp,direction} from "./battle.js";
import {showZone} from "./visibility.js";

const tau=Math.PI*2;
const palette={
  heal:["#60ffbd","#fffb99"], scout:["#ffe577","#80ffe9"],
  mirage:["#f989ff","#91caff"], roots:["#90f074","#ffe679"],
  rain:["#c5ff4f","#50ffd2"], stampede:["#ffb64a","#fffda1"],
  swarm:["#c498ff","#ff94e1"], ward:["#9fdfff","#fff7c3"],
  solar:["#ff863e","#fff89c"], eclipse:["#a073ed","#ffc0ec"],
  current:["#56e6fa","#a3ffdb"], undertow:["#689aff","#72fff6"],
  tidepool:["#94f9e3","#ffbcf9"], tempest:["#51b1f9","#fbffad"],
  kindle:["#ffad43","#fff97e"], cinders:["#f9907d","#ffde8a"],
  anvil:["#4de8d0","#ffef8a"], volcano:["#fa9056","#ffe783"],
  siege:["#fff196","#ff9948"], meteor:["#ff813c","#fffaaf"]
};

function diamond(c,x,y,size,fill) {
  c.beginPath();
  c.moveTo(x,y-size);
  c.lineTo(x+size*.48,y);
  c.lineTo(x,y+size);
  c.lineTo(x-size*.48,y);
  c.closePath();c.fillStyle=fill;c.fill();
}
function ring(c,r,start,end,color,width) {
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.arc(0,0,r,start,end);c.stroke();
}

function circle(c,w,b,z,motion) {
  const [x,y]=w.screen(z.x,z.z,.12);
  const spec=MAGIC[z.name],r=w.ppu*spec.radius;
  const age=Math.max(0,b.time-z.start),f=clamp(age/spec.duration,0,1);
  const [color,shine]=palette[z.name];
  const team=b.map?.players>2?SEAT_COLORS[z.side]:z.side?"#ff7da8":"#46ffd8";
  const phase=motion?age:0;
  c.save();c.translate(x,y);c.scale(1,w.sine);
  c.lineCap="round"; c.lineJoin="round";
  const opacity=clamp((1-f)*10,0,1);
  c.globalAlpha=opacity;
  const glow=c.createRadialGradient(0,0,r*.23,0,0,r);
  glow.addColorStop(0,z.name==="eclipse"?"#25104240":color+"07");
  glow.addColorStop(.85,color+"20");glow.addColorStop(1,color+"52");
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=glow;c.fill();
  const width=clamp(.12*w.ppu,1.25,3.5);
  ring(c,r,-tau/4,tau*.75,"#38104a98",width+2);
  ring(c,r,-tau/4,tau*.75,color+"99",width);
  ring(c,r,-tau/4,tau*(.75-f),shine,width);
  const n=z.name==="ward"?8:12;
  for(let i=0;i<n;i++) {
    c.save();c.rotate(tau*i/n+phase*.075);
    const a=phase*2+1.57*i;
    diamond(c,0,-r,width*(2+.65*Math.sin(a)),i%3?shine:team);
    if(z.name==="roots") {
      const h=r*(.22+.08*Math.sin(a));
      c.beginPath();c.moveTo(0,-r);
      c.bezierCurveTo(-.02*r,-r+h,.22*r,-r+h*.7,.12*r,-r+h*1.6);
      c.bezierCurveTo(.08*r,-r+h*1.87,.03*r,-r+h*1.2,.1*r,-r+h*1.29);
      c.strokeStyle="#42104fcc";c.lineWidth=width*2.7;c.stroke();
      c.strokeStyle=color;c.lineWidth=width*1.45;c.stroke();
      diamond(c,.035*r,-r+h*.65,width*2.6,shine);
    }
    if(z.name==="ward" || z.name==="siege") {
      const k=z.name==="ward"?.545:.337;
      c.strokeStyle=shine+"99";c.lineWidth=width*.68;
      c.beginPath();c.moveTo(0,-r);c.lineTo(r*Math.sin(k),-r*Math.cos(k));c.stroke();
      if(z.name==="siege") {
        c.beginPath();c.moveTo(-.08*r,-.8*r);c.lineTo(0,-.9*r);c.lineTo(.08*r,-.8*r);
        c.strokeStyle=color;c.lineWidth=width*1.7;c.stroke();
      }
    }
    c.restore();
  }
  if(z.name==="anvil") ring(c,r*(1-f),0,tau,shine,width*1.65);
  if(z.name==="volcano") {
    // The three outward shocks begin on impact. The curved trails stay
    // inside the actual danger radius, even when the camera is zoomed.
    const wave=(age-1)%3.5;
    if(motion && wave>=0 && wave<1.1) ring(c,r*wave/1.1,0,tau,shine+"aa",width*1.65);
    for(let i=0;i<3;i++) {
      c.save();c.rotate(tau*i/3+phase*.88);
      c.beginPath();c.moveTo(0,.081*r);
      c.bezierCurveTo(-r*.61,r*.31,-r*.854,-r*.245,-r*.344,-r*.784);
      c.strokeStyle=color+"44";c.lineWidth=width*4;c.stroke();
      c.strokeStyle=shine+"a6";c.lineWidth=width;c.stroke();c.restore();
    }
  }
  if(["current","undertow","tidepool","tempest"].includes(z.name)) {
    const dir=z.name==="undertow"?-1:1;
    for(let i=0;i<6;i++) {
      const a=tau*i/6+dir*phase*.55;
      c.save();c.rotate(a);
      c.beginPath();c.moveTo(r*.24,0);
      c.bezierCurveTo(r*.48,dir*r*.07,r*.67,dir*r*.57,r*.42,dir*r*.75);
      c.strokeStyle=shine+"88";c.lineWidth=width;c.stroke();c.restore();
    }
  }
  if(z.name==="scout") {
    const a=phase*1.15;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,a-.55,a);c.fillStyle=shine+"24";c.fill();
    ring(c,r*(.27+(phase*.43%1)*.7),0,tau,shine+"66",width*.7);
  }
  c.restore();
  return {x,y,phase,r,age,f,opacity,width,color,shine};
}

export function drawPowers(c,w,b) {
  const motion=!w.reduceMotion.matches;
  for(const z of b.zones) {
    if (!showZone(b,z)) continue;
    const fx=circle(c,w,b,z,motion);
    drawEmbers(c,w,z,fx);
    charm(c,w,z,fx);
  }
  for(const s of b.shots) if(s.kind==="meteor") {
    const z={...s,...s.to,name:"meteor"};
    if(!showZone(b,z)) continue;
    const {x,y,f,r,width}=circle(c,w,b,z,motion);
    c.save();c.translate(x,y);c.scale(1,w.sine);
    ring(c,r*(1-f),0,tau,"#ff6a33dd",width*1.65);
    c.restore();
  }
}

function drawEmbers(c,w,z,{x,y,phase,r,opacity,width,color,shine}) {
  c.save();c.translate(x,y);c.lineCap="round";
  for(let i=0;i<18;i++) {
    const a=i*2.39996+phase*.22;
    const pulse=(i*.618+phase*(z.name==="rain"?1.2:.53))%1;
    const orbit=r*(.18+(i*7%18)*.043);
    const x0=Math.cos(a)*orbit,y0=Math.sin(a)*orbit*w.sine;
    c.globalAlpha=opacity*Math.sin(pulse*Math.PI)*.9;
    if(z.name==="rain") {
      const dy=r*(pulse-1)*.7;
      c.beginPath();c.moveTo(x0-dy*.3,y0+dy);c.lineTo(x0-dy*.3+r*.023,y0+dy-.08*r);
      c.lineWidth=width;c.strokeStyle=i%2?shine:color;c.stroke();
    } else if(z.name==="cinders") {
      const span=Math.sqrt(r*r-y0*y0/(w.sine*w.sine)),dx=(pulse*1.58-.79)*span;
      const dy=y0+r*.055*Math.sin(a+phase*2);
      c.beginPath();c.moveTo(dx,dy);c.quadraticCurveTo(dx-span*.095,dy-width*1.5,dx-span*.186,dy);
      c.lineWidth=width*.76;c.strokeStyle=i%2?shine:color;c.stroke();
      dot(c,dx+width*2,dy-width,width,shine);
    } else if(z.name==="volcano") {
      const turn=a+phase,radius=orbit*(1-pulse*.54);
      c.save();c.scale(1,w.sine);
      ring(c,radius,turn,turn+.28,shine+"ab",width);
      dot(c,Math.cos(turn+.28)*radius,Math.sin(turn+.28)*radius,width*1.56,i%2?shine:color);
      c.restore();
    } else if(z.name==="heal" || z.name==="tidepool") {
      const dy=y0-pulse*.4*r,s=width*3;
      c.fillStyle=i%2?shine:color;c.fillRect(x0-s,dy-width,s*2,2*width);
      c.fillRect(x0-width,dy-s,width*2,s*2);
    } else diamond(c,x0,y0-.15*r*pulse,width*2.1,i%3?shine:color);
  }
  c.restore();
}

// Small silhouettes live at the edge of a spell so its centre, targeting
// rings and unit badges stay readable at the smallest phone scale.
const ink="#26103f", cream="#ffffb4",peach="#ff6986",aqua="#5affda";
const glyphs={
  snail:"M-16 6Q-11 3 -7 4Q5 5 6 -3Q9 -10 14 -6Q18 -4 14 0Q10 3 10 6Q0 10 -16 6Z",
  spiral:"M-10 -1C-9 -10 2 -9 2 -2C2 5 -7 5 -7 -1C-7 -5 -3 -5 -3 -2",
  ghost:"M-9 9C-6 4 -13 -3 -7 -9C-2 -15 8 -11 9 -3Q9 6 13 9Q10 12 6 7Q3 14 -1 8Q-5 12 -9 9Z",
  wing:"M0 1C-1 -12 -19 -17 -13 -5Q-11 0 -6 0C-19 3 -3 14 0 1Z",
  head:"M-13 0L-22 -17Q-11 -16 -8 -10Q-1 -17 12 -6L19 -7Q27 -4 21 3L8 3L16 8Q6 16 -6 10L-22 12L-13 5L-24 2Z",
  flame:"M0 9Q-10 8 -7 -3L-4 0Q-6 -7 2 -13Q0 -9 3 -5L5 -8Q16 7 0 9Z"
};
let parsed;
function glyph(c,name,color,width=1.7,outline=ink) {
  parsed??=Object.fromEntries(Object.entries(glyphs).map(([id,path])=>[id,new Path2D(path)]));
  const path=parsed[name];
  if(color) {c.fillStyle=color;c.fill(path)}
  if(width) {c.strokeStyle=outline;c.lineWidth=width;c.stroke(path)}
}
function dot(c,x,y,r,color,border=0) {
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  if(border) {c.lineWidth=border;c.strokeStyle=ink;c.stroke()}
}
function eye(c,x,y,r,color) {
  dot(c,x,y,r,cream,1.2);
  dot(c,x+.12*r,y,r*.7,color);
  dot(c,x+.23*r,y+.04*r,r*.42,ink);dot(c,x+r*.4,y-.22*r,.18*r,"white");
}
function snail(c,i) {
  c.lineWidth=1.5;c.strokeStyle=ink;
  for(const x of [7,14]) {
    c.beginPath();c.moveTo(10,-3);c.lineTo(x,-11);c.stroke();
    eye(c,x,-11,3.2,peach);
  }
  glyph(c,"snail",aqua);dot(c,-4,-2,8.8,i%2?peach:"#ffae50",1.8);
  glyph(c,"spiral",null,2,cream);
}
function charm(c,w,z,{x,y,phase,f,r,width,opacity,shine,color}) {
  const name=z.name,sign=direction(z.side&1);
  c.save();c.translate(x,y);c.lineCap="round";c.lineJoin="round";
  c.globalAlpha=.89*opacity;
  const size=clamp(r/110,.54,1.8);
  if(name==="kindle") {
    c.translate(0,-r*w.sine*.91);c.scale(size,size);c.rotate(phase*.69);
    for(let i=0;i<10;i++) {
      c.rotate(tau/10);
      diamond(c,0,-13,5.7,i%2?color:shine);
    }
    dot(c,0,0,9.5,color,1.5);dot(c,0,0,6.8,shine);
  } else if(name==="anvil") {
    const drop=w.reduceMotion.matches?0:clamp((f-.56)/.404,0,1)**2;
    c.translate(0,-r*w.sine*.91*(1-drop));c.rotate(.56+drop*1.43);c.scale(size,size);
    c.fillStyle=shine;c.lineWidth=1.8;c.strokeStyle=ink;
    c.fillRect(-3,1,6,23);c.strokeRect(-3,1,6,23);
    c.fillStyle="#733760";c.fillRect(-17,-8,34,16);c.strokeRect(-17,-8,34,16);
    c.fillStyle=shine;
    for(const side of [-1,1]) c.fillRect(side*12-2,-8,4,16);
    diamond(c,0,0,9,color);
  } else if(name==="stampede") {
    const progress=(2*f-1)*sign;
    const span=Math.sqrt(Math.max(0,1-progress*progress));
    const a=w.portrait?-sign*Math.PI/2:sign<0?Math.PI:0;
    c.scale(1,w.sine);c.rotate(a);
    for(let i=-2;i<=2;i++) {
      if (Math.abs(i)*.37>span+.06) continue;
      c.save();
      c.translate(r*sign*progress,r*i*.37);c.scale(size,size/w.sine);
      for(let j=-1;j<=1;j++) {
        c.lineWidth=2.6;c.strokeStyle=[cream,peach,aqua][j+1];
        c.beginPath();c.moveTo(-12,3+j*4);c.lineTo(-22-3*Math.sin(i+j+phase*16),2+j*4);c.stroke();
      }
      if(a===Math.PI)c.scale(1,-1);
      c.translate(0,1.6*Math.sin(phase*14+i));snail(c,i);c.restore();
    }
  } else if(name==="mirage" || name==="swarm") {
    const ghost=name==="mirage", n=ghost?4:11;
    for(let i=0;i<n;i++) {
      const a=i*tau/n+phase*(ghost?.48:1.27), radius=r*(.66+.14*Math.sin(i+phase*2.6));
      c.save();c.translate(radius*Math.cos(a),radius*w.sine*Math.sin(a)-size*7);
      c.scale(size,size);
      if(ghost) {
        c.rotate(.18*Math.sin(phase*4+i));
        glyph(c,"ghost",color,2);eye(c,1,-3,5,aqua);
        diamond(c,-10,-13,3,cream);
      } else {
        c.rotate(Math.sin(a)*.7);
        const beat=.7+.28*Math.sin(phase*17+i);
        for(const dir of [-1,1]) {
          c.save();c.scale(beat*dir,.76);
          glyph(c,"wing",i%3?color:peach);dot(c,-7,-6,1.8,cream);c.restore();
        }
        diamond(c,0,0,6,shine);
      }
      c.restore();
    }
  } else if(name==="eclipse") {
    c.save();c.translate(0,-r*w.sine*.91);
    const radius=clamp(.185*r,14,37);
    for(let i=0;i<16;i++){
      c.rotate(tau/16);
      diamond(c,0,-radius*1.22,radius*(.29+.11*Math.sin(i*3+phase*2)),i%2?shine:"#fcce79");
    }
    dot(c,0,0,radius,cream,2);dot(c,radius*.12,-radius*.08,radius*.94,"#281052");
    c.scale(1,.38);ring(c,radius*1.37,-.2,Math.PI+.2,shine,2.6);c.restore();
  } else if(name==="solar") {
    // An articulated dragon coils around the perimeter and leaves fire in
    // its wake. Each segment follows the same orbit as the head.
    for(let i=17;i>=0;i--) {
      const a=phase*1.21-i*.115,radius=r*(.84+.064*Math.sin(phase*3-i*.48));
      const dx=radius*Math.cos(a),dy=w.sine*radius*Math.sin(a);
      const h=size*(1-i/21);
      c.save();c.translate(dx,dy);c.rotate(Math.atan2(w.sine*Math.cos(a),-Math.sin(a)));
      c.scale(h,h);
      if(i) {
        diamond(c,0,-8,8,peach);
        dot(c,0,0,9,[shine,color,peach,"#faf289",aqua][i%5],1.4);
      } else {
        if(Math.sin(a)>.0) c.scale(1,-1);
        glyph(c,"head",aqua);eye(c,3,-6,6,peach);
        dot(c,18,-3,1.5,ink);
        c.translate(31,3);c.rotate(1.68);glyph(c,"flame",color,1.3);
        c.scale(.48,.55);glyph(c,"flame",cream,0);
      }
      c.restore();
    }
    for(let i=0;i<9;i++) {
      const t=(i*.629+phase*.92)%1;
      c.save();c.translate(Math.cos(i*2.4)*r*.63,Math.sin(i*2.4)*r*.59*w.sine-t*size*25);
      const h=size*.61*Math.sin(t*Math.PI);
      c.scale(h,h);glyph(c,"flame",color,1.2,shine);c.restore();
    }
  } else if(name==="ward") {
    for(let i=0;i<6;i++) {
      const a=i*tau/6+phase*.4;
      const dx=Math.cos(a)*r*.88,dy=Math.sin(a)*r*.88*w.sine;
      diamond(c,dx,dy,width*4.4,color);diamond(c,dx,dy,width*2.3,cream);
    }
  }
  c.restore();
}
