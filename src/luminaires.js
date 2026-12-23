import * as T from "three";

// One additive pass for two banks of stage lights. The crossed beams are
// rooted in the 3D model and can pass behind a parapet, tree or crystal.
// The outer beams softly illuminate haze. The inner ones are narrow scans.
const keys=[
  ["#23eab6","#4ecfff","#67ff58","#7633ff"],
  ["#ff3cae","#ff7eeb","#6dd6ff","#c931ff"],
  ["#32c7ff","#58fced","#ef32d4","#4933fa"],
  ["#ff9d39","#fff29a","#49faff","#ff5379"]
];
export function rig(parent,slot) {
  const p=[],uv=[],colors=[],lens=[],indices=[],palette=keys[slot].map(c=>new T.Color(c));
  const heights=[3.18,3.39,3.62,4.96],spread=[2.04,1.82,2.18,2.31];
  const glow=(sign,yaw,length,width,intensity,tint,phase)=>{
    const n=p.length/3;
    for(const [x,y] of [[-1,0],[1,0],[-1,1],[1,1]]) {
      p.push(sign*spread[slot],heights[slot],-.57);
      uv.push(x,y);colors.push(...palette[tint].toArray(),intensity);
      lens.push(sign*yaw,length,width,phase);
    }
    indices.push(n,n+1,n+2,n+1,n+3,n+2);
  };
  for(const s of [-1,1]){
    const offset=(slot+s)*.53;
    glow(s,.25,7.53,3.42,.235,3,.63+offset);
    glow(s,.37,6.32,2,.294,0,.23+offset);
    glow(s,.474,7.12,.86,.246,slot===0?2:1,1.31+offset);
    glow(s,-.204,6.41,1.3,.177,3,.1+offset);
    for(let j=0;j<5;j++) {
      const phase=offset+j*1.381;
      const spread=-.057+j*.181;
      const length=6.91+.61*Math.cos(phase*2.1);
      glow(s,spread,length,.38+.127*Math.sin(phase),.464,slot===0&&j%2===0?2:j===1?1:0,phase);
      glow(s,spread,length+.46,j===2?.106:.049,.63,slot===0&&j%2===0?2:1,phase);
    }
    // A contrasting pair sweeps inwards, behind the tall spire.
    glow(s,-.337,7.02,.057,.46,2,offset+2.);
    glow(s,-.398,6.27,.692,.21,3,offset+.22);
  }
  const geo=new T.BufferGeometry();
  for(const [key,values,size] of [["position",p,3],["lens",lens,4],["tone",colors,4],["uv",uv,2]]) {
    geo.setAttribute(key,new T.Float32BufferAttribute(values,size));
  }
  geo.setIndex(indices);
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,6,-2.63),11);
  const uniforms={clock:{value:0},charge:{value:1},rise:{value:0}};
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,rise;
      attribute vec4 lens,tone;
      varying vec2 pos;
      varying vec4 dye;
      varying float width;
      void main(){
        float time=clock*.58+lens.w;
        float yaw=lens.x+.092*sin(time)+.039*sin(time*.467+2.);
        vec3 v=position+vec3(sign(position.x)*.148,.367,0.)*rise;
        vec3 axis=vec3(sin(yaw),.765*cos(yaw),-.644*cos(yaw));
        vec3 right=vec3(cos(yaw),-.765*sin(yaw),.644*sin(yaw));
        float height=lens.y+rise*.49;
        width=lens.z;
        float radius=mix(.068,width,uv.y);
        v+=(height*uv.y)*axis+uv.x*right*radius;
        dye=tone;dye.a*=.915+.085*sin(time*1.24);
        pos=vec2(uv.x*radius,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      uniform float clock,charge;
      varying vec2 pos;
      varying vec4 dye;
      varying float width;
      void main(){
        float transverse=abs(pos.x),u=pos.y;
        float radius=mix(.068,width,u);
        float column=transverse/max(radius,.023);
        float mist=.91+.072*sin(26.*u+4.*pos.x+clock*.82)+.08*sin(8.*u-clock*.42);
        float profile=exp(-3.9*column*column)*(1.-smoothstep(.72,1.,column));
        float haze=1.-smoothstep(.26,1.,u);
        float core=width<.121?.51:0.;
        float light=profile*haze*mist*min(1.,radius/max(.001,fwidth(pos.x)))*dye.w*charge;
        gl_FragColor=vec4(mix(dye.rgb,vec3(1.),core*(1.-u)),light);
        #include <colorspace_fragment>
      }`});
  const beams=new T.Mesh(geo,m);
  beams.userData.emitter=true;
  beams.name="stage-lights";parent.add(beams);
  return (t,rank,power)=>{
    beams.visible=power>.001;
    uniforms.clock.value=t;uniforms.rise.value=rank;
    uniforms.charge.value=power*(1.+rank*.091);
  };
}
