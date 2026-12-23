// The colors still count out the spans of Astra's original rainbow bridge.
// Set them as individual enameled panels in a cambered, bolted frame. All
// deck, lip, brace and rail heights come from the same curve as the squads.
import * as T from "three";
import {Masonry,PLAIN,PRISM,IRON,STONE,ROUGH,tone} from "./masonry.js";
import {bridgeHeight} from "./land.js";
import {pair} from "./stonecraft.js";

const sidePanels={
  isle:["#929bea","#8867d2"],fork:["#f0888e","#b4669e"],
  fen:["#74ddbb","#4badb2"],crown:["#ed967b","#e3be7f"],rift:["#a991f2","#717edd"],
  delta:["#ff9a78","#ffca89"],basin:["#65e6ce","#729bcf"]
};
const rainbow=["#ff889e","#ffa078","#fbd266","#ffe88e","#9bf1ae","#4defd2","#54c8f9"];
const pier="#4e3f72",slate="#75618c",foot="#302943",edge="#b290a7",dark="#3d284c";
const bronze="#b35f43",brass="#ffbf65",ivory="#ffe7bb",lamp="#fffca4";

// One billboard batch for the crossing. Keep the lamps visible at normal
// scale, and let passing troops occlude the halo along with the light.
const lanternGlow=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
    varying vec2 delta;
    void main(){
      vec4 pos=modelViewMatrix*vec4(position,1.);
      delta=uv*2.-1.;
      pos.xy+=delta*1.44;
      pos.z+=.227;
      gl_Position=projectionMatrix*pos;
    }`,
  fragmentShader:`
    varying vec2 delta;
    void main(){
      float r=length(delta);
      float flare=exp(-6.3*r)*1.34+.18*exp(-11.*r*r);
      float star=exp(-38.*min(abs(delta.x),abs(delta.y)))*max(0.,1.-1.77*r);
      gl_FragColor=vec4(1.,.71,.2,flare+star*.63);
    }`
});

function lamps(parent,x,y,z) {
  const points=[],uv=[],indices=[];
  for(const a of pair) for(const b of pair) {
    const i=points.length/3;
    for(let j=0;j<4;j++) points.push(x*a,y,z*b);
    uv.push(0,0,1,0,1,1,0,1);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,lanternGlow);
  mesh.name="crossing-lights";
  parent.add(mesh);
}

function lampPost(k,x,y,z) {
  k.drum(foot,x,y-.147,z,.241,.348,.903,7,STONE);
  k.drum(slate,x,y+.176,z,.198,.261,.529,7);
  k.drum(bronze,x,y+.373,z,.254,.207,.15,7,IRON);
  k.drum(brass,x,y+.456,z,.255,.259,.063,7,IRON);
  k.drum(dark,x,y+.588,z,.174,.217,.238,7,IRON);
  k.drum(brass,x,y+.719,z,.191,.199,.057,7,IRON);
  k.drum(lamp,x,y+.865,z,.154,.199,.288,7,PLAIN);
  k.drum(brass,x,y+1.031,z,.031,.194,.138,7,IRON);
  k.drum(ivory,x,y+1.127,z,.003,.052,.119,6,PLAIN);
}

function span(parent,c,lane,main,slug,hasSite) {
  const k=new Masonry(70882+Math.round(c.x*41+lane*174)),width=main?3.9:3.1;
  const n=main?13:Math.round(c.width*1.6),step=c.width/n;
  const colors=main?rainbow:sidePanels[slug]||["#c880dd","#9664c9"];
  const h=x=>bridgeHeight(x+c.x,lane,c);
  const point=(x,z,y=0)=>[x,h(x)+y,z];
  const band=(color,l,r,z0,z1,y,type,shade=null)=>
    k.face(color,[point(l,z0,y),point(r,z0,y),point(r,z1,y),point(l,z1,y)],type,shade);
  for(let i=0;i<n;i++) {
    const l=-c.edge+i*step,r=l+step,x=(l+r)*.5;
    const color=colors[main?Math.min(i,n-i-1):i%2];
    // A dark web below the tiles makes the expansion joints visible.
    band(dark,l,r,-width*.5,width*.5,-.04,IRON);
    const L=l+.008,R=r-.008,b=width*.5-.29;
    const cuts=[-b,-b*.802,-b*.44,0,b*.44,b*.802,b];
    for(let j=0;j<cuts.length-1;j++) {
      const az=cuts[j]+.006,bz=cuts[j+1]-.006;
      const reflect=.948+.12*k.random();
      band(tone(color,reflect),L,R,az,bz,.007,PRISM,[.81,1,1.099,.946]);
      band(tone(color,1.28),L,L+.036,az,bz,.012,PRISM);
      band(tone(color,1.14),L,R,az,az+.021,.012,PRISM);
    }
    for(const sign of pair) {
      const z=sign*width*.5;
      const d=z-sign*.162;
      band(tone(color,.67),L,R,d-sign*.135,d+sign*.123,.014,PRISM);
      band(brass,L,R,d-sign*.153,d-sign*.111,.028,IRON);
      band(foot,L,R,z-sign*.075,z+sign*.097,.016,IRON);
      k.drum(bronze,x,h(x)+.034,d,.083,.098,.074,6,IRON);
      k.drum(ivory,x,h(x)+.083,d,.07,.076,.061,6,PLAIN);
      const deep=t=>main?-.389-.45*Math.pow(Math.abs(t/c.edge),2.7):-.367;
      const A=point(l,z,deep(l)),B=point(r,z,deep(r));
      k.face(foot,[A,B,point(r,z,.013),point(l,z,.013)],STONE);
      const shift=sign*.095;
      k.face(i%2?pier:slate,[point(L,z+shift,deep(L)),point(R,z+shift,deep(R)),
        point(R,z+shift,-.07),point(L,z+shift,-.07)],STONE,[.58,.58,1,1]);
      const pin=(x,y)=>point(x,z+shift,y);
      k.beam(bronze,pin(l,-.101),pin(r,-.101),.101,.091,IRON);
      k.beam(brass,pin(l,-.068),pin(r,-.068),.083,.037,IRON);
      k.beam(edge,pin(L,deep(L)+.017),pin(R,deep(R)+.017),.119,.089,ROUGH);
      if(!hasSite || Math.abs(x)>1.16) {
        const bar=(y,color,w)=>k.beam(color,point(l,z,y),point(r,z,y),w,w,IRON);
        bar(.214,bronze,.052);
        bar(.432,dark,.12);
        k.beam(main?ivory:"#ffae91",point(l,z,.508),point(r,z,.508),.101,.083,PLAIN);
        const post=x=>{
          k.box(pier,x,h(x)+.225,z,.134,.513,.132,IRON);
          k.box(brass,x,h(x)+.102,z,.159,.079,.172,IRON);
          k.box(brass,x,h(x)+.417,z,.143,.046,.154,IRON);
        };
        post(l);
        if(hasSite && x<0 && Math.abs(x+step)<=1.16) post(r);
      } else {
        k.beam(bronze,point(l,z,.085),point(r,z,.085),.084,.094,IRON);
        k.beam(brass,point(l,z,.135),point(r,z,.135),.044,.042,IRON);
      }
    }
    // Longitudinal ribs and a course of transverse sleepers below the deck.
    k.face(dark,[point(l,-width*.5,-.264),point(r,-width*.5,-.264),
      point(r,width*.5,-.264),point(l,width*.5,-.264)],IRON);
    if(i%2) k.box(foot,x,h(x)-.258,0,.21,.179,width+.35,IRON);
  }
  for(const sign of pair) {
    const x=sign*(c.edge-.143);
    const y=h(x);
    k.box(foot,x,-.498,0,.742,1.101,width+.578,STONE);
    k.box(slate,x,y-.187,0,.61,.301,width+.423,STONE);
    for(const side of pair) {
      const z=side*width*.5;
      lampPost(k,x,y,z);
      // Short cutwaters part the current upstream of the trestles.
      const pierX=sign*c.edge*(main?.674:.542);
      const H=h(pierX)-.122;
      k.slab(foot,pierX,-1,z,.607,H+.779,.774,.421,.453);
      k.box(slate,pierX,H-.289,z,.719,.241,.564,STONE);
      k.box(bronze,pierX,H-.187,z,.667,.074,.529,IRON);
      for(const dir of pair) k.beam(pier,[pierX,-.18,z],[pierX+dir*.67,h(pierX+dir*.67)-.271,z],.17,.171,ROUGH);
    }
    // A narrow stone apron at each shore bridges the last step onto soil.
    for(let i=0;i<6;i++) {
      const z=width*((i+.5)/6-.5);
      k.box(i%2?slate:edge,sign*(c.edge+.09),.012,z,.44,.178,width/6-.018,ROUGH,0,0,-sign*.26);
    }
  }
  const mesh=k.mesh(parent,"rainbow-crossing",true);
  mesh.position.set(c.x,0,lane);
  lamps(mesh,c.edge-.143,h(c.edge-.143)+.867,width*.5);
}

export function bridges(parent,map,shade) {
  for(const c of map.channels) for(const {z:lane,main} of c.lanes) {
    shade(c.x,lane,c.edge+1.55,.68,(main?3.9:3.1)*.86);
    const hasSite=map.sites.some(site=>!site.grove && site.x===c.x && site.z===lane);
    span(parent,c,lane,main,map.slug,hasSite);
  }
}
