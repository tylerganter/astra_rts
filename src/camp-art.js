import * as T from "three";
import {Ink,ink,cream,mint} from "./ink.js";
import {enamel} from "./outposts.js";
import {modelPicker} from "./keep-picking.js";
import {SEAT_COLORS,SEAT_SHADES} from "./team-colors.js";
import {CAMP} from "./battle.js";

const grape="#562392", plum="#371558", gold="#ffbd42", brass="#be6234", shade="#13616b";

// Cut the canopy into alternating gores. The cloth bows out between
// the ribs, then hangs below the hem in a little scalloped fringe.
function canopy(k) {
  const sectors=10, step=2*Math.PI/sectors;
  const panels=new Map();
  const profile=[[.08,2.4],[.31,1.92],[.75,1.55],[1.10,1.39],[1.21,1.29],[1.19,1.08],[1.18,1.01]];
  for(let i=0;i<sectors;i++) {
    const angle=(i-.5)*step;
    const cut=(j,t)=>{
      const [r,h]=profile[j],a=angle+t*step;
      const billow=Math.sin(t*Math.PI);
      const y=h+billow*(j>=3?-.119:j===0?0:.065);
      return [Math.sin(a)*r,y,Math.cos(a)*r];
    };
    const stripe=i%2?grape:mint;
    for(let j=0;j<profile.length-1;j++) {
      const color=j===3 || j===5?gold:j===4?(i%2?plum:shade):stripe;
      if(!panels.has(color)) panels.set(color,[]);
      const vertices=panels.get(color);
      for(let l=0;l<4;l++) {
        const a=cut(j,l/4),b=cut(j+1,l/4),c=cut(j+1,(l+1)/4),d=cut(j,(l+1)/4);
        vertices.push(...a,...b,...c,...a,...c,...d);
      }
    }
    k.stem(ink,[0,1,2,3].map(j=>cut(j,0)),.028,.034,5,6);
    if(i===1 || i===sectors-1) k.group(0,0,0,i*step,()=>{
      k.box(cream,0,1.65,.746,.172,.172,.041,-1.02,0,.785);
    });
    const [x,y,z]=cut(5,0);
    k.orb(gold,x,y,z,.069,.109,.069,0,0,0,6);
  }
  for(const [color,vertices] of panels) {
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    k.add(g,color,0,0,0,1,1,1);
    g.dispose();
  }
}

function pennant(k) {
  k.drum(brass,0,2.83,0,.052,.065,1.05,7);
  k.drum(gold,0,2.4,0,.09,.225,.2,10);
  k.orb(gold,0,3.4,0,.108);
  const flag=new T.Shape();
  flag.moveTo(0,.23);
  flag.bezierCurveTo(-.49,.38,-.63,-.07,-1.21,.13);
  flag.lineTo(-.91,-.17);
  flag.lineTo(-1.18,-.45);
  flag.bezierCurveTo(-.57,-.6,-.47,-.06,0,-.25);
  const cloth=new T.ExtrudeGeometry(flag,{depth:.067,bevelEnabled:false,curveSegments:6});
  k.group(0,3.07,.038,0,()=>{
    k.add(cloth,mint,0,0,0,1,1,1);
    k.stem(ink,[[0,.23,.067],[-.35,.21,.067],[-.77,.094,.067],[-1.21,.13,.067],[-.91,-.17,.067],[-1.18,-.45,.067],[-.7,-.394,.067],[-.31,-.26,.067],[0,-.25,.067]],.026,.028,4,24);
    k.box(ink,-.354,-.012,.078,.24,.24,.04,0,0,.785);
    k.box(cream,-.354,-.012,.11,.126,.126,.04,0,0,.785);
  },1,-.76);
  cloth.dispose();
}

// Attach lazily, after the grove's stable pick mesh has been indexed.
// One fill and outline cover the entire tent, including its charge lamps.
export function forwardCamp(parent) {
  const k=new Ink();
  k.pen=.053;
  k.drum(ink,0,.09,0,1.1,1.14,.17,14);
  k.drum(brass,0,.21,0,1.02,1.1,.13,14);
  k.drum(plum,0,.89,0,.76,1,1.37,14);
  // An open flap, paired tiebacks and a little gold-edged entry carpet.
  k.box(gold,0,.156,1.11,.93,.09,.73,-.25);
  k.box("#c73b88",0,.185,1.113,.69,.065,.75,-.25);
  for(const s of [-1,1]) {
    k.stem(shade,[[s*.86,.24,.42],[s*.74,.89,.5],[s*.66,1.55,.47]],.235,.31,6,5);
    k.stem(mint,[[s*.63,.23,.83],[s*.52,.77,.83],[s*.13,1.49,.83]],.179,.235,6,6);
    k.orb(gold,s*.54,.716,.866,.214,.104,.186);
  }
  k.pen=.028;
  k.group(0,.43,0,0,()=>canopy(k));
  const canvas=k.indices.length;
  k.pen=.048;
  const bulbs=["#f9ff7a","#f9ff7f","#f9ff86"];
  k.group(0,1.71,1.15,0,()=>{
    k.box(ink,0,0,0,1.27,.408,.15);
    for(let i=0;i<3;i++) {
      const x=(i-1)*.455;
      k.orb(ink,x,0,.03,.225,.22,.13);
      k.orb(bulbs[i],x,0,.138,.151,.151,.088);
    }
  },1,-.79);
  const equipped=k.indices.length;
  k.group(0,.43,0,0,()=>pennant(k));
  const model=k.finish(parent);
  model.name="forward-camp";
  const geometry=model.children[0].geometry;
  const paint=enamel(model,SEAT_COLORS),trim=enamel(model,SEAT_SHADES,shade);
  const lamps=bulbs.map(swatch=>enamel(model,["#705487","#bc682b","#fff477"],swatch));
  const animate=(site,slot,hand,calm,owned)=>{
    model.visible=slot!==null;
    if(!model.visible) return;
    const raising=site.campTime>0;
    const progress=raising?(calm?.5:1-site.campTime/CAMP.build):1;
    const rise=progress*progress*(3-2*progress);
    model.position.set(hand*2.49,0,.24);
    model.scale.set(-hand,.18+.82*rise,1);
    paint(slot);trim(slot);
    // Raids are visible to both sides. A voluntary pause is private.
    const idle=site.contested || (owned && site.campPaused);
    geometry.setDrawRange(0,raising?canvas:idle?equipped:geometry.index.count);
    for(let i=0;i<3;i++) lamps[i](i>=site.camp?0:idle?1:2);
  };
  return {animate,pick:modelPicker(model,false,true)};
}
