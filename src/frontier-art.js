import * as T from "three";
import {Ink,arc,cream} from "./ink.js";
import {randomStream,TAU} from "./geometry.js";

// Buried murals orient a player looking at just one stretch of a road.
// They are part of the ground texture, underneath every unit and marker.
export function murals(c,map) {
  const dot=(x,y,r)=>{
    c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  };
  function imprint(x,z,size,angle,draw) {
    c.save();c.translate(x,z);c.rotate(angle);c.scale(size,size);
    c.lineWidth=.035;c.lineJoin="round";draw();c.restore();
  }
  function dragonfly() {
    c.strokeStyle="#64ffda52";c.fillStyle="#97ffe720";
    for(const s of [-1,1]) for(const j of [-1,1]) {
      c.beginPath();c.moveTo(.07*s,0);
      c.bezierCurveTo(.5*s,-.19*j,.95*s,-1.09*j,1.1*s,-.7*j);
      c.bezierCurveTo(1.31*s,-.26*j,.55*s,.06*j,.07*s,0);
      c.fill();c.stroke();
    }
    c.fillStyle="#ecff9680";
    for(let i=0;i<7;i++) dot(0,-.36+i*.245,.096-i*.009);
  }
  function crown() {
    c.fillStyle="#ffba5a56";c.strokeStyle="#ffed9c8b";
    c.beginPath();
    for(const [x,z] of [[-.72,.48],[-1,-.4],[-.42,.04],[0,-.73],[.42,.04],[1,-.4],[.72,.48]]) c.lineTo(x,z);
    c.closePath();c.fill();c.stroke();
    c.beginPath();c.moveTo(-.68,.63);c.lineTo(.68,.63);c.stroke();
    c.fillStyle="#7c255aab";
    c.beginPath();c.moveTo(0,-.18);c.lineTo(.15,.09);
    c.lineTo(0,.3);c.lineTo(-.15,.09);c.closePath();c.fill();
    c.fillStyle="#ffed9ca3";
    dot(0,-.92,.087);dot(-1.1,-.55,.081);dot(1.1,-.55,.081);
    arc(24,(a,i)=>{
      const x=Math.sin(a),z=Math.cos(a),r=i%3?1.41:1.61;
      c.beginPath();c.moveTo(1.275*x,1.275*z);c.lineTo(r*x,r*z);c.stroke();
    });
  }
  function stars() {
    c.strokeStyle="#baacff70";c.fillStyle="#caf7feaf";
    const stars=[[-1.8,.38],[-1.21,.57],[-.81,-.36],[-.12,-.65],[.34,.26],[.87,-.2],[1.47,-.31],[1.91,.11]];
    c.beginPath();
    for(const [x,z] of stars) c.lineTo(x,z);
    c.stroke();
    for(const [i,[x,z]] of stars.entries()) {
      if(i%3) dot(x,z,.06);
      else {
        c.beginPath();arc(8,(a,j)=>{
          const r=j%2?.057:.19;
          c.lineTo(x+r*Math.cos(a),z+r*Math.sin(a)*1.3);
        });c.fill();
      }
    }
  }
  function sundial() {
    c.strokeStyle="#ffcf6885";c.fillStyle="#ffbd5c41";
    for(const r of [.51,.72,1.14]) {
      c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
    }
    dot(0,0,.43);
    arc(18,(a,i)=>{
      c.save();c.rotate(a);
      c.beginPath();c.moveTo(-.077,.806);c.lineTo(0,i%3?1.023:1.43);
      c.lineTo(.077,.806);c.closePath();c.fill();
      if(i%3===0) c.stroke();
      c.restore();
    });
  }
  function echo() {
    c.lineCap="round";
    for(let i=0;i<5;i++) {
      c.strokeStyle=i%2?"#b880ff83":"#80f9ff8b";
      const a=.54+.41*i;
      c.beginPath();c.arc(0,0,.313+.166*i,a,a+TAU*.69);c.stroke();
    }
    c.fillStyle="#fffad47d";dot(0,0,.171);
  }
  if(map.slug==="delta") imprint(0,1,2.81,.28,sundial);
  if(map.slug==="crown") imprint(0,0,2.96,0,crown);
  for(const s of [-1,1]) {
    if(map.slug==="fen") {
      imprint(s*15,s*5.8,2.14,s*.39,dragonfly);
      imprint(s*34,s*16.5,1.65,-s*.47,dragonfly);
    } else if(map.slug==="delta") {
      imprint(32*s,4.8,1.97,s*.14,sundial);
    } else if(map.slug==="basin") {
      for(const d of [-1,1]) {
        imprint(13*s,3.61*d,1.63,s*d,echo);
        imprint(32*s,13*d,2.21,-s*d,echo);
      }
    } else if(map.slug==="rift") {
      imprint(s*12,s*3.5,2.15,-.41,stars);
      imprint(s*36,s*9.1,2.65,.82,stars);
      imprint(s*11,s*22,1.74,.22,stars);
    }
  }
}

// Only water carries raised landmarks. Leave all traversable ground (and
// every bridge) clear, and keep the silhouettes below flying creatures.
function lily(k) {
  k.pen=.035;
  k.orb("#207c7d",0,.07,0,.99,.102,.9,0,0,0,12);
  arc(7,a=>{
    k.orb("#7dce81",.58*Math.sin(a),.14,.58*Math.cos(a),.277,.118,.58,-.16,a,0,7);
    k.orb("#57e7bb",.32*Math.sin(a),.29,.32*Math.cos(a),.22,.14,.45,-.48,a,0,8);
  });
  k.orb("#e4fc64",0,.48,0,.31);
  k.orb(cream,-.055,.66,.018,.19);
}

function amber(k) {
  k.pen=.041;
  k.drum("#644070",0,.12,0,.91,1.15,.35,7);
  for(let i=-2;i<=2;i++) {
    const h=1.43-.31*Math.abs(i);
    k.group(i*.37,h*.25,.13*Math.abs(i),0,()=>{
      k.drum(i%2?"#df597e":"#ff9249",0,.24,0,.287,.18,h*.76,5);
      k.drum(i%2?"#ffa44e":"#ffcf6f",0,.24+h*.57,0,.01,.287,h*.38,5);
    },1,0,-i*.325);
  }
  k.ring("#ffbf86",0,.32,0,.88,.058,Math.PI*.5);
}

function planet(k) {
  k.pen=.045;
  k.orb("#6755b8",0,.91,0,.81,.78,.81,0,0,0,16);
  k.orb("#afa6fe",-.18,1.33,.06,.562,.35,.52,-.31,0,.19);
  k.ring("#efaff0",0,.91,0,1.26,.102,.5,-.39,0,28);
  k.ring("#b7ebfa",0,.91,0,1.53,.043,.5,-.39,0,28);
  k.orb("#e7cbfe",1.42,.91,.58,.174);
}

// Half-submerged brass sun wheels and clusters of echo rings. Both sit
// below the bridges, away from playable sites and their capture markers.
function sundisk(k) {
  k.pen=.035;
  k.orb("#994351",0,.08,0,.937,.295,.88);
  k.ring("#f9b044",0,.451,0,.731,.12,-1);
  k.orb("#ffdf7d",0,.494,0,.458,.226,.458,-.57);
  arc(8,a=>k.box("#ffac59",.803*Math.cos(a),.50+.342*Math.sin(a),-.658*Math.sin(a),
    .211,.211,.211,0,.5,.77));
}
function chime(k) {
  k.pen=.023;
  for(let i=0;i<3;i++) k.ring(i===1?"#bb84fb":"#78d7e9",0,.231+i*.35,0,.843-i*.236,.061,-1.39,i*.71);
  k.orb("#ffeab3",0,.449,0,.226);
}

export function islands(scene,map,riverX) {
  const k=new Ink();
  function island(channel,z,s,make) {
    k.group(riverX(z,channel),-.33,z,0,()=>make(k),s);
  }
  for(const d of [-1,1]) {
    if(map.slug==="fen") {
      island(map.channels[0],d*6-1.31,1.04,lily);
      island(map.channels[0],d*18.6,.86,lily);
    } else if(map.slug==="crown") {
      const channel=map.channels[d>0?1:0];
      island(channel,-6*d,1.21,amber);
      island(channel,19*d,.79,amber);
    } else if(map.slug==="delta") {
      const channel=map.channels[d>0?1:0];
      island(channel,-12,1.14,sundisk);
      island(channel,15.56,.83,sundisk);
    } else if(map.slug==="basin") {
      island(map.channels[0],16.13*d,1.08,chime);
    } else if(map.slug==="rift") {
      island(map.channels[d>0?2:0],11*d,.83,planet);
    }
  }
  if(map.slug==="rift") island(map.channels[1],0,1.25,planet);
  k.finish(scene);
}

// Billboards share a single draw call. Clock comes from the water so a
// reduced-motion preference freezes both the eddies and the fireflies.
export function fireflies(scene,time) {
  const rng=randomStream(7245),verts=[],corners=[],indices=[];
  for(let i=0;i<42;i++) {
    const x=(rng()-.5)*97,z=(rng()-.5)*60;
    for(let n=0;n<6;n++) {
      const cx=x+5*rng()-2.5,cz=z+4*rng()-2,y=.26+rng()*.85;
      const offset=verts.length/3,phase=rng()*TAU;
      for(let j=0;j<4;j++) {
        verts.push(cx,y,cz);
        corners.push(j%2?1:-1,j>1?1:-1,phase);
      }
      indices.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(verts,3));
  g.setAttribute("corner",new T.Float32BufferAttribute(corners,3));
  g.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
    vertexShader:`
      attribute vec3 corner;
      uniform float time;
      varying vec2 uv0;
      varying float blink;
      void main(){
        uv0=corner.xy;
        float t=time*.93+corner.z;
        blink=.3+.29*sin(t+corner.z)+.1*sin(t*.84);
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=vec2(.27*sin(t),.16*cos(1.44*t))+.54*uv0;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying float blink;
      void main(){
        float d=dot(uv0,uv0);
        float a=clamp(blink,0.,1.)*(exp(-6.*d)*.58+exp(-57.*d)*1.22);
        gl_FragColor=vec4(.87,1.,.22,a);
        #include <colorspace_fragment>
      }`
  });
  scene.add(new T.Mesh(g,material));
}
