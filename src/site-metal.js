import * as T from "three";
import {Ink} from "./ink.js";

// Shared across every changing claim. Use the scene's sun, leave the original
// color buffers writable for captured sites and give the enamel a sky glint.
const metal=new T.MeshPhongMaterial({
  vertexColors:true,shininess:35,specular:0x766174,side:T.DoubleSide,shadowSide:T.DoubleSide
});
metal.onBeforeCompile=s=>{
  s.vertexShader="varying vec3 localMetal;\n"+s.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nlocalMetal=position;");
  s.fragmentShader="varying vec3 localMetal;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
    vec3 pigment=diffuseColor.rgb;
    float gleam=max(max(pigment.r,pigment.g),pigment.b);
    float grazing=pow(1.-abs(normal.z),2.9);
    float line=exp(-24.*abs(.64-2.*normal.y*normal.z+.44*normal.x));
    float grain=fract(sin(dot(floor(localMetal*57.),vec3(27.16,178.3,93.128)))*3972.286);
    vec3 patina=outgoingLight*(.806+grain*.089);
    outgoingLight=patina+pigment*(.139+.254*smoothstep(.59,.986,gleam));
    outgoingLight+=vec3(.61,.67,1.)*(line*.108+grazing*.045)*(.72+.53*gleam);
    #include <opaque_fragment>`);
};
export class SiteMetal extends Ink {
  finish(parent,cast=false) {
    const model=super.finish(parent);
    const [body,outline]=model.children;
    body.material=metal;
    body.castShadow=cast;body.receiveShadow=true;
    model.remove(outline);
    return model;
  }
}
