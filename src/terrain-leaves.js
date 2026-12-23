import * as T from "three";
import {lampsGLSL} from "./terrain-lights.js";
import {terrainGrain} from "./terrain-grain.js";

// Soft reflections in the enamel of bright petals and flecks in the stone.
// The lighter pigments emit a little of their own colour in shadow.
export function forestMaterial(lights,preserve=false) {
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.preserve={value:preserve?1:0};
    Object.assign(shader.uniforms,lights.uniforms);
    shader.uniforms.grain={value:terrainGrain()};
    shader.vertexShader='varying vec3 stem;\n'+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      stem=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader=lampsGLSL+'uniform sampler2D grain;uniform float preserve;varying vec3 stem;\n'+shader.fragmentShader
      .replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 bark=stem.xz*.33+stem.y*vec2(-.12,.08);
        vec4 strands=texture2D(grain,bark);
        float glow=smoothstep(.36,.99,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
        diffuseColor.rgb*=1.+dot(strands.rgb-.5,vec3(.23,.33,.31))*(1.-.47*glow);`)
      .replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        float edge=pow(max(0.,1.-abs(normal.z)),3.);
        totalEmissiveRadiance+=diffuseColor.rgb*(.073+.37*glow+.24*edge);
        totalEmissiveRadiance+=vec3(.006,.025,.068)*edge;`)
      .replace("#include <opaque_fragment>",`
        // The bright enamel retains its colour even under the canopy.
        vec3 enamel=vColor.rgb*(.73+.26*smoothstep(-.63,.49,dot(normal,vec3(-.46,.73,.5))));
        outgoingLight=mix(outgoingLight,enamel,.64*preserve);
        vec3 sky=reflect(vec3(0.,0.,-1.),normal);
        float moon=max(0.,dot(sky,normalize(vec3(-.56,.64,.52))));
        float glaze=.057*pow(moon,24.)+.012*pow(moon,5.);
        outgoingLight+=preserve*glaze*vec3(.91,.84,1.);
        vec3 spill=spillAt(stem.xz);
        float facing=smoothstep(-.45,.77,dot(normal,vec3(.74,.37,.55)));
        outgoingLight+=spill*(.087+diffuseColor.rgb*.83)*(.35+.91*facing+.82*edge);
        #include <opaque_fragment>`);
  };
  return m;
}
