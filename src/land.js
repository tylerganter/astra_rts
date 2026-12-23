import * as T from "three";
import {trailDistance,soil,forestLitter} from "./trails.js";
import {clamp} from "./battle.js";
import {DEFAULT_MAP} from "./maps.js";
import {TAU,randomStream} from "./geometry.js";
import {groveLights} from "./terrain-lights.js";
import {meadowMaterial,terrainGrain} from "./terrain-grain.js";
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
export function height(x,z,map=DEFAULT_MAP,distance=shore(x,z,map)) {
  const margin=smooth(Math.max((Math.abs(x)-24*map.scale)/9,(Math.abs(z)-14.8*map.scale)/7));
  const valley=.102*noise(x*.32,z*.32)+.063*noise(x*.69,z*.69);
  const bank=smooth((distance+.86)/1.55);
  const rise=1.36+1.33*noise(x*.26,z*.22)+1.12*noise(x*.13,z*.12);
  const floor=-.91+bank*(.91+valley+margin*(map.scale>1?Math.max(.28,rise):rise));
  // In portrait the western stair extends into the rising scenery. Give
  // the outermost step a level landing wholly outside the playable field.
  if(map.scale===1 && x<-map.maxX && x>-33 && Math.abs(z)<4.5) {
    const landing=smooth((-x-map.maxX)/1.6)*smooth((x+33)/3)*smooth((4.5-Math.abs(z))/2);
    return floor*(1-landing);
  }
  return floor;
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
  const small=terrain.scale===1;
  const xs=samples(size,x=>terrain.channels.some(c=>Math.abs(x-c.x)<c.edge+1)?(small?.17:.25):
    Math.abs(x)<terrain.maxX+4?.65:1.78);
  const zs=samples(depth,z=>Math.abs(z)<terrain.maxZ+4?(small?.22:.375):1.16);
  const geo=new T.PlaneGeometry(size,depth,xs.length-1,zs.length-1);
  // Interpolate signed distance, not the bright border colour itself.
  // The narrow line keeps its shape even above the atlas resolution.
  const edge=new T.BufferAttribute(new Float32Array(xs.length*zs.length),1);
  geo.setAttribute("riverEdge",edge);
  // X goes east and Z south, so the triangle winding faces the camera.
  let i=0;
  for(const z of zs) for(const x of xs) {
    const distance=shore(x,z,terrain);
    edge.setX(i,distance);
    geo.attributes.position.setXYZ(i,x,height(x,z,terrain,distance),z);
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
      // Paint fractional coverage of each shoreline band. A hard cut
      // leaves a visible staircase when the camera follows a crossing.
      if(edge<.86) {
        const aa=density*.58;
        const a=smooth((edge-.24)*aa+.5),u=smooth((edge-.35)*aa+.5);
        const v=smooth((edge-.55)*aa+.5),w=smooth((edge-.79)*aa+.5);
        r=35*(1-a)+glow[0]*(a-u)+rim[0]*(u-v)+64*(v-w)+r*w;
        g=14*(1-a)+glow[1]*(a-u)+rim[1]*(u-v)+25*(v-w)+g*w;
        b=77*(1-a)+glow[2]*(a-u)+rim[2]*(u-v)+99*(v-w)+b*w;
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
  const lights=groveLights(terrain);
  const shade=paintShade.bind(null,ctx);
  function create(scene) {
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    const geo=groundMesh(size,depth,terrain);
    const grass=new T.Mesh(geo,meadowMaterial(map,lights,rim,glow));
    grass.material.addEventListener("dispose",lights.dispose);
    grass.name="Meadow";
    grass.receiveShadow=true;
    scene.add(grass);
  }
  return {shade,create,canvas,lights};
}

const valleys={
  prism:{water:0x2745a2,foam:0x49f1e5},
  fork: {water:0x2448a9,foam:0x49f1db},
  isle: {water:0x3738a4,foam:0x4beef4},
  fen:  {water:0x134491,foam:0x4ae9bd},
  crown:{water:0x4d38ac,foam:0x95afff},
  rift: {water:0x343996,foam:0x6abbff},
  delta:{water:0x543887,foam:0x7bd1ff},
  basin:{water:0x1c4896,foam:0x43dbef}
};
// Advect two independent bands of short wind ripples along the channel.
// Project only the central current into curved river coordinates. Fixed
// shallows and the stones at the bottom stay put under the moving skin.
export function water(scene,terrain=DEFAULT_MAP) {
  const geo=new T.PlaneGeometry(12,terrain.scale>1?110:100,1,1).rotateX(-Math.PI/2);
  const time={value:0},valley=valleys[terrain.slug]||valleys.prism;
  if(terrain.scale>1) islands(scene,terrain,riverX);
  if(terrain.slug==="fen") fireflies(scene,time);
  function current(shader,channel) {
    shader.uniforms.time=time;
    shader.uniforms.foamColor={value:new T.Color(valley.foam)};
    const [a,b]=channel.lanes;
    const spacing=terrain.scale===1?b.z-a.z:12;
    shader.uniforms.period={value:new T.Vector2(a.z,spacing)};
    shader.uniforms.grain={value:terrainGrain()};
    shader.vertexShader='varying vec2 river;\n'+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      river=position.xz;`);
    shader.fragmentShader='varying vec2 river;uniform float time;uniform sampler2D grain;uniform vec3 foamColor;uniform vec2 period;\n'+
      shader.fragmentShader.replace("#include <map_fragment>",`
      float t=time,z=river.y;
      float offset=1.32*sin(z*.53)+.44*sin(z*.94)+.27*sin(z*1.66);
      float radius=2.52+.38*cos(z*.8)+.22*sin(z*1.72)+.12*sin(z*3.3);
      vec4 bed=texture2D(grain,river*.193);
      float shore=radius-abs(river.x-offset)+.32*(bed.b-.5)+.18*(bed.g-.5);
      vec2 current=vec2(river.x-.31*offset,z);
      vec2 drift=texture2D(grain,river*.059-vec2(.004,.021)*t).ba-.5;
      vec4 ripples=texture2D(grain,current*vec2(.082,.191)+.029*drift-vec2(.005,.091)*t);
      vec4 crossing=texture2D(grain,river*vec2(.064,.368)+.046*drift-vec2(-.016,.084)*t);
      float r=ripples.b*.46+crossing.a*.29+crossing.b*.25;
      float shallow=1.-smoothstep(-.18,1.31,shore+drift.y*.64+(r-.5)*.42);
      vec3 pool=diffuse*(.48+.34*r+.41*drift.y);
      vec3 wash=foamColor*(.53+.38*bed.g+.21*(bed.b-.5));
      vec3 surface=mix(pool,wash,shallow);
      // Each reach has its own slowly breathing five-fold eddy. Fold
      // it into the scattered reflections, keeping the outer rim clear.
      float cell=floor((z-period.x)/period.y);
      float local=(fract((z-period.x)/period.y)-.5)*11.6;
      float lag=sin(cell*2.39+.63),breath=t*.81+lag*.68;
      float inhale=sin(breath-.21*cos(breath));
      vec2 p=vec2((river.x-offset+.24*sin(z*1.66))/(radius*.49+1.1),local*.39);
      p-=vec2(.104*sin(breath-.8)+lag*.13,.106*sin(breath-.94));
      p+=.071*sin(3.2*p.yx+vec2(1.24*sin(breath-.94),1.17*inhale)+cell*2.15);
      p+=.066*drift+.03*(ripples.ba-.5);
      float dist=length(p);
      float angle=(1.-2.*mod(cell,2.))*atan(p.y,p.x+.00001)-3.21*dist
        +.96*sin(breath-.94)/(1.+dist*dist*2.)+.12*sin(breath+3.2*dist);
      float fold=sin(5.*angle+.58*sin(3.*angle+1.5*inhale));
      float field=dist*(1.+.113*fold+.044*sin(3.*angle-.82*inhale));
      field=field*3.17/(1.+(.213*inhale+.043*sin(breath-.94))/(1.+.5*dist*dist));
      field+=.13*sin(2.*angle+2.8*dist+lag)*smoothstep(.1,.55,dist);
      float aa=clamp(fwidth(field),.001,1.);
      float vein=abs(fract(field+.5)-.5);
      float ribbon=(1.-smoothstep(.035-.27*aa,.118+.5*aa,vein))*(1.-aa);
      float wave=.5+.5*cos(6.2831853*(field-.16));
      float life=(1.-smoothstep(3.72,5.45,abs(local)))*smoothstep(.07,1.21,shore);
      float corona=smoothstep(.61,.96,wave)*(1.-aa);
      surface+=life*foamColor*(.131*wave+.29*ribbon+.091*corona+.017*fold)*(.55+.93*r);
      surface+=.027*life*vec3(.89,.22,1.)*(fold+.87);
      float sky=smoothstep(.44,.87,r+.19*drift.x);
      surface+=vec3(.048,.107,.15)*sky;
      // Along the banks, torn strips of foam advance and disperse.
      float curl=shore-.19+.14*sin(z*2.3+t*.83)+.38*(ripples.a-.5);
      float foam=(1.-smoothstep(.016,.31,abs(curl)))*smoothstep(.25,.72,ripples.a+.27*crossing.b);
      foam+=.54*(1.-smoothstep(.048,.16,abs(curl-.24)))*smoothstep(.57,.78,r);
      float glint=smoothstep(.73,.84,r+.087*drift.y+.048*crossing.g);
      surface=mix(surface,vec3(.41,.97,.87),.77*foam);
      surface+=glint*vec3(.94,.91,.77);
      diffuseColor.rgb=surface;`);
  }
  for(const c of terrain.channels) {
    const material=new T.MeshLambertMaterial({color:valley.water});
    material.onBeforeCompile=shader=>current(shader,c);
    const mesh=new T.Mesh(geo,material);
    mesh.name="River";
    mesh.position.set(c.x,-.34,0);
    mesh.scale.x=widthScale(c);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }
  return time;
}
