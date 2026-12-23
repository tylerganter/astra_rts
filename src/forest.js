import * as T from "three";
import {TAU,randomStream} from "./geometry.js";
import {height,shore} from "./land.js";
import {groveLights,lampsGLSL} from "./terrain-lights.js";
import {terrainGrain} from "./terrain-grain.js";

const {sin,cos,PI}=Math;
const point=(x,y,z)=>new T.Vector3(x,y,z);
const color=c=>new T.Color(c);
const lichen=["#4177d1","#7841c6","#2b9e9d","#7749c8","#463ae4"];
const kites=["#f75ec7","#48efef","#c1f566","#b175f7","#fe8877"];
const indigo=color("#261449"),night=color("#190f37");

// Pick out the lit side of the bark without losing the dark silhouettes
// of the pointed crowns. Tiny grooves catch the uplight unevenly.
function canopy(lights) {
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,lights.uniforms,{bark:{value:terrainGrain()}});
    shader.vertexShader='varying vec3 stem;\n'+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      stem=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader=lampsGLSL+'uniform sampler2D bark;varying vec3 stem;\n'+shader.fragmentShader
      .replace("#include <opaque_fragment>",`
        vec3 n=normalize(cross(dFdx(stem),dFdy(stem)));
        vec2 uv=stem.xz*.54+vec2(-.073,.043)*stem.y;
        vec3 flecks=texture2D(bark,uv).rgb;
        vec3 spill=spillAt(stem.xz);
        float key=.62+.38*dot(n,normalize(vec3(.43,-.46,.61)));
        float value=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        float textureLight=.86+dot(flecks-.5,vec3(.68,1.13,.66));
        float sheen=(.019+.86*key*key)*smoothstep(.028,.142,value);
        outgoingLight+=spill*sheen*max(.14,textureLight)*(1.-smoothstep(.42,.94,value));
        #include <opaque_fragment>`);
  };
  return material;
}

// Each line of trees bakes down to one colored mesh and one batch of soft
// light halos. The moonlit side of the bark is painted into the vertices.
class Grove {
  constructor() {
    this.vertices=[];this.paint=[];this.indices=[];
    this.lamps=[];this.glow=[];this.offsets=[];this.faces=[];
  }
  vertex(p,c) {
    this.paint.push(c.r,c.g,c.b);
    this.vertices.push(p.x,p.y,p.z);
    return this.vertices.length/3-1;
  }
  halo(p,c,r,along=-1) {
    const n=this.lamps.length/3;
    for(let i=0;i<4;i++) {
      this.lamps.push(p.x,p.y,p.z);
      this.glow.push(c.r,c.g,c.b);
      this.offsets.push(i%2?1:-1,i>1?1:-1,r,along);
    }
    this.faces.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  // A tapered spine with fluted bark. The same curve is used to wind the
  // electric rope and to locate the attachment points for the hanging gems.
  stem(path,radius,c,sides,steps,wash=null) {
    const frames=path.computeFrenetFrames(steps,false);
    const first=this.vertices.length/3;
    const v=point(0,0,0),tint=new T.Color();
    for(let i=0;i<=steps;i++) {
      const t=i/steps,p=path.getPointAt(t),r=radius(t);
      for(let j=0;j<sides;j++) {
        const a=j*TAU/sides;
        const bump=wash?1+.039*sin(5*a+t*3):1;
        v.copy(p).addScaledVector(frames.normals[i],cos(a)*r*bump)
          .addScaledVector(frames.binormals[i],sin(a)*r*bump);
        tint.copy(c);
        if(wash) {
          const lit=Math.max(0,.51+.49*cos(a*2+t*2.7));
          tint.lerp(wash,lit*(.11+.39*sin(t*PI))*(j%2?.54:1));
        }
        const k=this.vertex(v,tint);
        if(!i) continue;
        const next=first+i*sides+(j+1)%sides;
        this.indices.push(k-sides,next-sides,k,k,next-sides,next);
      }
    }
  }
  // A folded blade, pulled to a point at each end.
  leaf(p,d,w,c) {
    const cross=point(-d.z,.23,d.x).normalize().multiplyScalar(w);
    const mid=p.clone().addScaledVector(d,.54);
    const tip=p.clone().add(d);
    // Pick out the folded rib with the cool side of the moonlight.
    // The existing dark silhouette and the cords remain hand-coloured.
    const glint=Math.max(0,-.84*d.x-.54*d.z)/Math.max(.1,d.length());
    const edge=c.clone().lerp(color("#698cca"),.022*glint);
    const a=this.vertex(p,night);
    this.vertex(mid.clone().add(cross),edge);
    this.vertex(mid.clone().addScaledVector(cross,-1),c.clone().multiplyScalar(.62));
    this.vertex(tip,edge);
    mid.y+=.26*w;this.vertex(mid,edge.multiplyScalar(1.47));
    this.indices.push(a,a+1,a+4,a,a+4,a+2,a+4,a+1,a+3,a+4,a+3,a+2);
  }
  finish(scene,material,time) {
    const group=new T.Group();
    function geometry(positions,paint,indices) {
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      g.setAttribute("color",new T.Float32BufferAttribute(paint,3));
      g.setIndex(indices);
      return g;
    }
    const g=geometry(this.vertices,this.paint,this.indices);
    const wood=new T.Mesh(g,material);
    wood.castShadow=true;
    group.add(wood);
    if(this.lamps.length) {
      const halos=geometry(this.lamps,this.glow,this.faces);
      halos.setAttribute("offset",new T.Float32BufferAttribute(this.offsets,4));
      const m=new T.ShaderMaterial({
        uniforms:{time},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`
          uniform float time;
          attribute vec4 offset;
          varying vec2 uv0;
          varying vec3 tint;
          void main(){
            uv0=offset.xy;
            float phase=abs(fract(offset.w-time*.195)-.5);
            float pulse=offset.w<0.?0.:1.-smoothstep(.0,.088,phase);
            tint=color + pulse*vec3(.24,.54,.97);
            vec4 p=modelViewMatrix*vec4(position,1.);
            p.xy+=offset.xy*offset.z*(1.+.43*pulse);
            p.z+=.085;
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader:`
          varying vec2 uv0;
          varying vec3 tint;
          void main(){
            float d=dot(uv0,uv0);
            gl_FragColor=vec4(tint,.63*exp(-5.*d));
            #include <colorspace_fragment>
          }`
      });
      group.add(new T.Mesh(halos,m));
    }
    scene.add(group);
    return group;
  }
}

function tree(g,base,h,sway,out,rng,wireColor) {
  const {x,y,z}=base;
  const accent=color(lichen[Math.floor(rng()*lichen.length)]);
  const wide=.91+rng()*.33;
  const perpendicular=point(-out.z,0,out.x);
  const trunk=new T.CatmullRomCurve3([
    base.clone().add(point(0,-.42,0)),
    point(x+.07,y+.31*h,z-.09).addScaledVector(perpendicular,-sway*.31),
    point(x-.13,y+.63*h,z+.07).addScaledVector(perpendicular,sway*.38),
    point(x,y+.83*h,z).addScaledVector(out,.41),
    point(x,y+h,z).addScaledVector(out,.68).addScaledVector(perpendicular,-sway*.83)
  ]);
  const radius=t=>wide*(.083+.784*(1-t)+.36*Math.exp(-t*12));
  g.stem(trunk,radius,night,13,15,accent);
  // A wash from a low spotlight, on the side facing either game camera.
  const wash=accent.clone().multiplyScalar(.14);
  g.halo(trunk.getPointAt(.29).add(point(-.534,.38,.534)),wash,2.23);
  for(let j=0;j<5;j++) {
    const a=j*TAU/5+rng()*.4;
    const dx=cos(a), dz=sin(a);
    const root=new T.CatmullRomCurve3([
      trunk.getPointAt(.26),
      point(x+dx*.63,y+.62,z+dz*.63),
      point(x+dx*1.36,y+.21,z+dz*1.36),
      point(x+dx*1.82,y-.19,z+dz*1.82)
    ]);
    g.stem(root,t=>.389*(1-t)+.067,night,5,4,accent);
  }
  // Asymmetric, antler-shaped crowns keep the ground between trees visible.
  for(let j=0;j<4;j++) {
    const side=j%2?1:-1, p=trunk.getPointAt(.537+j*.095+rng()*.039);
    const len=1.44+rng()*.99;
    const d=perpendicular.clone().multiplyScalar(side*len).addScaledVector(out,rng()*1.31+(j===1?-.96:.061));
    const arm=(k,dy,dx)=>p.clone().addScaledVector(d,k).addScaledVector(out,dx).add(point(0,dy,0));
    const path=new T.CatmullRomCurve3([p,arm(.58,.63,.09),arm(.71,1.334,.26),arm(1.1,1.917,-.2)]);
    g.stem(path,t=>(.288-.02*j)*(1-t)+.025,indigo,6,7,accent);
    const fork=new T.CatmullRomCurve3([path.getPointAt(.38),arm(.91,.937,.44),arm(1.094,1.398,.588)]);
    g.stem(fork,t=>.122*(1-t)+.018,indigo,4,4);
    const b=path.getPointAt(1);
    const leafColor=indigo.clone().lerp(accent,.06+rng()*.18);
    for(let k=-2;k<=2;k++) {
      const dir=d.clone().normalize().multiplyScalar(.78+k*.16);
      dir.addScaledVector(out,k*.34).y=.76-.13*k;
      g.leaf(b,dir,.236,leafColor);
    }
  }
  const phase=rng()*TAU;
  const wire=[];
  for(let k=0;k<=30;k++) {
    const t=.16+.549*k/30;
    const a=phase+TAU*2.154*k/30;
    const p=trunk.getPointAt(t),r=radius(t)+.041;
    p.x+=cos(a)*r;p.z+=sin(a)*r;
    wire.push(p);
    if(k%2===0) g.halo(p,color("#375dfc"),.51,k/34+phase/TAU);
  }
  g.stem(new T.CatmullRomCurve3(wire),()=>.059,color(wireColor),5,39);
  g.halo(wire[wire.length-1],wash,1.67);
  return trunk.getPointAt(.639);
}

function garland(g,a,b,out,rng) {
  const vec=b.clone().sub(a).normalize();
  const tilt=out.x<0 || out.z>0?1:-1;
  const down=point(0,-.81,0).addScaledVector(out,tilt*.586);
  const knot=t=>a.clone().lerp(b,t).addScaledVector(down,sin(PI*t)*1.41);
  g.stem(new T.CatmullRomCurve3([a,knot(.25),knot(.5),knot(.75),b]),()=>.039,color("#806ad8"),4,10);
  const count=Math.max(3,Math.floor(a.distanceTo(b)/1.42));
  for(let i=1;i<=count;i++) {
    const p=knot(i/(count+1));
    const l=.34+.14*(i%2)+rng()*.087;
    const tint=color(kites[(i+count)%kites.length]);
    const mid=p.clone().addScaledVector(down,l);
    // Gem-cut kites, suspended from the wire at their upper point.
    const top=g.vertex(p,tint);
    const edge=vec.clone().multiplyScalar(l*.68);
    g.vertex(mid.clone().add(edge),tint);
    g.vertex(mid.clone().addScaledVector(down,l),tint.clone().multiplyScalar(.85));
    g.vertex(mid.clone().sub(edge),tint.clone().multiplyScalar(1.3));
    const n=point(0,.586,0).addScaledVector(out,tilt*.81);
    g.vertex(mid.clone().addScaledVector(n,.151),indigo);
    g.vertex(mid.clone().addScaledVector(n,-.151),color("#fff3a4"));
    for(let j=0;j<4;j++) {
      const u=top+j,v=top+(j+1)%4;
      g.indices.push(u,v,top+4,v,u,top+5);
    }
    g.halo(mid,tint,l*1.16,4+i/(count+1)+.043*a.x+.031*a.z);
  }
}

// Scalloped shadows and pointed leaves between the trunks. Keep the margins
// dark so the bright figures and the crossings have room to stand out.
function undergrowth(scene,shade,rng,map,material) {
  const groups=new Map(),foreground=new Grove();
  const dx=map.maxX-25.3,dz=map.maxZ-15;
  for(const s of [-1,1]) {
    shade((36+dx)*s,0,11,.85,39+dz);
    shade(0,(31+dz)*s,38+dx,.85,10);
  }
  for(let i=0;i<530*(map.scale>1?2.65:1);i++) {
    let x=rng()*(78+2*dx)-39-dx;
    const z=rng()*(54+2*dz)-27-dz;
    if(Math.abs(x)<27.19+dx && Math.abs(z)<16.6+dz || shore(x,z,map)<.89) continue;
    // Leave the approach to the keep clear when viewed from the west.
    if(x<-27-dx && Math.abs(z)<7) x-=4*(1-Math.abs(z)/8);
    const key=map.scale>1?Math.floor(x/30)+Math.floor(z/28)*10:0;
    if(!groups.has(key)) groups.set(key,new Grove());
    const g=x<-27-dx && Math.abs(z)<9?foreground:groups.get(key);
    const h=height(x,z,map), r=1.28+rng()*2.13;
    const hue=color(["#2a1647","#351958","#2d2862","#20153e","#422068"][i%5]);
    const p=point(x,h-.28,z),a=rng()*PI;
    shade(x,z,r*1.94,.88);
    for(let j=0;j<10;j++) {
      const t=j*TAU/10+a, d=r*(.67+.45*rng());
      const dir=point(cos(t)*d,(.32+rng()*.441)*d,sin(t)*d);
      g.leaf(p,dir,.32*r,hue);
    }
  }
  for(const g of groups.values()) if(g.vertices.length) g.finish(scene,material);
  return foreground.finish(scene,material);
}

export function forest(scene,shade,map,lights=groveLights(map)) {
  const rng=randomStream(82366);
  const wireColor={fen:"#62ffd6",crown:"#ffb184",rift:"#daa8ff",delta:"#ffc767",basin:"#77ffec"}[map.slug] || "#70e5ff";
  const material=canopy(lights);
  const foreground=undergrowth(scene,shade,rng,map,material);
  const lamps=[0xf916bc,0x1758ff,0x6311fc,0x42fa60,0xe615fc,0x13c8ff,0x3920ff];
  function row(out,places,radius) {
    let g=new Grove();
    const group=new T.Group();
    scene.add(group);
    let previous;
    for(const [i,along] of places.entries()) {
      if(map.scale>1 && i>0 && i%4===0) {
        g.finish(group,material,lights.time);
        g=new Grove();
      }
      const d=radius+rng()*.47;
      const x=out.x?out.x*d:along,z=out.z?out.z*d:along;
      shade(x,z,2.63,.76);
      const k=(i+(out.x<0?3:out.x>0?5:out.z>0?2:0))%lamps.length;
      const beam=lamps[k],power=[.93,1.18,1.08,.84,1,.97,1.09][k];
      lights.spot(x-out.x*.78,z-out.z*.78,out.x?6.71:4.53,out.z?6.71:4.53,beam,power,group);
      // A second, low blue lamp grazes the outside leaves. Alternate
      // shoulders of the trees so the canopy still has unlit gaps.
      const side=i%2?1:-1;
      lights.spot(x+out.x*2.62+out.z*side*1.36,z+out.z*2.62-out.x*side*1.36,
        4.42,4.24,i%3?0x2d18ff:0x6312ff,i%3===1?1.11:.71,group);
      const hook=tree(g,point(x,height(x,z,map),z),5.72+rng()*1.37,rng()>.5?.89:-.88,out,rng,wireColor);
      if(previous && previous.distanceTo(hook)<9.84) garland(g,previous,hook,out,rng);
      previous=hook;
    }
    g.finish(group,material,lights.time);
    return group;
  }
  const end=map.scale>1?Array.from({length:9},(_,i)=>(i-4)*7.14):[-14.1,-7.3,-.67,6.42,13.8];
  const side=map.channels.length>1?[-21.4,-14.3,-2.7,2.7,14.3,21.4]:[-21.4,-13.36,-5.89,6.42,14.72,22.24];
  function positions(z) {
    if(map.scale===1) return side;
    const xs=[];
    for(let i=-7;i<=7;i++) {
      const x=i*6.71+rng()*.87-.435;
      if(shore(x,z,map)>1.22) xs.push(x);
    }
    return xs;
  }
  const west=row(point(-1,0,0),end,map.maxX+2.19);
  row(point(1,0,0),end,map.maxX+2.19);
  const north=row(point(0,0,-1),positions(-map.maxZ-.74),map.maxZ+.74);
  const south=row(point(0,0,1),positions(map.maxZ+.74),map.maxZ+.74);
  // Set the foreground row back when the board rotates. A tree at the
  // nearest bank otherwise hides the lower crossing behind its canopy.
  return portrait=>{
    // The western gate moves forward as it grows in portrait. Set back
    // its nearest leaves too so the stair and doors stay unobstructed.
    foreground.position.x=portrait?-3.42:0;
    west.position.x=portrait?-6.2:0;
    south.position.z=portrait?-.811:5.17;
    north.position.z=portrait?.811:0;
    lights.refresh(portrait);
  };
}
