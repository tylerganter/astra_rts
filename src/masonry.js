// One atlas, one draw for each independently moving piece. Keep a record of
// where the voussoirs, walls, roofs etc. end so they can break apart again.
import * as T from "three";
import {randomStream,TAU} from "./geometry.js";

export const PLAIN=0,STONE=1,PRISM=2,OAK=3,ROUGH=4,LOOM=5,IRON=6,COURT=7;
const spans=[8,8,5,7,7,4,5,8];
const unit=(x)=>x-Math.floor(x);
const clamp=x=>Math.min(1,Math.max(0,x));
const side=384,width=side*4,height=side*2;
let surface;

function atlas() {
  const rgba=new Uint8Array(width*height*4);
  const random=randomStream(17011);
  const hash=Float32Array.from({length:65536},()=>random()-.5);
  const value=(x,y)=>hash[(x&255)+(y&255)*256];
  const noise=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    return (1-v)*((1-u)*value(i,j)+u*value(i+1,j))+v*((1-u)*value(i,j+1)+u*value(i+1,j+1));
  };
  for(let pattern=0;pattern<8;pattern++) for(let y=0;y<side;y++) for(let x=0;x<side;x++) {
    const u=x/side,v=y/side;
    const grain=(random()-.5)*.10+noise(x*.36,y*.36)*.14;
    const patina=noise(x*.04,y*.04)*.23+noise(x*.095,y*.095)*.14;
    let l=.84,a=0;
    if(pattern===PRISM) {
      l=.89+grain*.37+patina*.28+.082*Math.sin(.159*x-.132*y)+noise(x*.17,y*.026)*.061;
      a=.031*Math.cos(x*.116+y*.12);
    } else if(pattern===STONE || pattern===COURT) {
      const flags=pattern===COURT;
      const row=v*(flags?18:27)+.032*noise(x*.32,y*.32);
      const r=Math.floor(row);
      const col=u*(flags?13:12)+.5*(r%2)+value(117,r)*.34+noise(.3*x,.3*y)*.022;
      const i=Math.floor(col),s=unit(col),t=unit(row);
      const joint=s-value(i,r)*(flags?.36:.24);
      const end=1-s+value(i+1,r)*(flags?.36:.24);
      l=.77+value(i*3+47,r*7+34)*.3+grain+patina;
      if(joint<0 || end<0) l=.71+grain+patina;
      const seam=Math.min(2*Math.abs(joint),2*Math.abs(end),t,1-t);
      if(seam<.055) l*=.48+seam*8;
      else if(seam<.11 && (t>.6 || joint<.12)) l*=1.21;
      a=value(i+71,r+25)*.075+patina*.13;
    } else if(pattern===OAK) {
      const wave=noise(x*.038,y*.02)*2.5+noise(x*.07,y*.1)*.6;
      const strips=unit((x+wave)*.04167);
      l=.74+grain+patina+noise((x+wave)*.5,y*.013)*.47+noise(x*.154,y*.032)*.28;
      if(strips<.055) l*=.52;
      a=patina*.25;
    } else if(pattern===ROUGH) {
      l=.77+grain*1.7+patina*1.44+noise(x*.016,y*.016)*.24;
      a=patina*.3;
    } else if(pattern===LOOM) {
      l=.91+grain*.6+patina*.45+.03*((x+y)%2);
    } else if(pattern===IRON) {
      l=.76+grain*1.35+patina+noise(x*.016,y*.24)*.15;
      a=patina*.18;
    } else l=1;
    const j=4*((pattern&3)*side+x+(y+(pattern>>2)*side)*width);
    rgba[j]=255*clamp(l+a);rgba[j+1]=255*clamp(l);rgba[j+2]=255*clamp(l-a);
    rgba[j+3]=255;
  }
  const map=new T.DataTexture(rgba,width,height,T.RGBAFormat);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

function buildSurface() {
  const material=new T.MeshLambertMaterial({map:atlas(),vertexColors:true,side:T.DoubleSide});
  // Model-only previews (the equipment atlas, for example) have no scene
  // lights. Give these a matching directional wash in view space.
  material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>",`
      #if NUM_DIR_LIGHTS == 0 && NUM_HEMI_LIGHTS == 0
        outgoingLight=diffuseColor.rgb*(vec3(.37,.41,.48)+max(0.,dot(normal,normalize(vec3(-.6,.79,.23))))*vec3(.91,.79,.61));
      #endif
      // The blank atlas cell is clear light from the portal or a lamp.
      if(vMapUv.x<.25 && vMapUv.y<.5) outgoingLight=max(outgoingLight,diffuseColor.rgb*.95);
      if(vMapUv.x>.5 && vMapUv.x<.75 && vMapUv.y<.5)
        outgoingLight=outgoingLight*.743+diffuseColor.rgb*.777;
      if(vMapUv.x>.25 && vMapUv.x<.5 && vMapUv.y>.5) outgoingLight+=diffuseColor.rgb*.27;
      #include <opaque_fragment>
    `);
  };
  return material;
}

const tint=new T.Color();
export const tone=(c,v)=>new T.Color(c).multiplyScalar(v);
const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3(),n=new T.Vector3();
const mat=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler(),scale=new T.Vector3();
const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const at=(x,y,z,r,angle)=>[x+r*Math.sin(angle),y,z+r*Math.cos(angle)];
const unitRock=new T.DodecahedronGeometry(1).attributes.position.array;

export class Masonry {
  constructor(seed=407) {
    this.positions=[];this.normals=[];this.colors=[];this.uv=[];this.indices=[];
    this.chunks=[];this.start=0;
    this.frame=new T.Matrix4();
    this.random=randomStream(seed);
  }
  group(x,y,z,yaw,fn,s=1,pitch=0,roll=0) {
    const saved=this.frame;
    mat.compose(p.set(x,y,z),q.setFromEuler(euler.set(pitch,yaw,roll,"YXZ")),scale.setScalar(s));
    this.frame=saved.clone().multiply(mat);
    fn();
    this.frame=saved;
  }
  cut() {
    const end=this.indices.length;
    if(end>this.start) this.chunks.push([this.start,end-this.start]);
    this.start=end;
  }
  face(color,points,type=PLAIN,shades=null,coords=null) {
    const offset=this.positions.length/3;
    p.fromArray(points[0]);
    a.fromArray(points[1]).sub(p);b.fromArray(points[2]).sub(p);
    n.crossVectors(a,b).transformDirection(this.frame);
    tint.set(color);
    // Give masonry courses and roof tiles a consistent size. Texture origins
    // vary from piece to piece so neighboring towers don't share blemishes.
    const span=spans[type];
    let coordsU=0,coordsV=0;
    if(!coords) {
      coordsU=Math.min(.93,separation(points[0],points[1])/span);
      coordsV=Math.min(.93,separation(points[0],points[points.length-1])/span);
    }
    const startU=(type&3)+.03+(coords?0:this.random()*(.94-coordsU));
    const startV=(type>>2)+.03+(coords?0:this.random()*(.94-coordsV));
    const rotate=type===OAK && coordsU>coordsV;
    for(let i=0;i<points.length;i++) {
      p.fromArray(points[i]).applyMatrix4(this.frame);
      this.positions.push(p.x,p.y,p.z);
      this.normals.push(n.x,n.y,n.z);
      const v=shades?shades[i]:1;
      this.colors.push(tint.r*v,tint.g*v,tint.b*v);
      const u=coords?coords[2*i]:i===1||i===2?coordsU:0;
      const t=coords?coords[2*i+1]:i>1?coordsV:0;
      this.uv.push((rotate?(startV-(type>>2)+(type&3)+t):startU+u)*.25,
        (rotate?(startU-(type&3)+(type>>2)+u):startV+t)*.5);
    }
    for(let i=2;i<points.length;i++) this.indices.push(offset,offset+i-1,offset+i);
  }
  // A battered rectangular wall with a narrower crown. y is its base.
  slab(c,x,y,z,w,h,d,topW=w,topD=d,type=STONE) {
    const bottom=[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]];
    const top=[[x-topW/2,y+h,z+topD/2],[x+topW/2,y+h,z+topD/2],[x+topW/2,y+h,z-topD/2],[x-topW/2,y+h,z-topD/2]];
    const v=type===STONE?.62:1;
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      this.face(c,[bottom[i],bottom[j],top[j],top[i]],type,[v,v,1,1]);
    }
    this.face(c,top,type===STONE?COURT:type);
    this.face(c,bottom.reverse(),type,[.59,.59,.59,.59]);
  }
  box(c,x,y,z,w,h,d,type=ROUGH,ry=0,rx=0,rz=0) {
    if(ry||rx||rz) this.group(x,y,z,ry,()=>this.slab(c,0,-h/2,0,w,h,d,w,d,type),1,rx,rz);
    else this.slab(c,x,y-h/2,z,w,h,d,w,d,type);
  }
  // The first face points along +z, useful when aligning narrow embrasures.
  drum(c,x,y,z,rt,rb,h,sides=10,type=STONE,cap=true) {
    const step=TAU/sides,base=y-h/2,upper=y+h/2;
    const bottom=[],top=[];
    for(let i=0;i<sides;i++) {
      const angle=step*(i-.5);
      bottom.push(at(x,base,z,rb,angle));top.push(at(x,upper,z,rt,angle));
    }
    const tile=type===STONE || type===PRISM;
    const w=2*Math.max(rt,rb)*Math.sin(step*.5)/spans[type];
    const v=Math.min(.93,Math.hypot(h,rt-rb)/spans[type]);
    const lift=type===STONE?.56:1;
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      const u=((i*w)%(Math.max(.001,.92-w))),d=u+w;
      const f=1+(this.random()-.5)*.085;
      this.face(c,[bottom[i],bottom[j],top[j],top[i]],type,[lift*f,lift*f,f,f],tile?[u,0,d,0,d,v,u,v]:null);
    }
    if(!cap) return;
    if(rt>.001) this.face(c,top,type===STONE?COURT:type,null,top.flatMap(v=>[.45+(v[0]-x)/8,.45+(v[2]-z)/8]));
    if(rb>.001) this.face(c,bottom.reverse(),type,null,bottom.flatMap(v=>[.45+(v[0]-x)/8,.45+(v[2]-z)/8]));
  }
  beam(c,from,to,w,d=w,type=OAK) {
    const [x,y,z]=from,[tx,ty,tz]=to;
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const l=Math.hypot(dx,dy,dz);
    if(l<.0001) return;
    this.group((x+tx)/2,(y+ty)/2,(z+tz)/2,Math.atan2(dx,dz),
      ()=>this.box(c,0,0,0,w,l,d,type),1,Math.atan2(Math.hypot(dx,dz),dy));
  }
  rod(c,from,to,rb,rt=rb,sides=6,type=IRON) {
    const [x,y,z]=from,[tx,ty,tz]=to;
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const l=Math.hypot(dx,dy,dz);
    if(l<.0001) return;
    this.group((x+tx)/2,(y+ty)/2,(z+tz)/2,Math.atan2(dx,dz),
      ()=>this.drum(c,0,0,0,rt,rb,l,sides,type),1,Math.atan2(Math.hypot(dx,dz),dy));
  }
  rock(c,x,y,z,rx,ry,rz,angle=0,type=ROUGH) {
    this.group(x,y,z,angle,()=>{
      for(let i=0;i<unitRock.length;i+=9) {
        const face=[];
        for(let j=i;j<i+9;j+=3) face.push([unitRock[j]*rx,unitRock[j+1]*ry,unitRock[j+2]*rz]);
        this.face(c,face,type,face.map(v=>.72+.36*v[1]/ry));
      }
    });
  }
  mesh(parent,name,cast=false) {
    this.cut();
    const geometry=new T.BufferGeometry();
    for(const [key,values] of Object.entries({position:this.positions,normal:this.normals,color:this.colors,uv:this.uv})) {
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,key==="uv"?2:3));
      values.length=0;
    }
    geometry.setIndex(this.indices);this.indices.length=0;
    geometry.userData.chunks=this.chunks;
    const mesh=new T.Mesh(geometry,surface??=buildSurface());
    mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  finish(parent,name,cast=false) {
    const group=new T.Group();
    group.name=name;
    this.mesh(group,name+"-stonework",cast);
    parent.add(group);
    return group;
  }
}

// Change only marked areas of a shared mesh when a site transfers hands.
export function recolor(m,colors,swatch) {
  const attr=m.geometry.attributes.color;
  const key=new T.Color(swatch),palette=colors.map(c=>new T.Color(c)),marks=[];
  for(let i=0;i<attr.count;i++) if(Math.abs(attr.getX(i)-key.r)+Math.abs(attr.getY(i)-key.g)+Math.abs(attr.getZ(i)-key.b)<.0001) marks.push(i);
  let last=-1;
  return owner=>{
    if(owner===last) return;
    const c=palette[owner];
    for(const i of marks) attr.setXYZ(i,c.r,c.g,c.b);
    attr.needsUpdate=true;
    last=owner;
  };
}
