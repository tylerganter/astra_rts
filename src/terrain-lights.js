import * as T from "three";

// Pools from the lamps among the trees and the glowing fungi. A single
// low-resolution irradiance atlas lets folded leaves, flower heads and the
// grain of the soil pick up the same local colour. Repaint only when the
// foreground trees are set back for a different view.
export function groveLights(map) {
  const large=map.scale>1;
  const width=large?512:336,depth=large?384:256;
  const pixels=new Uint8ClampedArray(width*depth*4);
  const ink=new T.DataTexture(new Uint8Array(pixels.buffer),width,depth);
  ink.magFilter=ink.minFilter=T.LinearFilter;
  const uniforms={lampField:{value:ink},lampScale:{value:new T.Vector2(4/width,4/depth)}};
  const lamps=[];
  function spot(x,z,rx,rz,tint,power,group) {
    lamps.push({x,z,rx,rz,tint:new T.Color(tint),power,group});
  }
  function paint({x,z,rx,rz,tint,power,group}) {
    const cx=width/2+4*(x+(group?.position.x||0));
    const cz=depth/2+4*(z+(group?.position.z||0));
    const dx=4*rx,dz=4*rz;
    const left=Math.max(0,Math.floor(cx-dx)),top=Math.max(0,Math.floor(cz-dz));
    const right=Math.min(width,cx+dx),bottom=Math.min(depth,cz+dz);
    for(let i=top;i<bottom;i++) for(let j=left;j<right;j++) {
      const u=(j+.5-cx)/dx,v=(i+.5-cz)/dz;
      const d=u*u+v*v;
      if(d>1) continue;
      const a=power*255*(1-d)*(1-d)/(1+3.4*d);
      const k=4*(i*width+j);
      pixels[k]+=a*tint.r;pixels[k+1]+=a*tint.g;pixels[k+2]+=a*tint.b;
    }
  }
  let last;
  function refresh(portrait) {
    if(last===portrait) return;
    last=portrait;
    pixels.fill(0);
    for(const lamp of lamps) paint(lamp);
    ink.needsUpdate=true;
  }
  return {uniforms,spot,refresh,time:{value:0},dispose:()=>ink.dispose()};
}

export const lampsGLSL=`
  uniform sampler2D lampField;
  uniform vec2 lampScale;
  vec3 spillAt(vec2 p) {
    return texture2D(lampField,p*lampScale+.5).rgb;
  }
`;
