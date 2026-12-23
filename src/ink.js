import * as T from "three";
import {TAU} from "./geometry.js";
import {lightKeep} from "./architecture-light.js";

export const ink="#30133e", plum="#501f71", cream="#fff5c8", acid="#ffef53", pop="#ff5893", mint="#29f3ce";
const shapes=new Map();
function shape(id,f) {
  if (!shapes.has(id)) shapes.set(id,f());
  return shapes.get(id);
}
const P=new T.Vector3(),V=new T.Vector3(),Q=new T.Quaternion(),S=new T.Vector3();
const M=new T.Matrix4(),N=new T.Matrix3(),E=new T.Euler(),tint=new T.Color();
const mat=(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>
  M.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,"YXZ")),S.set(sx,sy,sz));

const surface = new T.ShaderMaterial({
  vertexColors:true,
  vertexShader:`
    varying vec3 shade;
    varying vec3 n;
    void main(){
      shade=color;
      n=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 shade;
    varying vec3 n;
    void main(){
      vec3 v=normalize(n);
      float light=dot(v,vec3(-.46,.73,.5));
      float rim=smoothstep(.64,.97,light);
      float sh=smoothstep(-.64,.46,light);
      vec3 mid=shade*vec3(1.,.98,1.);
      vec3 low=shade*vec3(.57,.32,.74)+vec3(.017,.002,.026);
      vec3 c=mix(low,mid,.2+sh*.8);
      c+=rim*(vec3(.045,.023,.012)+.04*c);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
});
const lineMaterial = new T.ShaderMaterial({
  side:T.BackSide, vertexColors:true,
  vertexShader:`
    attribute float weight;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      vec3 n=normalize(normalMatrix*normal);
      p.xy+=n.xy*weight;
      p.z-=.024;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    void main(){gl_FragColor=vec4(.157,.046,.222,1.);}`
});

// Reuse the same printable shapes for the castles, flowers, palms and watchtowers.
// Combine objects with their own line weights into a single fill + ink pass.
export class Ink {
  constructor() {
    this.positions=[];this.normals=[];this.colors=[];this.weights=[];this.indices=[];
    this.frame=new T.Matrix4();
    this.pen=.071;
    this.scale=1;
  }
  group(x,y,z,angle,fn,k=1,rx=0,rz=0) {
    const prev=this.frame,scale=this.scale;
    this.scale=scale*k;
    this.frame=prev.clone().multiply(mat(x,y,z,k,k,k,rx,angle,rz));
    fn();
    this.frame=prev;this.scale=scale;
  }
  add(g,color,x,y,z,sx,sy,sz,rx,ry,rz) {
    const offset=this.positions.length/3, {position,normal}=g.attributes;
    M.copy(mat(x,y,z,sx,sy,sz,rx,ry,rz)).premultiply(this.frame);
    N.getNormalMatrix(M);
    tint.set(color);
    const weight=Math.min(this.pen*this.scale,Math.min(sx,sy,sz)*this.scale*.36);
    for(let i=0;i<position.count;i++) {
      V.fromBufferAttribute(position,i).applyMatrix4(M);
      this.positions.push(V.x,V.y,V.z);
      V.fromBufferAttribute(normal,i).applyMatrix3(N).normalize();
      this.normals.push(V.x,V.y,V.z);
      this.colors.push(tint.r,tint.g,tint.b);
      this.weights.push(weight);
    }
    if(g.index) for(const j of g.index.array) this.indices.push(offset+j);
    else for(let i=0;i<position.count;i++) this.indices.push(offset+i);
  }
  orb(c,x,y,z,a,b=a,d=a,rx,ry,rz,sides=10) {
    this.add(shape("o"+sides,()=>new T.SphereGeometry(1,sides,Math.ceil(sides*.56))),c,x,y,z,a,b,d,rx,ry,rz);
  }
  box(c,x,y,z,a,b,d,rx,ry,rz) {
    this.add(shape("b",()=>new T.BoxGeometry()),c,x,y,z,a,b,d,rx,ry,rz);
  }
  ring(c,x,y,z,r,t,rx=0,ry=0,rz=0,n=16) {
    this.add(shape("t"+r+"-"+t+"-"+n,()=>new T.TorusGeometry(r,t,6,n)),c,x,y,z,1,1,1,rx,ry,rz);
  }
  drum(c,x,y,z,a,b,h,n=16,rx,ry,rz) {
    const ratio=a/b;
    this.add(shape("d"+ratio+"-"+n,()=>new T.CylinderGeometry(ratio,1,1,n)),c,x,y,z,b,h,b,rx,ry,rz);
  }
  // A cubic spine whose radius changes along its length, with capped ends.
  stem(c,pts,r,tip=r,n=7,segs=9) {
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const g=new T.TubeGeometry(curve,segs,r,n,false), a=g.attributes.position;
    for(let i=0;i<=segs;i++) {
      const center=curve.getPointAt(i/segs);
      const factor=1+(tip/r-1)*i/segs;
      for(let j=0;j<=n;j++) {
        const k=i*(n+1)+j;
        V.fromBufferAttribute(a,k).lerp(center,1-factor);
        a.setXYZ(k,V.x,V.y,V.z);
      }
    }
    this.add(g,c,0,0,0,1,1,1);
    g.dispose();
    if(tip>=.045) this.orb(c,...pts[pts.length-1],tip,tip,tip,0,0,0,n);
  }
  // Painted bull's-eye pupils, looking towards the sky.
  eye(x,y,z,r,accent=pop,look=0) {
    this.group(x,y,z,look,()=>{
      this.orb(cream,0,0,0,r,r*.97,r*.68,0,0,0,16);
      this.orb(accent,.05*r,.025*r,r*.45,.736*r,.737*r,.302*r);
      this.orb(acid,.068*r,.07*r,r*.64,.535*r,.555*r,.182*r);
      this.orb(ink,.08*r,.09*r,r*.733,.325*r,.352*r,.156*r);
      this.orb("#fffefb",-.08*r,.22*r,r*.857,.122*r);
    },1,-.53);
  }
  finish(scene) {
    const g=new T.BufferGeometry();
    for(const [key,values] of Object.entries({position:this.positions,normal:this.normals,color:this.colors,weight:this.weights})) {
      g.setAttribute(key,new T.Float32BufferAttribute(values,key==="weight"?1:3));
      values.length=0;
    }
    g.setIndex(this.indices);this.indices.length=0;
    const group=new T.Group();
    const front=new T.Mesh(g,surface), border=new T.Mesh(g,lineMaterial);
    group.add(front,border);
    scene.add(group);
    return group;
  }
}
export const arc=(n,fn)=>{for(let i=0;i<n;i++)fn(i*TAU/n,i)};

export function makeArchitectural(root,slot=0) {
  return lightKeep(root,slot,surface,lineMaterial);
}
