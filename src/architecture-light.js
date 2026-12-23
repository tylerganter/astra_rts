import * as T from "three";

// Local light cache in the keep's own coordinate system. Only solid,
// visible pieces can occlude a neighbour. The two filter radii distinguish
// contact shadows under a rib from the milder shade inside a courtyard.
const sx=48, sy=58, sz=48, stride=sx*sy, texels=stride*sz;
const under=new T.Vector3(6,.5,6), extent=new T.Vector3(12,14.5,12);
const tones=[0x64efaf,0xff3588,0x37c5ff,0xff9d40];
function blur(src,scratch,r) {
  // In-place separable box filter with empty space outside the keep.
  const inv=1/(2*r+1);
  for(const [step,span] of [[1,sx],[sx,sy],[stride,sz]]) {
    for(let base=0;base<texels;base+=step*span) for(let i=0;i<step;i++) {
      const a=base+i;
      let sum=0;
      for(let k=0;k<r;k++) sum+=src[a+k*step];
      for(let k=0;k<span;k++) {
        if(k+r<span) sum+=src[a+(k+r)*step];
        if(k>r) sum-=src[a+(k-r-1)*step];
        scratch[a+k*step]=sum*inv+.5;
      }
    }
    src.set(scratch);
  }
}

function bake(root,inverse,volume,slot) {
  const field=new Uint8Array(texels),light=new Uint8Array(texels),scratch=new Uint8Array(texels);
  const frame=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const read=(v,p,i)=>v.fromBufferAttribute(p,i).applyMatrix4(frame).add(under).multiplyScalar(4);
  root.traverseVisible(m=>{
    if(!m.isMesh || m.isSprite || (m.material.transparent && !m.userData.crystal) || m.material.side===T.BackSide)return;
    const g=m.geometry, {position:p,color:col}=g.attributes;
    frame.multiplyMatrices(inverse,m.matrixWorld);
    const count=g.index?.count??p.count,indices=g.index?.array;
    for(let j=0;j<count;j+=3) {
      const ix=indices?indices[j]:j;
      read(a,p,ix);read(b,p,indices?indices[j+1]:j+1);read(c,p,indices?indices[j+2]:j+2);
      if(Math.max(a.y,b.y,c.y)<1)continue;
      const n=Math.max(1,Math.ceil(Math.sqrt(Math.max(a.distanceToSquared(b),a.distanceToSquared(c),b.distanceToSquared(c)))*1.14));
      b.sub(a).multiplyScalar(1/n);c.sub(a).multiplyScalar(1/n);
      let glow=0;
      if(col && !m.userData.crystal) {
        const r=col.getX(ix),g=col.getY(ix),b=col.getZ(ix);
        const energy=slot===0?g-r*.5:slot===1?r-g*.72:slot===2?Math.min(g,b)-r*.34:r-b*.8;
        glow=255*Math.max(0,Math.min(1,energy*1.35-.31));
      }
      for(let u=0;u<=n;u++) for(let v=0;v<=n-u;v++) {
        const x=Math.floor(a.x+u*b.x+v*c.x),y=Math.floor(a.y+u*b.y+v*c.y),z=Math.floor(a.z+u*b.z+v*c.z);
        if(x<0||x>=sx||y<0||y>=sy||z<0||z>=sz)continue;
        const i=x+y*sx+z*stride;
        field[i]=255;
        if(glow>light[i]) light[i]=glow;
      }
    }
  });
  const dst=volume.image.data;
  blur(field,scratch,1);
  for(let i=0;i<texels;i++) dst[4*i]=field[i];
  blur(field,scratch,3);
  blur(light,scratch,2);blur(light,scratch,1);
  for(let i=0;i<texels;i++) {
    dst[4*i+1]=light[i];dst[4*i+2]=field[i];dst[4*i+3]=255;
  }
  volume.needsUpdate=true;
}

const vertexHead=`
  uniform mat4 inKeep;
  varying vec3 localP, localN, objectP;
`;
const fragmentHead=`
  varying vec3 localP, localN, objectP;
  uniform highp sampler3D uVaultVolume;
  uniform vec3 accent, lowBound, domain;
  uniform float loss,seconds;
  uniform vec3 lobby;
  float salt(vec3 p) {
    p=fract(p * vec3(.1031,.11369,.13787));
    p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);
  }
  float granite(vec3 p) {
    vec3 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(salt(i),salt(i+vec3(1,0,0)),f.x),mix(salt(i+vec3(0,1,0)),salt(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(salt(i+vec3(0,0,1)),salt(i+vec3(1,0,1)),f.x),mix(salt(i+vec3(0,1,1)),salt(i+vec3(1)),f.x),f.y),f.z);
  }
  float vein(float a, float w) {
    return 1.-smoothstep(w,w+max(.002,fwidth(a)),abs(a));
  }
`;

const lighting=`
  vec3 dir=normalize(localN)*(gl_FrontFacing?1.:-1.);
  vec3 cavity=texture(uVaultVolume,(localP+lowBound+.28*dir)/domain).rgb;
  float aperture=max(.24,1.-.85*cavity.r-.74*cavity.b);
  float base=mix(.58,1.,smoothstep(.15,1.65,localP.y));
  float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
  float grain=granite(objectP*8.6)-.5;
  float fine=granite(objectP*26.4)-.5;
  float noise=granite(objectP*1.57);
  vec3 pigment=diffuseColor.rgb;
  float gleam=max(pigment.r,max(pigment.g,pigment.b));
  vec3 sheen=accent*cavity.g;
  vec3 moon=vec3(.53,.71,1.);
  float up=clamp(dot(dir,vec3(-.57,.72,-.40))*.5+.5,0.,1.);
  vec3 R=reflect(vec3(0.,0.,-1.),normal);
  float sky=smoothstep(-.32,.35,R.y+.35*R.x);
  vec3 polish=mix(vec3(.05,.03,.09),moon,sky);
  float line=exp(-31.*abs(R.y-.29*R.x-.46));
`;

// The glints are a reflected strip of sky, with a second dimmer horizon
// in the metal. All occlusion and reflected colour are evaluated in 3D.
const metal=`
  float enamel=smoothstep(.21,.84,gleam);
  float hot=smoothstep(.72,1.,gleam)*smoothstep(.11,.81,dot(pigment,vec3(.24,.61,.15)));
  float flake=granite(vec3(objectP.xz*23.,objectP.y*3.));
  vec3 dyed=outgoingLight*.94 + pigment*(.12+enamel*.17);
  dyed*=.90+.20*noise+.16*grain+.1*fine;
  dyed+=pow(pigment,vec3(.54))*(.12*sky+.31*line+.18*rim)*(.61+.55*flake);
  dyed+=(1.-enamel)*moon*(.042*rim+.039*line);
  dyed+=polish*(.074*rim+.18*line)*(.49+enamel);
  outgoingLight=dyed*aperture*base+sheen*(.27+.35*rim)+hot*pigment*.34;
  outgoingLight+=pigment*enamel*(.31+.19*sky)*(.56+.44*base);
  // The gate lights the underside of the arch and the top landing.
  vec3 delta=(localP-lobby)*vec3(1.09,.96,.74);
  float falloff=exp(-dot(delta,delta)*1.16);
  float nearLamp=clamp(.33-.81*dot(dir,normalize(delta+vec3(0.,.001,0.))),.15,1.);
  vec3 gel=mix(accent,vec3(.82,.87,1.),.18);
  outgoingLight+=gel*(.55+sin(seconds*1.44)*.045)*nearLamp*falloff*(1.-loss);
  outgoingLight+=vec3(.21,.16,.53)*smoothstep(.64,.99,dir.x)*(.08+.08*rim)*aperture;
  outgoingLight+=accent*(.18+.28*rim)*cavity.g*(1.-loss);
`;

// Each row holds a crystal's six walls, six sloped faces, and optional
// sheared tip. The ray ends on a real rear face of this particular crystal.
function prismBook(root) {
  const cuts=[];
  root.traverse(m=>{
    if(!m.userData.crystal) return;
    const g=m.geometry,refs=new Float32Array(g.attributes.position.count);
    for(const {start,count,planes} of g.userData.facets) {
      cuts.push(planes);
      refs.fill(cuts.length,start,start+count);
    }
    g.setAttribute("prism",new T.BufferAttribute(refs,1));
    m.renderOrder=.1;
  });
  if(!cuts.length) return;
  const data=new Float32Array(cuts.length*13*4);
  cuts.forEach((planes,index)=>data.set(planes,index*52));
  const book=new T.DataTexture(data,13,cuts.length,T.RGBAFormat,T.FloatType);
  book.needsUpdate=true;
  return book;
}

const optics=`
  varying vec3 ray;
  varying float cutIndex;
`;
const opticalVertex=`
  vec3 sight=normalize(vec3(0.,0.,-1.)*mat3(modelViewMatrix));
  ray=refract(sight,normalize(objectNormal),1./1.54);
  cutIndex=prism;
`;

const quartz=`
  if(cutIndex<0. && loss<.27)discard;
  float h=smoothstep(.3,4.7,objectP.y);
  vec3 exitNormal=-dir;
  float thickness=1.15;
  float gap=.7;
  if(cutIndex>.5 && gl_FrontFacing && loss<.01){
    float endRay=8.,second=9.;
    // Intersect the bent ray with the cuts on the other side of the gem.
    for(int j=0;j<13;j++) {
      vec4 plane=texelFetch(uFacets,ivec2(j,int(cutIndex+.5)-1),0);
      float slope=dot(plane.xyz,ray);
      if(slope<.002)continue;
      float hit=-dot(plane,vec4(objectP,1.))/slope;
      if(hit<.003)continue;
      if(hit<endRay) {
        second=endRay;endRay=hit;exitNormal=plane.xyz;
      } else second=min(second,hit);
    }
    thickness=min(3.,endRay);
    gap=second-endRay;
  }
  vec3 other=objectP+ray*thickness;
  vec3 echo=texture(uVaultVolume,(localP+ray*thickness+lowBound+.12*exitNormal)/domain).rgb;
  vec3 p=mix(objectP,other,.47)+.19*exitNormal;
  float a=p.y+.41*p.x-.36*p.z;
  float b=p.x-.09*p.y+.47*p.z;
  float layers=granite(vec3(a*1.61,b*.48,p.z+.26*R.x));
  float clouds=smoothstep(.23,.92,granite(1.78*p)+.33*(layers-.5)+.13*grain);
  float seam=vein(fract(a*.77+layers*.27)-.5,.007)*.085;
  float next=vein(fract(b*2.08+.21*p.z)-.5,.005)*.05;
  float heel=vein(gap,.009)*.19;
  float core=1.-exp(-thickness*(.36+1.31*clouds));
  float caustic=pow(max(0.,dot(normalize(vec3(.3,-.4,-.76)),exitNormal)),8.);
  float lustre=pow(max(dot(R,normalize(vec3(-.51,.33,.79))),0.),18.);
  float glint=smoothstep(.08,.16,dot(R,vec3(-.21,.49,.78)));
  // A cold, silvery band from the high sky falls across the rear planes.
  float bounce=.5+.5*dot(exitNormal,vec3(.62,-.6,-.5));
  vec3 behind=mix(vec3(.16,.117,.39),vec3(.72,.89,1.),bounce);
  vec3 milky=mix(vec3(.53,.39,.73),vec3(.88,.94,1.),h);
  vec3 interior=mix(behind,milky,core*.78);
  vec3 body=interior*(.31+.43*core+.115*layers)+.56*outgoingLight+.19*pigment;
  body+=vec3(.63,.78,1.)*(.23*sky+.18*glint+.08*rim);
  body*=mix(vec3(1.09),vec3(.72,.77,.98),smoothstep(-.06,.15,normal.x-.21*normal.y));
  body*=.72+.35*h+.046*grain+.047*noise;
  float spill=echo.g*1.06+cavity.g*1.39+.114*(1.-h);
  vec3 pink=vec3(1.,.063,.37)*spill;
  vec3 white=vec3(.91,.96,1.)*(lustre*.71+line*.5+rim*.41+seam+next+heel+.18*caustic);
  vec3 lit=body*(.41+.7*aperture)*base + white;
  outgoingLight=mix(lit,vec3(1.14)-.52*exp(-1.85*(lit-.62)),step(.62,lit)) + pink*mix(.49,.91,noise);
  if(loss>0.)outgoingLight=mix(outgoingLight,vec3(.15,.14,.27)+pigment*.72+.15*line+.18*rim,loss*.75);
  diffuseColor.a=gl_FrontFacing?clamp(.66+.235*core+.14*rim+.11*line+.11*spill,.66,.99):.39;
`;


// A thin, moving pattern in model space follows the lip of the breaker.
// At tactical zoom a pixel can cover several filaments. Filter the fine
// interference band out before it starts sparkling across distant troops.
const water=`
  if (kind>.5 && kind<1.5) {
    vec3 q=objectP;
    float t=seconds*.54;
    if(loss>0. && loss>smoothstep(.11,.86,noise)) discard;
    vec2 wet=vec2(q.x+.51*q.z, q.y-.61*q.z);
    float bend=granite(q*1.29+vec3(t*.41,0.,-t*.22));
    wet+=.13*sin(wet.yx*3.1+.64*bend+t*.63)+.051*sin(wet.xy*6.3-.71*t);
    wet+=.091*vec2(normal.x,normal.y)+.044*grain;
    wet*=vec2(1.33,1.17);
    float f=sin(4.86*wet.x-1.14*t+.72*sin(5.7*wet.y+1.21*t))
           +sin(4.94*wet.y+.74*t+1.07*sin(3.86*wet.x+.43*t));
    float strand=1.-smoothstep(.02,.105+max(fwidth(f),.03),abs(f-.21));
    strand*=1.-smoothstep(.29,1.23,fwidth(f));
    float froth=smoothstep(.26,.83,pigment.r);
    float wash=.39+.38*sky+.31*up;
    float comb=pow(max(0.,dot(R,normalize(vec3(-.53,.24,.87)))),7.);
    vec3 sea=mix(vec3(.006,.028,.23),vec3(.017,.59,.82),sky);
    vec3 caustic=vec3(.27,1.,1.)*(strand*(.018+.168*bend)*(.47+.53*comb)+.094*comb+.13*line);
    float shower=pow(max(0.,dot(R,normalize(vec3(.24,.64,.53)))),16.);
    float strip=exp(-21.*abs(R.y-.58*R.x+.16+.073*grain+.14*bend));
    caustic+=vec3(.52,.93,1.)*(.48*shower+.153*strip);
    vec3 deep=.33*outgoingLight + pigment*(.085+.55*wash) + sea*.074;
    deep*=vec3(.62,.98,1.19);
    deep+=vec3(.008,.018,.058)*smoothstep(.32,.66,bend);
    vec3 foam=vec3(.68,.938,1.06)*(.66+.51*wash+.24*grain+.126*fine);
    outgoingLight=mix(deep,foam,froth*.77)*(.64+.36*aperture)+caustic*(1.-.61*froth);
    outgoingLight+=pow(rim,2.)*vec3(.017,.123,.211);
  } else if(kind>1.5) {
    // Pearlescent strata under a wet, nearly white specular reflection.
    float facing=clamp(normal.z,0.,1.);
    float nacre=cos(14.*facing+3.6*normal.y+1.8*normal.x+.31*sin(seconds*.74));
    vec3 frost=mix(vec3(.6,.22,.92),vec3(.112,.85,1.),.5+.5*nacre);
    float lobe=max(0.,dot(normal,normalize(vec3(-.39,.53,.853))));
    float opposite=max(0.,dot(normal,normalize(vec3(.51,-.74,.53))));
    vec3 pearl=mix(vec3(.043,.027,.196),vec3(.75,.82,.96),pow(lobe,1.94));
    pearl+=vec3(.017,.41,.53)*pow(opposite,3.4);
    pearl=mix(pearl,frost,.153+.37*rim);
    pearl+=vec3(1.,.96,1.)*(1.37*pow(lobe,81.)+.76*rim+.16*line);
    outgoingLight=pearl+vec3(.14,.077,.18)*(.5+.5*R.x);
  }
`;

function material(crystal,uniforms,tidal=false) {
  const m=new T.MeshPhongMaterial({vertexColors:true,transparent:crystal,side:crystal?T.DoubleSide:T.FrontSide,
    shadowSide:T.DoubleSide,shininess:crystal?54:26,specular:crystal?0xa697dc:0x7e6c7f});
  m.customProgramCacheKey=()=>crystal?"prismatic":tidal?"nacre":"gilt";
  if(tidal)m.defaultAttributeValues={surf:[0]};
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=(crystal?optics+"attribute float prism;\n":tidal?"attribute float surf; varying float kind;\n":"")+vertexHead+shader.vertexShader.replace("#include <project_vertex>",`
      #include <project_vertex>
      mat4 localFrame=inKeep*modelMatrix;
      localP=(localFrame*vec4(transformed,1.)).xyz;
      localN=mat3(localFrame)*objectNormal;
      objectP=position;
      ${crystal?opticalVertex:tidal?"kind=surf;":""}`);
    shader.fragmentShader=(crystal?optics+"uniform highp sampler2D uFacets;\n":tidal?"varying float kind;\n":"")+fragmentHead+shader.fragmentShader.replace("#include <opaque_fragment>",
      lighting+(crystal?quartz:tidal?metal+water:metal)+"\n outgoingLight*=1.-.56*loss;\n#include <opaque_fragment>");
  };
  return m;
}

// Soft spill of light on the actual ground, tucked under the doorway and
// cast through the supports. A part under construction can't illuminate
// the ground until it surfaces.
function spill(root,slot) {
  const color=new T.Color(tones[slot]);
  const m=new T.ShaderMaterial({uniforms:{color:{value:color},reach:{value:3.4}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 vXY;
      void main(){ vXY=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 color; uniform float reach; varying vec2 vXY;
      void main(){
        vec2 p=vXY; float a=atan(p.y,p.x); float r=length(p);
        float d=r-reach;
        float windows=pow(.5+.5*cos(10.*a+.51),6.);
        float light=(.048+.19*windows)*exp(-d*d*1.24);
        vec2 q=(p+vec2(0.,reach+.42))*vec2(.69,.50);
        light+=.172*exp(-dot(q,q)*1.25);
        gl_FragColor=vec4(color,light);
        #include <colorspace_fragment>
      }`});
  const patch=new T.Mesh(new T.PlaneGeometry(15,15),m);
  patch.rotation.x=-Math.PI/2;patch.position.y=.013;patch.renderOrder=-1;
  patch.name="threshold-glow";root.add(patch);
  return patch;
}

export const gates=[[0,1.12,3.56],[.12,2.03,2.21],[0,1.85,3.21],[0,1.46,3.31]];
export function lightKeep(root,slot,surface,border) {
  const inverse=new T.Matrix4();
  const volume=new T.Data3DTexture(new Uint8Array(texels*4),sx,sy,sz);
  volume.format=T.RGBAFormat;
  volume.magFilter=volume.minFilter=T.LinearFilter;
  volume.needsUpdate=true;
  const book=prismBook(root);
  const uniforms={seconds:{value:0},lobby:{value:new T.Vector3(...gates[slot])},loss:{value:0},uFacets:{value:book},inKeep:{value:inverse},uVaultVolume:{value:volume},
    accent:{value:new T.Color(tones[slot])},lowBound:{value:under},domain:{value:extent}};
  const metalwork=material(false,uniforms,slot===2),glass=material(true,uniforms);
  metalwork.addEventListener("dispose",()=>{volume.dispose();book?.dispose()});
  root.traverse(m=>{
    if(m.material===border) m.visible=false;
    if(m.material===surface || m.userData.crystal) {
      m.material=m.userData.crystal?glass:metalwork;
      m.castShadow=m.receiveShadow=true;
    }
  });
  const ground=spill(root,slot);
  let previous=-1;
  return (rank,portrait,work,progress,clock=0)=>{
    if(!progress) uniforms.seconds.value=clock;
    ground.visible=!progress;
    uniforms.loss.value=Math.min(1,progress*2.1);
    if(progress) {
      previous=-1;
      root.updateWorldMatrix(true,false);
      inverse.copy(root.matrixWorld).invert();
      return;
    }
    ground.material.uniforms.reach.value=3.36+Math.min(1,rank+work)*1.11;
    const key=(portrait?6:0)+rank;
    if(key===previous)return;
    previous=key;
    root.updateWorldMatrix(true,true);
    inverse.copy(root.matrixWorld).invert();
    bake(root,inverse,volume,slot);
  };
}
