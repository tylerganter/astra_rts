import * as T from "three";
import {floorAt} from "./land.js";
import {clamp,ROSTER} from "./battle.js";

// One small heightfield per terrain. Off-center shadows can cross a ridge,
// waterline or bridge even while the fighter stays on the near bank.
const receivers=new WeakMap();
function receiver(map) {
  if(receivers.has(map))return receivers.get(map);
  const w=2*Math.ceil((map.maxX+10)*3)+1,h=2*Math.ceil((map.maxZ+10)*3)+1;
  const data=new Uint8Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++) {
    const height=floorAt((i-(w-1)/2)/3,(j-(h-1)/2)/3,map);
    data[i+j*w]=Math.round(255*(clamp(height,-.327,5)+1)/6);
  }
  const result=new T.DataTexture(data,w,h,T.RedFormat);
  result.minFilter=result.magFilter=T.LinearFilter;
  result.needsUpdate=true;
  receivers.set(map,result);
  return result;
}

// Each articulated figure casts a single soft silhouette. Eight landmarks
// are projected from the actual pose matrices, including both ends of a
// bow, wing tips and the swinging flail. Combining the penumbrae in one
// fragment pass avoids dark seams and a second render of all the troops.
export function unitShadows(scene,capacity) {
  const shape=new T.PlaneGeometry(1,1,8,8).rotateX(-Math.PI/2);
  function channel(name,n=4){
    const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n);
    shape.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const sunlight=channel("sunlight",1);
  const joint=Array.from({length:8},(_,i)=>channel("anchor"+i));
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{ground:{value:null}},
    vertexShader:`
      uniform sampler2D ground;
      attribute float sunlight;
      attribute vec4 anchor0,anchor1,anchor2,anchor3,anchor4,anchor5,anchor6,anchor7;
      varying vec4 p0,p1,p2,p3,p4,p5,p6,p7;
      varying vec2 v,sole;
      varying vec3 weight;
      void main(){
        // The ground quad needs only four corners and a slope. Reuse
        // the instance columns for extents and footfall data so even a
        // device with 16 vertex inputs has room for all eight anchors.
        vec4 footprint=instanceMatrix[1];
        v=mix(instanceMatrix[0].xz,instanceMatrix[2].xz,position.xz+.5);
        p0=anchor0;p1=anchor1;p2=anchor2;p3=anchor3;
        p4=anchor4;p5=anchor5;p6=anchor6;p7=anchor7;
        vec2 forward=footprint.zw;
        sole=vec2(dot(v,vec2(forward.y,-forward.x)),dot(v,forward))/max(.001,footprint.x);
        weight=vec3(footprint.xy,sunlight);
        vec3 projected=instanceMatrix[3].xyz+vec3(v.x,0.,v.y);
        vec2 uv=.5+projected.xz*3./vec2(textureSize(ground,0));
        projected.y=texture2D(ground,uv).r*6.-.934;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(projected,1.);
      }`,
    fragmentShader:`
      varying vec4 p0,p1,p2,p3,p4,p5,p6,p7;
      varying vec2 v,sole;
      varying vec3 weight;
      float capsule(vec4 a,vec4 b){
        vec2 axis=b.xy-a.xy;
        float t=clamp(dot(v-a.xy,axis)/max(dot(axis,axis),.0001),0.,1.);
        vec4 p=mix(a,b,t);
        float d=length(v-p.xy)-p.z;
        return 1.-smoothstep(-p.w,p.w,d);
      }
      void main(){
        float mask=max(capsule(p0,p1),capsule(p2,p3));
        mask=max(mask,max(capsule(p0,p4),capsule(p0,p5)));
        mask=max(mask,max(capsule(p0,p6),capsule(p0,p7)));
        vec2 foot=sole*vec2(1.23,.944);
        float ambient=exp(-2.85*dot(foot,foot))*.641*weight.y;
        float alpha=ambient+(1.-ambient)*mask*mix(.26,.345,weight.y);
        vec4 ink=vec4(.076,.025,.175,alpha*smoothstep(0.,.21,weight.x));
        if(weight.z>0.){
          float d=length(sole)*.404;
          vec3 gold=mix(vec3(1.,1.,.78),vec3(1.,.79,.13),smoothstep(.15,.64,d));
          float halo=(1.-smoothstep(.18,1.,d))*weight.z;
          ink=mix(ink,vec4(gold,1.),halo);
        }
        gl_FragColor=ink;
      }`
  });
  const shadows=new T.InstancedMesh(shape,shade,capacity);
  shadows.name="Unit shadows";
  shadows.frustumCulled=false;shadows.count=0;
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(shadows);
  const mat=new T.Matrix4();
  let index,x,z,y,size,loX,hiX,loZ,hiZ,dx,dz;
  function project(k,mesh,height,front,radius,across=0,previous=0) {
    const m=mesh.instanceMatrix.array,j=16*(mesh.count-1-previous);
    landmark(k,m[j+12]+m[j]*across+m[j+4]*height+m[j+8]*front,
      m[j+13]+m[j+1]*across+m[j+5]*height+m[j+9]*front,
      m[j+14]+m[j+2]*across+m[j+6]*height+m[j+10]*front,radius);
  }
  function landmark(k,px,py,pz,radius) {
    const h=Math.max(0,py-y);
    const u=px-x+h*dx,v=pz-z+h*dz;
    const softness=.054+.081*h;
    const width=radius*size,margin=width+softness;
    joint[k].setXYZW(index,u,v,width,softness);
    loX=Math.min(loX,u-margin);hiX=Math.max(hiX,u+margin);
    loZ=Math.min(loZ,v-margin);hiZ=Math.max(hiZ,v+margin);
  }
  function share(k,source) {
    const a=joint[source];
    joint[k].setXYZW(index,a.getX(index),a.getY(index),a.getZ(index),a.getW(index));
  }
  function add(g,u,p,angle,r,s,glow,map,rank,armor) {
    const type=u.type,horse=type==="horse",smith=type==="smith",jelly=type==="jelly";
    const {hero,flying}=ROSTER[type],human=hero && !!g.forearm;
    if(!shadows.count)shade.uniforms.ground.value=receiver(map);
    index=shadows.count++;
    x=p.renderX;z=p.renderZ;y=p.floor;size=s;
    const sample=horse||flying||hero||smith?1.08:.65;
    const sx=clamp((floorAt(x+sample,z,map)-floorAt(x-sample,z,map))/(sample*2),-.209,.209);
    const sz=clamp((floorAt(x,z+sample,map)-floorAt(x,z-sample,map))/(sample*2),-.209,.209);
    // Keep the neighboring silhouettes readable at full formation
    // density by softening the low-angle moonlight across the ground.
    const slope=1+.91*sx+.568*sz;
    dx=.91/slope;dz=.568/slope;
    sunlight.setX(index,glow);
    const mass=flying?.118:jelly?.43:horse?1-.69*p.air:human?1-.71*p.swim:1;
    hiX=hiZ=r*s*(glow?2.55:1.4);loX=loZ=-hiX;
    if(flying||type==="leviathan") {
      const moth=type==="moth",phoenix=type==="phoenix",sea=type==="leviathan";
      const tip=moth?1.97:sea?1.39:2.4;
      project(0,g.body,0,0,phoenix?.461:.693);
      project(1,g.head,.091,.13,phoenix?.408:.552);
      project(2,g.body,0,-.47,.41);
      project(3,g.tail,0,-.38,sea?.269:.235);
      project(4,g.wingL,0,-.12,.345,-tip);
      project(5,g.wingR,0,-.12,.345,tip);
      project(6,g.wingL,0,-.762,.348,-tip*.72);
      project(7,g.wingR,0,-.762,.348,tip*.72);
    } else if(jelly) {
      project(0,g.body,-.12,0,.771);
      project(1,g.body,.418,0,.482);
      for(let j=2;j<8;j++)project(j,g.thread,-.99,.14,.135,0,j-2);
    } else {
      const sage=type==="sage",spore=type==="spore",pike=type==="pike";
      const width=smith?1.148:horse?.693:human?.387:hero?.54:sage?.846:.311+armor*.053;
      const cap=smith?.831:sage?.836:hero?.522:horse?.335:spore?.472:.355+armor*.041;
      project(0,g.body,horse?.733:human?.531:hero?.799:sage?.615:smith?.906:.535,0,width);
      project(1,g.head,.09,0,cap);
      if(horse) {
        project(2,g.weapon,.232,.21,.102);
        project(3,g.flail,0,1,.339+.059*rank);
        project(4,g.body,.608,-.811,.478);
        project(5,g.body,.807,.753,.439);
        project(6,g.body,.188,.614,.294);
        project(7,g.body,.189,-.662,.353);
      }else{
        if(type==="bow") {
          project(2,g.weapon,-.691,-.123,.062);
          project(3,g.weapon,.698,-.156,.062);
        }else if(smith){
          // See the two hammer faces move together, even on an oblique hit.
          const scale=rank===2?1.178:rank===1?1.082:1;
          const center=.969+.046*rank;
          project(2,g.weapon,center,0,.523*scale,-.487*scale);
          project(3,g.weapon,center,0,.523*scale,.487*scale);
        }else if(human){
          const top=type==="briar"?1.19:type==="marina"?.988:type==="khepri"?.832:.61;
          project(2,g.weapon,type==="briar"?-.826:type==="vesper"?-.205:-.385,0,.073);
          project(3,g.weapon,top,0,type==="vesper"?.157:.247);
        }else{
          const reach=hero?1.36:pike?2.016+rank*.224:sage?1.687:spore?.227:1.353+.124*rank;
          project(2,g.weapon,sage?-.88:0,0,.107);
          project(3,g.weapon,reach,0,hero?.205:pike?.104+rank*.064:spore||sage?.317:.096+rank*.081);
        }
        for(let i=0;i<2;i++) {
          if(g.tentacle) project(4+i,g.tentacle,-.751,.614,.192,0,3*i);
          else if(g.leg.geometry.attributes.articulation) {
            // The bent shin and ankle live in the vertex shader. Use the
            // same planted coordinates as footsteps, not an unbent joint.
            const wet=human?p.swim:0;
            landmark(4+i,(i?p.rx:p.lx)*(1-wet)+x*wet,i?p.ry:p.ly,
              (i?p.rz:p.lz)*(1-wet)+z*wet,hero?.148:.098);
          }else project(4+i,g.leg,smith?-.695:.092,.091,smith?.441:.33,0,i);
        }
        project(6,g.weapon,smith?.271:.012,0,smith?.377:.106);
        if(smith) project(7,g.fist,0,0,.424);
        else if(pike) project(7,g.ear,.516,-.309,.153);
        else if(armor && g.shield) project(7,g.shield,0,.076,.34);
        else if(type==="vesper") project(7,g.weapon,human?.61:1.133,0,human?.157:.159,0,1);
        else if(human) project(7,g.forearm,0,1,.119,0,1);
        else share(7,0);
      }
    }
    mat.set(loX,r*s,hiX,x, sx,mass,sz,y+.072, loZ,Math.sin(angle),hiZ,z, 0,Math.cos(angle),0,1);
    shadows.setMatrixAt(index,mat);
  }
  function finish(){
    for(const a of Object.values(shape.attributes)) if(a.isInstancedBufferAttribute){
      a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*shadows.count);a.needsUpdate=shadows.count>0;
    }
  }
  return {shadows,add,finish};
}
