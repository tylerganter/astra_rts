import {ease} from "./fortify.js";
import {randomStream,TAU} from "./geometry.js";

export const KEEP_FALL=2.58;
const glass=[
  ["#2d276d","#78c5bb","#c1ff7b"],
  ["#56326d","#df9aeb","#ffc8fa"],
  ["#242973","#70ccf3","#aeffff"],
  ["#683144","#f3a865","#fff39e"]
];
const clouds=new Map();
// Airborne particles carry just a trace of the old floodlight.
function cloud(faction,lit) {
  const id=2*faction+Number(lit);
  if(clouds.has(id))return clouds.get(id);
  const img=document.createElement("canvas");
  img.width=img.height=128;
  const c=img.getContext("2d"),rand=randomStream(16294);
  const [shade,bright]=glass[faction],color=lit?bright:shade;
  for(let j=0;j<72;j++) {
    const r=rand()**.8*43,a=rand()*TAU,x=64+r*Math.sin(a),y=64+r*Math.cos(a);
    const span=5+(1-r/45)*21*rand()+5*rand();
    const g=c.createRadialGradient(x,y,0,x,y,span);
    g.addColorStop(0,color+"77");g.addColorStop(.32,color+"48");g.addColorStop(1,color+"00");
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }
  clouds.set(id,img);
  return img;
}
export function drawKeepFall(c,w,b,e,f) {
  if(f<0 || f>=1)return;
  const [x,y]=w.screen(e.x,e.z),s=w.ppu;
  if(x<-10*s || x>w.width+10*s || y<-7*s || y>w.height+14*s)return;
  const id=b.factions[e.side],rand=randomStream(2528+id),still=w.reduceMotion.matches;
  const time=(still?.46:f)*KEEP_FALL;
  c.save();c.translate(x,y);c.scale(s,s);
  const gain=c.globalAlpha*(still?.26:1);
  for(let j=0;j<83;j++){
    const a=j*2.4,start=.37+rand()*1.09,life=.87+.41*rand();
    const u=(time-start)/life,r=rand()*3.24,span=1.2+1.35*rand();
    if(u<=0||u>=1)continue;
    const distance=r+(1.3+span*.65)*(1-(1-u)**3);
    const px=distance*Math.cos(a)-u*.47,pz=distance*Math.sin(a);
    const size=span*(.22+.98*u),py=pz*w.sine-size*.32-u*.67;
    c.globalAlpha=gain*ease(u/.16)*ease((1-u)/.63)*(j%3?.51:.61);
    c.drawImage(cloud(id,j%3===0),px-size,py-size,2*size,1.78*size);
  }
  c.globalCompositeOperation="lighter";
  c.strokeStyle=glass[id][2];c.lineCap="round";
  for(let i=0;i<74;i++) {
    const a=TAU*rand(),age=time-.13-1.07*rand(),life=.42+rand()*.71,h=.49+rand()*3.08;
    const speed=1.1+2.4*rand(),u=age/life;
    if(u<0||u>1)continue;
    const radius=2+speed*age,px=Math.cos(a)*radius,py=w.sine*Math.sin(a)*radius;
    const flare=(1-u)*h+5*u*(1-u);
    c.globalAlpha=gain*.93*ease(u/.07)*ease((1-u)/.6);
    c.lineWidth=.021+(i%4)*.008;
    c.beginPath();c.moveTo(px,py-flare);
    c.lineTo(px-Math.cos(a)*.096,py-flare+.039*(4-h-8*u));
    c.stroke();
  }
  c.restore();
}
