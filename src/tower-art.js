// All four crowns share the lantern's sloping mast. The central panes and
// the rampart below them stay clear so the commander's color is readable.
import * as T from "three";
import {Ink,arc,cream} from "./ink.js";

const sides=[-1,1],white="#fffdf0",gold="#ffcc3d";
function open(progress,start,end) {
  const f=Math.min(1,Math.max(0,(progress-start)/(end-start)));
  return f*f*(3-2*f);
}
// Grow out from the lower joint, spreading sideways before reaching
// full height. The folded crown stays inside the scaffold at first.
function unfold(group,anchor,g) {
  group.visible=g>0;
  if(!g) return;
  const width=g*(2-g);
  group.scale.set(width,g,width);
  group.position.y=anchor*(1-g);
}
function pop(group,scale) {
  group.visible=scale>0;
  if(group.visible) group.scale.setScalar(scale);
}
function bead(k,color,x,y,z,r) {
  k.orb(color,x,y,z,r,r,r,0,0,0,r>.18?8:6);
}

function garden(root) {
  const k=new Ink(),stem="#13865c",green="#40df72",leaf="#aeff48";
  k.pen=.046;
  // One vine crosses in front of the bottom joint, passes behind the
  // middle pane and loops back out just below the blossom.
  const vine=[[-.82,-1.98,.04],[-1.03,-1.54,.41],[-.57,-1.22,.56],
    [.64,-.86,.49],[1.11,-.51,.31],[1.19,.12,-.21],[.67,.74,-.29],
    [-.53,1.06,.16],[-.86,1.43,.29],[-.74,1.69,.23]];
  k.stem(stem,vine,.17,.076,6,23);
  k.stem(leaf,vine.map(([x,y,z])=>[x,y+.05,z+.094]),.051,.02,5,23);
  k.stem(green,[[.84,-2,.06],[1.01,-1.47,-.11],[.36,-1.12,-.4],
    [-.83,-.64,-.25],[-1.19,-.27,.03],[-1.13,.46,.22],[-.58,.99,.12],
    [.45,1.31,.16],[.99,1.15,.31],[.99,.81,.39],[.82,.89,.4]],.146,.037,6,24);
  for(const [x,y,a,size] of [[-.88,-1.28,.84,1],[-1.18,-.13,1.01,.85],[-1.13,.32,.57,.91],
    [.98,-.93,-.98,1.12],[1.15,-.36,-.48,.85],[.91,.67,-.92,1.04],[.58,1.31,-.47,.91],[-.82,1.32,1.32,.88]]) {
    k.group(x,y,.34,0,()=>{
      k.drum(green,0,.17,0,.217,.028,.38,5);
      k.drum(leaf,0,.51,0,.002,.217,.35,5);
      k.stem(cream,[[0,.08,.047],[0,.34,.182],[0,.58,.067]],.029,.008,4,3);
    },size,0,a);
  }
  const vines=k.finish(root);
  const flower=new Ink();
  flower.pen=.041;
  arc(6,(a,i)=>flower.group(0,0,0,0,()=>{
    flower.orb(i%2?"#ff4678":"#ff7485",0,.33,0,.227,.314,.152,-.36,0,0,7);
  },1,0,a));
  flower.orb(gold,0,0,.127,.283,.278,.181,0,0,0,8);
  bead(flower,cream,-.069,.062,.295,.077);
  const bloom=flower.finish(vines);
  bloom.position.set(-.83,1.46,.382);
  return (rise,t)=>{
    unfold(vines,-1.94,open(rise,.18,.89));
    pop(bloom,open(rise,.7,1)*(.98+.032*Math.sin(2*t)));
    bloom.rotation.z=.09*Math.sin(t*1.7);
  };
}

function moon(root) {
  const k=new Ink(),curve=new T.Shape();
  curve.moveTo(-1.39,.51);
  curve.bezierCurveTo(-1.58,-.45,-.96,-1.42,0,-1.42);
  curve.bezierCurveTo(.96,-1.42,1.58,-.45,1.39,.51);
  curve.bezierCurveTo(1.17,-.31,.65,-.78,0,-.78);
  curve.bezierCurveTo(-.65,-.78,-1.17,-.31,-1.39,.51);
  const shape=new T.ExtrudeGeometry(curve,{depth:.14,bevelEnabled:false,curveSegments:7});
  k.add(shape,"#e78634",0,-.06,.045,1.05,1.04,1);
  k.add(shape,gold,0,0,.17,1,1,1);
  k.add(shape,cream,0,.025,.317,.968,.831,.26);
  shape.dispose();
  k.pen=.045;
  for(const i of sides) {
    bead(k,gold,1.39*i,.54,.24,.107);
    k.box(cream,i*.69,1.12,.14,.164,.164,.085,0,0,.785);
  }
  const crescent=k.finish(root);
  const gem=new Ink();
  gem.pen=.052;
  gem.drum("#e49aff",0,.261,0,.006,.342,.585,5);
  gem.drum("#8542ee",0,-.307,0,.342,.008,.55,5);
  gem.drum("#ffc9ff",0,-.022,0,.365,.365,.103,5);
  gem.drum("#9e61ff",0,.73,0,.005,.127,.168,4);
  gem.drum("#ffcdff",0,.562,0,.127,.004,.168,4);
  const stone=gem.finish(crescent),stones=[stone,stone.clone()];
  crescent.add(stones[1]);
  return (rise,t)=>{
    unfold(crescent,-1.42,open(rise,.29,.75));
    const size=open(rise,.58,.98);
    for(let j=0;j<2;j++) {
      const c=stones[j],s=sides[j];
      pop(c,size);
      c.position.set(s*1.25,1.19+s*.121*Math.sin(t*2.03),.258);
      c.rotation.y=s*(.391+t*.97);
      c.rotation.z=-s*.222+.074*Math.cos(t*1.94);
    }
  };
}

function tide(root) {
  // A tall rolling breaker and a smaller returning wave meet below
  // the lantern. Three strokes of deep blue, turquoise and sea foam.
  function curl(path,foam,r,segs) {
    const k=new Ink();
    k.pen=.047;
    k.stem("#1457cd",path,r,.139,6,segs);
    k.stem("#00dbe4",path.map(([x,y,z])=>[x,y+.08,z+.14]),r*.77,.112,6,segs);
    k.stem("#a3fffb",path.slice(2).map(([x,y,z])=>[x,y+.095,z+.255]),r*.29,.067,5,segs-5);
    for(const [x,y,r] of foam) bead(k,white,x,y,.59,r);
    return k;
  }
  const a=curl([[-.83,-1.69,-.19],[.31,-1.35,.23],[1.16,-.77,.23],[1.49,.074,.18],
    [1.5,1,.14],[1.19,1.57,.27],[.731,1.43,.38],[.742,1.09,.4],[.989,.971,.4]],
    [[1.43,1.41,.138],[1.2,1.65,.199],[.921,1.644,.166],[.709,1.53,.153],[.654,1.344,.106]],.362,20);
  bead(a,"#92f3ff",1.67,1.99,.04,.129);
  bead(a,white,1.36,2.24,.07,.094);
  const b=curl([[.61,-1.107,-.25],[-.19,-1.37,.09],[-1.12,-1.33,.41],
    [-1.53,-.926,.28],[-1.44,-.441,.31],[-1.09,-.439,.36],[-1.04,-.682,.41]],
    [[-1.56,-.494,.118],[-1.41,-.349,.145],[-1.198,-.315,.126]],.246,13);
  bead(b,"#79e5ff",-1.61,.44,.106,.109);
  bead(b,"#c7fbff",-1.41,1.11,.159,.16);
  bead(b,"#ceadff",-1.069,.671,.138,.37);
  bead(b,"#fffadd",-1.104,.716,.269,.299);
  bead(b,white,-1.182,.794,.522,.103);
  const crest=a.finish(root),tail=b.finish(root);
  return (rise,t)=>{
    unfold(root,-1.62,open(rise,.18,.94));
    const heave=Math.sin(t*1.98),roll=Math.cos(t*1.64);
    crest.scale.y=1+heave*.045;
    crest.position.y=heave*.068;
    crest.rotation.z=roll*.047;
    tail.position.y=-heave*.116;
    tail.rotation.z=-roll*.063;
  };
}

function dune(root) {
  // Hooked sun blades sweep out from a shared turquoise hinge. Stack the
  // copper, gilding and enamel on separate planes so the edges catch light.
  const bronze="#9d3630",amber="#ff8232",sunlight="#ffe782",dusk="#381337",jade="#22f3d2";
  function plates(k,n,layers,place) {
    for(const [i,[color,points]] of layers.entries()) {
      const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ExtrudeGeometry(outline,{depth:.073,bevelEnabled:false});
      arc(n,(a,j)=>place(a,j,()=>k.add(g,color,0,0,.08*i,1,1,1)));
      g.dispose();
    }
  }
  const k=new Ink();
  k.pen=.045;
  plates(k,3,[
    [bronze,[[.14,-1.36],[1.15,-.1],[1.32,.53],[1.22,.72],[2.24,1.61],
      [2.08,.55],[1.76,-.33],[1.09,-1.06],[.17,-1.55]]],
    [amber,[[.18,-1.36],[1.18,-.07],[1.33,.53],[1.23,.72],[2.24,1.61],
      [1.93,.54],[1.54,-.26],[.91,-.97],[.17,-1.46]]],
    [sunlight,[[.19,-1.36],[1.19,-.07],[1.35,.53],[1.25,.72],[2.24,1.61],
      [1.57,.44],[1.38,-.16],[.77,-.88]]],
    [dusk,[[1.37,.68],[2.01,1.29],[1.63,.41],[1.39,.12]]],
    [jade,[[1.45,.67],[1.87,1.09],[1.56,.41],[1.46,.34]]]
  ],(_,i,draw)=>k.group(0,0,.17*i,0,()=>k.group(0,1.49,0,0,draw),1-i*.19,0,.1-.44*i));
  const right=k.finish(root),left=right.clone();
  root.add(left);
  right.position.set(0,-1.49,.26);
  left.position.copy(right.position);

  k.box(dusk,0,0,0,.592,.592,.163,0,0,.785);
  k.box(gold,0,0,.088,.506,.506,.139,0,0,.785);
  k.box(dusk,0,0,.134,.391,.391,.139,0,0,.785);
  k.box(jade,0,0,.19,.296,.296,.142,0,0,.785);
  k.box(cream,-.045,.036,.23,.149,.149,.109,0,0,.785);
  const clasp=k.finish(root);
  clasp.position.set(0,-1.32,.91);

  // An offset obsidian disk leaves a moving sliver of sun at the rim.
  k.pen=.038;
  plates(k,9,[
    [amber,[[-.19,.55],[.086,.92],[.147,.503]]],
    [sunlight,[[-.155,.563],[.086,.92],[-.003,.521]]]
  ],(a,_,draw)=>k.group(0,0,0,0,draw,1,0,a));
  k.drum(bronze,0,0,.136,.695,.672,.093,20,Math.PI/2);
  k.drum(gold,0,0,.203,.61,.616,.079,20,Math.PI/2);
  k.drum(cream,0,0,.261,.526,.523,.063,20,Math.PI/2);
  k.drum("#240e33",.091,.081,.32,.46,.46,.076,20,Math.PI/2);
  const eclipse=k.finish(root);
  return (rise,t)=>{
    const spread=open(rise,.25,.73),fan=open(rise,.36,.83),hover=Math.sin(t*1.57);
    right.visible=left.visible=spread>0;
    right.scale.set(spread*(.48+.52*fan),spread,spread);
    left.scale.set(-right.scale.x,spread,spread);
    right.rotation.z=.26*(1-fan)+.021*hover;
    left.rotation.z=-right.rotation.z;
    pop(clasp,open(rise,.28,.59));
    const g=open(rise,.65,.995);
    pop(eclipse,g);
    eclipse.position.set(0,1.27+.81*g+.044*hover,.68);
    eclipse.rotation.z=1.7*(1-g)+t*.18;
  };
}

const designs=[garden,moon,tide,dune];
export function towerArt(mast) {
  // Flags need no extra geometry. Add the ornaments only on construction,
  // after modelPicker has captured the common, stable tower footprint.
  const variants=[];
  let active,previous=null;
  return (faction,rise,t)=>{
    if(faction!==previous) {
      if(active) active.root.visible=false;
      previous=faction;
      active=variants[faction];
      if(!active && designs[faction]) {
        const root=new T.Group();
        root.name="tower-art";
        root.userData.faction=faction;
        mast.add(root);
        active=variants[faction]={root,animate:designs[faction](root)};
      }
    }
    if(!active) return;
    active.root.visible=rise>.18;
    if(active.root.visible) active.animate(rise,t);
  };
}
