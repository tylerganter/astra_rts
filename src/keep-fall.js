import {ease} from "./fortify.js";
import {randomStream,TAU} from "./geometry.js";

export const KEEP_FALL=1.1;
const {sin,cos,PI}=Math;
const ink="#2c1351",white="#fffce8";
const palettes=[
  ["#154660","#259b76","#77fa79","#edff88"],
  ["#481355","#ad236f","#ff4f9d","#ffe5ff"],
  ["#183391","#148acc","#39eadc","#e5ffff"],
  ["#713245","#d7723a","#ffb43c","#fff893"]
];
// All distances are in projected map tiles. Cache only the hand-drawn
// silhouettes, never a screen-space position or a particular match.
const paths=new Map();
function paint(c,d,fill,edge,width=.085) {
  if(!paths.has(d)) paths.set(d,new Path2D(d));
  const p=paths.get(d);
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
  if(fill){c.fillStyle=fill;c.fill(p)}
}
function dot(c,x,y,r,color) {
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
}
function leaf(c,pink) {
  paint(c,"M0 0C-1.05-.39-.72-1.78 .12-2.23Q1.46-.58 0 0",pink?"#ff4d90":"#3eda7f",ink,.18);
  paint(c,"M0 0Q-.9-.75 .12-2.23Q-.16-1.05 0 0",pink?"#ffa8ba":"#caff7a");
  paint(c,"M0 0Q.55-.55 .26-1.38Q.37-.42 0 0",pink?"#ba236e":"#158477");
}
function shard(c,pale) {
  paint(c,"M0 .45L-.56-.54 .23-2.22 .54-.42Z",pale?"#9c8ddd":"#bf1e73",ink,.16);
  paint(c,"M0 .45L-.14-.46 .23-2.22 .54-.42Z",pale?"#ceebff":"#ff659f");
  paint(c,"M-.56-.54L.23-2.22 -.14-.46Z",white);
  paint(c,"M.23-2.22L.54-.42 -.14-.46Z",pale?"#fcf8ff":"#ffabc4");
}
function pearl(c) {
  dot(c,0,0,.74,ink);dot(c,0,0,.64,"#9562df");
  dot(c,-.04,-.1,.53,"#91fff4");dot(c,-.18,-.29,.26,white);
}
function sandstone(c,hot) {
  paint(c,"M-.71-.33L-.14-.82 .7-.45 .62 .38 -.2 .73 -.71 .42Z",hot?"#ce4c21":"#83394a",ink,.2);
  paint(c,"M-.71-.33L-.14-.82 .7-.45 -.07-.03Z",hot?"#fff58a":"#ffae56");
  paint(c,"M-.71-.33L-.07-.03 -.2 .73 -.71 .42Z",hot?"#ff9d37":"#c85c40");
  paint(c,"M.7-.45L-.07-.03 -.2 .73 .13 .07Z",hot?"#ffe358":"#fe803b");
}

// Thornsong bursts into a rosette. The leaves open first, followed by
// petals on a tighter spiral. Their stems come apart as the heart falls.
function bloom(c,t) {
  const split=ease((t-.39)/.4);
  for(let i=0;i<12;i++){
    const pink=i>=6,a=(i+(pink?.5:0))*TAU/6+.07*sin(i*7);
    const s=(pink?.87:1.25)*ease((t-(pink?.08:0))/.31)*(1-.4*split);
    c.save();c.rotate(a+t*(pink?-.63:.42));
    c.translate(0,-s*(pink?.24:.94)-split*(pink?2:3.4));
    c.rotate(split*sin(i)*1.5);c.scale(s,s);leaf(c,pink);c.restore();
  }
  dot(c,0,0,.72,ink);dot(c,0,0,.62,"#ffac38");
  for(let i=0;i<5;i++) dot(c,.33*sin(i*TAU/5),.33*cos(i*TAU/5),.17,"#fff89a");
  dot(c,0,0,.18,white);
}
function glass(c,t) {
  for(let i=0;i<11;i++){
    const a=i*TAU/11-.6,s=i%2?.78:1.18;
    c.save();c.rotate(a+.23*t);
    c.translate(0,-1.12-5.25*t*t);c.rotate((t-.36)*sin(i*4)*2.3);
    c.scale(s,s);shard(c,i%3);c.restore();
  }
  c.rotate(-.28+t*.68);
  paint(c,"M.87-1.9C-1.36-1.97-2.29 1.07-.3 2.02C-3.9 1.27-2.39-3.53.87-1.9Z","#ffdc94",ink,.16);
  paint(c,"M0-1.26L.36-.37 1.05 0 .33 .37 0 1.32 -.33 .37 -1.05 0 -.36-.37Z","#ff5cab",ink,.17);
  paint(c,"M0-1.26L0 0 -1.05 0 -.36-.37Z",white);
}
function surf(c,t) {
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    c.translate(1.67*t-.81,0);c.rotate((t-.45)*.74);
    c.scale(.92,1+.23*side*cos(7*t));
    paint(c,"M-.46 1.29Q.68.58 1.47-1.3C2.53-3.83 4.71-3.42 4.96-1.83C3.21-2.77 3.41.82 5.7 1.23Q2.48 2.5-.46 1.29","#177dc7",ink,.19);
    paint(c,"M-.46 1.29Q.68.58 1.47-1.3C2.53-3.83 4.71-3.42 4.96-1.83Q2.94-2.56 3.22-.28Q2.46-1.43 2.3.16Q2.18-.47 1.86.31Q.97 1.54-.46 1.29","#2ce6d5");
    paint(c,"M.53.59Q1.2-.71 1.66-2.11Q1.99-2.87 2.35-2.53C2.92-3.98 5.9-3.03 4.95-1.53Q4.72-1.21 4.49-1.55Q4.19-2.13 3.83-1.73Q3.35-1.41 3.38-2.13Q2.92-2.12 2.68-1.72Q2.59-2.07 2.16-1.49Q1.48-.04.53.59Z","#ecfffe");
    paint(c,"M.24 1.35Q1.99 1.3 2.58.29Q2.77.73 3.36.64Q2.51-.5 2.05.21Q2.53-1.9 3.77.17Q4.29 1.09 5.7 1.23Q3.31 2.33 .24 1.35","#214aaa");
    paint(c,"M1 1.42Q2.69 1.12 2.66.61Q3.41 1.52 4.92 1.36Q3.72 1.94 1 1.42","#60ffed");
    paint(c,"M2 .83Q2.67-1 3.41.2Q2.76-.4 2 .83","#b8fff2");
    c.restore();
  }
  c.translate(0,1);
  c.scale(.94,1.4*sin(t*PI));
  paint(c,"M-2.7.72Q-.38.27-.4-2.84Q.17-3.4.26-2.49Q.43-1.51.91-2.31Q.47-.22 2.67.58Q.13 1.66-2.7.72","#5afbe2","#2063b8",.16);
  paint(c,"M-1.51.59Q.05-.03-.23-1.96Q.19-.28.49-1.51Q.45-.11 1.71.48Q.24.17-1.51.59",white);
  c.translate(0,-3.07);c.scale(1.46,1.11);pearl(c);
}
// As the two sandstone pillars shear away, a setting sun drops behind
// a rolling bank of sand, echoing the disc above Sunstone Mesa's gate.
function sunset(c,t) {
  const split=ease((t-.26)/.39);
  c.save();
  c.beginPath();c.rect(-9,-8,18,9.13);c.clip();
  c.translate(0,-1.09+2.18*split);
  c.rotate(t*.62);
  for(let i=0;i<14;i++) {
    c.rotate(TAU/14);
    c.save();c.translate(0,-2.01-.65*split);
    c.scale(1,(i%2?.83:1.22)*(1-.36*split));
    paint(c,"M-.39.38L0-1.39L.39.38Z",i%2?"#ffaf4f":"#fff488",ink,.16);
    c.restore();
  }
  dot(c,0,0,2.14,ink);dot(c,0,0,2.04,"#ffa02d");
  dot(c,0,0,1.71,"#ffed62");dot(c,0,0,1.36,white);
  c.restore();
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(2.23+1.23*split,1.15+.33*side);
    c.rotate(.21+split*.9);
    paint(c,"M-.66 0L-.51-3.29L0-4.1L.54-3.29L.72 0Z","#cd6138",ink,.18);
    paint(c,"M0-4.1L-.51-3.29L-.66 0L0 0Z","#ffc357");
    paint(c,"M-.55-3.29L0-4.1L.56-3.29Z","#fff399");
    paint(c,"M0-1.7L-.36-2.29L0-2.88L.36-2.29Z","#52ffe9",ink,.13);
    c.restore();
  }
  c.scale(.9+.4*split,1);
  paint(c,"M-4.5 1.43Q-2.14 1.28-.85.38Q.64-.87 3.07-.48Q2.79.04 4.66.98Q.31 2.84-4.5 1.43","#ee8447",ink,.18);
  paint(c,"M-4.5 1.43Q-2.14 1.28-.85.38Q.64-.87 3.07-.48Q1.41-.3.28.58Q-.6 1.54-4.5 1.43","#fff18a");
  paint(c,"M-3.87 1.64Q-4.14 1.09-4.76.35Q-2.13-.04-.49.89Q.37 1.37 3.71 1.56Q1.1 2.92-3.87 1.64","#ef9241",ink,.17);
  paint(c,"M-4.76.35Q-2.13-.04-.49.89Q.37 1.37 3.71 1.56Q-.89 2.18-2.36 1.02Q-3.13.5-4.76.35","#ffdd75");
}
const bursts=[bloom,glass,surf,sunset],pieces=[leaf,shard,pearl,sandstone];

function scatter(c,w,id,f,light) {
  const rand=randomStream(531+id);
  for(let i=0;i<44;i++){
    const start=.05+rand()*.38,life=.52+rand()*.29;
    const a=i*2.4,r=3.65+rand()*4.9,h=2.2+rand()*4.85,size=.22+rand()*.38;
    const u=(f-start)/life;
    if(u<=0 || u>=1) continue;
    const fall=4*u*(1-u),angle=a+(i%2?1:-1)*u*(id===0?2:4);
    const range=(.25+.75*u)*r;
    // The landing and the apex project differently as the camera rotates.
    const x=sin(a)*range+(id===0?sin(8*u+a)*fall:0);
    const y=cos(a)*range*w.sine*.65-((1-u)*3.3+h*fall)*w.cosine;
    c.save();c.translate(x,y);
    c.globalAlpha*=ease(u/.12)*ease((1-u)/.27);
    if(i%3){
      c.rotate(angle);c.scale(size,size);
      pieces[id](c,i%2);
    }else{
      const s=size*(.54+.46*sin(u*PI));
      c.scale(s,s);paint(c,"M0-1Q.09-.09 .75 0Q.09.09 0 1Q-.09.09-.75 0Q-.09-.09 0-1",light);
    }
    c.restore();
  }
}

export function drawKeepFall(c,w,b,e,f) {
  if(f<0 || f>=1) return;
  const [x,y]=w.screen(e.x,e.z),s=w.ppu;
  if(x<-10*s || x>w.width+10*s || y<-6*s || y>w.height+12*s) return;
  const id=b.factions[e.side],[dark,mid,hot,light]=palettes[id];
  const still=w.reduceMotion.matches,t=still?.48:f;
  c.save();c.translate(x,y);c.scale(s,s);c.lineJoin="round";
  c.globalAlpha*=ease((1-f)/.22);
  c.save();c.translate(0,-2.7+2.1*t);
  c.globalAlpha*=ease(t/.21)*ease((.81-t)/.37);
  const g=c.createRadialGradient(0,0,0,0,0,6.6);
  g.addColorStop(0,white);g.addColorStop(.34,hot+"ec");g.addColorStop(.64,mid+"99");g.addColorStop(1,dark+"00");
  dot(c,0,0,6.6,g);
  c.restore();
  if(t<.34){
    // A short fork of light splits the gate before the walls cave in.
    c.save();c.globalAlpha*=ease(t/.07)*ease((.34-t)/.14);
    c.scale(.7+2.5*t,.61+1.49*t);
    paint(c,"M-1.38-7.28L.49-4.33-.02-3.25 3.82-4.92 1.09-3.23 1.4-2.8 .03-2.19 .72-1.24-.68 1.76-.15-.7-.69-2.2-3.73-3.46-1.09-3.14-.35-4.17Z",white,hot,.28);
    c.restore();
  }
  // Dust rolls out along the footprint as the crown hits the ground.
  for(let i=0;i<17;i++){
    const a=i*2.4,u=(t-.21-(i%4)*.041)/.65;
    if(u<=0 || u>=1) continue;
    const r=2+3.06*u,k=(.82+(i%5)*.16)*sin(PI*u);
    c.save();c.translate(r*sin(a),r*cos(a)*w.sine*.73-k*.32);
    c.globalAlpha*=.74*ease((1-u)/.45);
    dot(c,0,0,k,dark);dot(c,-.08*k,-.19*k,k*.86,mid);
    dot(c,-.28*k,-.51*k,k*.48,hot);dot(c,.23*k,-.53*k,k*.28,hot);
    c.restore();
  }
  const scale=ease((t-.065)/.25)*(1-.5*ease((t-.47)/.31));
  if(scale>0){
    c.save();c.translate(0,-3.4+3.3*t);c.scale(scale,scale);
    c.globalAlpha*=ease((.79-t)/.27);
    bursts[id](c,t);c.restore();
  }
  scatter(c,w,id,t,light);
  c.restore();
}
