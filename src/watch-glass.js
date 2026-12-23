import * as T from "three";
import {SEAT_COLORS} from "./team-colors.js";
import {bodyHeight} from "./targeting.js";
import {TAU} from "./geometry.js";
import {floorAt} from "./land.js";

const {sin,cos,PI}=Math;
const scale=.745;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const point=(x,y,z)=>new T.Vector3(x,y,z);

// Cords, light beads and the translucent fabric all move in this frame.
// The shoulder of a strand stays fixed at the rim of the glass bell.
const drift=`
  uniform float time;
  vec3 current(vec3 p) {
    float u=smoothstep(.0,2.82,-p.y);
    p.x+=u*(.23*sin(1.39*time+1.62*p.y)+.073*cos(2.15*time+2.87*p.y+p.x));
    p.z+=u*(.093*cos(.85*time+1.54*p.y+p.z));
    return p;
  }`;
const skin=`
  varying vec3 n;
  varying vec2 st;
  varying vec3 p;
  void main(){
    p=current(position);
    st=uv;
    n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

function dress(parent,geometry,uniforms,fragment,order,vertex=skin) {
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:drift+vertex,
    fragmentShader:`
      uniform float time;
      uniform vec3 team;
      varying vec3 n;
      varying vec2 st;
      varying vec3 p;
      void main() {
        ${fragment}
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=order;
  parent.add(mesh);
  return mesh;
}

function bell(parent,uniforms) {
  // A suspended light seen through several folds of organza.
  const bulb=new T.SphereGeometry(1,32,20).scale(.58,.64,.55).translate(0,.173,0);
  const shape=bulb.attributes.position;
  for(let i=0;i<shape.count;i++) {
    const x=shape.getX(i),y=shape.getY(i),z=shape.getZ(i);
    const r=.94+.115*cos(6*Math.atan2(x,z)+2.7*y)+.065*sin(14.6*y);
    shape.setXYZ(i,r*x,y,r*z);
  }
  bulb.computeVertexNormals();
  dress(parent,bulb,uniforms,`
    if(!gl_FrontFacing) discard;
    float light=pow(abs(normalize(n).z),.8);
    float flutes=.5+.5*sin(st.x*43.9823+.84*sin(st.y*11.+time));
    float flare=pow(light,4.)*(.37+.63*flutes);
    vec3 col=mix(vec3(.49,.001,.52),vec3(1.,.001,.66),light);
    col+=vec3(.52,.29,.67)*flare;
    gl_FragColor=vec4(col,.65+.32*light);`,2);
  const haze=dress(parent,new T.PlaneGeometry(2.99,3.46),uniforms,`
    float d=dot(st-.5,st-.5);
    gl_FragColor=vec4(1.,.001,.237,.61*exp(-d*24.));`,3,`
    varying vec2 st;
    void main(){
      vec4 m=modelViewMatrix*vec4(0.,.124,0.,1.);
      m.xy+=position.xy*.70;
      st=uv;
      gl_Position=projectionMatrix*m;
    }`);
  haze.material.blending=T.AdditiveBlending;
  const glass=new T.SphereGeometry(1.25,48,16,0,TAU,0,PI/2).scale(1,.767,1);
  dress(parent,glass,uniforms,`
    if(!gl_FrontFacing) discard;
    vec3 normal=normalize(n);
    float rim=pow(max(0.,1.-abs(normal.z)),2.);
    float ring=1.-smoothstep(.0,.061,p.y);
    float fold=pow(max(0.,cos(62.83185*st.x)),13.);
    float gleam=pow(max(0.,dot(normal,vec3(-.49,.72,.49))),29.);
    vec3 tint=mix(vec3(.014,.35,1.),vec3(1.,.012,.53),smoothstep(.0,.97,p.y));
    tint+=vec3(.65,.93,1.)*(.78*gleam+.14*fold);
    gl_FragColor=vec4(tint,.105+.41*rim+.13*fold+.28*ring+.46*gleam);`,3);
}

// Four gathered panels, each curling from the lamp out to a rippled hem.
// A bright, narrow fold borders the translucent section of each panel.
function silk(parent,uniforms) {
  const points=[],uv=[],indices=[],across=7,down=56;
  for(let j=0;j<4;j++) {
    const phase=j*TAU/4,length=3.07+.19*sin(j*4.28);
    for(let i=0;i<=down;i++) for(let k=0;k<=across;k++) {
      const t=i/down,s=k/across,edge=sin(PI*t)**.38;
      const pleat=26.7*t+phase*2.6+s*1.78;
      const r=.116+(.16+.49*edge+.194*sin(pleat)*edge)*s;
      const a=phase+3.11*t+.36*sin(8.2*t+phase)+.44*cos(pleat)*s;
      const y=.76-length*t+.083*s*cos(pleat+.72)*edge;
      const index=points.length/3;
      points.push(sin(a)*r,y,cos(a)*r);
      uv.push(s,t);
      if(i && k) {
        const prev=index-across-1;
        indices.push(prev-1,index-1,index,prev-1,index,prev);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  dress(parent,geo,uniforms,`
    vec3 view=normalize(n);
    float fold=1.-abs(view.z);
    float border=smoothstep(.855,.99,st.x);
    float stripe=.5+.5*cos(152.*st.y+st.x*4.);
    float f=smoothstep(.22,.94,st.y);
    vec3 silk=mix(vec3(1.,.004,.48),vec3(.19,.47,.91),f);
    silk+=mix(vec3(.048,.016,.18),vec3(.066,.345,.29),f)*(fold+.32*stripe+border);
    float opacity=(.54+.27*fold+.16*border)*(1.-.24*f);
    gl_FragColor=vec4(silk,opacity);`,1);
}

// Make all of the wire and lamps in two draws. Beads use the exact spline
// samples of the cable so they stay attached even under strong magnification.
function strands(parent,uniforms) {
  const wire=[],tangent=[],edge=[],lineIndex=[];
  const bulbs=[],corners=[],quadIndex=[];
  function bead(p,scale,seed) {
    const k=bulbs.length/3;
    for(let i=0;i<4;i++) {
      bulbs.push(p.x,p.y,p.z);
      corners.push(i%2?1:-1,i>1?1:-1,scale,seed);
    }
    quadIndex.push(k,k+1,k+2,k+1,k+2,k+3);
  }
  function cable(path,team=false) {
    for(let i=0;i<path.length;i++) {
      const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
      const k=wire.length/3;
      for(const side of [-1,1]) {
        wire.push(p.x,p.y,p.z);
        tangent.push(b.x-a.x,b.y-a.y,b.z-a.z);
        edge.push(side,team?1:0);
      }
      if(i) lineIndex.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const strands=10;
  for(let j=0;j<strands;j++) {
    const a=TAU*j/strands+.24,dx=sin(a),dz=cos(a),path=[];
    for(let i=0;i<=18;i++) {
      const angle=i*PI/36,r=1.255*sin(angle);
      const p=point(dx*r,.965*cos(angle),dz*r);
      path.push(p);
      if(i%4===2 && (i>3 || j%2===0)) bead(p,i===18?1.16:.83,a+i);
    }
    const length=2.75+.32*cos(j*2.9);
    for(let i=1;i<=30;i++) {
      const t=i/30;
      const p=point(dx*1.255+t*.106*sin(6.4*t+1.9*a),-length*t,dz*1.255+t*.114*cos(7.4*t+a));
      path.push(p);
      if(i%3===0) bead(p,i===30?1.22:.84+.124*cos(i+j),j+i*.387);
    }
    cable(path);
  }
  cable(Array.from({length:65},(_,i)=>point(sin(i*TAU/64)*1.257,0,cos(i*TAU/64)*1.257)),true);
  const lines=new T.BufferGeometry();
  lines.setAttribute("position",new T.Float32BufferAttribute(wire,3));
  lines.setAttribute("along",new T.Float32BufferAttribute(tangent,3));
  lines.setAttribute("uv",new T.Float32BufferAttribute(edge,2));
  lines.setIndex(lineIndex);
  dress(parent,lines,uniforms,`
    float alpha=mix(.63,.97,st.y)*(1.-.85*st.x*st.x);
    vec3 tint=mix(vec3(.027,.72,1.),team,st.y);
    gl_FragColor=vec4(tint,alpha*(.36+.64*smoothstep(-.91,.61,p.z)));`,4,`
    attribute vec3 along;
    varying vec3 p;
    varying vec2 st;
    void main() {
      p=current(position);
      vec4 m=modelViewMatrix*vec4(p,1.);
      vec4 end=modelViewMatrix*vec4(current(position+along),1.);
      vec2 t=normalize(end.xy-m.xy);
      m.xy+=vec2(-t.y,t.x)*uv.x*mix(.012,.029,uv.y);
      st=uv;
      gl_Position=projectionMatrix*m;
    }`);
  const lamps=new T.BufferGeometry();
  lamps.setAttribute("position",new T.Float32BufferAttribute(bulbs,3));
  lamps.setAttribute("lamp",new T.Float32BufferAttribute(corners,4));
  lamps.setIndex(quadIndex);
  dress(parent,lamps,uniforms,`
    float r=length(st);
    float aa=clamp(fwidth(r)*.57,.01,.42);
    float core=1.-smoothstep(.218-aa,.24+aa,r);
    float aura=exp(-4.7*r*r);
    vec3 c=mix(vec3(.002,.51,1.),vec3(.61,1.,1.),core);
    gl_FragColor=vec4(c,min(1.,.419*aura+1.21*core)*(.42+.58*smoothstep(-.92,.58,p.z)));`,5,`
    attribute vec4 lamp;
    varying vec3 p;
    varying vec2 st;
    void main() {
      p=current(position);
      vec4 m=modelViewMatrix*vec4(p,1.);
      float spark=pow(max(0.,cos(lamp.w+time*1.63)),12.);
      m.xy+=.129*lamp.xy*lamp.z*(1.+.32*spark);
      st=lamp.xy;
      gl_Position=projectionMatrix*m;
    }`);
}

function pool(mount,uniforms,map) {
  const geo=new T.PlaneGeometry(4.62,4.62,16,16).rotateX(-PI/2);
  const mesh=dress(mount,geo,uniforms,`
    float d=length(st-.5);
    float f=1.-smoothstep(.01,.49,d);
    vec3 light=mix(vec3(1.,.001,.62),vec3(.014,.64,1.),smoothstep(.15,.36,d));
    gl_FragColor=vec4(light,.254*f*f);`,-1,`
    varying vec2 st;
    void main(){
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`);
  mesh.material.blending=T.AdditiveBlending;
  let lastX,lastZ;
  return ({x,z})=>{
    if(x===lastX && z===lastZ) return;
    lastX=x;lastZ=z;
    const position=geo.attributes.position;
    for(let i=0;i<position.count;i++) {
      const h=Math.max(-.34,floorAt(x+position.getX(i)*scale,z+position.getZ(i)*scale,map));
      position.setY(i,(h+.082-bodyHeight("watch"))/scale);
    }
    position.needsUpdate=true;
    geo.computeBoundingSphere();
  };
}

export function watchJelly(scene,slot,map) {
  const sign=slot%2?-1:1;
  const mount=new T.Group(),jelly=new T.Group();
  scene.add(mount);mount.add(jelly);
  mount.name="watch-jelly";
  mount.scale.setScalar(scale);
  jelly.rotation.order="YXZ";
  const uniforms={time:{value:0},team:{value:new T.Color(SEAT_COLORS[slot])}};
  const splash=pool(mount,uniforms,map);
  silk(jelly,uniforms);
  bell(jelly,uniforms);
  strands(jelly,uniforms);
  return (time,portrait,point)=>{
    mount.visible=!!point;
    if(!point) return;
    splash(point);
    mount.position.set(point.x,bodyHeight("watch"),point.z);
    const t=uniforms.time.value=reduced.matches?sign:time+sign*3;
    jelly.rotation.y=portrait?-PI/2:0;
    jelly.scale.setScalar(portrait?.94:.918);
    jelly.rotation.x=portrait?-.432:-.382;
    jelly.position.y=.146*sin(t*1.476);
    jelly.rotation.z=.062*sin(t*1.48)-.058;
  };
}
