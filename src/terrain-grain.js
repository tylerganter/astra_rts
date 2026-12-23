import * as T from "three";
import {lampsGLSL} from "./terrain-lights.js";
import {randomStream} from "./geometry.js";

// Four seamless greyscale samples in a single repeating texture. Loam and
// grass use different marks at boot scale. The two softer fields also
// provide moving ripples and breakup along the waterline.
let grain;
export function terrainGrain() {
  if(grain) return grain;
  const n=512,rng=randomStream(52717);
  const table=Float32Array.from({length:n*n},()=>rng()*2-1);
  function periodic(x,z,step) {
    const i=Math.floor(x/step),j=Math.floor(z/step),mask=n/step-1;
    const a=i&mask,b=(i+1)&mask,c=(j&mask)*n,d=((j+1)&mask)*n;
    let u=x/step-i,v=z/step-j;
    u*=u*(3-2*u);v*=v*(3-2*v);
    return (table[a+c]*(1-u)+table[b+c]*u)*(1-v)+(table[a+d]*(1-u)+table[b+d]*u)*v;
  }
  const rgba=new Uint8ClampedArray(4*n*n);
  for(let z=0,i=0;z<n;z++) for(let x=0;x<n;x++,i+=4) {
    const a=periodic(x,z,32),b=periodic(x+130,z+75,16);
    const c=periodic(x-17,z+241,8),d=periodic(x+33,z+161,4);
    const fine=periodic(x,z,2),g=table[i>>2];
    rgba[i]=128+18*c+34*d+26*fine+37*g;
    rgba[i+1]=126+16*b+13*d+17*fine+29*g;
    rgba[i+2]=128+77*a+43*b+21*c+10*d+5*fine;
    rgba[i+3]=128+61*periodic(x+8*a,z+7*b,16)+37*c+26*d+11*fine+5*g;
  }
  // A shallow bevel catches light on the uphill edge of the gravel.
  const at=(u,v)=>4*((Math.floor(u)&511)+(Math.floor(v)&511)*n);
  for(let j=0;j<1250;j++) {
    const x=Math.floor(rng()*n),z=Math.floor(rng()*n),w=1.14+4.4*rng()**3;
    const h=w*(.46+.48*rng()),tilt=rng()-.5,tint=78*rng()-21;
    const bound=Math.ceil(w)+1;
    for(let dz=-bound;dz<=bound;dz++) for(let dx=-bound;dx<=bound;dx++) {
      const u=dx/w,v=(dz+dx*tilt)/h;
      if(u*u+v*v>1.05+.16*rng()) continue;
      rgba[at(x+dx+1,z+dz+1)]-=71;
      rgba[at(x+dx,z+dz)]+=tint-(u+v)*44;
    }
  }
  // Long, tapering scumbles. A local wind field fans neighbouring blades
  // in the same direction while a narrow offset gives each one a shadow.
  for(let j=0;j<23800;j++) {
    const x=rng()*n,z=rng()*n;
    const t=periodic(x,z,32)*1.7+rng()*1.58-1.16;
    const dx=Math.sin(t),dz=-Math.cos(t),len=4+rng()*11,light=(rng()-.36)*133;
    for(let s=0;s<len;s++) {
      const u=x+s*dx+1.3*(s/len)**2,v=z+s*dz;
      rgba[at(u+.86,v+.61)+1]-=27;
      rgba[at(u,v)+1]+=light*(1-.38*s/len);
    }
  }
  grain=new T.DataTexture(new Uint8Array(rgba.buffer),n,n,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=grain.needsUpdate=true;
  return grain;
}

export function meadowMaterial(map,lights,rim,glow) {
  const material=new T.MeshLambertMaterial({map});
  // Balance the moonlit part of the meadow to the painted atlas.
  material.color.setRGB(1.064,1.103,.775);
  material.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:terrainGrain()};
    const tint=([r,g,b])=>new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
    Object.assign(shader.uniforms,lights.uniforms,{rim:{value:tint(rim)},glow:{value:tint(glow)}});
    shader.vertexShader='attribute float riverEdge; varying float bank; varying vec2 field;\n'+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      field=position.xz;bank=riverEdge;`);
    shader.fragmentShader=lampsGLSL+'uniform sampler2D grain; uniform vec3 rim,glow; varying float bank; varying vec2 field;\n'+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec4 low=texture2D(grain,field/11.87);
      float aa=clamp(fwidth(bank)*.72,.038,.125);
      if(bank<.79) {
        float d=bank+.094*(low.a-.5)+.028*(low.g-.5);
        vec3 brush=mix(vec3(.016,.005,.077),glow,smoothstep(.227-aa,.256+aa,d));
        brush=mix(brush,rim,smoothstep(.313-aa,.363+aa,d));
        brush=mix(brush,vec3(.053,.013,.128),smoothstep(.464-aa,.562+aa,d));
        diffuseColor.rgb=mix(brush*diffuse*(.72+.36*low.r),diffuseColor.rgb,smoothstep(.55,.74,d));
      }
      vec2 p=field/6.82+.035*(low.ba-.5);
      vec4 fine=texture2D(grain,p);
      vec2 under=texture2D(grain,mat2(.622,-.703,.703,.622)*p*.67).rg;
      float grass=smoothstep(-.064,.074,diffuseColor.b-diffuseColor.r);
      vec2 marks=(fine.rg-.5)*.93+(under-.5)*.69;
      float h=mix(marks.r*.46,marks.g*.55,grass);
      diffuseColor.rgb*=max(.16,1.+h+.075*(low.a-.5));
      diffuseColor.rgb+=grass*vec3(.027,.021,.041)*h;`)
      .replace("#include <opaque_fragment>",`
        vec3 spill=spillAt(field+.24*(low.ba-.5));
        float textureLight=max(.1,1.+1.38*h+.27*(low.a-.5));
        outgoingLight+=spill*(.205+diffuseColor.rgb*.87)*textureLight;
        #include <opaque_fragment>`);
  };
  return material;
}
