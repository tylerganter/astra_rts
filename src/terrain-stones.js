import * as T from "three";
import {TAU,randomStream} from "./geometry.js";
import {height,riverRadius,riverX,roadDistance} from "./land.js";
import {forestMaterial} from "./terrain-leaves.js";

const {sin,cos,abs}=Math;

// Fractured slate, with a shallow broken bevel and a dark line across the
// foot where it meets the soil. The vertex paint carries lichen, reflected
// river light and an occasional bright seam of quartz.
class Shale {
  pos=[];
  colors=[];
  triangle(a,b,c,paint,va,vb,vc) {
    this.pos.push(...a,...b,...c);
    for(const f of [va,vb,vc]) this.colors.push(paint.r*f,paint.g*f,paint.b*f);
  }
  stone(x,y,z,w,h,d,angle,tint,rand) {
    const n=w>.38?7:5,slope=rand()*.31-.14;
    const ca=cos(angle),sa=sin(angle);
    const color=new T.Color(tint);
    const rows=[];
    for(let i=0;i<n;i++) {
      const t=i*TAU/n+rand()*.29,r=.68+rand()*.43;
      const u=cos(t)*r*w,v=sin(t)*r*d;
      const dx=u*ca-v*sa,dz=u*sa+v*ca;
      const top=h*(.8+rand()*.18)+dx*slope;
      const cut=.59+rand()*.25;
      rows.push([[x+dx,y-h*.84,z+dz],[x+dx*.96,y+top*.57,z+dz*.96],
        [x+dx*cut,y+top,z+dz*cut]]);
    }
    for(let i=0;i<n;i++) {
      const a=rows[i],b=rows[(i+1)%n],f=.73+rand()*.37;
      this.triangle(a[0],a[1],b[0],color,.23,f,.23);
      this.triangle(a[1],b[1],b[0],color,f,f,.23);
      this.triangle(a[1],a[2],b[1],color,f*.89,1.41,f);
      this.triangle(a[2],b[2],b[1],color,1.28,1.23,f);
      this.triangle(a[2],[x,y+h,z],b[2],color,1.17,1.04,1.18);
    }
  }
  // A few courses of the original causeway survive under each arch.
  // Sink the four edges and follow the slope at every separate corner.
  flagstone(x,z,r,a,span,map,rand) {
    const stone=new T.Color([0x85688b,0x75547c,0x885e75,0x996c87,0x83638a][Math.floor(rand()*5)]);
    const inset=.018+rand()*.02;
    const point=(radius,angle,lift)=>{
      const u=x+radius*cos(angle),v=z+radius*sin(angle);
      return [u,height(u,v,map)+lift,v];
    };
    const center=point(r,a,.041);
    const corners=[];
    for(const [dr,da] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
      const radius=r+dr*(.194-.048*rand()),angle=a+da*span*(.45-.051*rand());
      corners.push(point(radius,angle,inset));
    }
    for(let i=0;i<4;i++) {
      const u=corners[i],v=corners[(i+1)%4];
      this.triangle(u,v,center,stone,.74+rand()*.4,.69+rand()*.39,1.09);
      const low=p=>[p[0],p[1]-.11,p[2]];
      this.triangle(low(u),v,u,stone,.21,.71,.61);
      this.triangle(low(u),low(v),v,stone,.21,.21,.69);
    }
  }
  finish(scene,lights) {
    if(!this.pos.length) return;
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.colors,3));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,forestMaterial(lights));
    mesh.name="Moonstone";
    mesh.receiveShadow=mesh.castShadow=true;
    scene.add(mesh);
  }
}

export function margins(scene,shade,map,lights) {
  const rng=randomStream(2593+map.id*3);
  const rock=new Shale();
  const shale=[0x69527f,0x775178,0x574675,0x665ca1,0x50456e,0x8a7194,0x786588];
  const pick=a=>a[Math.floor(rng()*a.length)];
  const {maxZ}=map;
  function outcrop(x,z,w,wet=false) {
    const y=height(x,z,map);
    const h=(.36+.49*rng())*w;
    const tint=wet?pick([0x495079,0x5d6892,0x8077ad,0x497e9e]):pick(shale);
    rock.stone(x,wet?Math.max(-.48,y-.043):y-.075*w,z,w,h,w*(.54+.41*rng()),rng()*TAU,tint,rng);
    if(w>.18) shade(x,z,w*1.63,.52,w*1.37);
  }
  // Leave the player-facing gate and deployment arcs open in both camera
  // orientations. These are public starts, independent of a keep's owner.
  for(const base of map.starts) {
    const {x,z}=base;
    for(let j=0;j<3;j++) {
      const r=3.55+j*.377,n=Math.round(TAU*r/.66);
      for(let k=0;k<n;k++) {
        const t=TAU*(k+(j%2)*.5)/n;
        const approach=cos(t)*base.dx+sin(t)*base.dz;
        const wear=Math.max(approach,sin(t),-cos(t)*.88);
        if(wear<.33 || rng()>.19+wear*.88-j*.169) continue;
        rock.flagstone(x,z,r,t,TAU/n,map,rng);
        shade(x+r*cos(t),z+r*sin(t),.63,.29,.57);
      }
    }
    for(let j=0;j<21;j++) {
      const a=TAU*(j+.47*rng())/21,u=cos(a),v=sin(a);
      const gate=u*base.dx+v*base.dz;
      if(gate>.76 || v>.73 || (u<-.84 && rng()<.73)) continue;
      const d=3.78+rng()*1.29;
      const x=base.x+u*d,z=base.z+v*d;
      if(roadDistance(x,z,map)<1.17) continue;
      const size=.22+.32*rng();
      if(j%3) {
        outcrop(x,z,size*.78);
        for(let i=0;i<3;i++) outcrop(x+rng()-.5,z+rng()-.5,.07+rng()*size*.32);
      }
    }
  }
  // Only a scattering of small wet stones below the roots of the fans.
  for(const c of map.channels) for(const side of [-1,1]){
    for(let z=-maxZ;z<maxZ;z+=.73+rng()*1.14) {
      if(c.lanes.some(l=>abs(z-l.z)<(l.main?2.61:2.24))) continue;
      const x=riverX(z,c)+side*(riverRadius(z,c)+rng()*.24);
      outcrop(x,z,.12+.26*rng()**2,true);
      for(let j=0;j<3;j++) outcrop(x+rng()*.41-.21,z+rng()*.67-.33,.091+rng()**2*.16,true);
    }
  }
  rock.finish(scene,lights);
}
