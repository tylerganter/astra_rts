import {InstancedBufferAttribute,DynamicDrawUsage,ShaderMaterial} from "three";

// Only Canta's melee bodies and heads use this material variant. Both
// batches contain one joint per living member, in the same order. Share
// the attribute so no extra geometry or transparent layer is necessary.
export function furyAttribute(capacity) {
  return new InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(DynamicDrawUsage);
}

export function furyPaint(base) {
  const output="#include <colorspace_fragment>";
  return new ShaderMaterial({
    uniforms:base.uniforms,
    vertexShader:`
      #define main creatureVertex
      ${base.vertexShader}
      #undef main
      attribute float fury;
      varying vec4 stone;
      void main(){
        creatureVertex();
        stone=vec4(position,fury);
      }`,
    fragmentShader:`
      varying vec4 stone;
      // A fork of hammered gold across each shoulder and temple. Local
      // coordinates keep the joins fixed to the armor during a swing.
      vec3 inlay(vec3 paint){
        vec2 p=vec2(abs(stone.x),stone.y-.61*stone.z+.15*stone.x);
        float zig=abs(fract(.45+p.y*1.67)-.5);
        float stem=abs(p.x-(.214+.357*zig+.063*stone.z));
        float arm=abs(p.y-(.485-.87*abs(p.x-.519)));
        float seam=min(stem,max(arm,max(.311-p.x,p.x-.758)));
        // Continue the line over the broad shoulder blocks of the Titan.
        float split=abs(fract(.12+stone.z*1.8)-.5);
        float outer=abs(p.y-1.11-.28*abs(p.x-.71)+.21*split);
        seam=min(seam,max(min(outer,abs(p.x-.793-.35*zig)),.671-p.x));
        float px=clamp(fwidth(seam),.007,.094);
        float edge=1.-smoothstep(.063,.102+px*.6,seam);
        float gold=1.-smoothstep(.027,.049+px*.56,seam);
        float core=1.-smoothstep(.013,.028+px*.36,seam);
        float region=smoothstep(-.077,.056,p.y);
        vec3 amber=mix(vec3(1.,.519,.002),vec3(1.,1.,.64),core);
        vec3 line=mix(vec3(.124,.011,.019),amber,gold);
        return mix(paint,line,edge*region*stone.w);
      }
      ${base.fragmentShader.replace(output,`
        if(stone.w>0. && ink==0.)gl_FragColor.rgb=inlay(gl_FragColor.rgb);
        ${output}`)}`
  });
}
