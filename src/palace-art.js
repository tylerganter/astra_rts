// Hand-shaped facades, shell flutes and ribbons join each castle’s existing
// Ink batch. A thin panel can be seen from either bank of the battlefield.
import * as T from "three";
import {growKeep} from "./fortify.js";

const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3();
const v=new T.Vector3(),color=new T.Color();
const towardLight=new T.Vector3(-.46,.73,.5).normalize();

export function pane(k,p,q,r,s,c,d=c,lit=false) {
  const j=k.positions.length/3;
  if(lit) n.copy(towardLight);
  else {
    v.fromArray(p);
    a.fromArray(q).sub(v);
    b.fromArray(r).sub(v);
    n.crossVectors(a,b).transformDirection(k.frame);
    if(n.y*.73+n.z*.68<0) n.negate();
  }
  for(const pt of [p,q,r,s]) {
    v.fromArray(pt).applyMatrix4(k.frame);
    color.set(pt===p || pt===q?c:d);
    k.positions.push(v.x,v.y,v.z);
    k.colors.push(color.r,color.g,color.b);
    k.normals.push(n.x,n.y,n.z);
    k.weights.push(0);
  }
  k.indices.push(j,j+1,j+2,j,j+2,j+3,j+2,j+1,j,j+3,j+2,j);
}

export function line(k,color,pts,r,end=r,segments=pts.length,facets=5) {
  const pen=k.pen;
  k.pen=Math.min(.046,r*.31);
  k.stem(color,pts,r,end,facets,segments);
  k.pen=pen;
}

// In portrait the camera looks down the lane. Keep the rear spires lined
// up with the stage lights but shorten the courtyard to clear the treeline.
export function assemble(parent,core,outer,crown) {
  const court=new T.Group();
  parent.add(court);
  const body=core.finish(court);
  const spire=crown.finish(court);
  const build=growKeep(body,outer.finish(court),spire);
  const grow=(time,rank,portrait,work)=>{
    court.scale.z=portrait?.8:1;
    court.position.z=portrait?-.65:0;
    build(time,rank,portrait,work);
  };
  return {body,grow,spire};
}
