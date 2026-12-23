// Architecturally independent layers share the palace's local coordinates.
// Cast a shadow from the consolidated shell, never from a billboard.
import {Ink} from "./ink.js";
import {Masonry,COURT,STONE,ROUGH,IRON,PLAIN,tone} from "./masonry.js";
import {house} from "./stonecraft.js";

export class KeepWork extends Ink {
  constructor(id,level) {
    super();
    this.stone=new Masonry(62291+id*769+level*157);
    this.p=house(id);
    this.level=level;
    this.cuts=[];
    this.start=0;
  }
  cut() {
    const end=this.indices.length;
    if(end>this.start) this.cuts.push([this.start,end-this.start]);
    this.start=end;
    this.stone.cut();
  }
  finish(parent) {
    this.cut();
    const model=super.finish(parent);
    model.name=["court","bastions","lantern"][this.level];
    model.children[0].geometry.userData.chunks=this.cuts;
    if(this.stone.indices.length) this.stone.mesh(model,model.name+"-foundation",true);
    return model;
  }
}

// Split the foundation into irregular lengths. Each step has an undercut,
// tiled coping, and a sunken rough toe which runs into the actual terrain.
export function footing(work,points,top=.34,lip=.045) {
  const {stone:k,p}=work;
  const edge=(pt,r,y)=>[pt[0]*r,y,pt[1]*r];
  const center=[0,top,0];
  for(let i=0;i<points.length;i++) {
    const a=points[i],b=points[(i+1)%points.length];
    const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const n=Math.max(1,Math.round(span/.74));
    const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    k.cut();
    const c=tone(p.foot,.78+.23*k.random());
    const tex=v=>[.47+v[0]/11,.47+v[2]/11];
    const A=edge(a,1,top),B=edge(b,1,top);
    k.face(c,[center,A,B],COURT,[.88,1,1],[...tex(center),...tex(A),...tex(B)]);
    k.face(p.dark,[edge(a,1.04,-.67),edge(b,1.04,-.67),B,A],STONE);
    for(let j=0;j<n;j++) {
      const u=at((j+.011)/n),v=at((j+.989)/n),toe=1.067+.034*k.random();
      const layer=(color,bottom,rb,h,rt,type)=>{
        const a=edge(u,rb,bottom),b=edge(v,rb,bottom),c=edge(v,rt,h),d=edge(u,rt,h);
        k.face(color,[a,b,c,d],type,[.52,.52,1,1]);
        k.face(color,[d,c,edge(v,.98,h),edge(u,.98,h)],type);
        k.face(color,[edge(u,.98,bottom),a,d,edge(u,.98,h)],type);
        k.face(color,[b,edge(v,.98,bottom),edge(v,.98,h),c],type);
      };
      const block=tone(p.ashlar,.72+k.random()*.61);
      layer(p.foot,-.52,toe,top-.25,1.034,ROUGH);
      layer(block,top-.25,1.043,top-.072,1.021,STONE);
      layer(p.edge,top-.073,1.027,top+.018,1.012,ROUGH);
      if(j%3===0) layer(p.metal,top-.24,1.051,top-.24+lip,1.051,IRON);
      // Rubble in the joints, crumbled off the same mineral as the wall.
      if(k.random()<.72) {
        const [x,z]=at((j+k.random())/n);
        const r=.09+k.random()*.25;
        k.rock(tone(p.foot,.92+k.random()*.84),x*1.079,.012,z*1.079,r*1.45,r*.87,r,x+z);
      }
    }
  }
}

export function seat(k,p,x,z,h,r,sides=7) {
  k.drum(p.foot,x,h*.34-.135,z,r*.96,r*1.21,h*.76+.29,sides);
  k.drum(p.ashlar,x,h*.74,z,r*.83,r,h*.41,sides,STONE);
  k.drum(p.metal,x,h-.079,z,r*.951,r*.966,.077,sides,IRON);
  k.drum(p.edge,x,h-.015,z,r*.919,r*.961,.081,sides,ROUGH);
  k.drum(p.dark,x,h+.025,z,r*.81,r*.778,.051,sides,IRON);
}

export function beacon(k,p,x,y,z,r) {
  k.drum(p.iron,x,y,z,r*.82,r,.12,6,IRON);
  k.drum(p.lit,x,y+r*.61,z,r*.54,r*.61,r*.98,6,PLAIN);
  k.drum(p.metal,x,y+r*1.26,z,.005,r*.87,r*.44,6,IRON);
}
