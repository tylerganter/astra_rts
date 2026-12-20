import * as T from "three";
import {trailDistance,soil,forestLitter} from "./trails.js";
import {clamp} from "./battle.js";
import {DEFAULT_MAP} from "./maps.js";
import {TAU,randomStream} from "./geometry.js";
import {murals,islands,fireflies} from "./frontier-art.js";

const rng=randomStream(7172), noiseTable=Float32Array.from({length:65536},()=>rng()*2-1);
export function noise(x,z) {
  let i=Math.floor(x),j=Math.floor(z);
  let u=x-i,v=z-j;
  u*=u*(3-2*(x-i)); v*=v*(3-2*(z-j));
  i&=255; j&=255;
  const a=i+(j<<8), b=((i+1)&255)+(j<<8);
  return (noiseTable[a]*(1-u)+noiseTable[b]*u)*(1-v)
    +(noiseTable[(a+256)&65535]*(1-u)+noiseTable[(b+256)&65535]*u)*v;
}
// The same indigo ink runs through all three frontiers. Shift the wash
// under it from marsh greens to warm amber and deep ultramarine.
const palettes={
  delta:{base:[105,57,109],sun:[44,34,-14],edge:[236,132,88],glow:[252,213,127]},
  basin:{base:[39,62,123],sun:[11,27,-5],edge:[44,195,197],glow:[147,228,241]},
  fen:{base:[32,83,115],sun:[18,32,-3],edge:[78,203,186],glow:[171,255,150]},
  crown:{base:[106,55,119],sun:[47,22,-24],edge:[235,87,122],glow:[255,194,100]},
  rift:{base:[50,54,137],sun:[40,6,29],edge:[148,86,224],glow:[175,210,253]}
};
const original={base:[86,62,157],sun:[39,-8,16],edge:[220,69,145],glow:[251,172,112]};
const smooth=x=> (x=clamp(x,0,1),x*x*(3-2*x));
const base=DEFAULT_MAP.channels[0];
// A wider range of z includes a sharp bend just beyond the classic field.
// Keep the water inside the channel there, even for a unit hugging the bank.
const widthScale=c=>(c.waterScale??1)*c.edge/base.edge;
export const riverX=(z,c=base)=>c.x+widthScale(c)*(1.32*Math.sin(z*.53)+.44*Math.sin(z*.94)+.27*Math.sin(z*1.66));
export const riverRadius=(z,c=base)=>widthScale(c)*(2.52+.38*Math.cos(z*.8)+.22*Math.sin(z*1.72)+.12*Math.sin(z*3.3));
export function shore(x,z,map=DEFAULT_MAP) {
  let d=Infinity;
  for(const c of map.channels) d=Math.min(d,Math.abs(x-riverX(z,c))-riverRadius(z,c));
  return d+.21*noise(x*1.6,z*1.6);
}
export function height(x,z,map=DEFAULT_MAP) {
  const margin=smooth(Math.max((Math.abs(x)-24*map.scale)/9,(Math.abs(z)-14.8*map.scale)/7));
  const valley=.102*noise(x*.32,z*.32)+.063*noise(x*.69,z*.69);
  const bank=smooth((shore(x,z,map)+.86)/1.55);
  const rise=1.36+1.33*noise(x*.26,z*.22)+1.12*noise(x*.13,z*.12);
  return -.91+bank*(.91+valley+margin*(map.scale>1?Math.max(.28,rise):rise));
}
export const bridgeHeight=(x,z,c=base)=>z===0?.19+.7*Math.cos(clamp((x-c.x)/c.edge,-1,1)*Math.PI/2):.16;
export function floorAt(x,z,map=DEFAULT_MAP) {
  for(const c of map.channels) if(Math.abs(x-c.x)<c.edge+.14) {
    for(const l of c.lanes) if(Math.abs(z-l.z)<(l.main?2.12:1.91)) return bridgeHeight(x,l.z,c);
  }
  return height(x,z,map);
}
export const roadDistance=trailDistance;

// Faded lunar inlay in the shortcut between both rivers. Paint this on
// the ground, so even the smallest members of a formation stand above it.
function moonDial(c) {
  c.save();
  const halo=c.createRadialGradient(0,0,0,0,0,4.25);
  halo.addColorStop(0,"#251c6aab");
  halo.addColorStop(.68,"#472d7590");
  halo.addColorStop(1,"#483a8b00");
  c.fillStyle=halo;c.fillRect(-4.25,-4.25,8.5,8.5);
  c.strokeStyle="#f2a1dc55";
  for(const r of [2.58,2.86]) {
    c.lineWidth=r<2.6?.13:.06;
    c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  }
  for(let i=0;i<16;i++) {
    c.rotate(TAU/16);
    c.fillStyle=i%4?"#b1a4e671":"#ffa8cd88";
    c.beginPath();c.moveTo(0,2.4);c.lineTo(-.17,2.81);
    c.lineTo(0,i%4?3.09:3.58);c.lineTo(.17,2.81);c.fill();
  }
  c.rotate(-.53);
  c.fillStyle="#c7dafa99";
  c.beginPath();
  c.arc(0,0,1.95,.31*TAU,.95*TAU);
  c.bezierCurveTo(-.63,-1.28,-1.14,.58,-.72,1.82);
  c.fill();
  c.fillStyle="#f8ddaf99";
  c.beginPath();
  for(let i=0;i<8;i++) {
    const a=i*TAU/8,r=i%2?.29:.93;
    c.lineTo(.55+Math.cos(a)*r,.56+Math.sin(a)*r);
  }
  c.fill();
  c.restore();
}

function paintShade(ctx,x,z,r,opacity=.46,rz=r) {
  ctx.save(); ctx.translate(x,z); ctx.scale(r,rz);
  const gradient=ctx.createRadialGradient(0,0,.06,0,0,1);
  gradient.addColorStop(0,"rgba(21,6,43,"+opacity+")");
  gradient.addColorStop(.52,"rgba(25,7,48,"+opacity*.66+")");
  gradient.addColorStop(1,"rgba(43,9,66,0)");
  ctx.fillStyle=gradient; ctx.fillRect(-1,-1,2,2); ctx.restore();
}

// A castle's footprint must disappear with its model. Static scenery is
// painted directly into the terrain, which is also the minimap background.
export function contactShadow(x,z,r,opacity,rz=r,terrain=DEFAULT_MAP) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=128;
  paintShade(canvas.getContext("2d"),64,64,64,opacity);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const geo=new T.PlaneGeometry(2*r,2*rz,24,24).rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,height(x+p.getX(i),z+p.getZ(i),terrain)+.056);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  mesh.position.set(x,0,z);
  mesh.renderOrder=-1;
  return mesh;
}

// Concentrate vertices near the sharp contours of all three rivers.
// The dry banks only need to follow a low, rolling wave of earth.
function groundMesh(size,depth,terrain) {
  const samples=(extent,step)=>{
    const values=[];
    for(let x=-extent/2;x<extent/2;x+=step(x)) values.push(x);
    values.push(extent/2);
    return values;
  };
  const xs=samples(size,x=>terrain.channels.some(c=>Math.abs(x-c.x)<c.edge+1)?.25:
    Math.abs(x)<terrain.maxX+4?.65:1.78);
  const zs=samples(depth,z=>Math.abs(z)<terrain.maxZ+4?.375:1.16);
  const geo=new T.PlaneGeometry(size,depth,xs.length-1,zs.length-1);
  // X goes east and Z south, so the triangle winding faces the camera.
  let i=0;
  for(const z of zs) for(const x of xs) {
    geo.attributes.position.setXYZ(i,x,height(x,z,terrain),z);
    geo.attributes.uv.setXY(i,.5+x/size,.5-z/depth);
    i++;
  }
  geo.computeVertexNormals();
  return geo;
}

export function meadows(terrain=DEFAULT_MAP) {
  const {scale}=terrain, large=scale>1;
  const {base,sun,edge:rim,glow}=palettes[terrain.slug]||original;
  // Include a falloff beyond the woods for wide monitors. A rectangular
  // texture caps both dimensions at 2048 pixels even on the largest maps.
  const size=large?160:100,depth=large?110:100;
  const width=large?2048:1536,density=width/size,rows=Math.round(depth*density);
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=rows;canvas.worldSize=size;
  const ctx=canvas.getContext("2d");
  const tex=ctx.createImageData(width,rows), data=tex.data;
  const rand=randomStream(87259);
  // A field of marbled violet ink. Keep the middle quiet so the tiny moving
  // silhouettes still read on a phone, even when fog covers the far bank.
  for (let j=0,i=0;j<rows;j++) {
    const z=j/density-depth/2;
    const banks=terrain.channels.map(c=>({x:riverX(z,c),r:riverRadius(z,c)}));
    for (let k=0;k<width;k++,i+=4) {
      const x=k/density-size/2;
      const cloud=noise(x*.13,z*.16), n=noise(x*.31+cloud,z*.32);
      const grain=rand()-.5;
      const falloff=smooth((Math.max(Math.abs(x)-terrain.maxX+8.3,Math.abs(z)-terrain.maxZ+7)+n*2)/13);
      const ripple=Math.sin(z*1.74+Math.sin(x*.48)*1.5+cloud*2.79);
      const contour=Math.max(0,ripple-.78)*48;
      const warm=.5+.5*Math.sin(x*.134+z*.19+n*.48);
      const paint=cloud*19+n*8+grain*13+contour-falloff*39;
      let bank=Math.abs(x-banks[0].x)-banks[0].r;
      for(let b=1;b<banks.length;b++) bank=Math.min(bank,Math.abs(x-banks[b].x)-banks[b].r);
      const edge=bank+n*.25;
      let r=base[0]+paint+warm*sun[0],g=base[1]+paint*.68+warm*sun[1],b=base[2]+paint*1.22+warm*sun[2];
      if (edge<.79) {
        const c=edge<.24?[35,14,77]:edge<.35?glow:edge<.55?rim:[64,25,99];
        r=c[0];g=c[1];b=c[2];
      }
      data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;
      if(edge>.53 && Math.abs(x)<24*scale && Math.abs(z)<terrain.maxZ) soil(data,i,x,z,grain,noise,terrain);
    }
  }
  ctx.putImageData(tex,0,0);
  ctx.translate(width/2,rows/2);
  ctx.scale(density,density);
  ctx.lineCap="round";
  forestLitter(ctx,(x,z)=>shore(x,z,terrain),terrain);
  if(terrain.slug==="isle") moonDial(ctx);
  if(large) murals(ctx,terrain);
  function star(x,z,r,color) {
    ctx.fillStyle=color;ctx.beginPath();
    for(let i=0;i<8;i++) {
      const t=i*TAU/8, k=i%2?.3:1;
      ctx.lineTo(x+Math.cos(t)*r*k,z+Math.sin(t)*r*k*1.21);
    }
    ctx.fill();
  }
  for(let j=0;j<3950*scale*scale;j++) {
    const x=(rand()*68-34)*scale,z=(rand()*44-22)*scale;
    if(j%16===0 && roadDistance(x,z,terrain)>2.4) {
      const r=.14+rand()*.23;
      star(x,z,r,["#ef8cce","#ffd395","#9feede","#a48ce4"][j%7%4]);
    } else {
      ctx.fillStyle=rand()>.5?"#fcc4f054":"#33247349";
      ctx.beginPath(); ctx.ellipse(x,z,.034+rand()*.064,.028+rand()*.036,.65,0,TAU);ctx.fill();
    }
  }
  for(let j=0;j<14*scale*scale;j++) {
    const x=(rand()*53-26)*scale,z=(rand()*33-16)*scale;
    if(shore(x,z,terrain)<.8 || roadDistance(x,z,terrain)<2.6) continue;
    ctx.beginPath();ctx.lineWidth=.073;ctx.strokeStyle="#fac2da55";
    for(let i=0;i<90;i++) {
      const a=i*.17,k=i*.011;
      ctx.lineTo(x+Math.cos(a)*k,z+Math.sin(a)*k);
    }
    ctx.stroke();
  }
  const shade=paintShade.bind(null,ctx);
  function create(scene) {
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    const geo=large?groundMesh(size,depth,terrain):new T.PlaneGeometry(size,depth,180,240);
    if(!large) {
      geo.rotateX(-Math.PI/2);
      const p=geo.attributes.position;
      for(let i=0;i<p.count;i++) {
        const u=p.getX(i)/50;
        const x=50*(.34*u+.66*u*u*u);
        p.setXYZ(i,x,height(x,p.getZ(i),terrain),p.getZ(i));
        geo.attributes.uv.setX(i,.5+x/size);
      }
      geo.computeVertexNormals();
    }
    const grass=new T.Mesh(geo,new T.MeshBasicMaterial({map}));
    grass.receiveShadow=true;
    scene.add(grass);
  }
  return {shade,create,canvas};
}

export function water(scene,terrain=DEFAULT_MAP) {
  const geo=new T.PlaneGeometry(12,terrain.scale>1?110:100,1,1);
  geo.rotateX(-Math.PI/2);
  const time={value:0};
  if(terrain.scale>1) islands(scene,terrain,riverX);
  if(terrain.slug==="fen") fireflies(scene,time);
  const wash={
    delta:[[.08,.027,.22],[.37,.67,.94],[1.,.79,.44]],
    basin:[[.013,.054,.19],[.08,.76,.86],[.64,.93,.92]],
    fen:[[.006,.059,.174],[.017,.85,.64],[.64,1.,.54]],
    crown:[[.077,.031,.23],[.43,.46,.99],[1.,.73,.52]],
    rift:[[.028,.021,.24],[.218,.54,.99],[.83,.67,.99]]
  }[terrain.slug];
  const shader={
    vertexShader:`
      varying vec2 world;
      void main(){
        world=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 world;
      uniform float time;
      uniform vec2 crossings;
      #ifdef FRONTIER
        uniform float decks[5];
        uniform vec3 cool;
        uniform vec3 heart;
        uniform vec3 foam;
      #endif
      // A soft crest with a narrow lip. Filter the lip before it falls
      // below a pixel on the phone's overview camera.
      float crest(float p, float width) {
        float aa=clamp(.62*fwidth(p),.012,.46);
        return (1.-smoothstep(width-aa,width+aa,abs(fract(p+.5)-.5)))
             *min(1.,width/aa);
      }
      void main(){
        float z=world.y;
        float x=world.x-1.32*sin(z*.53)-.44*sin(z*.94)-.27*sin(z*1.66);
        float radius=2.52+.38*cos(z*.8)+.22*sin(z*1.72)+.12*sin(z*3.3);
        float bank=radius-abs(x);
        // Every space between crossings has its own heart. Nothing scrolls
        // along the river. The surface expands and winds back around it.
        float spacing=crossings.y-crossings.x;
        float relative=z-crossings.x;
        float cell=floor(relative/spacing);
        float local=(relative/spacing-cell-.5)*11.6;
        float lag=sin(cell*2.39+.63);
        float t=time*.855+lag*.68+.16*sin(time*.39+cell);
        float inhale=sin(t-.21*cos(t));
        float lagged=sin(t-.94);
        float swell=1.+.236*inhale+.043*lagged;
        float fade=smoothstep(.16,1.,bank)*(1.-smoothstep(3.72,5.45,abs(local)));

        vec2 p=vec2((x+.24*sin(z*1.66)) / (radius*.49+1.1),local*.39);
        p-=vec2(.104*sin(t-.8)+lag*.13,.106*lagged);
        p+=.071*sin(3.2*p.yx+vec2(1.24*lagged,1.17*inhale)+cell*2.15);
        float r=length(p);
        float a=atan(p.y,p.x+.00001);
        // Turn the inner petals farther than the outer ones. A small
        // delay in the twist keeps the folds alive at the end of a breath.
        float s=1.-2.*mod(cell,2.);
        float angle=s*a-3.21*r+.96*lagged/(1.+r*r*2.)+.12*sin(t+3.2*r);
        float petal=sin(5.*angle+.58*sin(3.*angle+1.5*lagged));
        float fold=r*(1.+.113*petal+.044*sin(3.*angle-.82*inhale));
        float dist=fold/(1.+(swell-1.)/(1.+.48*r*r));
        float field=dist*3.17+.12*sin(2.*angle+2.8*dist+lag)*smoothstep(.1,.55,r);
        float wave=.5+.5*cos(6.2831853*(field-.16));
        float vein=crest(field,.068);
        float echo=crest(2.*field+.086*petal,.085);
        float rim=.16+.075*sin(4.18*z+.96*lagged)+.22*(inhale+1.);
        float edge=bank-.12*sin(3.2*z+.78*inhale+sin(x*3.))-.12*lagged;
        #ifdef FRONTIER
          vec3 deep=heart, cyan=cool;
        #else
          vec3 deep=vec3(.013,.033,.23), cyan=vec3(.024,.77,.83);
        #endif
        vec3 color=mix(cyan,deep,smoothstep(-.14,1.34+rim,edge));
        vec3 pool=deep+vec3(.012,.115,.20)*wave+vec3(.043,.29,.29)*vein;
        pool+=vec3(.024,.099,.15)*echo+vec3(.022,.052,.067)*(.5+.5*petal);
        color=mix(color,pool,fade*smoothstep(.21,1.36,bank)*.94);
        color+=vec3(.035,.145,.145)*crest((edge-rim)*2.41+.15*sin(z*3.6+lagged),.081)
             *(1.-smoothstep(.43,1.55,bank));
        #ifdef FRONTIER
          color=mix(color,foam,1.-smoothstep(.10,.31,edge));
          // These bridges can be staggered or separated by two eddies.
          // Draw a shadow only under an actual span.
          float bridge=100.;
          for(int i=0;i<5;i++) {
            bridge=min(bridge,abs(z-decks[i])-(decks[i]==0.?2.:1.56));
          }
        #else
          color=mix(color,vec3(.48,.98,.79),1.-smoothstep(.10,.31,edge));
          float bridge=min(abs(local-5.8),abs(local+5.8))*spacing/11.6-1.56;
          if(spacing<12.) bridge=min(bridge,abs(z)-2.);
        #endif
        color*=.61+.39*smoothstep(-.32,.65,bridge);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  };
  for(const c of terrain.channels) {
    const [a,b]=c.lanes;
    const uniforms={time,crossings:{value:new T.Vector2(a.z,b.z)}};
    if(wash) {
      uniforms.crossings.value.y=a.z+12;
      uniforms.decks={value:Array.from({length:5},(_,i)=>c.lanes[i]?.z??100)};
      uniforms.heart={value:new T.Vector3(...wash[0])};
      uniforms.cool={value:new T.Vector3(...wash[1])};
      uniforms.foam={value:new T.Vector3(...wash[2])};
    }
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({...shader,uniforms,defines:wash?{FRONTIER:1}:{}}));
    mesh.position.set(c.x,-.34,0);
    mesh.scale.x=widthScale(c);
    scene.add(mesh);
  }
  return time;
}
