import * as T from "three";
import {TAU} from "./geometry.js";

// A single convex lens, facing local +Z. Colour the radial fibres directly
// on the curved surface so the eyes stay in the surrounding foliage batch.
export function eye(k,x,y,z,r,iris) {
  const old=k.pen;
  k.pen=0;
  k.group(x,y,z,0,()=>{
    const gem=new T.Color(iris);
    if(gem.r>.68 && gem.g>.62) gem.set("#ffbf26");
    const rows=[
      [0,0x110935],[.304,0x180b3c],[.326,0x260e43],
      [.361,0xffed62],[.418,0xffdf34],[.55,gem],[.616,gem.clone().multiplyScalar(.56)],
      [.65,0x302056],[.678,0x351850],[.693,0xffeed2],
      [.808,0xfff6d5],[.932,0xf5d7be],[.987,0xb4758c],[1,0x5d2659]
    ];
    const steps=40,positions=[],normals=[],colors=[],indices=[];
    const tint=new T.Color(),reflection=new T.Color(0x5a24a0),n=new T.Vector3();
    for(const [j,[d,c]] of rows.entries()) for(let i=0;i<steps;i++) {
      const a=TAU*i/steps,u=Math.cos(a),v=Math.sin(a);
      const h=Math.sqrt(Math.max(0,1-d*d));
      positions.push(d*u,.977*d*v,.768*h);
      n.set(.768*d*u,.78*d*v,h).normalize();
      normals.push(n.x,n.y,n.z);
      tint.set(c);
      if(j>=3 && j<=6) {
        const fibres=.5+.32*Math.cos(i*2.37)+.18*Math.cos(i*5.84);
        tint.multiplyScalar(.62+.77*fibres-.32*v);
      } else if(j<=2) {
        tint.lerp(reflection,.49*Math.max(0,-v)*d*3);
      } else if(j>=9) tint.multiplyScalar(.94-.19*v);
      colors.push(tint.r,tint.g,tint.b);
      if(!j) continue;
      const s=(j-1)*steps+i,t=(j-1)*steps+(i+1)%steps;
      indices.push(s,s+steps,t+steps,s,t+steps,t);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    g.setIndex(indices);
    const start=k.colors.length;
    k.add(g,0xffffff,0,0,0,1,1,1);
    g.dispose();
    for(let i=0;i<colors.length;i++) k.colors[start+i]=colors[i];
    k.orb("#fffdf9",-.235,.264,.735,.145,.108,.056,-.19,-.18,.44,12);
    k.orb("#b1ffff",.181,-.18,.757,.057,.052,.028,0,0,0,9);
  },r);
  k.pen=old;
}
