import * as T from "three";
import {TAU,randomStream} from "./geometry.js";
import {Ink} from "./ink.js";
import {bloom,paintedSprite} from "./stages.js";

const reduced=matchMedia("(prefers-reduced-motion: reduce)");

// Separate flat mirrors, with a small variation in the angle of each pane.
// Reflect the stage washes in view space so both cameras see the same lights.
function mirrors() {
  const position=[],normal=[],uv=[],finish=[],faces=[],rng=randomStream(712);
  const point=(i,j)=>{
    const a=i*TAU/24,b=j*TAU/24;
    return [Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)];
  };
  for(let j=0;j<12;j++) for(let i=0;i<24;i++) {
    const first=position.length/3;
    const n=point(i+.5,j+.5).map(x=>x+(rng()-.5)*.23),polish=rng();
    for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]) {
      position.push(...point(i+u,j+v));
      normal.push(...n);
      uv.push(u,v);
      finish.push(polish);
    }
    faces.push(first,first+1,first+2,first,first+2,first+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(position,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("polish",new T.Float32BufferAttribute(finish,1));
  g.setIndex(faces);
  const m=new T.ShaderMaterial({
    vertexShader:`
      attribute float polish;
      varying vec2 tile;
      varying vec3 light;
      void main(){
        tile=uv;
        vec3 n=normalize(normalMatrix*normal);
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        light=mix(vec3(.038,.016,.11),vec3(.19,.25,.52),smoothstep(-.25,.82,r.y));
        light+=vec3(.1,.66,.8)*smoothstep(.56,.98,dot(r,vec3(-.81,.14,.569)));
        light+=vec3(.69,.084,.36)*smoothstep(.57,.99,dot(r,vec3(.87,-.2,.45)));
        light+=vec3(.37,.23,.69)*smoothstep(.71,.98,dot(r,vec3(-.4,-.9,-.17)));
        float stripe=abs(r.y-.31*r.x-.24);
        light+=vec3(.63,.71,.86)*(1.-smoothstep(.01,.19,stripe));
        light+=vec3(1.,.92,.89)*smoothstep(.83,.99,dot(r,vec3(-.56,.81,.174)));
        light*=.43+1.26*polish;
        light+=vec3(.43,.48,.5)*smoothstep(.84,1.,polish);
        light*=.57+.43*smoothstep(0.,.53,n.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 tile;
      varying vec3 light;
      void main(){
        vec2 d=min(tile,1.-tile);
        vec2 aa=clamp(.45*fwidth(tile),.005,.35);
        vec2 pane=smoothstep(.051-aa,.051+aa,d);
        gl_FragColor=vec4(mix(vec3(.024,.009,.078),light,.23+.77*pane.x*pane.y),1.);
        #include <colorspace_fragment>
      }`
  });
  return new T.Mesh(g,m);
}

// Short foil curls on one side of the wire. Tint the front and back of
// each turn separately so they still read as spirals at board scale.
function streamers(parent,sign) {
  const position=[],colors=[],faces=[];
  for(const [i,tint] of ["#60e8e4","#fc82cc","#b996ff"].entries()) {
    const color=new T.Color(tint),turns=[4,6,5][i],count=turns*12;
    const first=position.length/3;
    for(let j=0;j<=count;j++) {
      const t=j/count,a=t*TAU*turns+i,depth=Math.cos(a);
      const x=sign*((i-1)*.41+.147*Math.sin(a)+.043*Math.sin(t*5+i));
      const y=-t*turns*.58;
      const c=color.clone().multiplyScalar(.65+.43*depth);
      for(const dy of [0,-.114*Math.min(1,(1.02-t)*9)]) {
        position.push(x,y+dy,.137*depth);
        colors.push(c.r,c.g,c.b);
      }
      const k=first+j*2;
      if(j) faces.push(k-2,k-1,k,k-1,k,k+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(position,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setIndex(faces);
  const curls=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  curls.position.set(sign*1.84,2.68,0);
  parent.add(curls);
  return curls;
}

function pendant(scene,sign,mirror) {
  const mount=new T.Group(),rig=new T.Group(),wire=new Ink();
  scene.add(mount);mount.add(rig);
  const curls=streamers(rig,sign);
  wire.pen=.016;
  wire.stem("#846ac3",[[0,1.23,0],[0,2.18,0],[sign*.89,2.68,0],[sign*2.4,2.69,0],[sign*3.06,2.88,-.22]],.036,.043,5,22);
  wire.drum("#684996",0,1.136,0,.133,.235,.185,9);
  wire.ring("#f8c58d",0,1.24,0,.144,.038,Math.PI/2);
  wire.orb("#9bebfa",0,1.38,0,.071);
  wire.ring("#afa7ed",0,1.68,0,.09,.025);
  wire.finish(rig);
  mirror.scale.setScalar(1.11);
  rig.add(mirror);
  const rim=new T.Mesh(mirror.geometry,new T.MeshBasicMaterial({color:"#24103d",side:T.BackSide}));
  rim.scale.setScalar(1.043);
  mirror.add(rim);
  bloom(rig,0,0,-.38,4.3,"#9571ff",.41);
  const glint=paintedSprite(rig,c=>{
    c.translate(.5,.5);
    c.beginPath();c.moveTo(0,-.49);
    for(let i=0;i<4;i++) {
      c.quadraticCurveTo(.026,-.032,.49,0);
      c.rotate(Math.PI/2);
    }
    c.fillStyle="#efffff";c.fill();
  },64,-.69,.58,.96,.91,1.11);
  return {mount,rig,curls,mirror,glint,sign};
}

export function disco(scene,terrain) {
  const large=terrain.scale>1,reach=large?40:terrain.slug==="prism"?13:14.3;
  const mirror=mirrors();
  const pair=[pendant(scene,-1,mirror),pendant(scene,1,new T.Mesh(mirror.geometry,mirror.material))];
  return (time,portrait)=>{
    for(const {mount,rig,curls,mirror,glint,sign} of pair) {
      const t=reduced.matches?0:time;
      mount.rotation.y=portrait?-Math.PI/2:0;
      // Keep the nearest streamers just inside the treeline. On the classic
      // board the northern light also has to clear the Powers button.
      // Moonlit Isle's near bridge reaches farther under the canopy.
      if(portrait) mount.position.set(terrain.slug==="isle" && sign<0?-18.3:sign*reach,4.61,sign*(large?27.7:12.48));
      else if(large) mount.position.set(sign*50.7,4.35,sign>0?-10.14:13.48);
      else mount.position.set(sign*25.15,4.35,sign>0?-6.15:14.9);
      rig.rotation.x=portrait?-.59:-.48;
      mirror.rotation.y=sign*(.57+t*.098);
      curls.rotation.z=.041*Math.sin(t*.91+sign);
      curls.scale.y=1+.018*Math.sin(t*.69+sign);
      glint.material.opacity=.21+.64*Math.max(0,Math.cos(t*.85+sign*1.51))**14;
    }
  };
}
