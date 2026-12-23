import * as T from "three";
import {Masonry,ROUGH,PLAIN,tone} from "./masonry.js";
import {randomStream,TAU} from "./geometry.js";

// The surface is dry volcanic tuff. Pits have a dark floor, a chipped lip
// and a shallow outside slope. Generate a tile once; use the height field
// for local relief, never as a source of specular highlights.
function clinkerMap() {
  const size=512,rng=randomStream(712432);
  const noise=Float32Array.from({length:65536},()=>rng()-.5);
  const sample=(x,y,step)=>{
    const side=size/step;
    x/=step;y/=step;
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const at=(i,j)=>noise[(i%side)+256*(j%side)];
    return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
  };
  const height=new Float32Array(size*size);
  const pore=new Float32Array(size*size);
  const data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    height[i+j*size]=.56+.21*sample(i,j,32)+.24*sample(i,j,16)+.27*sample(i,j,8)
      +.21*sample(i,j,4)+.19*sample(i,j,2)+.174*(rng()-.5);
  }
  for(let i=0;i<5300;i++) {
    const x=rng()*size,y=rng()*size;
    const w=.62+Math.pow(rng(),6)*4.8+(i%39===0?5.31:0),h=w*(.56+.53*rng());
    const depth=.26+.71*rng();
    for(let dy=Math.floor(-h*1.36);dy<h*1.36;dy++) for(let dx=Math.floor(-w*1.36);dx<w*1.36;dx++) {
      const k=(Math.floor(x+dx)&511)+(Math.floor(y+dy)&511)*size;
      const distance=Math.hypot(dx/w,dy/h)+height[k]*.68-.338;
      const rim=Math.max(0,1-Math.abs(distance-1)*4.4)*.28;
      const pit=Math.min(1,Math.max(0,1-distance)*2.116);
      height[k]+=(rim-.38*pit)*depth;
      pore[k]=Math.max(pore[k],pit*depth);
    }
  }
  const pack=v=>Math.max(0,Math.min(255,Math.round(255*v)));
  for(let i=0;i<height.length;i++) {
    const x=i%size,y=Math.floor(i/size);
    data[i*4]=pack(height[i]);
    data[i*4+1]=pack(.664+.49*sample(x,y,64)+.352*sample(x,y,16)+.33*sample(x,y,4));
    data[i*4+2]=pack(pore[i]);
    data[i*4+3]=255;
  }
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);
  map.anisotropy=4;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

let surface;
function tuffMaterial(minerals) {
  const origins=minerals.map(pair=>new T.Vector3(...pair[0]));
  const deltas=minerals.map((pair,i)=>new T.Vector3(...pair[1]).sub(origins[i]));
  const material=new T.MeshLambertMaterial({map:clinkerMap(),vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide});
  material.name="matte-volcanic-tuff";
  material.onBeforeCompile=shader=>{
    const header="varying vec3 cliffP,cliffN;\n";
    shader.vertexShader=header+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ncliffP=position;cliffN=normal;");
    shader.uniforms.mineralOrigin={value:origins};
    shader.uniforms.mineralDelta={value:deltas};
    const count=minerals.length;
    const sources=`uniform vec3 mineralOrigin[${count}], mineralDelta[${count}];\n`;
    shader.fragmentShader=header+sources+shader.fragmentShader.replace("#include <map_fragment>",`
      vec3 axis=pow(abs(cliffN),vec3(5.));
      axis/=max(.001,dot(axis,vec3(1.)));
      vec3 p=cliffP*.278;
      p.y+=p.x*.236;
      vec3 grit=texture2D(map,p.zy).rgb*axis.x+texture2D(map,p.xz).rgb*axis.y+texture2D(map,p.xy).rgb*axis.z;
      vec3 crust=texture2D(map,vMapUv*.413).rgb;
      float shade=clamp(.61+grit.r*.57+(grit.g-.61)*.58+(crust.r-.51)*.46-grit.b*.79-crust.b*.45,.105,1.35);
      float dust=smoothstep(.28,.90,cliffN.y)*(.27+.43*crust.g);
      diffuseColor.rgb*=shade*mix(vec3(1.23,1.15,.88),vec3(1.27,1.54,1.24),dust);
      float relief=grit.r*.045+crust.r*.054-grit.b*.034-crust.b*.029;
    `).replace("#include <normal_fragment_maps>",`
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 r1=cross(dy,normal),r2=cross(normal,dx);
      float det=dot(dx,r1);
      vec3 delta=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);
      normal=normalize(max(abs(det),.0000001)*normal-delta);
    `).replace("#include <opaque_fragment>",`
      #if NUM_DIR_LIGHTS == 0
        outgoingLight=diffuseColor.rgb*(.45+.64*max(0.,dot(normal,normalize(vec3(-.62,.75,.21)))));
      #endif
      // Every emissive vein is a short line light. Use the same endpoints
      // as the inlaid rods, so illumination follows the cut around a corner.
      float d2=9.;
      if(cliffP.y>3.53 && abs(cliffP.x)<3.03) {
        for(int i=0;i<${count};i++){
          vec3 u=cliffP-mineralOrigin[i],v=mineralDelta[i];
          vec3 r=u-clamp(dot(u,v)/max(dot(v,v),.00001),0.,1.)*v;
          d2=min(d2,dot(r,r));
        }
      }
      float luminous=.53*exp(-24.*d2)+.13*exp(-5.2*d2);
      float below=1.-smoothstep(-.82,.52,cliffN.y);
      float forge=exp(-.23*pow(abs(cliffP.y-4.69),2.))*(.36+below*.95);
      outgoingLight+=shade*(vec3(.016,.79,.94)*luminous+vec3(.194,.029,.011)*forge);
      #include <opaque_fragment>`);
  };
  return material;
}

// Even the fallen fragments keep their UVs and hard, unshared face normals.
export class Tuff extends Masonry {
  minerals=[];
  inlay(k,path) {
    const shifted=([x,y,z])=>[x,y+.047,z+.059];
    this.cut();
    k.cut();
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i];
      const r=.071-.039*i/path.length;
      this.rod("#381c30",a,b,r+.061,r+.057,6,ROUGH);
      k.rod("#36fffb",shifted(a),shifted(b),r+.014,r+.009,7,PLAIN);
      this.minerals.push([shifted(a),shifted(b)]);
    }
  }
  triangle(color,a,b,c,west=false) {
    this.face(color,west?[a,c,b]:[a,b,c],ROUGH);
  }
  finish(parent) {
    const mesh=this.mesh(parent,"volcanic-overhang",true);
    const {uv,position,normal}=mesh.geometry.attributes;
    for(let i=0;i<uv.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
      uv.setXY(i,nx>ny && nx>nz?z*.45:x*.45,ny>nx && ny>nz?z*.45:(y+x*.233)*.45);
    }
    mesh.material=surface??=tuffMaterial(this.minerals);
    return mesh;
  }
  // Separate blocks of denser lava remain proud of the eroded ash bed.
  block(x,y,z,w,h,d,angle,color) {
    this.cut();
    this.group(x,y,z,angle,()=>{
      const n=7,random=this.random;
      const corners=Array.from({length:n},(_,i)=>{
        const a=(i+random()*.21)*TAU/n;
        const r=.84+.26*random();
        return [Math.sin(a)*w*r,Math.cos(a)*d*r,random()-.5];
      });
      const ring=(level,scale,rough)=>corners.map(([x,z,offset])=>{
        const extent=scale+rough*(random()-.5);
        return [x*extent,h*(level+offset*.172+.057*random())-x*.224,z*extent];
      });
      const lo=ring(-.61,.91,.176),waist=ring(.21,1,.112),cap=ring(.5,.786,.217);
      const middle=[-.13*w,.546*h,-.09*d];
      for(let i=0;i<n;i++) {
        const j=(i+1)%n;
        const face=tone(color,.77+random()*.33);
        this.face(face,[lo[i],lo[j],waist[j],waist[i]],ROUGH,[.48,.48,1,1]);
        this.face(color,[waist[i],waist[j],cap[j],cap[i]],ROUGH);
        this.triangle(tone(color,1.13),cap[i],cap[j],middle);
      }
      this.face(tone(color,.38),lo.reverse(),ROUGH);
    });
  }
}
