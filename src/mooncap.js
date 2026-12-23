import * as T from "three";
import {Ink} from "./ink.js";
import {TAU} from "./geometry.js";
import {eye} from "./forest-eye.js";
import {lampsGLSL} from "./terrain-lights.js";
import {terrainGrain} from "./terrain-grain.js";

const {sin,cos,PI,exp,sqrt}=Math;
const rise=.184,tilt=.966,S=sin(tilt),C=cos(tilt),eyeY=1.337,eyeZ=.462,R=.273;
const ridge=(d,width)=>exp(-d*d/(width*width));
const mix=(a,b,t)=>a+(b-a)*t;
const fade=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

// Wrap each profile back onto its start before computing the normals.
// The mantle, gills, stipe and lens share one indexed mesh per mushroom.
function surface(k,rows,sides,sample) {
  const p=[],c=[],index=[];
  for(let i=0;i<=rows;i++) for(let j=0;j<sides;j++) {
    const [x,y,z,tint]=sample(i/rows,j*TAU/sides);
    p.push(x,y,z);
    c.push(tint.r,tint.g,tint.b);
    if(!i) continue;
    const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides;
    index.push(a,a+sides,b+sides,a,b+sides,b);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setIndex(index);g.computeVertexNormals();
  const start=k.colors.length;
  k.add(g,0xffffff,0,0,0,1,1,1);
  g.dispose();
  for(let i=0;i<c.length;i++) k.colors[start+i]=c[i];
}

const hem=a=>.988+.207*cos(a)+.049*sin(a+.3)+.033*cos(4*a+.86)+.023*sin(7*a);
const spread=a=>.727+.023*cos(3*a+.91)+.017*cos(5*a-.44)+.013*sin(2*a);

function mushroom(colors) {
  const k=new Ink(),zones=[];
  k.pen=0;
  const red=new T.Color(colors[1]),plum=new T.Color(0xa90f51),gold=new T.Color(0xffac5e);
  const body=new T.Color(colors[0]),cream=new T.Color(0xffe7a6),shade=new T.Color(0x5a276f);
  const finish=zone=>{while(zones.length<k.weights.length) zones.push(zone)};
  // The eyelids are part of the cap. Pull the skin into the socket across
  // the lens, then roll it outward along the upper and lower margins.
  surface(k,24,56,(t,a)=>{
    const arc=Math.max(.001,t)*PI*.5,f=sin(arc),r=mix(.727,spread(a),f*f)*f;
    const x=r*sin(a);
    let z=r*cos(a)*.961,y=.944+.532*cos(arc)**1.17+(hem(a)-.944)*f**4;
    const v=C*(y-eyeY)-S*(z-eyeZ),depth=S*(y-eyeY)+C*(z-eyeZ);
    const d=sqrt(x*x+v*v*1.14)/R;
    const upper=fade(v/.22+.5);
    if(d<1.64 && z>.035) {
      const curl=.023+.049*upper;
      const lip=-.049+(.075+curl)*ridge(d-1.075,.201)-.029*ridge(d-1.42,.11);
      const lift=(lip-depth)*fade((1.64-d)/.46)*fade((z-.035)/.12);
      z+=C*lift;y+=S*lift;
    }
    const tint=red.clone().lerp(plum,.71*fade((t-.48)*2.08));
    tint.lerp(gold,.17*(1-t));
    if(z>.035) {
      tint.lerp(shade,.82*ridge(d-.908,.116));
      tint.lerp(gold,(.31+.22*upper)*ridge(d-1.08,.103));
      tint.lerp(plum,.37*ridge(d-1.35,.12));
    }
    return [x,y,z,tint];
  });
  finish(0);
  // Alternate deep and shallow gill folds beneath the rolled golden rim.
  surface(k,6,80,(t,a)=>{
    const r=spread(a)-.027*(1-cos(t*PI*.63));
    const y=hem(a)-.056*sin(t*PI*.51);
    const tint=plum.clone().lerp(red,.49).lerp(gold,fade(t*1.52)*.85);
    return [r*sin(a),y,r*cos(a)*.961,tint];
  });
  surface(k,9,112,(t,a)=>{
    const rib=.5+.5*cos(28*a+.81*sin(3*a+.68)+1.65*t);
    const r=mix(spread(a)-.037,.124,.76*t+.24*t*t);
    const y=hem(a)-.056-t*(hem(a)-.814)-(.156+.024*rib+.012*cos(a*5+1))*sin(PI*t);
    const f=rib*(.79+.21*cos(a*14));
    const tint=plum.clone().lerp(cream,.12+.72*f).lerp(shade,.35+.53*t);
    return [r*sin(a)-.084*t,y,r*cos(a)*.961,tint];
  });
  finish(1);
  surface(k,20,36,(t,a)=>{
    const y=.859+rise-t*(.957+rise);
    const r=(.094+.059*ridge(t-.84,.181)+.109*ridge(t,.17)+.023*ridge(t-.498,.041))*(1+.04*sin(a*8+t));
    const tint=gold.clone().lerp(cream,.51+.23*sin(a*3-t*.8)+.17*sin(a*11+t));
    tint.lerp(body,.22).lerp(shade,.72*ridge(t-.278,.29)+.88*t**5);
    const bend=-.039-.126*ridge(t-.576,.216)+.046*t;
    return [bend+r*sin(a),y,r*cos(a)*.84+.049*sin(6*t),tint];
  });
  finish(2);
  k.group(0,eyeY,eyeZ,0,()=>eye(k,0,0,-.033,R,colors[0]),1,-tilt);
  finish(3);
  for(let i=0;i<zones.length;i++) if(zones[i]!==2) k.positions[3*i+1]+=rise;
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(k.positions,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(k.normals,3));
  g.setAttribute("color",new T.Float32BufferAttribute(k.colors,3));
  g.setAttribute("zone",new T.Uint8BufferAttribute(zones,1));
  g.setIndex(k.indices);
  return g;
}

function skin(lights) {
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:31,specular:0x806079});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,lights.uniforms,{speck:{value:terrainGrain()}});
    const vary='varying vec3 cap; varying vec2 site; varying float part;\n';
    shader.vertexShader=vary+'attribute float zone;\n'+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      cap=position;site=(modelMatrix*vec4(position,1.)).xz;part=zone;`);
    shader.fragmentShader=lampsGLSL+vary+`
      uniform sampler2D speck;
      float spore(vec2 at,float r) {
        vec2 d=cap.xz-at;
        float u=dot(d,d)/(r*r);
        return .18*exp(-u*.38)+1.-smoothstep(.44,1.5,u);
      }
    `+shader.fragmentShader
      .replace("#include <color_fragment>",`
        #include <color_fragment>
        vec4 pigment=texture2D(speck,cap.xz*.42+cap.y*vec2(.11,-.09));
        float blade=.5+dot(pigment.rgb-.5,vec3(.54,.36,.29));
        if(part<.5) diffuseColor.rgb*=.76+.42*blade;`)
      .replace("#include <opaque_fragment>",`
        vec3 c=diffuseColor.rgb;
        vec3 spill=spillAt(site);
        if(part<.5) {
          float shine=pow(max(0.,dot(normal,normalize(vec3(-.37,.57,.82)))),16.);
          outgoingLight=outgoingLight*.78+c*.31+spill*(.081+.14*c);
          outgoingLight+=shine*vec3(.36,.185,.115)*(.61+.7*blade);
          float freckles=smoothstep(.702,.79,pigment.r+.061*(pigment.a-.5));
          float dots=spore(vec2(-.428,-.152),.033)+spore(vec2(-.511,-.083),.019)
            +spore(vec2(-.496,-.227),.012)+spore(vec2(-.301,-.361),.024)
            +spore(vec2(-.26,-.412),.011)+spore(vec2(-.488,.114),.015)
            +spore(vec2(.377,-.253),.028)+spore(vec2(.428,-.139),.015)
            +spore(vec2(.354,-.331),.01)+spore(vec2(.229,-.27),.008);
          outgoingLight+=vec3(.44,.18,.031)*freckles;
          outgoingLight+=dots*vec3(.83,.64,.215);
        } else if(part<1.5) {
          float shadow=smoothstep(.26,.74,length(cap.xz));
          outgoingLight=outgoingLight*(.23+.51*shadow)+c*.14;
        } else if(part<2.5) {
          float shade=smoothstep(.31,.69,cap.y);
          float ground=1.-smoothstep(-.03,.143,cap.y);
          float key=pow(max(0.,dot(normal,normalize(vec3(-.43,.67,.55)))),4.);
          outgoingLight=outgoingLight*(.87-.27*shade-.57*ground)+c*.17+spill*.014;
          outgoingLight+=vec3(.14,.082,.05)*(1.-ground)*key;
        } else {
          outgoingLight=c*(.91+.09*max(0.,normal.y));
        }
        #include <opaque_fragment>`);
  };
  return material;
}

export function mooncaps(scene,lights) {
  const visible=[],shapes=new Map(),material=skin(lights);
  function place(x,y,z,h,turn,colors,foreground) {
    const key=colors[0]+colors[1];
    if(!shapes.has(key)) shapes.set(key,mushroom(colors));
    const mesh=new T.Mesh(shapes.get(key),material);
    mesh.name="Mooncap";
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.position.set(x,y,z);
    mesh.scale.setScalar(h);
    scene.add(mesh);
    visible.push({mesh,turn,x,foreground});
  }
  function view(portrait) {
    for(const {mesh,turn,x,foreground} of visible) {
      mesh.rotation.y=turn-(portrait?PI/2:0);
      mesh.position.x=x-(foreground && portrait?3.42:0);
    }
  }
  return {place,view};
}
