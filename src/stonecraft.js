import {TAU} from "./geometry.js";
import {tone,IRON,ROUGH,PLAIN} from "./masonry.js";

// Match the four palace shells, down to the colored mortar in the joints.
const houses=[
  {ashlar:"#4d5885",foot:"#292d54",edge:"#8995aa",metal:"#cef167",lit:"#ffeb82"},
  {ashlar:"#9479ad",foot:"#453564",edge:"#dccbe7",metal:"#ed3e80",lit:"#ffeab9"},
  {ashlar:"#39549b",foot:"#222651",edge:"#759baf",metal:"#fab54c",lit:"#b5ffff"},
  {ashlar:"#b96144",foot:"#673147",edge:"#ed9754",metal:"#ffd467",lit:"#ffed83"}
];
export function house(faction) {
  return {...houses[faction],id:faction,iron:"#37304c",dark:"#1b162c"};
}

export const pair=[-1,1];
export function radial(k,n,r,fn) {
  for(let i=0;i<n;i++) {
    const angle=TAU*i/n;
    k.group(r*Math.sin(angle),0,r*Math.cos(angle),angle,()=>fn(i));
  }
}

// An opening surrounded by a bevel. Pointed lancets, horseshoe gates and
// round arches share the same spring line. Keeping the interior very dark
// gives the impression of a thick reveal even at strategic zoom.
export function opening(k,p,x,y,z,w,h,kind="slit") {
  const lit=kind==="lit",glass=kind==="glass",slit=kind==="slit";
  const pointed=p.id!==2,r=w*.5;
  const d=Math.min(h*.54,r*(pointed?1.72:1)),base=h-d;
  const trim=slit?.037:.062;
  const segments=slit?4:6;
  k.group(x,y,z,0,()=>{
    const arc=(t,b,front)=>{
      const s=t*2-1;
      const u=pointed?s:Math.sin(s*Math.PI*.5);
      const v=pointed?(1-Math.abs(s))*(1+.52*Math.abs(s)):Math.cos(s*Math.PI*.5);
      return [u*(r+b),base+v*(d+b),front];
    };
    const shadow="#110f24";
    const rim=.062;
    const fill=lit?p.lit:glass?tone(p.lit,.68):shadow;
    const field=[[-r,0,.014],[r,0,.014]];
    for(let i=segments;i>=0;i--) field.push(arc(i/segments,0,.014));
    k.face(fill,field,PLAIN,field.map((_,i)=>i<2?.53:1));
    for(let i=0;i<segments;i++) {
      const t=i/segments,u=(i+1)/segments;
      const key=!slit && (i===segments/2-1 || i===segments/2);
      const stone=key?p.edge:tone(p.edge,.69+k.random()*.33);
      const b=key?trim*1.4:trim;
      const depth=rim+(key?.03:0);
      k.face(tone(p.foot,.74),[arc(t,0,.012),arc(u,0,.012),arc(u,0,depth),arc(t,0,depth)],ROUGH);
      k.face(stone,[arc(t,0,depth),arc(u,0,depth),arc(u,b,depth),arc(t,b,depth)],ROUGH);
      if(!slit) k.face(p.ashlar,[arc(t,b,depth),arc(u,b,depth),arc(u,b,.008),arc(t,b,.008)],ROUGH);
    }
    for(const s of pair) {
      k.face(p.foot,[[s*r,0,.013],[s*r,0,rim],[s*r,base,rim],[s*r,base,.013]],ROUGH);
      k.face(p.edge,[[s*r,0,rim],[s*(r+trim),0,rim],[s*(r+trim),base,rim],[s*r,base,rim]],ROUGH);
    }
    if(glass||lit) {
      k.box(p.iron,0,base/2,.043,.033,base,.032,IRON);
      k.box(p.iron,0,base*.65,.043,w,.033,.036,IRON);
    }
    k.box(p.edge,0,-.023,.046,w+trim*3,.064,.132,ROUGH);
  });
}

export function ivy(k,x,y,z,w,h) {
  const leaves=["#465634","#668144","#637342","#8c9545","#526b36"];
  const strands=Math.max(3,Math.round(w*7));
  for(let i=0;i<strands;i++) {
    const length=h*(.28+.72*k.random()),X=x+w*(i/(strands-1)-.5);
    for(let v=0;v<length;v+=.107) {
      const u=X+.084*Math.sin(v*8+i*2),r=(.098+.067*k.random())*(1-.43*v/length),Y=y-v;
      const Z=z+.064*k.random(),color=leaves[Math.floor(k.random()*leaves.length)];
      k.face(color,[[u-r,Y,Z],[u,Y-r*1.25,Z+.041],[u+r,Y+.01,Z],[u,Y+r*.77,Z-.021]],ROUGH,[.85,.57,.92,1.22]);
    }
  }
}
