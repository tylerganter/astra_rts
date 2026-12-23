// Ground effects follow the battle clock. The last lit point on the rim
// marks time remaining. Characters and weather stay upright in portrait.
import {teamColors} from "./team-colors.js";
import {MAGIC,ROSTER,clamp,direction,inPowerArea} from "./battle.js";
import {showZone} from "./visibility.js";
import {siteAnchor} from "./sites.js";
import {bodyHeight} from "./targeting.js";
import {floorAt} from "./land.js";

const tau=Math.PI*2, ink="#301241", white="#fffcd8", gold="#fff266", pink="#ff629c", mint="#57ffcf";
const {sin,cos}=Math;
const palette={
  scout:["#ffca45","#ffff9b"],roots:["#57e268","#ddff68"],rain:["#6de260","#d8ff4e"],
  swarm:["#d860ff","#ffb6fe"],solar:["#ff573f","#ffea61"],eclipse:["#8c45eb","#ffa4f9"],
  undertow:["#2674ea","#64ffed"],tidepool:["#21eacd","#cefff5"],tempest:["#287beb","#98edff"],
  cinders:["#ff7858","#ffdc84"],anvil:["#5ae8d0","#fff27c"],volcano:["#ee7b36","#ffd758"]
};

// Inked sprites share a 48-unit drawing grid. Parse the paths only once.
const paths=new Map();
function art(c,d,fill,width=2.5,edge=ink) {
  let p=paths.get(d);
  if(!p){p=new Path2D(d);paths.set(d,p)}
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(width){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
}
function paint(c,color,width) {
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
  else {c.fillStyle=color;c.fill()}
}
function oval(c,x,y,rx,ry,color,width=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);paint(c,color,width);
}
function dot(c,x,y,r,color) {oval(c,x,y,r,r,color)}
function ring(c,r,start,end,color,width) {
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.arc(0,0,r,start,end);c.stroke();
}
function diamond(c,x,y,size,fill) {
  c.beginPath();
  c.moveTo(x,y-size);
  c.lineTo(x+size*.48,y);
  c.lineTo(x,y+size);
  c.lineTo(x-size*.48,y);
  c.closePath();c.fillStyle=fill;c.fill();
}
function spark(c,x,y,h,color=white) {
  c.save();c.translate(x,y);c.scale(h/10,h/10);
  art(c,"M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10",color,0);
  c.restore();
}
function sprite(c,x,y,size,angle=0) {
  c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(size/24,size/24);
}
function halo(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+"cc");g.addColorStop(1,color+"00");
  dot(c,x,y,r,g);
}

// Keep the falling star's original target, fuse and impact timing.
function meteor(c,w,b,z,motion) {
  const [x,y]=w.screen(z.x,z.z,.12);
  const spec=MAGIC.meteor,r=w.ppu*spec.radius;
  const age=Math.max(0,b.time-z.start),f=clamp(age/spec.duration,0,1);
  const color="#ff813c",shine="#fffaaf";
  const team=teamColors(b)[z.side]??shine;
  const phase=motion?age:0;
  c.save();c.translate(x,y);c.scale(1,w.sine);
  c.lineCap="round";c.lineJoin="round";
  c.globalAlpha=clamp((1-f)*10,0,1);
  const glow=c.createRadialGradient(0,0,r*.23,0,0,r);
  glow.addColorStop(0,color+"07");glow.addColorStop(.85,color+"20");glow.addColorStop(1,color+"52");
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=glow;c.fill();
  const width=clamp(.12*w.ppu,1.25,3.5);
  ring(c,r,-tau/4,tau*.75,"#38104a98",width+2);
  ring(c,r,-tau/4,tau*.75,color+"99",width);
  ring(c,r,-tau/4,tau*(.75-f),shine,width);
  for(let i=0;i<12;i++) {
    c.save();c.rotate(tau*i/12+phase*.075);
    const a=phase*2+1.57*i;
    diamond(c,0,-r,width*(2+.65*sin(a)),i%3?shine:team);
    c.restore();
  }
  c.restore();
  c.save();c.translate(x,y);c.scale(1,w.sine);
  ring(c,r*(1-f),0,tau,"#ff6a33dd",width*1.65);
  c.restore();
}

// Coordinates here follow the herd. +x is always forward, including in
// portrait where the map turns a quarter turn and the vertical axis foreshortens.
function stampedeLane(c,w,point,side,front) {
  const {radius:r,halfWidth:h}=MAGIC.stampede;
  const aiming=front===undefined;
  const start=aiming?-r:front;
  const [x,y]=w.screen(point.x,point.z,.12);
  c.save();c.translate(x,y);c.scale(w.ppu,w.ppu*w.sine);
  if(w.portrait)c.rotate(-Math.PI/2);
  c.scale(direction(side),1);
  c.lineCap="round";c.lineJoin="round";
  const width=clamp(1.8/w.ppu,.075,.21);
  c.fillStyle=aiming?"#ffb34c35":"#ffae331c";c.fillRect(start,-h,r-start,2*h);
  c.beginPath();c.moveTo(start,h);c.lineTo(r,h);c.lineTo(r,-h);c.lineTo(start,-h);
  if(aiming)c.closePath();
  c.strokeStyle="#3512399e";c.lineWidth=width*2.3;c.stroke();
  if(!aiming)c.setLineDash([.52,.28]);
  c.strokeStyle=aiming?"#fff499":"#ffcf7dc9";c.lineWidth=width;c.stroke();
  c.setLineDash([]);
  for(const z of [-h*.69,0,h*.69]){
    if(!aiming&&front>r-1.58)continue;
    c.beginPath();
    if(aiming){c.moveTo(-r+.9,z);c.lineTo(r-.85,z)}
    c.moveTo(r-1.55,z-.62);c.lineTo(r-.85,z);c.lineTo(r-1.55,z+.62);
    c.strokeStyle="#491431ae";c.lineWidth=width*2.6;c.stroke();
    c.strokeStyle=aiming?"#fffaa0":"#ffdd8b";c.lineWidth=width*1.35;c.stroke();
  }
  c.restore();
}
export function drawStampedeAim(c,w,point,side) {
  stampedeLane(c,w,point,side);
}

function snail(c,odd) {
  art(c,"M-23 8Q0 7 6 0C11-5 22-4 21 4Q20 12 8 12H-21L-16 10Z","#38f4c9");
  art(c,"M9 3L8-11M15 3L19-9",null,4.2);
  art(c,"M9 3L8-11M15 3L19-9",null,1.6,mint);
  dot(c,-7,-1,12,odd?"#ff983c":"#ff4173");
  oval(c,-7,-1,12,12,ink,2.4);
  art(c,"M-15 3C-20-8-4-14 1-5C6 4-7 11-11 3C-14-3-6-6-5-1",null,2.65,odd?white:"#ffd679");
  art(c,"M-13-9Q-9-12-5-11",null,2.1,white);
  for(let i=0;i<2;i++){
    const x=i?19:8,y=i?-10:-13;
    dot(c,x,y,6,ink);dot(c,x,y,4.4,gold);dot(c,x+1.2,y+.9,2.4,ink);
    dot(c,x+1.8,y-.4,.91,white);
  }
  art(c,"M11 4Q13 7 17 4",null,1.65);
}
function stampede(c,w,z,f,t,team) {
  const {radius,halfWidth:h}=MAGIC.stampede;
  const front=radius*(2*f-1),sign=direction(z.side),p=w.ppu;
  const back=Math.max(-.7,-radius-front),lead=Math.min(.7,radius-front);
  stampedeLane(c,w,z,z.side,front);
  const [x,y]=w.screen(z.x+sign*front,z.z,.12);
  c.save();c.translate(x,y);c.scale(p,p*w.sine);
  if(w.portrait)c.rotate(-Math.PI/2);
  c.scale(sign,1);c.lineCap="round";
  c.fillStyle="#ffb63244";c.fillRect(back,-h,lead-back,2*h);
  const edge=clamp(2.2/p,.09,.22);
  c.beginPath();c.moveTo(back,-h);c.lineTo(lead,-h);c.lineTo(lead,h);c.lineTo(back,h);
  paint(c,ink+"ce",edge*2.1);paint(c,gold,edge);
  for(const a of [-h,h])diamond(c,lead,a,.35,team);
  for(let i=0;i<5;i++){
    const row=(i-2)*h*.4;
    for(let j=0;j<3;j++){
      const q=(t*2+i*.317+j*.382)%1;
      const dx=-.86-2.3*q,dy=row+(j-1)*.41-.2*sin(q*Math.PI);
      if(front+dx< -radius)continue;
      dot(c,dx,dy,.098+.26*q,j===1?"#ffd18373":"#ffedc45e");
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-.66*(1-q),dy);
      paint(c,j===1?"#fe8270":"#fff395",.088);
    }
  }
  c.restore();
  // Draw the runners in screen space so shells don't flatten with the ground.
  for(let i=0;i<5;i++) {
    const [u,v]=w.screen(z.x+sign*(front-.17+.09*cos(i*3)),z.z+(i-2)*h*.4,.18);
    const size=p*(w.portrait?.93:.86);
    c.save();c.translate(u,v);
    if(w.portrait)c.rotate(-sign*Math.PI/2);else c.scale(sign,1);
    c.translate(0,size*.1*sin(i*2+t*14));c.scale(size/24,size/24);
    snail(c,i%2);c.restore();
  }
}

// Except for the stampede, local units below are fractions of the spell's
// radius. Only paths drawn on the ground are foreshortened by the camera.
function field(c,{s,f,edge,team,base,light},name) {
  c.save();c.scale(1,s);
  const wash=c.createRadialGradient(0,0,0,0,0,1);
  wash.addColorStop(0,name==="eclipse"?"#16063c60":base+"0e");
  wash.addColorStop(.66,base+"28");wash.addColorStop(1,base+"70");
  dot(c,0,0,1,wash);
  ring(c,1,0,tau,ink+"bc",edge*2.25);
  ring(c,1,0,tau,base,edge);
  ring(c,1,-tau/4,(.75-f)*tau,light,edge*1.22);
  for(const a of [0,Math.PI]){
    ring(c,1,a-.112,a+.112,ink,edge*2.8);
    ring(c,1,a-.091,a+.091,team,edge*1.66);
  }
  c.restore();
}
function lantern(c,{t,s,k}){
  c.save();c.scale(1,s);
  const a=t*.86-.72;
  c.rotate(a);
  const beam=c.createLinearGradient(0,0,1,0);
  beam.addColorStop(0,"#fff99500");beam.addColorStop(1,"#fff16d6c");
  c.beginPath();c.moveTo(0,0);c.arc(0,0,1,-.48,.04);paint(c,beam);
  ring(c,.984,-.46,.04,white,.025);
  for(let i=0;i<13;i++) {
    const r=.23+(i*.257+t*.23)% .74;
    spark(c,r,r*(.025-(i*.187)% .46),.029,white);
  }
  c.restore();
  const y=-s-.02+.022*sin(t*2);
  halo(c,0,y,.43,"#ffcc41");
  sprite(c,0,y,.21*k,.06*sin(t*2));
  art(c,"M-6-13V-17A6 6 0 0 1 6-17V-13",null,2.35);
  art(c,"M-16-9H16L12 14L0 20L-12 14Z",mint);
  art(c,"M-17-8L-8-15L6-16L17-9Z",pink);
  art(c,"M-19 1Q0-17 19 1Q0 18-19 1Z",white,2);
  const pupil=2*cos(a);
  dot(c,pupil,1,7.1,ink);dot(c,pupil,1,5.8,gold);oval(c,pupil,1,2,4.6,ink);
  spark(c,pupil+2,-2,3.5,"#fff");
  diamond(c,0,17,5,gold);c.restore();
  for(let i=0;i<8;i++){
    const a=tau*i/8,d=.915;
    spark(c,d*cos(a),s*d*sin(a),i%2?.041:.062,gold);
  }
}

function roots(c,{s,t}) {
  // A living thorn hedge closes in, with curled shoots along its inside edge.
  const growth=1-(1-clamp(t*2.8,0,1))**3;
  c.save();c.scale(1,s);
  for(let i=0;i<10;i++){
    c.rotate(tau/10);
    c.save();c.translate(0,-.92);
    art(c,"M-.325 .042Q-.18-.089 0 0T.325 .042",null,.082,ink);
    art(c,"M-.325 .042Q-.18-.089 0 0T.325 .042",null,.048,i%2?"#62e654":"#adf451");
    c.rotate(.09*sin(t*3+i*5));c.scale(i%2?-1:1,.17+.53*growth);
    art(c,"M-.07 .02C-.026 .18 .16 .103 .131 .303Q.09 .473-.034 .372Q-.093 .276 .028 .271C-.05 .335 .058 .383 .06 .29Q.07 .212-.012 .181L-.14 .204L-.073 .134Z","#75ef59",.026);
    art(c,"M-.04 .066Q.043 .118 .114 .096L.059 .17",pink,.019);
    art(c,"M-.075 .048Q-.24 .07-.2-.089Q-.072-.076-.075 .048","#22e7ac",.023);
    if(i%2===0){
      dot(c,-.073,.03,.076,ink);dot(c,-.073,.03,.059,pink);dot(c,-.073,.03,.029,gold);
    }
    c.restore();
  }
  c.restore();
}

function cloud(c,x,y,h,acid) {
  sprite(c,x,y,h);
  art(c,"M-16 7C-29 6-24-11-13-7C-12-19 4-18 7-9C15-14 21-7 19-2C28-1 24 10 13 9Z",acid?"#9140c1":"#7451c6");
  art(c,"M-21-2Q-19-9-11-5Q-9-17 0-13Q5-11 6-6Q16-12 17-3Q10-7 6 0Q-5-7-12 0Q-17-4-21-2",acid?"#fe9ee2":"#bfacff",0);
  if(acid){
    art(c,"M-22 3Q-16 7-9 4T6 5Q13 7 22 4Q21 10 13 9Q9 9 10 14C10 19 4 18 5 13Q7 8 0 9C-6 9-2 22-9 20Q-13 19-11 13Q-10 8-14 9Q-21 10-22 3Z","#c7ff40",1.75);
    art(c,"M-9 2Q-7-2-4 1M3 1Q5-2 7 1",null,2);
  }else art(c,"M2-6L-9 9H-2L-7 23L11 4H3L9-6Z",gold,1.85);
  c.restore();
}
function rain(c,{t,s,k}) {
  // Drop landing points are distributed by area, including the near edge.
  for(let i=0;i<33;i++){
    const a=i*2.4,d=.96*Math.sqrt((i+.5)/33);
    const x=d*cos(a),y=s*d*sin(a),p=(i*.37+t*1.26)%1;
    const h=clamp(1-p/.78,0,1)*(.91+y*.75);
    if(p<.78){
      const u=x+h*.21,v=y-h;
      c.beginPath();c.moveTo(u+.022,v-.11);c.lineTo(u,v);
      paint(c,"#35174380",.037);paint(c,i%3?"#d3ff4f":"#7affa8",.019);
      dot(c,u,v,.0195,"#eeffad");
    }else{
      const q=(p-.78)/.22,r=.018+.077*q;
      oval(c,x,y,r,r*.34,"#c6ff58",.017*(1-q)+.005);
      dot(c,x+r,y-r*.63,.013,mint);
    }
  }
  for(let i=-1;i<=1;i++)cloud(c,.55*i+.026*sin(2*t+i),-s*(i?.81:1.11)+.026*cos(2.6*t+3*i),k*(i?.249:.34),true);
}
function moth(c,x,y,size,a,t,i) {
  sprite(c,x,y,size,.55*sin(a));
  const flap=.77+.24*sin(t*15+i*2);
  for(const side of [-1,1]){
    c.save();c.scale(side*flap,1);
    art(c,"M0-1C-3-9-15-16-23-12Q-24-1-13 2C-22 9-14 18-15 19Q-4 14 0 2Z","#9756ff");
    art(c,"M-2-1Q-18 4-22-12Q-11-12-2-1",i%3?"#4de9ff":pink,1.4);
    dot(c,-13,-7,3.3,gold);dot(c,-13,-7,1.9,ink);
    art(c,"M-1-5Q-2-12-9-13",null,1.7);
    c.restore();
  }
  oval(c,0,1,3.4,9,ink);diamond(c,0,1,7,"#ffe177");c.restore();
}
function swarm(c,{s,t,k}){
  for(let i=0;i<8;i++){
    const a=i*tau/8+t*.83+.14*sin(i+t),d=.81+.13*sin(i*4+t*2.33);
    const x=d*cos(a),y=s*d*sin(a)-.08+.042*sin(t*3+i);
    const size=(i%3===0?.16:.112)*k;
    for(let j=1;j<=3;j++){
      const q=a-.076*j;
      spark(c,d*cos(q),s*d*sin(q)-.08,size*(.26-.042*j),j%2?gold:"#ffa0f7");
    }
    moth(c,x,y,size,a,t,i);
  }
}
function snare(c,x,y,size,t,i){
  sprite(c,x,y,size);
  // Curl around the squad's feet, below its badge and weapon.
  oval(c,0,1,21,4.7,"#2a133fa0");
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    c.rotate(.07*cos(3*t+i+side));
    art(c,"M-1 5C9 7 26 2 19-10Q13-18 11-9Q17-14 17-7Q16-1-1 1","#8bfa45",1.8);
    art(c,"M18-6Q20-15 28-14Q27-5 18-6Z",mint,1.7);
    art(c,"M9 4L7-4L14 2",gold,1.3);
    c.restore();
  }
  c.restore();
}
function affectedSquads(c,w,b,z,t) {
  const friendly=z.name==="tidepool";
  for(const u of b.units){
    if(u.hp<=0 || b.allied(z.side,u.side)!==friendly || !inPowerArea(z.name,z,u) ||
        (z.name==="roots" && ROSTER[u.type].flying) || !b.visible(b.player,u))continue;
    const floor=floorAt(u.x,u.z,b.map),p=w.ppu;
    const roots=z.name==="roots",height=roots?Math.max(-.13,floor):bodyHeight(u.type,floor);
    const [x,y]=w.screen(u.x,u.z,height);
    const a=u.id*2.4+t*3;
    if(roots){
      snare(c,x,y+p*.36,clamp(1.18*p,8,44)*Math.min(1,.32+3*t),t,u.id);
    }else if(friendly){
      const q=(u.id*.27+t*.7)%1;
      sprite(c,x+p*.8,y-p*q*.98,clamp(p,12,34)*(.67+.21*sin(Math.PI*q)));
      art(c,"M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z",mint,2.8);c.restore();
    }else{
      const size=clamp(.54*p,6.25,20);
      const u0=x+p*1.09*cos(a),v0=y+p*(.51*sin(a)-.39);
      spark(c,u0+.42*p*sin(a),v0-.22*p*cos(a),size*.48,gold);
      moth(c,u0,v0,size,a,t,u.id);
    }
  }
}

// Dark water and foam run in the same spiral, with the head of each
// white current travelling toward the eye. The tidal pull affects ground troops.
function undertow(c,{s,t}) {
  c.save();c.scale(1,s);
  const sink=c.createRadialGradient(0,0,.04,0,0,1);
  sink.addColorStop(0,"#180f5ac4");sink.addColorStop(.38,"#0c6cbb70");sink.addColorStop(1,"#3989ea19");
  dot(c,0,0,1,sink);
  c.rotate(-t*.75);
  for(let arm=0;arm<3;arm++){
    c.rotate(tau/3);
    art(c,"M.94 0C.93 .77-.19 1.12-.58 .38C-.89-.18-.16-.53 .093-.237C-.27-.428-.634-.058-.482 .193Q-.235 .603 .29 .49Q.76 .4 .94 0Z","#178def82",.019,"#312383ae");
    art(c,"M.944 .045C.877 .829-.388 1.029-.57 .228C-.633-.102-.38-.383-.091-.319",null,.046,"#50fff19e");
    art(c,"M.917 .11Q.766 .638 .167 .734M-.326 .659Q-.553 .478-.582 .193",null,.019,"#d6fff6");
    for(let j=0;j<6;j++){
      const q=(t*.59+j*.162)%1,a=4.65*q,r=.96-.81*q;
      const x=cos(a)*r,y=sin(a)*r;
      dot(c,x,y,.013+.016*(j%2),j%2?white:mint);
      if(j%3===0){
        c.save();c.translate(x,y);c.rotate(a+.26);
        art(c,"M-.047-.026L0 .081L.052-.032L0 0Z",white,.011,"#2338a8");c.restore();
      }
    }
  }
  oval(c,0,0,.155,.135,"#27186295");
  ring(c,.138,.5,4.52,mint,.031);ring(c,.088,3,5.83,white,.017);c.restore();
}
function pearl(c,x,y,r){
  dot(c,x,y,r,ink);dot(c,x,y,r*.88,"#99b0fe");dot(c,x-r*.04,y-r*.13,r*.77,"#cdfff7");
  dot(c,x-r*.26,y-r*.46,r*.28,"white");dot(c,x+r*.34,y+r*.53,r*.13,pink);
}
function tidepool(c,{s,t,k}){
  // The shell sits on the far bank. Jets rise in screen space and land
  // in projected water, leaving both the centre and health plates free.
  c.save();c.scale(1,s);
  for(let i=0;i<3;i++){
    const a=i*2.09+t*.32;
    ring(c,.9,a,a+1.42,"#9efeff7d",.049);
    ring(c,.934,a+.21,a+1.04,white,.013);
  }
  c.restore();
  const top=-s-.05;
  for(const side of [-1,1])for(let n=0;n<2;n++){
    const x=side*(n?.79:.51),y=n?-.06:.34;
    const cx=side*(n?.72:.53),cy=top-(n?.49:.23)+.033*sin(t*3+n);
    c.beginPath();c.moveTo(0,top);c.quadraticCurveTo(cx,cy,x,y);
    paint(c,"#195aa380",.082);paint(c,"#5dfbeeb9",.053);paint(c,"#e4fffdcb",.015);
    for(let i=0;i<4;i++){
      const p=(t*.84+i*.25+n*.41)%1,q=1-p;
      const dx=2*q*p*cx+p*p*x,dy=q*q*top+2*q*p*cy+p*p*y;
      dot(c,dx,dy,.023,white);
    }
    oval(c,x,y,.12,.036,"#75faff",.025);
    oval(c,x,y,.067,.018,white,.013);
    pearl(c,x+side*.056,y-.079-.048*sin(t*6+n),.042);
  }
  sprite(c,0,top,.258*k);
  art(c,"M0 16Q-19 14-23-3Q-23-12-17-10Q-15-19-8-16Q0-23 8-16Q17-19 17-10Q23-12 23-3Q18 14 0 16",pink);
  art(c,"M-18-9L0 13L-8-16M18-9L0 13L8-16",null,1.8,"#ffbc9e");
  art(c,"M-21 9Q0 16 21 9Q14 19 0 19Q-14 19-21 9",mint);
  pearl(c,0,0,13.5);
  art(c,"M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z","#32f3a9",1.6);
  c.restore();
  for(let i=0;i<5;i++){
    const q=(i*.39+t*.55)%1,x=(i-2)*.28,y=.71*s-.29*q-.04*(i-2)**2;
    sprite(c,x,y,k*(.076+.072*sin(q*Math.PI)));
    art(c,"M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z",mint,2.5);
    c.restore();
  }
}
function tempest(c,{s,t,k}) {
  // A storm surge rolls along the rim. It slows troops without dragging
  // them to the middle as Undertow does.
  c.save();c.scale(1,s);c.rotate(t*.68);
  for(let i=0;i<7;i++){
    c.rotate(tau/7);
    art(c,"M-.411 .876Q-.066 1.044 .418 .874Q.224 .824 .081 .677Q-.02 .525-.234 .65Q-.042 .664-.124 .78Q-.192 .856-.411 .876","#2162e394",.023,"#29227b");
    art(c,"M-.416 .88Q-.182 .865-.136 .796C-.019 .659-.27 .656-.26 .65Q-.018 .49 .115 .674Q.03 .641-.027 .705Q-.006 .834-.236 .894","#50eae9",.012,"#95fff9");
    art(c,"M-.244 .649Q-.107 .599-.058 .672Q-.002 .806-.182 .847",null,.016,white);
    dot(c,-.152,.571,.025,white);dot(c,-.234,.59,.014,mint);
  }
  c.restore();
  for(let i=-1;i<=1;i++) {
    const x=i*.52,y=(i?-.83:-1.12)*s+.021*sin(t*2+i);
    const q=(t*.73+.45*i+1)%1;
    c.save();c.translate(x,y);if(i<0)c.scale(-1,1);
    c.globalAlpha*=.28+.62*Math.max(0,1-3*q);
    c.beginPath();c.moveTo(0,.1);c.lineTo(-.119,.39);c.lineTo(.014,.35);c.lineTo(-.14,.62);c.lineTo(-.055,.59);c.lineTo(-.2,.875);
    paint(c,"#5044ef",.058);paint(c,"#8efcff",.031);paint(c,white,.013);c.restore();
    cloud(c,x,y,(i?.205:.277)*k,false);
  }
}

function flame(c,x,y,h,angle=0){
  sprite(c,x,y,h,angle);
  art(c,"M-10 16Q-22 6-14-6L-9 2Q-10-12 1-21Q-1-10 8-6L11-12Q24 5 12 15Q2 22-10 16Z","#ff5a3a",2);
  art(c,"M-9 12Q-7 1 0-7L4 6L8 0Q13 16 0 17Q-6 17-9 12",gold,0);
  c.restore();
}
function sunDragon(c,t) {
  // Bloom's forked antlers and layered, streaming frill follow the turn.
  for(let i=-2;i<=2;i++){
    c.save();c.rotate(i*.36+.13*sin(7*t+i));c.scale(1+.09*sin(5*t+i),1);
    art(c,"M-3-4Q-16-11-25-4Q-32 1-39-2Q-30 9-17 5Q-9 2-3 5Z",i%2?pink:"#ff942d",1.65);
    art(c,"M-11-1Q-22-5-29 2Q-18-1-11 2Z",gold,0);
    c.restore();
  }
  art(c,"M5-8Q7-15-4-21L-3-27Q-6-26-8-22Q-14-22-14-27Q-20-19-8-17Q-1-16 0-8Z",pink,1.65);
  art(c,"M-5-5Q-6-16-18-16Q-30-17-29-28Q-24-20-17-22L-21-28Q-16-29-12-21Q-4-21 0-10Z","#ff5381",1.75);
  art(c,"M-25-22Q-21-18-15-19M-10-19L-6-17",null,1.5,white);
  art(c,"M-15 4Q-18-8-7-13Q3-17 10-8L21-8Q28-9 26-1L22 2L9 0L3 5Q0 15-12 14Q-7 7-15 4Z","#3de9ae",2.1);
  art(c,"M-9 13Q-4 5 4 4L2 10Z",white,0);
  art(c,"M-3 3L8-1L23 0Q15 6 19 12Q4 14-3 3Z",ink,1.25);
  c.save();c.translate(0,3);c.rotate(.135+.116*sin(t*6));
  art(c,"M-1 0L11 6Q19 8 23 7Q22 13 11 12L-1 5Z",mint,1.85);
  art(c,"M4 3Q15 9 21 8Q12 3 4 3Z",pink,0);
  art(c,"M13 6L16 2L17 7Z",white,1.2);c.restore();
  // The plume starts in the open jaw. Two tongues flex independently.
  c.save();c.translate(14,5);c.rotate(.28+.095*cos(t*5));
  c.scale(.89+.195*sin(t*6.2),.86+.17*cos(9*t));
  art(c,"M-3 0Q4-8 16-6Q26-4 31-12L30-6Q44-8 49 1Q41-2 34 4L40 6Q26 16 14 8Q8 4-3 3Z","#ff4c55",1.65);
  art(c,"M-2 1Q8-5 17-3Q29 1 38-5L35 0L42 0Q30 9 20 5L23 10Q10 4-2 2Z","#ffae30",0);
  art(c,"M-1 0C13-3 18 4 30 1Q24 7 10 4L-1 3Z",gold,0);
  art(c,"M-1 1Q5-1 16 3L-1 2Z",white,0);c.restore();
  art(c,"M8 0L12 5L14 0M17 1L20 5L22 1",white,1.24);
  art(c,"M-6-8Q-3 4 8-4L10-9Z",white,1.76);
  dot(c,4,-6,3.27,"#ff498a");dot(c,4.6,-5.78,1.99,ink);dot(c,3.6,-6.7,.86,"white");
  art(c,"M-12-14Q-2-10 9-10Q0-5-6-8Z",gold,1.44);
  oval(c,21,-4,1.65,1.14,ink);
  art(c,"M-14 5Q-10 5-7 3M-18-3L-12 0",null,1.6,"#108a81");
}
function solar(c,{s,t,k}){
  const head=t*1.07-2.11;
  for(let i=0;i<12;i++){
    const a=i*2.4,d=i%3?.88:.63,q=(t*.73+i*.537)%1;
    flame(c,d*cos(a),s*d*sin(a)-.085*q,k*(.056+.061*sin(q*Math.PI)),.22*cos(a+t*5));
  }
  // Each overlapping plate follows the head. Rotate continuously through
  // the lower half instead of flipping the head at either side of the field.
  for(let i=20;i>=0;i--){
    const a=head-i*.095,d=.92+.046*sin(t*3-i*.48);
    const x=cos(a)*d,y=sin(a)*s*d;
    const size=(1-i/24)*k;
    c.save();c.translate(x,y);c.rotate(Math.atan2(s*cos(a),-sin(a)));
    if(i){
      c.scale(size,size);
      art(c,"M.017-.068Q-.04-.154-.138-.165L-.083-.06Z",i%2?pink:gold,.015);
      oval(c,0,0,.117,.084,ink);oval(c,0,0,.104,.072,i%2?mint:"#27d9aa");
      art(c,"M-.085 .03Q0 .045 .089 .023Q0 .117-.085 .03Z",white,0);
      dot(c,-.014,-.039,.017,gold);
    }else{
      c.rotate(.26+.094*sin(t*2.8));c.scale(.204*size/24,.204*size/24);
      sunDragon(c,t);
    }
    c.restore();
  }
}
function eclipse(c,{s,t,k}){
  const y=-s*.97+.018*sin(t*1.5);
  c.save();c.scale(1,s);
  for(let i=0;i<3;i++){
    c.rotate(tau/3);
    const a=t*.34+i*.4;
    ring(c,.855,a,a+1.38,"#4a157080",.177);
    ring(c,.801,a+.47,a+1.52,"#ed92ffb6",.017);
  }
  c.restore();
  for(let i=0;i<20;i++){
    const a=i*2.4,d=.57+.34*((i*.388)%1);
    spark(c,cos(a)*d,s*sin(a)*d,.017+.027*(1+sin(i*3+t*2))*.5,i%4?"#ffd7ff":mint);
  }
  halo(c,0,y,.54,"#f875cb");
  sprite(c,0,y,.287*k);
  c.save();c.rotate(t*.21);
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    art(c,"M-6-13Q-5-23 2-26L1-21L7-22L6-14Z",i%2?"#ff8747":"#ffb626",1.7);
  }
  c.restore();
  dot(c,0,0,19.4,ink);dot(c,0,0,17.8,gold);dot(c,1,-1,15.75,"#301052");
  art(c,"M-12 1Q0 11 12-1M-8 4L-10 7M0 6V9M8 4L10 6",null,2.1,"#ff88d3");
  spark(c,0,-6,5.2,mint);spark(c,8,-8,2,white);c.restore();
}
function cinders(c,{s,t,k}){
  // Wind carries stinging sand across the entire field, with a
  // sunset and two dune crests set into the far edge.
  c.save();c.translate(.33,-s*.89);
  halo(c,0,0,.36,"#ff7b46");dot(c,0,0,.177*k,ink);dot(c,0,0,.16*k,gold);
  art(c,"M-.63 .078Q-.38-.17-.186 .008Q-.029 .163 .26 .035Q.146 .248-.15 .184Q-.44 .13-.63 .078Z","#fc8654",.018);
  art(c,"M-.383 .184Q-.12-.02 .052 .049L.256 .055Q.098 .104 .032 .198Z","#ffc14d",.018);
  c.restore();
  for(let i=0;i<7;i++){
    const z=(i-3)*.252,dx=Math.sqrt(.895-z*z),p=(t*.5+i*.39)%1;
    c.save();c.translate(0,s*z);c.scale(dx,1);
    const a=.06*sin(i*2+t*2.5);
    c.beginPath();c.moveTo(-.976,0);c.bezierCurveTo(-.46,-.35+a,.21,.233+a,.976,-.035);
    paint(c,i%2?"#fb945b8a":"#f4c25867",.066);
    paint(c,"#ffc875b0",.017);
    for(let j=0;j<4;j++){
      const q=(p+j*.228)%1,x=(2*q-1)*.9,y=.076*sin(x*3+a)-.003;
      c.beginPath();c.moveTo(x-.08,y);c.quadraticCurveTo(x-.018,y-.035,x+.063,y-.01);
      paint(c,white,.014);dot(c,x+.092,y-.009,.022,j%2?"#ff6836":gold);
    }
    c.restore();
  }
}
function anvil(c,{s,t,f,k,motion}) {
  // Keep the countdown visible when the decorative hammer is motionless.
  const drop=motion?clamp((f-.59)/.407,0,1)**3:0;
  const y=-(.98*s+.18)*(1-drop);
  c.save();c.scale(1,s);
  ring(c,Math.max(.03,1-f),0,tau,"#fff79cc0",.032);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    c.save();c.translate(0,-.825+.055*sin(t*7));
    art(c,"M-.089-.09L0-.037L.089-.09L0 .068Z",gold,.018);c.restore();
  }
  c.restore();
  oval(c,0,0,.27+.15*drop,.082+.067*drop,"#260e4d6b");
  halo(c,0,y,.55,"#43ffde");
  for(let i=-2;i<=2;i++){
    const x=.135*i,q=(t*1.6+i*.242+1)%1;
    c.beginPath();c.moveTo(x,y-.1);c.lineTo(x,y-.22-q*.19);
    paint(c,i%2?"#7dfff5bb":"#fff685ad",.018);spark(c,x,y-.22-q*.19,.045);
  }
  sprite(c,0,y,k*(.355+.12*drop),.48+drop*1.09);
  art(c,"M-4-4H4V27Q0 34-4 27Z","#ffbd48");
  art(c,"M-4 14L4 10M-4 21L4 17M-4 28L4 24",null,1.7);
  art(c,"M-23-7L-19-11H19L23-7V6L19 10H-19L-23 6Z","#813668");
  art(c,"M-22-6L-18-10H18L22-6Z","#e78aa0",0);
  art(c,"M-18-11H-12V11H-18ZM12-11H18V11H12Z","#ffcb55",1.8);
  art(c,"M-9 0L0-11L9 0L0 11Z","#33f4d3",1.8);spark(c,0,0,6,white);c.restore();
}
function volcano(c,{s,t,age,k,motion}){
  // Sandstorm strikes at 1, 4.5, and 8 seconds. Bursts run from the
  // foot of the twister to the outer limit, then decay without looping.
  const beat=age<1?-1:age<4.5?age-1:age<8?age-4.5:age-8;
  if(motion && beat>=0 && beat<1){
    const r=1-(1-beat)**2;
    oval(c,0,0,r,r*s,"#fffd9aad",.056*(1-beat));
  }
  for(let i=0;i<6;i++){
    const a=t*1.42+i*2.4,r=.96-i*.043;
    c.save();c.scale(1,s);
    ring(c,r,a,a+1.22,"#e37a3f76",.11);
    ring(c,r+.033,a+.16,a+1.27,"#ffca5e",.021);
    for(let j=0;j<4;j++)diamond(c,r*cos(a+j*.16),r*sin(a+j*.16),.033,j%2?white:gold);
    c.restore();
  }
  // A tapered funnel made of stacked wind ribbons and swept-up sand.
  c.save();c.translate(.088*sin(t*2),-s*.22);c.scale(k,k);
  for(let i=0;i<6;i++){
    const x=.08*sin(i*.66+t*2.31),r=.074+i*.067,y=-i*.116;
    c.save();c.translate(x,y);c.rotate(-.16);
    c.scale(r,.103);
    art(c,"M-1 0Q.1 .78 1 0Q.93 .98-.52 1.57Q-.942 1.33-1 0Z",i%2?"#ea6e46":"#ff994a",0);
    art(c,"M-1 0Q-.128 .818 1 0Q.731 .78-.33 1.159Q-1 .98-1 0Z","#ffdf72",0);
    c.restore();
    const a=t*4+i*2.4;
    dot(c,x+cos(a)*r,y+sin(a)*.06,.024,white);
    if(i===5){
      c.save();c.translate(x,y);c.rotate(-.16);
      oval(c,0,0,r,.105,"#78305a");oval(c,0,0,r,.105,"#ffdf6b",.043);
      oval(c,.03,.01,r*.536,.044,"#ffb555",.02);c.restore();
    }
  }
  c.restore();
}

// Only annotate a structure whose position and current state are visible.
// A cast in unexplored shroud never confirms what is standing inside it.
function showDefenses(c,w,b,z) {
  const silenced=z.name==="eclipse" || z.name==="tempest";
  const affected=obj=>!b.allied(z.side,obj.side) && inPowerArea(z.name,z,obj);
  function badge(x,y,altitude){
    const [u,v]=w.screen(x,y,altitude);
    const size=clamp(w.ppu*.84,9.5,26);
    sprite(c,u+size*1.35,v,size);
    dot(c,0,0,22,ink);dot(c,0,0,19,silenced?"#8151d9":"#ff753b");
    art(c,"M-12-11H-7V-6H-3V-11H3V-6H7V-11H12V-1L9 2V11H-9V2L-12-1Z",white,1.8);
    if(silenced) {
      art(c,"M-13 13L13-13",null,8);
      art(c,"M-13 13L13-13",null,4.6,"#ff5094");
    } else {
      art(c,"M-3-9L-7 1H0L-3 12L9-2H2L6-9Z",gold,1.7);
    }
    c.restore();
  }
  for(const k of b.keeps){
    if(k.hp>0 && affected(k) && b.keepVisible(b.player,k))badge(k.x,k.z,4.1);
  }
  if(silenced)for(const site of b.towers){
    if(site.built && affected(site) && b.siteInSight(b.player,site))badge(...siteAnchor(site,w.portrait),3.05);
  }
}
const spells={scout:lantern,roots,rain,swarm,undertow,tidepool,tempest,solar,eclipse,cinders,anvil,volcano};
export function drawPowers(c,w,b) {
  const motion=!w.reduceMotion.matches;
  for(const z of b.zones){
    const draw=spells[z.name];
    if((!draw && z.name!=="stampede") || !showZone(b,z))continue;
    const [x,y]=w.screen(z.x,z.z,.12),spec=MAGIC[z.name],r=w.ppu*spec.radius,s=w.sine;
    if(x+1.4*r<0 || x-1.4*r>w.width || y+1.35*r<0 || y-r*1.78>w.height)continue;
    const age=Math.max(0,b.time-z.start),f=clamp(age/spec.duration,0,1);
    const t=motion?age:.52,team=teamColors(b)[z.side]??white;
    c.save();c.lineCap="round";c.lineJoin="round";
    if(z.name==="stampede"){
      stampede(c,w,z,f,t,team);c.restore();continue;
    }
    if(z.name!=="anvil")c.globalAlpha*=clamp((1-f)*spec.duration*5,0,1);
    const [base,light]=palette[z.name];
    const fx={t,f,s,age,motion,team,base,light,edge:clamp(1.65/r,.011,.029),k:clamp(1.21-r*.00195,.78,1.2)};
    c.save();c.translate(x,y);c.scale(r,r);
    field(c,fx,z.name);draw(c,fx);c.restore();
    if(draw===swarm || draw===roots || draw===tidepool)affectedSquads(c,w,b,z,t);
    if(draw===solar || draw===volcano || draw===eclipse || draw===tempest)showDefenses(c,w,b,z);
    c.restore();
  }
  for(const shot of b.shots)if(shot.kind==="meteor"){
    const z={...shot,...shot.to,name:"meteor"};
    if(showZone(b,z))meteor(c,w,b,z,motion);
  }
}
