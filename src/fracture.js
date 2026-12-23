import * as T from "three";
import {randomStream} from "./geometry.js";
import {Masonry,tone,STONE,ROUGH} from "./masonry.js";
import {ease} from "./fortify.js";
import {KEEP_FALL} from "./keep-fall.js";


// Keep the intact crystals seamless. On impact, split their hexagonal
// walls at oblique cuts and close the newly exposed faces. Nothing is
// stretched and a spire's original point stays on its top fragment.
function cleave(glass) {
  const {position,color,prism}=glass.attributes;
  const pos=[],rgb=[],ids=[],chunks=[];
  const crystal=(p,col,ref)=>{
    pos.push(...p);rgb.push(...col);ids.push(ref);
  };
  const read=(attr,i)=>[attr.getX(i),attr.getY(i),attr.getZ(i)];
  const cutColor=[.61,.57,.94],endColor=[.82,.93,1.];
  for(const {base,edge,start,count} of glass.userData.facets) {
    const ref=prism.getX(start),step=count/6;
    const top=Math.max(...edge.map(p=>p[1]));
    const layers=Math.max(1,Math.ceil(top/1.71));
    let lower=base;
    const lid=(ring,down)=>{
      const mid=[0,1,2].map(axis=>ring.reduce((sum,p)=>sum+p[axis]/6,0));
      for(let j=0;j<6;j++){
        crystal(mid,endColor,-1);
        crystal(ring[down?(j+1)%6:j],cutColor,-1);
        crystal(ring[down?j:(j+1)%6],cutColor,-1);
      }
    };
    for(let i=1;i<=layers;i++) {
      const angle=ref*3.704+i*2.835,first=ids.length;
      const upper=i===layers?edge:base.map((p,j)=>{
        const t=(i+.27*Math.sin(j*Math.PI/3+angle))/layers;
        return p.map((v,k)=>v+t*(edge[j][k]-v));
      });
      lid(lower,true);
      for(let j=0;j<6;j++) {
        const next=(j+1)%6;
        const side=read(color,start+j*step+2);
        for(const point of [lower[j],lower[next],upper[next],lower[j],upper[next],upper[j]]) crystal(point,side,ref);
      }
      lid(upper,false);
      chunks.push([first,ids.length-first]);lower=upper;
    }
    const point=ids.length;
    lid(edge,true);
    for(let j=0;j<6;j++) for(let k=6;k<step;k++) {
      const i=start+j*step+k;
      crystal(read(position,i),read(color,i),ref);
    }
    chunks.push([point,ids.length-point]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  g.setAttribute("prism",new T.Float32BufferAttribute(ids,1));
  g.userData.chunks=chunks;
  g.computeVertexNormals();
  return g;
}

// The model builders batch complete piers, rock shelves, weapons and spires.
// Split large sections along existing primitive boundaries. A joint cannot
// separate two triangles that share a vertex. Small decorative parts stay
// attached to the masonry in their cell, including the window reveals.
function sections(g,glazing) {
  const {position}=g.attributes,ix=g.index?.array,limit=ix?.length??position.count;
  const last=ix?new Uint32Array(position.count):null;
  if(last) for(let i=0;i<limit;i++)last[ix[i]]=i;
  const parts=[],v=new T.Vector3(),size=new T.Vector3(),box=new T.Box3();
  function collect(start,end) {
    if(start>=end)return;
    const spans=new Map();
    let left=Infinity,right=-1,stop=start;
    for(let i=start;i<end;i++){
      const n=ix?ix[i]:i;
      left=Math.min(n,left);right=Math.max(n,right);
      stop=last?Math.max(stop,last[n]):end-1;
      if(i!==stop || (i+1)%3) continue;
      box.makeEmpty();
      for(let j=left;j<=right;j++)box.expandByPoint(v.fromBufferAttribute(position,j));
      const p=box.getCenter(v),s=box.getSize(size);
      // Use a coarser joint for the continuous raised wall around the court.
      const grid=glazing?0:Math.floor((p.x+.33)/2.32)+32*Math.floor((p.z+.64)/2.32)+
        1024*Math.floor((p.y+.2)/2.05)+((s.y>3 || s.x>4 || s.z>4)?65536:0);
      let piece=spans.get(grid);
      if(!piece) {
        piece={box:new T.Box3(),runs:[]};
        spans.set(grid,piece);parts.push(piece);
      }
      piece.box.union(box);
      const r=piece.runs;
      if(r.length && r[r.length-1]===left*3)r[r.length-1]=(right+1)*3;
      else r.push(left*3,(right+1)*3);
      left=Infinity;right=-1;
    }
  }
  let next=0;
  for(const [start,count] of g.userData.chunks??[]) {
    collect(next,start);collect(start,start+count);next=start+count;
  }
  collect(next,limit);
  return parts;
}

const turn=new T.Matrix4(),temp=new T.Vector3();
const saturate=x=>Math.min(1,Math.max(0,x));

// Compute the landing plane for each block in its final orientation. Weight,
// flight time and deflection are tied to the actual height of the part.
function trajectory(piece,p,rand,glass,faction) {
  const center=piece.box.getCenter(new T.Vector3()),size=piece.box.getSize(new T.Vector3());
  const {x,y,z}=center,height=Math.max(0,y);
  const radius=Math.hypot(x,z),high=saturate(height/6),large=size.length()>3;
  const slab=Math.max(size.x,size.z)>3.68 && size.y<.82;
  const anchor=piece.box.max.y<1.02 || slab && height<1.4;
  const tall=size.y>Math.max(2.2,size.x,size.z);
  const bearing=Math.atan2(x,z)+(rand()-.5)*(radius<1.7?3.6:1.34);
  const sx=Math.sin(bearing),sz=Math.cos(bearing);
  const axis=new T.Vector3(sz,(rand()-.5)*(tall?.21:.76),-sx).normalize();
  const angle=slab?.04+.066*rand():anchor?.037+.104*rand():tall?1.16+.52*rand():
    (large?.31:.54)+rand()*(large?.59:1.54);
  turn.makeRotationAxis(axis,angle);
  // Resting height follows a low mound. Heavy pieces stay near the footing.
  const pile=1-saturate(radius/5.15);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<piece.runs.length;i+=2) {
    for(let j=piece.runs[i];j<piece.runs[i+1];j+=3) {
      const h=temp.fromArray(p,j).sub(center).applyMatrix4(turn).y;
      min=Math.min(min,h);max=Math.max(max,h);
    }
  }
  const cap=slab?.19:glass?.34+pile*.76+rand()*.47:.06+.67*pile+rand()*.43;
  const rest=anchor?Math.min(height-.087,.48-max):Math.min(-min*.63+.29*pile,cap-max);
  const drop=Math.max(.02,height-rest);
  const duration=Math.min(1.03,Math.sqrt(2*drop/(faction===3?23:21))+.065+(tall?.096:0));
  const distance=(anchor?.066:glass?.35+high*1.77:.25+.88*high+(tall?.24:0))*(.55+.65*rand());
  // Narrow ribs and rails have no mass to support a long overhang.
  const sink=!anchor && !glass && (size.length()>3.5 || Math.min(size.x,size.z)<.12)?.31:0;
  // Failure starts at the front gate and travels up the supports. A flying
  // buttress hits before the suspended beacon over the crown.
  const start=.092+Math.min(.4,.054*height)+.049*(3.9-z)+.18*rand();
  const after=.14+.16*rand();
  Object.assign(piece,{center,axis,angle,drop:drop+sink,duration,start,after,
    dx:sx*distance,dz:sz*distance,jolt:Math.min(drop*.052,.145)*(large?.64:1)});
}

function tumble(piece,seconds,batch) {
  if(piece.still || seconds<piece.start)return false;
  const {center,axis,angle,drop,duration,after,dx,dz,runs,jolt}=piece;
  const t=seconds-piece.start,u=saturate(t/duration),v=saturate((t-duration)/after);
  const impact=4*v*(1-v);
  const pitch=angle*(u*(.29+.71*u)+.038*impact);
  turn.makeRotationAxis(axis,pitch);
  const e=turn.elements;
  const x=center.x,y=center.y,z=center.z;
  const slide=u*(.6+.32*u)+.08*(2-v)*v;
  const tx=x+dx*slide-e[0]*x-e[4]*y-e[8]*z;
  const ty=y-drop*u*u+jolt*impact-e[1]*x-e[5]*y-e[9]*z;
  const tz=z+dz*slide-e[2]*x-e[6]*y-e[10]*z;
  const {p,n,c,points,normals,colors}=batch,shade=1-.51*ease((u-.35)*1.26+v*.24);
  for(let k=0;k<runs.length;k+=2)for(let i=runs[k];i<runs[k+1];i+=3) {
    const px=p[i],py=p[i+1],pz=p[i+2],nx=n[i],ny=n[i+1],nz=n[i+2];
    points[i]=e[0]*px+e[4]*py+e[8]*pz+tx;
    points[i+1]=e[1]*px+e[5]*py+e[9]*pz+ty;
    points[i+2]=e[2]*px+e[6]*py+e[10]*pz+tz;
    normals[i]=e[0]*nx+e[4]*ny+e[8]*nz;
    normals[i+1]=e[1]*nx+e[5]*ny+e[9]*nz;
    normals[i+2]=e[2]*nx+e[6]*ny+e[10]*nz;
    if(colors) {
      colors[i]=c[i]*shade;colors[i+1]=c[i+1]*shade;colors[i+2]=c[i+2]*(.13+.87*shade);
    }
  }
  piece.still=v===1;
  return true;
}


// The inner courses of stone only become visible when the wall opens.
// Build these once on defeat, using each court's own facing stone. Most
// of the footing remains in place. High fragments bury themselves in it.
function fillRuin(parent,faction,expanded) {
  const colors=[
    [0x192044,0x39406a,0x1d5e64,0x509670],
    [0x31203d,0x684961,0xa35582,0xeaa6cc],
    [0x15244e,0x494979,0x22759c,0x56b2bb],
    [0x462634,0x874135,0xa36443,0xd48836]
  ][faction];
  const radius=expanded?4.81:3.63;
  const rand=randomStream(60622+faction);
  const rock=new Masonry(42821),pieces=[];
  // The masonry is authored in its final resting pose. Give every brick
  // its own launch time and a short, low arc from the collapsing wall.
  let first=0;
  function stone(theta,d,loose=false) {
    const start=.32+.73*rand()+.26*rand()*(1-d/radius)-.095*Math.cos(theta);
    const spread=loose?.82+1.24*rand():.06+rand()*.57;
    const end=rock.positions.length;
    pieces.push({first,end,start,dt:.38+.29*rand(),x:Math.sin(theta)*spread,
      z:Math.cos(theta)*spread,h:loose?.095:.28+.43*rand(),arc:loose?.5+rand()*.8:.25+rand()*.26});
    first=end;
  }
  // Broad, near-black core under the cracked faces. The second ring is
  // discontinuous and lower on the side of the entrance.
  rock.rock(colors[0],0,-.26,0,radius*.89,.87,radius*.83,.8);
  first=rock.positions.length;
  for(let i=0;i<159;i++) {
    const theta=i*2.399963+.67*rand();
    const v=Math.sqrt((i+.21)/159);
    const d=radius*v*(.88+.29*rand()+.091*Math.sin(theta*3+.94));
    const s=Math.sin(theta),c=Math.cos(theta),x=s*d,z=c*d;
    const path=1-.61*saturate(.87*c+.27-.44*Math.abs(x));
    const h=path*(.85-.7*v*v);
    const r=(.23+.84*rand())*(1.15-.69*v);
    const col=colors[rand()<.12?2:rand()<.64?1:0];
    const tint=tone(col,.68+.69*rand());
    const y=h-r*(.14+.61*rand())-.095;
    if(i%3===0)rock.box(tint,x,y,z,1.92*r,.91*r,1.21*r,STONE,theta,.9*rand()-.45,.82*rand()-.41);
    else rock.rock(tint,x,y,z,1.36*r,r*.92,r,theta+.76*rand());
    if(i%11===0 && d<radius*.92)
      rock.rock(tone(colors[3],.49+rand()*.53),x,y+r*.41,z,.28*r,.85*r,.55*r,theta,ROUGH);
    stone(theta,d);
  }
  for(let i=0;i<51;i++) {
    const a=6.28*rand(),d=radius*(1+.247*rand()),r=.036+.191*rand();
    rock.rock(tone(colors[i%3],.91),d*Math.sin(a),.03,d*Math.cos(a),1.38*r,.78*r,r,a,ROUGH);
    stone(a,d,true);
  }
  const mound=rock.mesh(parent,"wall-core",true);
  // Hidden beneath the intact court until the first breach. The
  // foundation already surrounds this layer when the roof drops.
  mound.visible=false;
  const attr=mound.geometry.attributes.position,p=attr.array,base=p.slice();
  attr.setUsage(T.DynamicDrawUsage);
  mound.geometry.boundingSphere=new T.Sphere(new T.Vector3(),9);
  return seconds=>{
    if(seconds<.29)return;
    mound.visible=true;
    let update=false;
    for(const b of pieces) {
      if(b.done)continue;
      const t=(seconds-b.start)/b.dt;
      if(t<0&&b.hidden)continue;
      b.hidden=t<0;
      const u=saturate(t);
      const fall=b.hidden?-3:(1-u)*(b.h+4*u*b.arc);
      const travel=(1-u)*(1-.38*u);
      for(let i=b.first;i<b.end;i+=3) {
        p[i]=base[i]-b.x*travel;p[i+1]=base[i+1]+fall;p[i+2]=base[i+2]-b.z*travel;
      }
      b.done=u===1;update=true;
    }
    if(update)attr.needsUpdate=true;
  };
}

// Keep the overhead to one additional draw for the rubble. The falling blocks are only simulated
// for the two seconds in which they can actually move. A finished ruin is
// ordinary static geometry and the match state is never modified.
function prepare(root,faction) {
  root.updateWorldMatrix(true,true);
  const rand=randomStream(84632+53*faction);
  const inverse=new T.Matrix4().copy(root.matrixWorld).invert();
  const whole=root.children.filter(m=>!m.isSprite && !m.userData.emitter).map(m=>[m,m.visible]);
  const broken=new T.Group(),moving=[];
  broken.name="fallen-keep";
  root.traverseVisible(m=>{
    const glass=!!m.userData.crystal;
    if(!m.isMesh || m.isSprite || (!glass && m.material.transparent) || m.material.side===T.BackSide)return;
    const g=glass?cleave(m.geometry):m.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
    g.boundingSphere=new T.Sphere(new T.Vector3(0,3,0),13);
    const {position,normal,color}=g.attributes;
    if(!normal)g.computeVertexNormals();
    const shell=new T.Mesh(g,m.material);
    shell.renderOrder=m.renderOrder;shell.castShadow=m.castShadow;shell.receiveShadow=m.receiveShadow;
    shell.name=m.name+"-fall";
    broken.add(shell);
    const batch={points:position.array,normals:g.attributes.normal.array,colors:color?.array,
      p:position.array.slice(),n:g.attributes.normal.array.slice(),c:color?.array.slice(),
      attrs:[position,g.attributes.normal,color].filter(Boolean),parts:sections(g,glass)};
    for(const attr of batch.attrs)attr.setUsage(T.DynamicDrawUsage);
    for(const part of batch.parts)trajectory(part,batch.p,rand,glass,faction);
    moving.push(batch);
  });
  const expanded=root.children.some(child=>child.name==="archer-gallery" && child.visible);
  const rubble=fillRuin(broken,faction,expanded);
  root.add(broken);
  return {whole,broken,moving,rubble};
}
export function fracture(root,faction) {
  let model;
  return progress=>{
    if(progress<0) {
      if(!model)return;
      for(const [m,show] of model.whole)m.visible=show;
      model.broken.removeFromParent();
      for(const m of model.broken.children)m.geometry.dispose();
      model=null;
      return;
    }
    model??=prepare(root,faction);
    for(const [m] of model.whole)m.visible=false;
    model.rubble?.(progress*KEEP_FALL);
    for(const batch of model.moving) {
      let changed=false;
      for(const piece of batch.parts)if(tumble(piece,progress*KEEP_FALL,batch))changed=true;
      if(changed)for(const a of batch.attrs)a.needsUpdate=true;
    }
    if(progress===1) {
      model.moving.length=0;model.rubble=null;
    }
  };
}
