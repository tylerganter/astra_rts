// The models are assembled in local coordinates, facing +Z. Every articulated
// part bakes down to one indexed geometry, including its reversed ink shell.
import {SEAT_COLORS} from "./team-colors.js";
import * as T from "three";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";

const PI=Math.PI, TAU=2*PI, sides=[-1,1];
const dark="#301039",ink="#481239", violet="#8647bb", milk="#ffefc7",
      sun="#fff554", mango="#ff9537", jade="#28f2c8",hot="#ff618e";
const palettes=[
  {base:"#28f2cb", shade:"#058cb4", light:"#a2ffe0", accent:"#f6f056", edge:"#ba70f7",
   enamel:"#115491",steel:"#9dfcff",silk:"#4f3bd3",gem:"#a9ff34",glow:"#38ffeb"},
  {base:"#ff5e9f", shade:"#b72774", light:"#ffb69c", accent:"#ff9f35", edge:"#9865ec",
   enamel:"#681376",steel:"#ffc2ff",silk:"#b21d6d",gem:"#ff8232",glow:"#ff4a92"},
  {base:SEAT_COLORS[2], shade:"#d55c22", light:"#fff2a6", accent:"#ec5435", edge:"#f87851",
   enamel:"#963044",steel:"#ffdfa1",silk:"#c1481e",gem:"#ffeb41",glow:"#ffc244"},
  {base:SEAT_COLORS[3], shade:"#7546d7", light:"#ece5ff", accent:"#4ebdff", edge:"#896aff",
   enamel:"#362684",steel:"#ddceff",silk:"#6732a5",gem:"#90aaff",glow:"#b390ff"}
];
// The stone and woven cloth of Dune use the same palette on either team.
// Keep the player color on coats, banners and the metal edge of upgrades.
export const dune={
  mulberry:"#54214b",clay:"#be5050",ochre:"#ea8538",sand:"#ffce84",
  brass:"#ffb72e",turquoise:"#47daca",patina:"#116e80"
};
// The cel shader has no textures. Weld the unused UV seams and poles once
// per shared primitive, before copying it into hundreds of animated joints.
const solid=g=>mergeVertices(g.deleteAttribute("uv"),1e-6);
const orb=(w,h)=>solid(new T.SphereGeometry(1,w,h));
const sphere=orb(8,6), bean=orb(7,4), smooth=orb(10,6);
const pebble=orb(6,3), globe=orb(12,8);
const prism=new T.OctahedronGeometry(1), cache=new Map();
const origin=new T.Vector3(),scale=new T.Vector3(),axis=new T.Vector3(),normal=new T.Vector3();
const up=new T.Vector3(0,1,0),q=new T.Quaternion(),v=new T.Vector3(),euler=new T.Euler(),mat=new T.Matrix4(),normals=new T.Matrix3(),color=new T.Color();
const quat=(x=0,y=0,z=0)=>q.setFromEuler(euler.set(x,y,z,"YXZ"));
const matrix=(x,y,z,w,h,d,r)=>mat.compose(origin.set(x,y,z),r,scale.set(w,h,d));
// The green instance channel is the applicable weapon path (melee or bow).
// W1ONLY swaps a component out again when the last rank replaces it.
const W1=1,W2=2,A1=3,A2=4,W1ONLY=-1,W0=-2;
const alloy="#97e3ff", pearl="#faffef", gold="#ffca24",
      acid="#adff12", poison="#32f357", lime="#f0ff67";

class Form {
  constructor() {
    this.p=[];this.c=[];this.n=[];this.fx=[];this.i=[];this.gear=new Map();this.frame=new T.Matrix4();
  }
  group(x,y,z,yaw,pitch,roll,draw) {
    const old=this.frame;
    this.frame=old.clone().multiply(matrix(x,y,z,1,1,1,quat(pitch,yaw,roll)));
    draw();
    this.frame=old;
  }
  add(geo,m,paint,stroke=0,tier=0,fill=0) {
    const {position,normal:n,color:paintStops}=geo.attributes, count=position.count,index=geo.index;
    if(tier&&!this.gear.has(tier)) this.gear.set(tier,[]);
    const indices=tier?this.gear.get(tier):this.i;
    m.premultiply(this.frame);
    normals.getNormalMatrix(m);color.set(paint);
    for(let outline=0;outline<=(stroke?1:0);outline++) {
      const start=this.p.length/3;
      const effect=T.DataUtils.toHalfFloat(outline?stroke:fill),rank=T.DataUtils.toHalfFloat(tier);
      for(let j=0;j<count;j++){
        if(outline) {
          const k=(start-count+j)*3;
          this.p.push(this.p[k],this.p[k+1],this.p[k+2]);
          this.n.push(this.n[k],this.n[k+1],this.n[k+2]);
          this.c.push(this.c[k],this.c[k+1],this.c[k+2]);
        } else {
          v.fromBufferAttribute(position,j).applyMatrix4(m);
          normal.fromBufferAttribute(n,j).applyMatrix3(normals).normalize();
          this.p.push(v.x,v.y,v.z);
          this.n.push(Math.round(normal.x*32767),Math.round(normal.y*32767),Math.round(normal.z*32767));
          if(paintStops) color.fromBufferAttribute(paintStops,j);
          this.c.push(Math.round(color.r*32767),Math.round(color.g*32767),Math.round(color.b*32767));
        }
        this.fx.push(effect,rank);
      }
      for(let j=0;j<(index?index.count:count);j+=3) {
        const a=index?index.getX(j):j,b=index?index.getX(j+1):j+1,c=index?index.getX(j+2):j+2;
        indices.push(start+a,start+(outline?c:b),start+(outline?b:c));
      }
    }
  }
  ball(p,x,y,z,w,h=w,d=w,pitch=0,yaw=0,roll=0,stroke=0,tier=0) {
    const r=Math.max(w,h,d), shape=r>.62?globe:r>.28?sphere:r>.14?bean:pebble;
    this.add(shape,matrix(x,y,z,w,h,d,quat(pitch,yaw,roll)),p,stroke,tier);
  }
  // Use this for the large outer silhouette. Tiny details stay on the
  // cheaper bean and pebble primitives.
  round(p,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,stroke=0,tier=0) {
    this.add(smooth,matrix(x,y,z,w,h,d,quat(pitch,yaw,roll)),p,stroke,tier);
  }
  jewel(p,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,stroke=0,tier=0) {
    this.add(prism,matrix(x,y,z,w,h,d,quat(pitch,yaw,roll)),p,stroke,tier);
  }
  line(p,a,b,r,rt=r,stroke=0,tier=0) {
    const ratio=rt/r;
    const capless=ratio===1&&r<=.07;
    const key=capless?"shaft":ratio;
    if(!cache.has(key)) cache.set(key,solid(new T.CylinderGeometry(ratio,1,1,6,1,capless)));
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const len=axis.length();
    if(!len) return;
    const rotation=q.setFromUnitVectors(up,axis.normalize());
    this.add(cache.get(key),matrix((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,rotation),p,stroke,tier);
  }
  curve(p,pts,r,stroke=0,tier=0,segments=8) {
    const path=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(x,y,z)));
    this.add(new T.TubeGeometry(path,segments,r,5),mat.identity(),p,stroke,tier);
  }
  // A tapered lock of flame, coral or silk. Sweep an ellipse along the
  // artist's spine, with one radius and optional color stop at each knot.
  // Four or six vertices per loop, baked into the joint with the other shapes.
  sweep(points,face,depth,stroke=0,tier=0,count=6) {
    const g=new T.BufferGeometry(),p=[],indices=[],colors=[];
    const side=new T.Vector3(),top=new T.Vector3(),front=new T.Vector3(...face);
    for(let k=0;k<points.length;k++) {
      const [x,y,z,r,hue]=points[k],from=points[k-1]||points[k],to=points[k+1]||points[k];
      axis.set(to[0]-from[0],to[1]-from[1],to[2]-from[2]).normalize();
      side.crossVectors(front,axis).normalize();
      top.crossVectors(axis,side);
      if(hue) color.set(hue);
      for(let j=0;j<count;j++) {
        const a=j*TAU/count;
        v.set(x,y,z).addScaledVector(side,Math.cos(a)*r).addScaledVector(top,Math.sin(a)*depth*r);
        p.push(v.x,v.y,v.z);
        colors.push(color.r,color.g,color.b);
        if(k) {
          const a=(k-1)*count+j,b=(k-1)*count+(j+1)%count;
          indices.push(a,b,a+count,b,b+count,a+count);
        }
      }
    }
    const n=(points.length-1)*count;
    for(let j=1;j<count-1;j++) indices.push(0,j+1,j,n,n+j,n+j+1);
    g.setIndex(indices);
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    this.add(g,mat.identity(),points[0][4],stroke,tier);
    g.dispose();
  }
  finish() {
    const g=new T.BufferGeometry();
    // All ranks use the same joints. Only the equipped triangles go to the
    // GPU, in the original draw call, even when a blade is replaced entirely.
    g.userData.plain=this.i.length;
    const parts=g.userData.parts=[];
    const indices=this.i;
    for(const [tier,list] of this.gear) {
      parts.push([tier,new Uint16Array(list)]);
      for(const n of list) indices.push(n);
    }
    g.setIndex(indices);
    g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));
    // Color may encode a signed local eye normal. Keep positions at full
    // precision and pack the other attributes into 16-bit components.
    g.setAttribute("normal",new T.Int16BufferAttribute(this.n,3,true));
    g.setAttribute("color",new T.Int16BufferAttribute(this.c,3,true));
    g.setAttribute("detail",new T.Float16BufferAttribute(this.fx,2));
    return g;
  }
}

export function equip(g,rank) {
  const {parts,plain}=g.userData;
  if(!parts.length || rank===g.userData.rank) return;
  g.userData.rank=rank;
  // A batch can momentarily mix different snapshots. In that case the
  // per-instance shader applies the same rules for each individual soldier.
  const weapon=rank%3,armor=Math.floor(rank/3);
  let offset=plain;
  for(const [tier,indices] of parts) {
    const active=tier===W0 ? !weapon : tier===W1ONLY ? weapon===1 :
      tier>=A1 ? armor>=tier-2 : weapon>=tier;
    if(!active && rank!==-1) continue;
    g.index.array.set(indices,offset);
    offset+=indices.length;
  }
  g.index.needsUpdate=true;
  g.drawRange.count=offset;
}

// Each eye is a single lens. Store its local normal in the color slot
// and a pupil style in the unused negative range of the ink attribute.
// This keeps the rings smooth up close without layering little spheres.
const lenses=[orb(10,5),orb(12,7)];
for(const lens of lenses) lens.setAttribute("color",lens.getAttribute("normal"));
function eye(f,x,y,z,r,iris,turn=0,up=.4,star=false) {
  const lens=lenses[r>.25?1:0];
  const style=star?-2:iris===sun?-3:-1;
  f.add(lens,matrix(x,y,z,r,r*1.04,r*.912,quat(-up,turn)),milk,r*.086,0,style);
}
function ringEye(f,x,y,z,r,turn=0,up=.2) {
  eye(f,x,y,z,r,jade,turn,up);
}

// A bent petal with a broad middle and a sharp, lifted tip. The gradient
// follows its length, so the light edges read even in a tight formation.
export function frond(f,root,middle,tip,r,base,edge,front=[0,1,0],stroke=.016,tier=0) {
  f.sweep([[...root,.28*r,base],[...middle,r,base],
    [...middle.map((x,i)=>x*.45+tip[i]*.55),r*.67,edge],[...tip,.035*r,edge]],
    front,.47,stroke,tier,4);
}

// Circular cross sections, from the underside to the crown. Offsetting
// the center of successive rings makes a cap curl to one side.
export function cap(f,rings,depth=.88,stroke=.028) {
  const g=new T.BufferGeometry(),p=[],indices=[],hues=[];
  const count=16;
  rings.forEach(([x,y,z,r,paint],k)=>{
    color.set(paint);
    for(let j=0;j<count;j++) {
      const a=j*TAU/count;
      p.push(x+Math.sin(a)*r,y,z+Math.cos(a)*r*depth);
      hues.push(color.r,color.g,color.b);
      if(k) {
        const i=(k-1)*count+j,b=(k-1)*count+(j+1)%count;
        indices.push(i,b,i+count,b,b+count,i+count);
      }
    }
  });
  g.setIndex(indices);
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(hues,3));
  g.computeVertexNormals();
  f.add(g,mat.identity(),rings[0][4],stroke);
  g.dispose();
}

function shoes(leg,pal) {
  leg.sweep([[0,.079,0,.092,pal.silk],[0,-.106,.004,.108,pal.silk],
    [0,-.268,.071,.083,ink],[0,-.306,.05,.106,pal.shade],
    [0,-.479,-.016,.075,pal.shade],[0,-.548,.019,.091,dark]],[0,0,1],1,.017,0,5);
  leg.jewel(pal.accent,0,-.307,.126,.093,.113,.052,0,0,0,.012);
  leg.sweep([[0,-.517,-.087,.069,dark],[0,-.517,.034,.109,pal.shade],
    [0,-.531,.156,.093,pal.shade],[0,-.498,.216,.041,pal.accent]],
    [0,1,0],.804,.02,0,5);
}

function overcoat(f,pal,armor=true) {
  f.sweep([[0,.209,-.071,.329,pal.shade],[0,.261,-.056,.357,pal.silk],
    [0,.469,-.048,.263,pal.shade],[0,.682,.02,.356,pal.base],
    [0,.781,.027,.335,pal.base],[0,.856,.032,.174,pal.shade],
    [0,.961,.056,.151,pal.shade]],[0,0,1],.826,.023);
  f.line(sun,[0,.431,-.016],[0,.497,-.01],.301,.302,.012);
  f.jewel(ink,0,.461,.284,.085,.076,.041);
  f.jewel(pal.accent,0,.467,.309,.046,.053,.037);
  for(const i of sides) {
    // Open the long edge of the tunic over each leg for a split stride.
    frond(f,[i*.133,.474,-.093],[i*.293,.288,-.072],[i*.392,.112,-.24],
      .147,pal.silk,pal.edge,[i,.22,1],.014);
    frond(f,[.083*i,.583,.258],[.233*i,.721,.241],[.376*i,.778,.082],
      .065,pal.shade,pal.light,[0,0,1],.009);
  }
  if(!armor) return;
  // Overlapping enamel lamellae. Broad, high-contrast trims survive the
  // overview camera. The cape and shield have their own animated joints.
  f.line(pal.enamel,[0,.279,0],[0,.786,.031],.341,.426,.033,A1);
  f.line(pal.steel,[0,.339,0],[0,.439,.027],.403,.373,.017,A1);
  f.jewel(pal.steel,0,.552,.417,.261,.277,.134,0,0,0,.019,A1);
  f.jewel(pal.base,0,.585,.506,.15,.173,.121,0,0,0,.013,A1);
  for(const i of sides) {
    f.jewel(pal.steel,i*.394,.65,.072,.242,.242,.314,.18,0,-i*.278,.029,A1);
    f.jewel(pal.enamel,i*.419,.708,.163,.208,.168,.237,-.216,0,-i*.442,.014,A1);
    f.jewel(pal.base,i*.446,.739,.214,.149,.119,.189,-.35,0,-i*.46,.014,A1);
    f.jewel(gold,i*.401,.789,-.063,.165,.376,.219,-.641,0,-i*.61,.026,A2);
    f.jewel(sun,i*.489,.814,.126,.142,.247,.185,-.469,0,-i*.674,.016,A2);
    f.jewel(pal.gem,i*.431,.68,.334,.121,.125,.119,0,0,0,.016,A2);
  }
}
// Bevelled heraldry in the local XY plane. The centre projects forward,
// so small silhouettes catch different facets as a squad turns.
function plate(f,points,z,depth,paint,tier,stroke=.018) {
  const g=new T.BufferGeometry(),vertices=[];
  for(let i=0;i<points.length;i++) {
    const a=points[i],b=points[(i+1)%points.length];
    vertices.push(...a,z,...b,z,0,0,z+depth,...b,z,...a,z,0,0,z-depth);
  }
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.computeVertexNormals();
  f.add(g,mat.identity(),paint,stroke,tier);
  g.dispose();
}
function mantle(f,pal) {
  const outline=pal.faction%2===0?[[-.34,.044],[-.56,-.692],[-.395,-1.013],[0,-1.237],[.395,-1.013],[.56,-.692],[.34,.044]]:
    [[-.342,.055],[-.562,-1.117],[-.184,-.88],[0,-1.294],[.178,-.884],[.562,-1.119],[.342,.055]];
  plate(f,outline,-.068,.076,pal.steel,A1,.029);
  plate(f,outline.map(([x,y])=>[x*.85,y*.89]),-.176,.046,pal.enamel,A1);
  plate(f,outline.map(([x,y])=>[x*.627,y*.814]),-.262,.047,pal.glow,A1,0);
  for(const i of sides) {
    f.jewel(gold,.232*i,-.661,-.258,.158,.49,.111,.046,0,.29*i,.022,A2);
    f.jewel(pal.gem,.245*i,-.66,-.352,.108,.434,.065,.06,0,.302*i,.012,A2);
  }
  f.jewel(sun,0,-.784,-.32,.12,.269,.092,0,0,0,.017,A2);
}
// A jewel, crescent, scallop and sun. The silhouette follows the
// faction, even when its metal and enamel use the opposing team colors.
const escutcheons=[
  [[0,.547],[-.416,.281],[-.463,-.044],[-.294,-.384],[0,-.636],[.293,-.382],[.461,-.044],[.417,.283]],
  [[0,.326],[-.43,.58],[-.473,.076],[-.392,-.216],[0,-.64],[.392,-.216],[.473,.076],[.43,.58]],
  [[0,.581],[-.16,.434],[-.318,.491],[-.543,.239],[-.484,-.099],[-.167,-.536],[.167,-.536],
    [.484,-.099],[.543,.239],[.318,.491],[.16,.434]],
  [[0,.632],[-.237,.38],[-.472,.403],[-.511,-.201],[0,-.612],[.511,-.201],[.472,.403],[.237,.38]]
];
function shield(f,pal) {
  const kite=escutcheons[pal.faction];
  plate(f,kite,0,.159,pal.steel,A1,.042);
  plate(f,kite.map(([x,y])=>[x*.827,y*.814]),.079,.171,pal.enamel,A1,.017);
  if(pal.faction===1) {
    const arc=Array.from({length:9},(_,j)=>[.227*Math.cos(1.214+j*.536),.227*Math.sin(1.214+j*.536),.249]);
    f.curve(sun,arc,.077,.015,A1,9);
    star(f,.132,.014,.288,.147,pal.glow,.21,A1);
  } else if(pal.faction===2) {
    for(let i=-2;i<=2;i++) {
      const a=.35*i;
      f.jewel(i%2?pal.glow:pearl,.388*Math.sin(a),.388*Math.cos(a)-.292,.21,
        .093,.347,.109,-.111,0,-a,.012,A1);
    }
    f.ball("#ff977e",0,-.221,.267,.119,.125,.117,0,0,0,.017,A1);
  } else if(pal.faction===3) {
    f.ball(dune.patina,0,.022,.227,.312,.318,.093,0,0,0,.019,A1);
    star(f,0,.022,.317,.378,sun,0,A1);
    f.ball(dune.brass,0,.022,.393,.164,.164,.057,0,0,0,.012,A1);
    f.jewel(dune.turquoise,0,.022,.46,.073,.125,.045,0,0,0,.008,A1);
  } else {
    f.jewel(pal.glow,0,.022,.241,.28,.351,.145,-.172,0,0,.021,A1);
    f.jewel(pearl,0,.054,.373,.119,.214,.066,-.272,0,0,0,A1);
  }
  for(const i of sides) {
    f.jewel(gold,i*.356,.217,.148,.143,.476,.123,-.28,0,-i*.545,.025,A2);
    f.jewel(sun,i*.31,-.123,.182,.105,.373,.107,.049,0,-i*.731,.018,A2);
  }
}
// A deep cheek guard wraps around the skull. Each role keeps its defining
// silhouette, with a different plume, armored ears or a rider's visor.
function helmet(h,pal,role) {
  const flower=role==="sword",rider=role==="horse",ears=role==="pike";
  const y=flower?.41:ears?.262:.326,rad=flower?.513:.445;
  h.ball(pal.enamel,0,y-.023,-.158,rad,.284,.508,-.065,0,0,.034,A1);
  h.ball(pal.steel,0,y+.022,-.112,rad*.969,.238,.49,-.05,0,0,.028,A1);
  h.jewel(pal.base,0,y+.105,.043,rad*.547,.242,.526,-.169,0,0,.027,A1);
  for(const i of sides) {
    h.jewel(pal.steel,i*rad*.87,.067,.057,.154,.341,.368,-.241,0,-i*.246,.031,A1);
    h.jewel(pal.enamel,i*rad*.932,.088,.184,.132,.204,.318,-.272,0,-i*.126,.022,A1);
    h.jewel(pal.base,i*rad*.98,.126,.226,.128,.147,.271,-.263,0,-i*.292,.015,A1);
    if(!ears && !flower) {
      h.jewel(gold,i*rad,.247,-.201,.182,.482,.224,-.924,0,-i*.514,.033,A2);
      h.jewel(pal.gem,i*rad,.314,-.213,.146,.47,.163,-.942,0,-i*.516,.013,A2);
    }
  }
  h.jewel(gold,0,y+.133,.178,.26,.262,.41,-.19,0,0,.025,A2);
  h.jewel(pal.glow,0,y+.142,.432,.118,.169,.193,-.319,0,0,.014,A2);
  if(flower || rider) {
    const fin=[
      [[.288,.059],[.194,.31],[-.26,.556],[-.918,.449],[-.657,.372],[-.976,.181],[-.622,.177],[-.953,-.067],[-.356,.019]],
      [[.264,.08],[.208,.42],[-.092,.628],[-.934,.612],[-.388,.422],[-1.051,.266],[-.545,.139],[-.844,-.223],[-.297,-.012]],
      [[.279,.031],[.173,.511],[-.146,.354],[-.346,.64],[-.52,.352],[-.924,.557],[-.783,.181],[-.956,-.136],[-.389,.012]],
      [[.251,.078],[.216,.619],[-.012,.387],[-.34,.829],[-.304,.434],[-.867,.674],[-.573,.224],[-.908,.083],[-.26,.021]]
    ][pal.faction];
    h.group(0,y+.212,-.036,0,0,0,()=>{
      blade(h,fin,.183,pal.silk,.042,A2);
      blade(h,fin.map(([z,t])=>[z*.91,t*.722]),.218,pal.glow,.013,A2);
      blade(h,fin.map(([z,t])=>[z*.79,t*.454]),.241,pal.gem,0,A2);
    });
  }
}
function largeHelm(h,pal,y,z,r) {
  h.group(0,y,z,0,0,0,()=>{
    h.jewel(pal.steel,0,.098*r,-.216*r,r*1.278,.294*r,.863*r,-.195,0,0,.032,A1);
    h.jewel(pal.enamel,0,.171*r,-.246*r,r*1.136,.254*r,.785*r,-.194,0,0,.022,A1);
    for(const i of sides) {
      h.jewel(pal.steel,r*.905*i,-.029*r,-.276*r,r*.243,r*.412,r*.608,-.35,0,-i*.387,.026,A1);
      h.jewel(gold,r*.81*i,.294*r,-.255*r,r*.276,r*.83,r*.288,-.77,0,-i*.785,.038,A2);
      h.jewel(pal.gem,r*.876*i,.357*r,-.168*r,r*.237,r*.703,r*.271,-.866,0,-i*.828,.013,A2);
    }
    h.jewel(sun,0,.153*r,.262*r,r*.346,r*.328,r*.273,-.298,0,0,.019,A2);
    h.jewel(pal.glow,0,.162*r,.43*r,r*.173,r*.222,r*.147,-.267,0,0,.012,A2);
  });
}
// Extrude a hand-drawn blade in the local direction of the weapon.
function blade(f,points,thickness,paint,stroke,tier) {
  const path=new T.Shape(points.map(p=>new T.Vector2(...p)));
  const g=new T.ExtrudeGeometry(path,{bevelEnabled:false,depth:thickness});
  f.add(g,matrix(thickness*.5,0,0,1,1,1,quat(0,-PI/2,0)),paint,stroke,tier);
  g.dispose();
}
function star(f,x,y,z,r,hue=sun,rotation=0,tier=0) {
  f.jewel(hue,x,y,z,r,.235*r,r*.34,0,0,rotation,0,tier);
  f.jewel(hue,x,y,z,r*.25,r,r*.37,0,0,rotation,0,tier);
  f.jewel(hue,x,y,z,r*.66,r*.24,r*.31,0,0,rotation+PI*.25,0,tier);
  f.jewel(hue,x,y,z,r*.26,r*.64,r*.32,0,0,rotation+PI*.25,0,tier);
}

// Reversed hull ink keeps a constant world weight under scene zoom. The
// left-to-right cel ramp stays legible as the camera changes orientation.
export function creaturePaint() {
  return new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      attribute vec3 color;
      attribute vec2 detail;
      varying vec3 tint, face;
      varying float ink,flash;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalMatrix*mat3(instanceMatrix)*normal;
        face=normalize(n);
        ink=detail.x;
        if(ink>0.) {
          // Spread the silhouette in the view plane. A small depth bias
          // lets the line survive where adjacent parts overlap.
          p.xy+=n.xy*(ink*1.53+.01);
          p.z-=.25*ink;
        }
        // The instance carries flash intensity and both equipment tiers.
        float level=detail.y>2.5?instanceColor.z+2.:instanceColor.y;
        bool hidden=detail.y<-1.5?level!=0.:detail.y<0.?level!=1.:level<detail.y;
        gl_Position=hidden ? vec4(2.,2.,2.,1.) : projectionMatrix*p;
        flash=instanceColor.x;
        tint=color;
        if(detail.y!=0. && detail.y>-1.5){
          float glint=max(0.,sin(time*3.+p.x*2.-p.y*4.));
          tint+=color*glint*glint*.54;
        }
      }`,
    fragmentShader:`
      varying vec3 tint,face;
      varying float ink,flash;
      const vec3 plum=vec3(.051,.005,.044);
      vec3 irisPaint(vec3 lens) {
        // Spherical distance keeps paint on the front, even on eye stalks.
        vec3 q=normalize(lens)-vec3(.075,.213,.974);
        float d=length(q);
        float feather=clamp(.53*fwidth(d),.013,.18);
        if(ink < -2.5) {
          vec3 hue=mix(vec3(.99,.129,.058),vec3(1.,.895,.035),smoothstep(.415-feather,.415+feather,d));
          return mix(vec3(1.),hue,smoothstep(.107-feather,.107+feather,length(q-vec3(-.162,.18,-.06))));
        }
        vec3 hue=vec3(1.,.855,.577);
        hue=mix(vec3(1.,.048,.246),hue,smoothstep(.83-feather,.83+feather,d));
        hue=mix(vec3(1.,.868,.075),hue,smoothstep(.638-feather,.638+feather,d));
        hue=mix(vec3(.014,.86,.452),hue,smoothstep(.461-feather,.461+feather,d));
        float pupil=d-.312;
        vec3 center=vec3(.227,.024,.236);
        if(ink < -1.5) {
          vec2 a=abs(q.xy);
          pupil=max(max(a.x,a.y)+1.52*min(a.x,a.y)-.397,d-.45);
          center=vec3(1.,.865,.057);
        }
        hue=mix(center,hue,smoothstep(-feather,feather,pupil));
        float gleam=length(q-vec3(-.177,.232,-.079));
        hue=mix(vec3(1.),hue,smoothstep(.107-feather,.107+feather,gleam));
        return mix(hue,plum,smoothstep(1.27-feather,1.27+feather,d));
      }
      vec3 surfacePaint(){
        vec3 n=normalize(face);
        float l=dot(n,vec3(-.44,.72,.52));
        float bright=mix(.08,.93,smoothstep(.02,.446,l))+.072*l;
        vec3 paint=mix(ink<0. ? irisPaint(tint) : tint,vec3(1.,.98,.75),flash);
        vec3 shaded=mix(paint*vec3(.67,.44,.65)+vec3(.018,.0,.033),paint,bright);
        shaded+=max(0.,l-.87)*.091;

        // Surface ink supplements the hull where rounded pieces overlap.
        // Leave flat blade faces and subpixel details uninked.
        float bend=fwidth(n.z);
        float broad=smoothstep(.002,.021,bend)*(1.-smoothstep(.23,.61,bend));
        float lift=max(0.,.37-abs(n.z-.515))*max(0.,n.y-.46*n.x);
        shaded+=vec3(.118,.048,.12)*lift*broad;
        float rim=1.-smoothstep(.17,.405,abs(n.z));
        return mix(shaded,plum,.964*rim*broad);
      }
      void main(){
        gl_FragColor=vec4(ink>0.?plum:surfacePaint(),1.);
        #include <colorspace_fragment>
      }`
  });
}

export {
  Form,PI,TAU,sides,quat,matrix,dark,ink,violet,milk,sun,mango,jade,hot,
  palettes,W1,W2,A1,A2,W1ONLY,W0,alloy,pearl,gold,acid,poison,lime,
  eye,ringEye,shoes,overcoat,plate,mantle,shield,helmet,largeHelm,blade,star
};
