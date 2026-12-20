import * as T from "three";

export const TAU = Math.PI*2;
export function randomStream(seed) {
  let n=seed|0;
  return () => ((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
}
const cache=new Map();
function shape(key,generate) {
  if (!cache.has(key)) {
    const geo=generate();
    const src=geo.index?geo.toNonIndexed():geo;
    cache.set(key,src.getAttribute("position").array);
    geo.dispose();
    if (src!==geo) src.dispose();
  }
  return cache.get(key);
}
const color=new T.Color(), a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
const transform=new T.Matrix4(), euler=new T.Euler(), quaternion=new T.Quaternion();
const position=new T.Vector3(), scale=new T.Vector3();
function matrix(x,y,z,sx,sy,sz,rx,ry,rz) {
  quaternion.setFromEuler(euler.set(rx,ry,rz,"YXZ"));
  return transform.compose(position.set(x,y,z),quaternion,scale.set(sx,sy,sz));
}

// Bake the repeated small parts into a handful of flat-shaded vertex-colored meshes.
export class Parts {
  constructor() {
    this.pos=[]; this.colors=[]; this.frame=new T.Matrix4();
  }
  group(x,y,z,ry,fn,s=1,rx=0,rz=0) {
    const old=this.frame;
    this.frame=old.clone().multiply(matrix(x,y,z,s,s,s,rx,ry,rz));
    fn();
    this.frame=old;
  }
  add(points,tint,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    const m=matrix(x,y,z,sx,sy,sz,rx,ry,rz).premultiply(this.frame);
    color.set(tint);
    for (let i=0;i<points.length;i+=3) {
      a.fromArray(points,i).applyMatrix4(m);
      this.pos.push(a.x,a.y,a.z);
      this.colors.push(color.r,color.g,color.b);
    }
  }
  box(tint,x,y,z,w,h,d,rx,ry,rz) {
    this.add(shape("box",()=>new T.BoxGeometry()),tint,x,y,z,w,h,d,rx,ry,rz);
  }
  cyl(tint,x,y,z,rt,rb,h,sides=8,rx,ry,rz) {
    const k=rb?rt/rb:0;
    this.add(shape("c"+sides+"/"+k,()=>new T.CylinderGeometry(k,1,1,sides)),tint,x,y,z,rb,h,rb,rx,ry,rz);
  }
  rock(tint,x,y,z,w,h,d,rx,ry,rz,detail=0) {
    this.add(shape("r"+detail,()=>new T.DodecahedronGeometry(1,detail)),tint,x,y,z,w,h,d,rx,ry,rz);
  }
  gem(tint,x,y,z,w,h,d,rx,ry,rz) {
    this.add(shape("g",()=>new T.OctahedronGeometry()),tint,x,y,z,w,h,d,rx,ry,rz);
  }
  rod(tint,x1,y1,z1,x2,y2,z2,r,rt=r,sides=5) {
    const x=x2-x1,y=y2-y1,z=z2-z1;
    this.cyl(tint,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,rt,r,Math.hypot(x,y,z),sides,Math.atan2(Math.hypot(x,z),y),Math.atan2(x,z));
  }
  tri(tint,p1,p2,p3) {
    color.set(tint);
    a.fromArray(p1).applyMatrix4(this.frame);
    b.fromArray(p2).applyMatrix4(this.frame);
    c.fromArray(p3).applyMatrix4(this.frame);
    this.pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    for(let i=0;i<3;i++) this.colors.push(color.r,color.g,color.b);
  }
  geometry() {
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(this.pos,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(this.colors,3));
    geo.computeVertexNormals();
    this.pos.length=this.colors.length=0;
    return geo;
  }
  mesh(parent,material,shadow=true) {
    const obj=new T.Mesh(this.geometry(),material);
    obj.castShadow=shadow;
    obj.receiveShadow=true;
    parent.add(obj);
    return obj;
  }
}
