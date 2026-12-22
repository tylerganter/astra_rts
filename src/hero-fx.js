// All distances in the field layer are world units projected onto the ground.
// Raise the small, inked symbols in screen space so they stay legible on phones.
import {teamColors} from "./team-colors.js";

const tau=2*Math.PI,ink="#31153f",gold="#ffce43",ivory="#fffbd5",pink="#ff639f";
const hues={briar:"#ff86b9",vesper:"#c68eff",marina:"#58f4ff",khepri:"#ffb342"};
const shape=Object.fromEntries(Object.entries({
  star:"M0-11L3-4 11-3 5 2 7 10 0 6 -7 10 -5 2 -11-3 -3-4Z",
  glint:"M0-11 Q1-1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1-1 0-11Z",
  plus:"M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z",
  thorn:"M-6 2Q-1-2-2-13Q1-10 3-5L7-6L4 0Z",
  leaf:"M0 0Q-7-11 10-12Q11-1 0 0Z",
  blossom:"M0-9C3-14 8-9 6-4C13-5 13 2 9 3C11 10 5 11 1 8C-3 13-9 11-8 5C-15 3-12-3-7-3C-10-9-4-12 0-9Z",
  antler:"M5 5Q14 2 13-7Q12-11 14-17Q17-14 16-8Q20-10 21-14Q23-6 16-4Q15 5 6 8Z",
  moon:"M5-14A15 15 0 1 0 14 6Q-3 11-5-3Q-6-9 5-14Z",
  wing:"M2 2Q10-9 23-7Q19-1 13-1L18 0Q16 4 10 4L14 6Q10 9 4 7Z",
  coral:"M0 8Q9 6 13-3Q19 1 15 5Q21 6 15 9Q8 13 0 11Z",
  cut:"M-1 0C-.8-1.02 .48-1.23 .98-.3C.28-.90-.59-.74-1 0Z"
}).map(([k,d])=>[k,new Path2D(d)]));

// Symbols use an eleven-unit radius. Keep the outlines outside the fill.
function glyph(c,name,fill,width=2.9,edge=ink){
  const p=shape[name];
  if(width){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
  c.fillStyle=fill;c.fill(p);
}
function dot(c,x,y,r,fill) {
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
}
function mark(c,name,color,x,y,size,angle=0,width=2.9) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size/11,size/11);
  glyph(c,name,color,width);c.restore();
}
function line(c,r,s,a,b,color,width,y=0) {
  c.beginPath();c.ellipse(0,y,r,r*s,0,a,b);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function bloom(c,x,y,r,a){
  mark(c,"blossom",pink,x,y,r,a);
  dot(c,x,y,r*.43,gold);
  dot(c,x-r*.07,y-r*.09,r*.205,ivory);
}
function pearl(c,x,y,r){
  dot(c,x,y,r*1.12,ink);
  dot(c,x,y,r,ivory);
  dot(c,x+r*.04,y+r*.09,r*.83,"#91e7ff");
  dot(c,x+r*.16,y+r*.21,r*.65,"#ffabdc");
  dot(c,x-r*.25,y-r*.32,r*.36,"#fff");
}

// Echo the four portraits. Only ultimates and returns use a full crest.
function crest(c,name,d,y,turn,attack=false){
  c.save();c.translate(0,y);c.scale(d/12,d/12);
  if(name==="vesper"){
    c.rotate(-.44+turn*.39);
    glyph(c,"moon",gold);
    mark(c,"glint",ivory,5,-5,8);
    mark(c,"glint",pink,14,-10,4,0,0);
  } else {
    for(let i=0;i<2;i++){
      c.scale(-1,1);
      if(name==="briar"){
        glyph(c,"antler",gold);
        mark(c,"leaf","#aaf64e",9,2,9,.7);
      } else if(name==="marina") {
        glyph(c,"coral",pink);
        dot(c,14,-4,3,ink);dot(c,14,-4,2,gold);
        dot(c,10,8,1.65,ivory);
      } else {
        glyph(c,"wing",gold);
        mark(c,"wing","#1ed7c5",1,1,8,0,0);
      }
    }
    if(name==="briar"){
      bloom(c,0,0,12,turn*.42);
      mark(c,attack?"thorn":"plus",ivory,0,attack?3:0,attack?12:8);
    } else if(name==="marina") {
      pearl(c,0,-2,10);
      mark(c,"glint",ivory,-7,-10,5,0,0);
    } else {
      for(let i=0;i<5;i++)mark(c,"glint",gold,(i-2)*5,-15+(i-2)**2,4.5,(i-2)*.31);
      dot(c,0,0,11,ink);dot(c,0,0,9.4,gold);dot(c,0,0,6.4,"#ff8249");
      mark(c,"glint",ivory,0,0,7,0,0);
    }
  }
  c.restore();
}

// The snare closes toward the target. Only the friendly pulse carries
// healing signs, even if the two effects are active at the same time.
function brambles(c,r,s,p,size){
  const n=r<65?8:12,grow=1-(1-p)**4;
  const d=r*(1-.24*grow+.028*Math.sin(p*9));
  const k=Math.min(size*1.28,d*.32)*grow;
  const spin=.43*grow;
  c.beginPath();
  for(let i=0;i<=n;i++){
    const a=tau*i/n+spin,b=a-Math.PI/n;
    const x=d*Math.cos(a),y=d*s*Math.sin(a);
    if(!i)c.moveTo(x,y);
    else c.quadraticCurveTo(d*1.13*Math.cos(b),d*s*1.13*Math.sin(b),x,y);
  }
  c.strokeStyle=ink;c.lineWidth=k*.48;c.stroke();
  c.strokeStyle="#84e837";c.lineWidth=k*.27;c.stroke();
  for(let i=0;i<n;i++){
    const a=tau*i/n+spin,x=d*Math.cos(a),y=d*s*Math.sin(a);
    const angle=Math.atan2(s*Math.sin(a),Math.cos(a))-Math.PI/2;
    mark(c,"thorn",i%2?pink:"#baff44",x,y,k,angle);
    if(i%3===1)bloom(c,x,y,k*.37,p);
  }
}
function blossomWind(c,r,s,p,size,big){
  if(big)return brambles(c,r,s,p,size);
  const n=5;
  for(let i=0;i<n;i++){
    const a=tau*(i+.05)/n+.24*p,angle=a+.38;
    const len=r*(.78+.14*Math.sin(i*7+p*3));
    const x=Math.cos(a)*len,y=Math.sin(a)*len*s;
    const leafX=Math.cos(angle)*len*.89,leafY=Math.sin(angle)*len*s*.89;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(leafX,leafY,leafX*.69,leafY*.69);
    c.strokeStyle="#a4ee6c";c.lineWidth=size*.24;c.stroke();
    mark(c,"leaf","#bcff6e",leafX,leafY,size*.73,a+.25);
    bloom(c,x,y,size*(i%2?.74:1),a+p);
    if(i%2===0)mark(c,"plus","#8cfdbc",x*.66,y*.66-size*2.6*p,size*.83);
  }
}
function sickle(c,r,s,p,size,big) {
  c.save();c.scale(r,r*s);
  const a=(1-(1-p)**3)*2.84-2.42;
  c.rotate(a);
  for(let i=0;i<(big?3:2);i++){
    c.rotate(Math.PI*.74);c.scale(.91,.91);
    glyph(c,"cut",i?"#ae70ff":pink,.049,"#521054bb");
    c.save();c.translate(.03,-.048);c.scale(.928,.903);
    glyph(c,"cut",i?"#f7afff":ivory,0);c.restore();
  }
  c.restore();
  for(let i=0;i<6;i++){
    const t=a+i*2.39,q=(i%2?.59:.93)*r;
    mark(c,"glint",i%2?gold:ivory,q*Math.cos(t),q*s*Math.sin(t),size*(i%2?.73:1.22),.33,1.7);
  }
}
function tide(c,r,s,p,size,big){
  for(let i=0;i<(big?3:2);i++){
    const d=r*Math.max(.036,.99-(1-p)**3-i*.27);
    line(c,d,s,0,tau,"#53f1ff77",size*.67);
    const turn=i*3.17+p*1.41;
    for(let a=turn;a<turn+tau-.01;a+=tau/3){
      line(c,d,s,a,a+1.3,ivory,size*.17);
      dot(c,d*Math.cos(a),d*Math.sin(a)*s,size*.196,ivory);
    }
  }
  const count=big?10:7;
  for(let i=0;i<count;i++){
    const a=tau*i/count+p*.43,q=r*(i%2?.62:.89),d=size*(.46+.3*Math.cos(a*2+.6)**2);
    pearl(c,Math.cos(a)*q,Math.sin(a)*q*s-size*(.35+p*(i%3)),d);
  }
}
function dust(c,r,s,p,size,big){
  const spin=p*6.6,n=big?5:3;
  for(let i=0;i<n;i++){
    const h=i/(n-1),d=r*(.48+h*.45),y=(.35-h)*r*.54;
    const a=i*.83+spin;
    line(c,d,s*.64,a,a+4.25,"#f3794777",size*.92,y);
    line(c,d,s*.64,a,a+3.72,gold,size*.35,y);
    line(c,d,s*.64,a+2.15,a+3.68,ivory,size*.147,y);
    for(let j=0;j<4;j++){
      const t=a+3.85+j*.34;
      const x=d*Math.cos(t),dy=y+d*s*.64*Math.sin(t);
      if(j<3)dot(c,x,dy,size*(.2-.04*j),j%2?ivory:gold);
      else mark(c,"glint",gold,x,dy,size*.775,t);
    }
  }
}
const cast={briar:blossomWind,vesper:sickle,marina:tide,khepri:dust};

export function heroEffect(c,w,e,f){
  if(f<0 || f>=1 || !Object.prototype.hasOwnProperty.call(cast,e.name))return;
  const [x,y]=w.screen(e.x,e.z,.16);
  const rank=e.action==="rank",arriving=e.action==="revive" || e.action==="arrival",big=e.action==="ultimate";
  const ppu=w.ppu,s=w.sine,r=ppu*(e.radius>0?e.radius:2.6);
  if(x+r+60<0 || x-r-60>w.width || y+r+60<0 || y-r-ppu*7-60>w.height)return;
  const still=w.reduceMotion.matches,phase=still?.47:f;
  const pulse=1-(1-phase)**3;
  const main=hues[e.name],team=teamColors(w)[e.side]||ivory;
  const size=Math.max(5.2,Math.min(ppu*.46,14));
  c.save();c.translate(x,y);c.lineCap="round";c.lineJoin="round";
  c.globalAlpha*=Math.min(1,f*12,(1-f)*4.8);
  if(rank || arriving){
    // An arc above the health plate, or below the feet by the top edge.
    const high=3.32*ppu+size*(4.65+3.47*pulse);
    const room=y-(w.playTop||0);
    const h=room<3.32*ppu+size*8?size*(4.95-pulse*1.22)+.9*ppu:-high;
    line(c,1.66*ppu,s,.14,3,team,size*.22);
    if(rank) {
      const n=Math.min(5,Math.max(1,e.level||1));
      for(let i=0;i<n;i++){
        const a=i-(n-1)*.5,k=1-(1-Math.min(1,Math.max(0,phase*4-i*.23)))**3;
        const cx=a*size*2.28,cy=h+size*.17*a*a;
        if(k) {
          mark(c,"star",i===n-1?ivory:gold,cx,cy,size*k,0,4.5);
          dot(c,cx-size*.06,cy,size*k*.3,main);
        }
      }
    } else crest(c,e.name,size*1.9,h+size*.45,phase);
    for(const d of [-1,1]){
      const a=phase*.32+.48;
      mark(c,"glint",main,d*size*3.7,a*h,size*.78);
      mark(c,"glint",ivory,d*size*2.7,a*h+size*2.41,size*.58);
    }
  }else{
    const edge=Math.max(.86,size*.145);
    line(c,r,s,0,tau,ink+"66",edge+1.8);
    line(c,r,s,0,tau,main+"ac",edge);
    for(const side of [0,Math.PI])line(c,r,s,side-.15,side+.15,team,edge+.75);
    cast[e.name](c,r,s,phase,size*(big?1.23:1),big);
    if(big)crest(c,e.name,size*(1.65+.67*Math.sin(phase*Math.PI)),Math.min(r*s*.38,size*(4.34-1.59*pulse)),phase,true);
  }
  c.restore();
}
