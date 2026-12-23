import * as T from "three";
import {KEEP_RADIUS} from "./battle.js";

// The building models append adjacent faces together. Bound small runs of
// them once so hovering over a turret only tests triangles near the pointer.
function bounds(box) {
  return {center:box.getCenter(new T.Vector3()),half:box.getSize(new T.Vector3()).multiplyScalar(.5)};
}
function indexMesh({attributes:{position},index}) {
  const vertex=i=>index?index.getX(i):i;
  const count=index?.count??position.count;
  const box=new T.Box3(),all=new T.Box3(),v=new T.Vector3(),runs=[];
  for(let start=0;start<count;start+=96) {
    const end=Math.min(count,start+96);
    box.makeEmpty();
    for(let i=start;i<end;i++) box.expandByPoint(v.fromBufferAttribute(position,vertex(i)));
    all.union(box);
    runs.push({start,end,...bounds(box)});
  }
  return {position,vertex,runs,...bounds(all)};
}

// Under the orthographic camera the box's projected half extents are the
// sum of the projections of its three half axes. No per-frame rebuilds.
function overlaps({center:p,half:h},m,pad) {
  return Math.abs(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])<=pad+Math.abs(m[0])*h.x+Math.abs(m[4])*h.y+Math.abs(m[8])*h.z &&
    Math.abs(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])<=pad+Math.abs(m[1])*h.x+Math.abs(m[5])*h.y+Math.abs(m[9])*h.z;
}

export function modelPicker(root,ground=false,respectDrawRange=false) {
  const solids=new Map();
  root.traverse(m=>{
    // Skip light sprites, crystal seams and the duplicate outline pass.
    if(m.isMesh && (!m.material.transparent || m.userData.crystal) && m.material.side!==T.BackSide) solids.set(m,indexMesh(m.geometry));
  });
  const view=new T.Matrix4(),triangle=new T.Triangle(),origin=new T.Vector3(),near=new T.Vector3();
  const {a,b,c}=triangle;
  const edgeA=new T.Vector3(),edgeB=new T.Vector3(),slice=new T.Triangle();
  function match(a,b,c,pad) {
    slice.a=a;slice.b=b;slice.c=c;
    return slice.closestPointToPoint(origin,near).lengthSq()<=pad*pad;
  }
  // During research a tower can be almost entirely below the terrain.
  // Clip at world height zero before projecting its triangles for taps.
  function hits(a,b,c,ha,hb,hc,pad) {
    a.z=b.z=c.z=0;
    if(ha>=0 && hb>=0 && hc>=0) return match(a,b,c,pad);
    if(ha<0 && hb<0 && hc<0) return false;
    // Rotate until A is the single vertex on its side of the plane.
    if((ha<0)===(hb<0)) return hits(c,a,b,hc,ha,hb,pad);
    if((ha<0)===(hc<0)) return hits(b,c,a,hb,hc,ha,pad);
    edgeA.lerpVectors(a,b,ha/(ha-hb));
    edgeB.lerpVectors(a,c,ha/(ha-hc));
    return ha>=0 ? match(a,edgeA,edgeB,pad) :
      match(b,c,edgeA,pad) || match(c,edgeA,edgeB,pad);
  }
  return (world,x,y,touch=false)=>{
    const px=(x-world.width/2)/world.ppu,py=(world.centerY-y)/world.ppu;
    const pad=.08+(touch?1.8:.35)/world.ppu; // Ink outline plus a small CSS-pixel allowance.
    let found=false;
    root.traverseVisible(mesh=>{
      const data=solids.get(mesh);
      if(found || !data) return;
      // Use the last rendered pose, including the walls rising during upgrades.
      view.multiplyMatrices(world.camera.matrixWorldInverse,mesh.matrixWorld);
      const m=view.elements;
      m[12]-=px;m[13]-=py;
      if(!overlaps(data,m,pad)) return;
      const {position,vertex,runs}=data;
      const y=mesh.matrixWorld.elements;
      const height=v=>ground?y[1]*v.x+y[5]*v.y+y[9]*v.z+y[13]:1;
      // Fortifications keep a stable footprint as stones break. Tent
      // pennants, on the other hand, are only targets while raised.
      const range=respectDrawRange && mesh.geometry.drawRange;
      for(const run of runs) {
        if(!overlaps(run,m,pad)) continue;
        const start=range?Math.max(run.start,range.start):run.start;
        const end=range?Math.min(run.end,range.start+range.count):run.end;
        for(let i=start;i+2<end;i+=3) {
          a.fromBufferAttribute(position,vertex(i));
          b.fromBufferAttribute(position,vertex(i+1));
          c.fromBufferAttribute(position,vertex(i+2));
          const ha=height(a),hb=height(b),hc=height(c);
          if(ha<0 && hb<0 && hc<0) continue;
          a.applyMatrix4(view);b.applyMatrix4(view);c.applyMatrix4(view);
          if(hits(a,b,c,ha,hb,hc,pad)) {
            found=true;
            return;
          }
        }
      }
    });
    return found;
  };
}

export function keepPicker(root) {
  const onModel=modelPicker(root,true);
  return (world,keep,x,y,touch,modelOnly=false)=>{
    if(modelOnly) return onModel(world,x,y,touch);
    // The near portrait keep shifts toward the player, but its blocked
    // footprint stays at the same location in the simulation.
    const point=world.at(x,y);
    return Math.hypot(point.x-keep.x,point.z-keep.z)<=KEEP_RADIUS || onModel(world,x,y,touch);
  };
}
