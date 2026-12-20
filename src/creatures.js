// The models are assembled in local coordinates, facing +Z. Every articulated
// part bakes down to one indexed geometry, including its reversed ink shell.
import * as T from "three";

const PI=Math.PI, TAU=2*PI, sides=[-1,1];
const dark="#301039",ink="#481239", violet="#8647bb", milk="#ffefc7",
      sun="#fff554", mango="#ff9537", jade="#28f2c8",hot="#ff618e";
const palettes=[
  {base:"#28f2cb", shade:"#058cb4", light:"#a2ffe0", accent:"#f6f056", edge:"#ba70f7",
   enamel:"#115491",steel:"#9dfcff",silk:"#4f3bd3",gem:"#a9ff34",glow:"#38ffeb",bloom:true},
  {base:"#ff5e9f", shade:"#b72774", light:"#ffb69c", accent:"#ff9f35", edge:"#9865ec",
   enamel:"#681376",steel:"#ffc2ff",silk:"#b21d6d",gem:"#ff8232",glow:"#ff4a92",bloom:false}
];
const sphere=new T.SphereGeometry(1,8,6), bean=new T.SphereGeometry(1,7,4);
const pebble=new T.SphereGeometry(1,6,3), globe=new T.SphereGeometry(1,12,8);
const prism=new T.OctahedronGeometry(1), cache=new Map();
const origin=new T.Vector3(),scale=new T.Vector3(),axis=new T.Vector3(),normal=new T.Vector3();
const up=new T.Vector3(0,1,0),q=new T.Quaternion(),v=new T.Vector3(),euler=new T.Euler(),mat=new T.Matrix4(),normals=new T.Matrix3(),color=new T.Color();
const quat=(x=0,y=0,z=0)=>q.setFromEuler(euler.set(x,y,z,"YXZ"));
const matrix=(x,y,z,w,h,d,r)=>mat.compose(origin.set(x,y,z),r,scale.set(w,h,d));
// The green instance channel is the applicable weapon path (melee or bow).
// W1ONLY swaps a component out again when the last rank replaces it.
const W1=1,W2=2,A1=3,A2=4,W1ONLY=-1,W0=-2;
const alloy="#97e3ff", pearl="#faffef", gold="#ffca24", flame="#ff4324",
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
  add(geo,m,paint,stroke=0,tier=0) {
    const {position,normal:n}=geo.attributes, count=position.count,index=geo.index;
    if(tier&&!this.gear.has(tier)) this.gear.set(tier,[]);
    const indices=tier?this.gear.get(tier):this.i;
    m.premultiply(this.frame);
    normals.getNormalMatrix(m);color.set(paint);
    for(let outline=0;outline<=(stroke?1:0);outline++) {
      const start=this.p.length/3;
      for(let j=0;j<count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(m);
        normal.fromBufferAttribute(n,j).applyMatrix3(normals).normalize();
        this.p.push(v.x,v.y,v.z);
        this.n.push(normal.x,normal.y,normal.z);
        this.c.push(color.r,color.g,color.b);
        this.fx.push(outline?stroke:0,tier);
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
  jewel(p,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,stroke=0,tier=0) {
    this.add(prism,matrix(x,y,z,w,h,d,quat(pitch,yaw,roll)),p,stroke,tier);
  }
  line(p,a,b,r,rt=r,stroke=0,tier=0) {
    const ratio=rt/r;
    const capless=ratio===1&&r<=.07;
    const key=capless?"shaft":ratio;
    if(!cache.has(key)) cache.set(key,new T.CylinderGeometry(ratio,1,1,6,1,capless));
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
    g.setAttribute("normal",new T.Float32BufferAttribute(this.n,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
    g.setAttribute("detail",new T.Float32BufferAttribute(this.fx,2));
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

// Forward and upward-facing eyes keep expressions legible from the game camera.
function eye(f,x,y,z,r,iris,turn=0,up=.4,star=false) {
  f.group(x,y,z,turn,-up,0,()=>{
    f.ball(milk,0,0,0,r,r*1.04,r*.74,0,0,0,r*.13);
    f.ball("#ff3969",0,.074*r,r*.47,r*.822,r*.829,r*.365);
    f.ball(sun,0,.092*r,r*.616,r*.716,r*.752,r*.354);
    f.ball(iris,0,.122*r,r*.761,r*.571,r*.598,r*.313);
    if(!star) f.ball(dark,0,.131*r,r*.918,r*.332,r*.368,r*.196);
    f.ball("#ffffff",-r*.174,r*.232,r*1.067,r*.124);
    if(star) {
      f.jewel(sun,.07*r,0,r*1.091,r*.456,r*.136,r*.061);
      f.jewel(sun,.07*r,0,r*1.091,r*.132,r*.47,r*.065);
    }
  });
}

function shoes(leg,pal) {
  leg.line(ink,[0,0,0],[0,-.239,0],.078);
  leg.ball(pal.shade,0,-.254,.04,.13,.124,.202,0,0,0,.026);
  leg.ball(pal.accent,0,-.229,.128,.13,.11,.141);
}

function overcoat(f,pal) {
  f.ball(pal.shade,0,.49,-.066,.353,.285,.31,0,0,0,.042);
  f.ball(pal.base,0,.601,.045,.292,.292,.294,0,0,0,.022);
  f.line(sun,[0,.465,.01],[0,.533,.01],.367,.361);
  f.jewel(ink,0,.515,.368,.095,.098,.04);
  // Overlapping enamel lamellae. Broad, high-contrast trims survive the
  // overview camera. The cape and shield have their own animated joints.
  f.line(pal.enamel,[0,.285,0],[0,.768,.06],.39,.48,.039,A1);
  f.line(pal.steel,[0,.351,0],[0,.484,.027],.461,.433,.018,A1);
  f.jewel(pal.steel,0,.552,.417,.261,.277,.134,0,0,0,.019,A1);
  f.jewel(pal.base,0,.585,.506,.15,.173,.121,0,0,0,.013,A1);
  for(const i of sides) {
    f.jewel(pal.steel,i*.417,.617,.072,.301,.303,.39,.18,0,-i*.278,.039,A1);
    f.jewel(pal.enamel,i*.471,.687,.181,.247,.206,.305,-.216,0,-i*.442,.014,A1);
    f.jewel(pal.base,i*.48,.738,.293,.188,.155,.237,-.35,0,-i*.46,.014,A1);
    f.jewel(gold,i*.441,.793,-.067,.224,.498,.294,-.641,0,-i*.61,.038,A2);
    f.jewel(sun,i*.556,.816,.14,.176,.334,.234,-.469,0,-i*.674,.016,A2);
    f.jewel(pal.gem,i*.497,.668,.374,.147,.157,.147,0,0,0,.016,A2);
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
  const outline=pal.bloom?[[-.34,.044],[-.56,-.692],[-.395,-1.013],[0,-1.237],[.395,-1.013],[.56,-.692],[.34,.044]]:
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
function shield(f,pal) {
  const kite=pal.bloom?[[0,.547],[-.416,.281],[-.463,-.044],[-.294,-.384],[0,-.636],
    [.293,-.382],[.461,-.044],[.417,.283]]:[[0,.47],[-.43,.513],[-.473,.076],[-.392,-.216],[0,-.64],
    [.392,-.216],[.473,.076],[.43,.513]];
  plate(f,kite,0,.159,pal.steel,A1,.042);
  plate(f,kite.map(([x,y])=>[x*.827,y*.814]),.079,.171,pal.enamel,A1,.017);
  f.jewel(pal.glow,0,.022,.241,.28,.351,.145,-.172,0,0,.021,A1);
  f.jewel(pearl,0,.054,.373,.119,.214,.066,-.272,0,0,0,A1);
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
    const fin=pal.bloom?[[.288,.059],[.194,.31],[-.26,.556],[-.918,.449],
      [-.657,.372],[-.976,.181],[-.622,.177],[-.953,-.067],[-.356,.019]]:
      [[.264,.08],[.208,.42],[-.092,.628],[-.934,.612],[-.388,.422],
      [-1.051,.266],[-.545,.139],[-.844,-.223],[-.297,-.012]];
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
function flower(model,pal,w) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);overcoat(b,pal);
  // Bright petal tips over a team-colored corolla.
  for(let j=0;j<8;j++){
    const a=j*TAU/8;
    const x=Math.cos(a),y=Math.sin(a);
    h.ball(pal.base,x*.396,y*.401,-.064,.161,.227,.164,0,0,a-PI*.5,.033);
    h.ball(w<0?hot:pal.accent,x*.445,y*.449,.041,.132,.161,.119,0,0,a-PI*.5);
  }
  h.ball(pal.base,0,0,0,.423,.427,.388,0,0,0,.043);
  eye(h,0,.045,.279,.283,w<0?jade:hot,0,.13);
  h.ball(ink,0,-.237,.327,.124,.061,.036);
  for(const i of sides) h.line(milk,[.052*i,-.185,.357],[.052*i,-.239,.357],.029,0);
  h.ball(hot,.028,-.257,.343,.044,.02,.017);
  for(const i of sides) h.ball(pal.edge,i*.236,-.177,.278,.073,.04,.033);
  helmet(h,pal,"sword");
  // A crescent cutlass with a split flame tip on the second weapon upgrade.
  b.ball(pal.shade,-w*.323,.649,.209,.149,.184,.142,0,0,0,.027);
  s.ball(pal.light,0,0,0,.13,.14,.147,0,0,0,.026);
  s.line(ink,[0,-.21,0],[0,.21,0],.055);
  s.ball(mango,0,.148,0,.088,.081,.242,.2,0,0,.019);
  const spine=[[0,.17,0],[0,.46,.133],[0,.81,.165],[0,1.104,.077],[0,1.253,-.074]];
  s.curve(milk,spine,.107,.034,W0);
  s.line(milk,spine[4],[0,1.423,-.303],.1,0,.02,W0);
  s.curve(sun,spine.map(([x,y,z])=>[x,y,z-.062]),.07,0,W0);
  for(const i of sides) s.jewel(pal.base,.079*i,.584,.177,.036,.153,.075,0,0,0,.008,W0);
  // Broad hooked falchion, then an enchanted sabre with a cut-out spine.
  // The bright bevel and contrasting inset remain legible from above.
  const edge=[[-.123,.212],[-.023,.64],[-.065,1.089],[-.228,1.422],[-.576,1.784],
    [-.184,1.734],[.164,1.544],[.402,1.258],[.553,.811],[.432,.896],[.23,.206]];
  const saber=[[-.105,.187],[-.072,.726],[-.145,.88],[-.018,.936],[-.128,1.344],
    [-.392,1.732],[-.807,2.012],[-.201,1.982],[.219,1.768],[.603,1.331],[.387,1.42],
    [.702,.871],[.424,1.023],[.522,.546],[.298,.644],[.231,.209]];
  blade(s,edge,.207,gold,.042,W1ONLY);
  blade(s,edge.map(([z,y])=>[z*.719,y*.909]),.237,sun,.012,W1ONLY);
  blade(s,saber,.246,pal.silk,.051,W2);
  blade(s,saber.map(([z,y])=>[z*.854,y*.941]),.271,pal.glow,.023,W2);
  blade(s,saber.map(([z,y])=>[z*.699,y*.881]),.303,pal.gem,.012,W2);
  blade(s,[[-.641,1.919],[-.254,1.672],[.049,1.293],[-.088,1.679]],.326,pearl,0,W2);
  s.line(gold,[0,.215,-.332],[0,.215,.396],.111,.101,.024,W1);
  for(const d of sides) {
    s.jewel(pal.enamel,d*.162,.236,.012,.106,.201,.253,0,0,0,.022,W1);
    s.jewel(pal.glow,d*.242,.245,.024,.094,.121,.148,0,0,0,.013,W1);
    s.jewel(pearl,d*.12,.962,.279,.067,.527,.089,.209,0,0,0,W1ONLY);
    s.jewel(pearl,d*.166,.889,.15,.073,.569,.109,.069,0,0,0,W2);
    s.jewel(sun,0,.324,d*.313,.131,.281,.111,.862*d,0,0,.024,W2);
  }

}

function rabbit(model,pal,w) {
  const {body:b,head:h,weapon:s,leg,ear}=model;
  shoes(leg,pal);overcoat(b,pal);
  h.ball(pal.base,0,0,-.012,.439,.367,.337,0,0,0,.04);
  h.ball(pal.accent,0,-.127,.149,.376,.214,.241);
  h.ball(ink,0,-.165,.386,.137,.065,.041);
  b.ball(pal.accent,-w*.271,.57,.221,.126,.15,.12);
  for(const i of sides) {
    eye(h,i*.184,.055,.253,.182,pal.base,i*.45,.155);
    h.jewel(pal.base,.358*i,-.078,-.078,.161,.107,.292,.322,i*.3,0,.028);
    h.ball(milk,i*.054,-.142,.427,.032,.051,.019);
  }
  h.ball(hot,0,-.083,.391,.054,.037,.039,0,0,0,.015);
  helmet(h,pal,"pike");
  b.ball(milk,0,.471,-.379,.151,.151,.151,0,0,0,.017);
  // Fold the ears back at different angles so their flop reads at a distance.
  ear.ball(pal.base,0,.239,-.088,.154,.364,.138,-.4,0,0,.028);
  ear.ball(pal.accent,0,.237,.024,.105,.295,.053,-.396);
  ear.ball(pal.base,0,.532,-.354,.157,.268,.142,-1.13,0,0,.026);
  ear.ball(pal.accent,0,.588,-.423,.113,.183,.091,-1.133);
  for(let j=0;j<11;j++) {
    s.line(j%2?hot:milk,[0,-.749+j*.216,0],[0,-.749+(j+1)*.216,0],.057,.057,.015);
  }
  s.ball(pal.accent,0,0,0,.136,.154,.142,0,0,0,.02);
  s.ball(pal.base,0,1.538,0,.117,.122,.104);
  s.jewel(milk,0,1.901,0,.14,.402,.138,0,0,0,.017,W0);
  s.jewel(milk,0,1.773,0,.175,.202,.173,0,.37,0,0,W0);
  // Pennants flutter below a bright spade point, then a forked trident.
  s.line(pal.enamel,[0,.759,0],[0,1.759,0],.089,.13,.023,W1);
  s.line(gold,[0,1.299,0],[0,1.542,0],.135,.159,.02,W1);
  blade(s,[[.044,1.503],[-.306,1.559],[-.682,1.255],[-.421,1.248],[-.666,.913],
    [-.22,1.005],[.029,1.278]],.108,pal.glow,.029,W1);
  s.jewel(gold,0,2.016,0,.318,.711,.301,0,0,0,.037,W1ONLY);
  s.jewel(pal.enamel,0,1.787,0,.442,.39,.33,0,0,0,.038,W2);
  s.jewel(pal.glow,0,2.303,0,.241,.759,.246,0,0,0,.039,W2);
  ear.jewel(pal.steel,0,.241,-.065,.188,.297,.177,-.439,0,0,.025,A1);
  ear.jewel(pal.enamel,0,.259,.022,.157,.212,.162,-.52,0,0,.014,A1);
  ear.jewel(gold,0,.56,-.325,.203,.371,.165,-1.089,0,0,.026,A2);
  ear.jewel(pal.base,0,.672,-.246,.156,.373,.123,-1.058,0,0,.015,A2);
  for(const i of sides) {
    s.jewel(pal.edge,i*.087,1.474,.113,.045,.142,.218,.9,0,0,.015,W0);
    s.jewel(pearl,i*.208,2.044,0,.114,.557,.134,0,0,i*.25,.016,W1ONLY);
    s.jewel(sun,0,1.936,.193*i,.192,.544,.16,-i*.22,0,0,.014,W1ONLY);
    s.line(gold,[i*.121,1.602,0],[i*.397,1.943,0],.137,.106,.021,W2);
    s.jewel(sun,.428*i,2.183,.013,.145,.541,.148,0,0,.143*i,.023,W2);
    s.jewel(pal.gem,.106*i,2.228,.069,.149,.653,.17,-.1,0,.116*i,.012,W2);
    s.jewel(pearl,.171*i,2.257,.082,.104,.553,.079,-.101,0,.192*i,0,W2);
    s.jewel(pearl,0,2.23,.166*i,.126,.577,.071,-i*.155,0,0,0,W2);
  }

}

function leafyHood(h,pal) {
  h.ball(pal.base,0,0,-.051,.413,.421,.401,0,0,0,.042);
  h.ball(pal.light,0,-.048,.174,.339,.32,.212);
  h.ball(dark,0,-.029,.22,.322,.269,.188);
  for(const i of sides){
    h.ball(pal.accent,i*.126,-.013,.382,.053,.116,.038,.06,.42*i,.16*i);
    h.ball(milk,i*.119,.034,.409,.03);
    h.ball(pal.shade,.28*i,.143,-.225,.149,.327,.183,-.837,0,-.5*i,.019);
    h.ball(pal.light,.267*i,.302,-.427,.101,.154,.102,-.78);
  }
  h.jewel(pal.accent,0,.237,.261,.069,.138,.067,.34);
}
function leafArcher(model,pal,w) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);overcoat(b,pal);
  leafyHood(h,pal);
  for(const i of sides) {
    h.ball(pal.accent,i*.267,.187,.209,.089,.218,.061,.444,0,i*.358,.011);
    h.ball(pal.light,i*.123,.226,.245,.089,.215,.061,.331,0,i*.309,.01);
    h.ball(pal.base,i*.265,-.073,-.232,.154,.179,.31,.312,-i*.31,0,.038);
    b.ball(pal.light,i*.236,.489,-.306,.158,.213,.162,.118,0,i*.131,.023);
  }
  h.ball(pal.base,0,.367,-.18,.128,.245,.097,-.673,.15,.137,.022);
  h.ball(pal.accent,0,.472,-.264,.056,.121,.054,-.65);
  helmet(h,pal,"bow");
  b.line(pal.edge,[-w*.25,.37,-.243],[-w*.303,.922,-.331],.112,.126,.021);
  for(const i of sides) {
    b.line(sun,[-w*.301,.804,-.342],[-w*.35+i*.069,1.138,-.391],.025);
    b.ball(pal.accent,-w*.35+i*.069,1.148,-.411,.051,.098,.045);
    s.line(milk,[0,.664*i,-.162],[0,0,-.385],.019);
    s.ball(pal.light,0,.688*i,-.174,.079,.071,.071,0,0,0,.017);
  }
  s.curve(w<0?hot:pal.accent,[[0,-.693,-.18],[0,-.428,.089],[0,0,.152],[0,.446,.087],[0,.697,-.18]],.061,.025);
  s.ball(pal.base,0,-.083,.149,.119,.107,.136,0,0,0,.025);
  s.line(milk,[0,0,-.398],[0,0,.667],.032);
  s.jewel(pal.edge,0,0,.694,.082,.066,.191,0,0,0,.015);
  // A long, fanned quiver, a swept feather and an oversized recurved bow.
  // The golden bow has sun rays. Acid limbs turn into curling barbed leaves.
  b.line(pal.enamel,[-w*.214,.417,-.236],[-w*.548,1.061,-.695],.193,.252,.027,W1);
  b.line(pal.shade,[w*.296,.677,.18],[w*.43,.722,.91],.103,.105,.018,W1);
  b.ball(pal.steel,w*.424,.737,.89,.132,.141,.176,0,0,0,.019,W1);
  for(const [tier,edge,fill] of [[W1ONLY,gold,sun],[W2,poison,acid]]) {
    b.line(edge,[-w*.388,.681,-.411],[-w*.541,.955,-.637],.224,.246,.016,tier);
    b.line(fill,[-w*.509,.936,-.62],[-w*.62,1.13,-.771],.284,.281,.022,tier);
    const plume=tier===W2?[[-.29,.211],[-.331,.574],[-.656,.933],[-.659,.821],
      [-1.106,1.116],[-.92,.682],[-.762,.678],[-.899,.51],[-.482,.486]]:
      [[-.298,.222],[-.422,.641],[-.689,.877],[-1.02,.957],[-.914,.602],[-.616,.337]];
    blade(h,plume,.147,edge,.036,tier);
    blade(h,plume.map(([z,y])=>[z*.948,y*.897]),.171,fill,.012,tier);
    for(const i of sides) {
      const x=-w*(.718+i*.092),z=-.976+i*.123;
      b.line(milk,[-w*.554,1.011,-.612],[x,1.581,z],.053,.051,.015,tier);
      b.jewel(fill,x,1.522,z,.114,.268,.144,-.542,0,w*.479,.023,tier);
      const tip=[[0,0,.169],[0,i*.339,.252],[0,i*.669,.031],
        [0,i*.869,-.31],[0,i*.948,-.477],[0,i*.868,-.647]];
      s.curve(edge,tip,.111,.031,tier,8);
      s.line(pearl,[0,i*.918,-.518],[0,0,-.388],.027,.028,0,tier);
      const limb=tier===W2?[[.103,.071],[.291,.074],[.458,.516],[.741,.83],[.284,.717],
         [.397,1.079],[-.037,.812],[-.312,.839],[-.594,1.236],[-.595,.841],[-.269,.467]]:
         [[.164,.131],[.403,.201],[.654,.746],[.207,.576],[.221,.917],[-.15,.723],[-.396,.792],[-.031,.342]];
      blade(s,limb.map(([z,t])=>[z*.768,i*t*.882]),.158,edge,.033,tier);
      blade(s,limb.map(([z,t])=>[z*.615,i*t*.789]),.191,fill,.012,tier);
      s.jewel(pearl,i*.087,i*.372,.287,.062,.379,.092,-i*.199,0,0,0,tier);
      s.jewel(fill,0,i*.899,-.601,.142,.247,.155,.21*i,0,0,.021,tier);
    }
    s.line(fill,[0,0,-.392],[0,0,1.092],.059,.073,.014,tier);
    s.jewel(edge,0,0,1.044,.214,.227,.391,0,0,0,.03,tier);
    s.jewel(fill,0,0,1.179,.18,.18,.398,0,0,0,.011,tier);
  }
  // Spark arrows have an eight-pointed star. Acid tips gather into drops.
  s.group(0,0,1.159,PI*.5,0,.026,()=>star(s,0,0,0,.571,sun,0,W1ONLY));
  for(const i of sides) {
    s.jewel(pearl,i*.172,0,1.162,.067,.085,.266,0,0,0,0,W1ONLY);
    s.jewel(sun,i*.19,0,1.132,.266,.059,.106,0,0,0,.005,W1ONLY);
    s.group(i*.161,i*.297,.639,1.523,-.316,.252,()=>star(s,0,0,0,.13,pearl,0,W1ONLY));
    s.jewel(lime,.131*i,0,1.196,.093,.097,.349,0,-i*.21,0,0,W2);
  }
  for(const [z,y,r] of [[1.187,-.076,.112],[.942,-.093,.089],[.107,-.43,.059],[-.417,-.761,.067]]) {
    s.line(acid,[0,y,z],[0,y-.201,z],r*.97,r*.451,.012,W2);
    s.ball(poison,0,y-.221,z,r,r*1.322,r,0,0,0,.016,W2);
    s.ball(lime,-.037,y-.221,z+.018,r*.512,r*.651,r*.46,0,0,0,0,W2);
  }
}

function snail(model,pal,w) {
  const {body:b,head:h,weapon:s,stalk,flail,scarf}=model;
  b.ball(pal.shade,0,.251,-.092,.481,.243,1.153,0,0,0,.046);
  b.ball(pal.base,0,.368,.072,.483,.325,1.06,0,0,0,.034);
  b.ball(pal.base,0,.669,.727,.412,.522,.398,.37,0,0,.035);
  b.ball(pal.light,0,.667,.895,.369,.341,.32);
  b.ball(ink,0,.616,1.213,.199,.052,.039);
  b.ball(hot,.053,.596,1.249,.082,.039,.027);
  for(const i of sides) {
    b.jewel(pal.accent,.293*i,.907,.856,.141,.369,.144,-.58,0,-.63*i,.021);
    b.ball(mango,.298*i,.638,1.104,.072,.044,.046);
  }
  b.ball(w<0?hot:pal.edge,0,.836,-.326,.547,.646,.71,0,0,0,.043);
  for(const i of sides) {
    b.ball(w<0?"#ff8d8b":pal.base,.447*i,.859,-.334,.126,.44,.468);
    const trail=[];
    for(let j=0;j<=14;j++) {
      const a=j*.676,r=.41-.024*j;
      trail.push([( .473+.126*Math.sqrt(Math.max(0,1-(r/.47)**2)) )*i,.86+Math.sin(a)*r,-.333+Math.cos(a)*r]);
    }
    b.curve(w<0?"#fa3254":pal.accent,trail,.057,.018,0,20);
    for(let j=0;j<3;j++) b.ball(pal.accent,i*.398,.726+.134*j,-.932,.11,.124,.291,-.498*j,0,0,.021);
    b.curve(violet,[[i*.321,1.484,.021],[i*.369,1.211,.472],[i*.426,.923,.791]],.038,.009,0,4);
    // The snail's shell becomes a pair of embossed ceremonial bucklers.
    b.group(.567*i,.898,-.341,i*PI*.5,-.33,0,()=>{
      const guard=Array.from({length:8},(_,j)=>[.546*Math.cos(j*PI/4),.527*Math.sin(j*PI/4)]);
      plate(b,guard,0,.117,pal.steel,A1,.028);
      plate(b,guard.map(([x,y])=>[x*.833,y*.833]),.063,.126,pal.enamel,A1);
      b.jewel(pal.glow,0,0,.16,.337,.383,.144,0,0,0,.024,A1);
      b.jewel(pearl,0,0,.257,.134,.207,.102,0,0,0,.018,A1);
      for(const j of sides) b.jewel(gold,j*.25,.112,.19,.118,.429,.088,-.281,0,-j*.66,.022,A2);
    });
    b.jewel(gold,i*.544,1.273,-.685,.181,.683,.267,-.994,0,-i*.592,.041,A2);
    b.jewel(pal.gem,i*.631,1.293,-.641,.191,.578,.234,-1.018,0,-i*.589,.018,A2);
    b.jewel(pal.steel,i*.364,.742,.779,.173,.285,.39,.218,0,-i*.16,.024,A1);
    b.ball(dark,i*.381,1.21,.052,.101,.223,.099,.32);
    b.ball(pal.light,i*.4,1.072,.128,.112,.095,.168);
  }
  stalk.curve(pal.shade,[[0,0,0],[0,.201,.051],[0,.374,.175]],.054,.016,0,4);
  eye(stalk,0,.43,.206,.188,pal.base,.12,.6);
  b.ball(pal.shade,0,1.476,-.155,.373,.331,.338,.14,0,0,.025);
  b.ball(sun,0,1.624,-.18,.415,.152,.441,.11,0,0,.024);
  leafyHood(h,{...pal,base:violet,shade:violet,accent:sun});
  h.line(violet,[0,.266,-.04],[0,.64,-.443],.269,.087,.026);
  h.ball(pal.accent,0,.666,-.469,.129,.113,.141,0,0,0,.02);
  helmet(h,pal,"horse");
  b.curve(pal.steel,[[-.428,.662,.717],[-.318,.865,.874],[0,.994,.931],
    [.318,.865,.874],[.428,.662,.717]],.118,.024,A1);
  b.jewel(sun,0,.926,1.051,.141,.246,.183,.539,0,0,.03,A2);
  b.jewel(gold,0,1.098,.987,.151,.288,.161,.479,0,0,.024,A2);
  // A pocket-sized handle, interlocking brass links and a heavy spiked orb.
  s.line(ink,[0,-.19,-.17],[0,.238,.212],.068,.079,.016);
  s.ball(pal.light,0,0,0,.143,.149,.137,0,0,0,.024);
  s.ball(mango,0,.238,.212,.094,.094,.094,0,0,0,.017);
  const link=new T.TorusGeometry(1,.328,4,7);
  for(let j=0;j<5;j++) {
    const t=j*.161;
    const linkTurn=j%2?quat(PI/2,0,0):quat(0,PI/2,0);
    flail.add(link,matrix(0,0,t+.074,j%2?.071:.106,j%2?.106:.071,.079,linkTurn),j%2?milk:sun,.012);
  }
  const center=1.023;
  flail.ball(dark,0,0,center,.323,.318,.328,0,0,0,.042,W0);
  flail.ball(pal.enamel,0,0,center,.414,.436,.432,0,0,0,.046,W1);
  flail.ball(pal.glow,0,0,center,.468,.528,.528,0,0,0,.045,W2);
  for(let j=0;j<8;j++) {
    const t=j*PI/4;
    flail.jewel(pal.accent,0,.331*Math.cos(t),center+.331*Math.sin(t),.123,.212,.116,t,0,0,.021,W0);
    flail.jewel(gold,0,.46*Math.cos(t),center+.46*Math.sin(t),.174,.266,.175,t,0,0,.026,W1ONLY);
    const r=j%2?.544:.609;
    flail.jewel(pal.enamel,0,r*Math.cos(t),center+r*Math.sin(t),.172,.331,.196,t+.23,0,0,.036,W2);
    flail.jewel(j%2?pal.glow:pal.gem,0,r*Math.cos(t),center+r*Math.sin(t),.179,.312,.158,t+.129,0,0,.016,W2);
  }
  for(const i of sides) {
    flail.ball(pal.base,i*.241,0,center,.102,.204,.212,0,0,0,0,W0);
    flail.jewel(milk,i*.348,0,center,.127,.135,.133,0,0,0,.018,W0);
    flail.ball(gold,i*.318,0,center,.145,.343,.349,0,0,0,.025,W1);
    flail.jewel(sun,i*.437,0,center,.193,.271,.301,0,0,0,.024,W1);
    flail.ball(pal.enamel,i*.463,0,center,.12,.291,.294,0,0,0,.024,W2);
    flail.jewel(pal.gem,i*.559,0,center,.211,.226,.241,0,0,0,.019,W2);
  }
  // A broad forked scarf streaming from the neck behind the shell.
  const fabric=new T.Shape();
  fabric.moveTo(0,.081);
  fabric.bezierCurveTo(.53,.342,.762,-.104,1.516,.317);
  fabric.lineTo(1.237,-.038);
  fabric.lineTo(1.568,-.163);
  fabric.bezierCurveTo(.764,-.542,.408,.042,0,-.206);
  fabric.closePath();
  const ribbon=new T.ExtrudeGeometry(fabric,{depth:.059,bevelEnabled:false,curveSegments:6});
  scarf.add(ribbon,matrix(-.03,0,0,1,1,1,quat(0,PI/2,0)),pal.base,.031);
  scarf.curve(pal.accent,[[0,-.061,0],[0,.031,-.32],[0,-.083,-.782],[0,-.068,-1.27]],.059);
  scarf.add(ribbon,matrix(-.074,-.064,-.053,1.186,1.394,1,quat(-.154,PI/2,0)),pal.enamel,.035,A1);
  scarf.add(ribbon,matrix(.022,-.04,-.095,1.249,1.413,.866,quat(.258,PI/2,0)),pal.gem,.037,A2);
  b.ball(pal.base,w*.327,1.493,.033,.183,.114,.293,.28);
}

function star(f,x,y,z,r,hue=sun,rotation=0,tier=0) {
  f.jewel(hue,x,y,z,r,.235*r,r*.34,0,0,rotation,0,tier);
  f.jewel(hue,x,y,z,r*.25,r,r*.37,0,0,rotation,0,tier);
  f.jewel(hue,x,y,z,r*.66,r*.24,r*.31,0,0,rotation+PI*.25,0,tier);
  f.jewel(hue,x,y,z,r*.26,r*.64,r*.32,0,0,rotation+PI*.25,0,tier);
}

function sage(model,pal,w) {
  const {body:b,head:h,leg,weapon:s,orb}=model;
  b.line(violet,[0,.207,-.11],[0,1.276,.01],1.04,.542,.059);
  b.ball(pal.base,0,.808,.311,.774,.621,.64,0,0,0,.041);
  b.ball(milk,0,.888,.462,.64,.542,.541);
  b.line(hot,[0,.19,-.11],[0,.316,-.11],1.094,1.043,.012);
  for(let i=0;i<10;i++) {
    const a=TAU*i/10;
    b.ball(sun,.766*Math.sin(a),1.092,.766*Math.cos(a),.283,.21,.281,0,a,0,.027);
    b.ball(hot,.721*Math.sin(a),1.229,.721*Math.cos(a),.238,.18,.211,0,a,0,.024);
  }
  b.jewel(ink,0,.857,1.004,.155,.208,.088);
  b.jewel(sun,0,.857,1.082,.134,.167,.066);
  b.ball(pal.base,-w*.764,.898,.433,.219,.296,.272,.36,0,0,.032);
  leg.ball(pal.shade,0,.461,-.266,.363,.417,.444,.79,0,0,.037);
  leg.ball(pal.base,0,.193,.01,.358,.209,.49,0,0,0,.032);
  for(let i=-1;i<=1;i++) leg.ball(pal.base,i*.148,.106,.33,.116,.101,.226,0,i*.3,0,.022);

  h.ball(pal.base,0,0,0,1.079,.625,.711,0,0,0,.062);
  h.ball(milk,0,-.283,.201,.901,.378,.577);
  h.ball(ink,0,-.064,.726,.3,.19,.084);
  h.ball(hot,0,-.108,.787,.187,.082,.051);
  for(const i of sides) {
    h.ball(pal.base,i*.56,.31,.281,.415,.388,.357,0,0,0,.034);
    h.ball(sun,.56*i,.37,.508,.318,.326,.271,0,0,0,.029);
    h.ball("#fd634d",.609*i,.509,.707,.158,.166,.118);
    h.ball(milk,.61*i,.562,.812,.038);
    h.ball(ink,i*.067,.201,.674,.037);
    h.ball(hot,i*.84,-.043,.439,.125,.092,.059,0,i*.77);
    h.ball(hot,i*.948,-.135,.272,.066,.069,.048);
  }
  eye(h,0,.443,.551,.214,sun,0,.52);
  // Tall flopped witch's hat with sandy stars.
  h.ball(violet,0,.619,-.137,1.23,.216,.883,-.127,0,.088,.049);
  h.ball(hot,0,.702,-.15,1.204,.192,.871,-.11,0,.087);
  h.line(violet,[0,.67,-.168],[-.108,1.325,-.313],.84,.391,.044);
  h.line(violet,[-.108,1.309,-.313],[-.678,1.545,-.349],.365,.175,.039);
  h.ball(violet,-.655,1.502,-.343,.209,.22,.171);
  h.line(violet,[-.698,1.535,-.343],[-.922,1.186,-.293],.154,.046,.028);
  h.ball(sun,-.944,1.14,-.311,.114,.118,.113,0,0,0,.022);
  // Layered lily-pad armour preserves the peak of the sage's floppy hat.
  h.line(pal.enamel,[0,.664,-.395],[0,.793,-.399],1.21,1.277,.038,A1);
  h.line(pal.steel,[0,.771,-.399],[0,.886,-.402],1.277,1.186,.026,A1);
  h.line(pal.enamel,[0,.882,-.245],[-.074,1.184,-.314],.834,.584,.039,A1);
  h.line(gold,[0,.872,-.384],[0,.969,-.399],1.186,1.081,.022,A2);
  for(let j=0;j<7;j++) {
    const a=TAU*j/7;
    h.jewel(pal.base,.915*Math.sin(a),.982,.891*Math.cos(a)-.371,.241,.153,.409,-.133,a,0,.019,A1);
    h.jewel(pal.gem,1.026*Math.sin(a),1.034,1.013*Math.cos(a)-.376,.203,.145,.409,-.17,a,0,.017,A2);
  }
  b.line(pal.enamel,[0,.258,-.091],[0,.822,.029],1.214,.893,.041,A1);
  b.line(gold,[0,.229,-.091],[0,.371,-.069],1.222,1.152,.031,A2);
  largeHelm(h,pal,.984,.247,.817);
  h.group(0,.982,.291,.03,-.72,.2,()=>star(h,0,0,.108,.266));
  for(const i of sides){
    h.group(i*.48,.922,-.283,i*1.56,-.61,.27,()=>star(h,0,0,.16,.161));
    h.group(i*.278,1.024,-.651,i*2.684,-.548,0,()=>star(h,0,0,.142,.194));
    b.jewel(pal.steel,i*.887,1.092,.339,.46,.568,.574,-.42,0,-.841*i,.037,A1);
    b.jewel(pal.base,i*.961,1.082,.437,.348,.457,.569,-.42,0,-.881*i,.021,A1);
    b.jewel(sun,i*1.108,1.197,.448,.301,.64,.361,-.322,0,-i*.968,.022,A2);
  }
  s.line(violet,[0,-.964,0],[0,1.366,.09],.078,.09,.036);
  s.ball(pal.base,0,-.012,.08,.241,.216,.224,0,0,0,.032);
  for(const i of sides) {
    s.curve(hot,[[0,1.122,.09],[.186*i,1.386,.08],[.358*i,1.623,.054],[.314*i,1.844,.066],[.141*i,2.024,.061],[0,2.072,.066]],.076,.026);
    s.jewel(pal.accent,i*.472,1.812,.063,.073,.23,.064,0,0,-i*.56,.012);
  }
  star(orb,0,0,0,.331,sun);
  orb.ball(sun,0,0,0,.166);
}

function mushroom(model,pal) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);
  b.ball(pal.base,0,.586,0,.438,.391,.438,0,0,0,.041);
  b.ball(violet,0,.534,.177,.264,.216,.252);
  for(let i=0;i<7;i++) {
    const t=TAU*i/7;
    b.ball(milk,.337*Math.sin(t),.84,.317*Math.cos(t),.153,.139,.174,0,t,0,.016);
  }
  h.ball(violet,0,-.063,.036,.466,.414,.439,0,0,0,.038);
  for(const i of sides) {
    eye(h,i*.205,-.039,.332,.159,sun,i*.287,.29);
    h.line(milk,[i*.081,-.194,.441],[i*.102,-.296,.415],.046,0,.008);
    b.ball(pal.steel,i*.389,.721,.061,.216,.249,.297,.156,0,0,.027,A1);
    b.jewel(gold,i*.487,.762,.027,.129,.292,.164,-.327,0,-i*.682,.02,A2);
  }
  h.ball(ink,0,-.211,.421,.127,.066,.048);
  // Puffball beret, ring of creamy spots following its surface.
  h.ball(pal.light,0,.211,-.04,.707,.194,.681,-.155,0,.093,.03);
  h.ball("#fc335f",0,.344,-.061,.694,.433,.679,-.155,0,.064,.039);
  for(let i=0;i<8;i++) {
    const theta=i*2.40396368;
    const radial=.22+i*.056, zz=-.064+radial*Math.cos(theta);
    const yy=.344+.433*Math.sqrt(1-(radial/.691)**2)+.11*zz;
    h.group(radial*Math.sin(theta),yy,zz,theta,-.59-.131*(7-i),0,()=>{
      h.ball(milk,0,0,0,.104+(i%2)*.036,.109,.03);
    });
  }
  h.ball(sun,.026,.773,-.096,.157,.041,.149);
  // An armored cap with cheek plates and a ring of volcanic gemstones.
  h.line(pal.enamel,[0,.242,-.054],[0,.507,-.054],.769,.736,.041,A1);
  h.line(pal.steel,[0,.437,-.052],[0,.539,-.052],.789,.732,.028,A1);
  h.line(gold,[0,.506,-.052],[0,.677,-.059],.734,.553,.029,A2);
  for(let j=0;j<6;j++) {
    const a=j*PI/3;
    h.jewel(pal.base,.653*Math.sin(a),.322,.66*Math.cos(a)-.054,.188,.201,.171,0,a,0,.016,A1);
    h.jewel(pal.gem,.448*Math.sin(a),.734,.448*Math.cos(a)-.054,.173,.319,.185,.459,a,0,.03,A2);
  }
  h.jewel(pal.base,0,.962,-.049,.211,.381,.241,-.173,0,0,.029,A2);
  largeHelm(h,pal,.425,.531,.615);
  s.ball(ink,0,0,0,.319,.337,.319,0,0,0,.028);
  s.ball(violet,.093,.179,.243,.082,.073,.051);
  for(const i of sides) s.ball(pal.base,i*.269,-.019,.116,.101,.142,.148,0,0,0,.024);
  s.line(sun,[0,.266,0],[.049,.348,.036],.094);
  s.curve(milk,[[.049,.348,.036],[.106,.519,.143],[.225,.524,.185]],.029,.008,0,4);
  star(s,.255,.524,.185,.135,mango);
  s.ball(sun,.255,.524,.194,.064);
}

function dragon(model) {
  const {body:b,head:h,jaw,tail,fin,wingL,wingR}=model;
  b.ball(jade,0,0,-.166,.663,.563,1.084,.139,0,0,.051);
  b.ball(milk,0,-.221,.237,.566,.432,.881,.173);
  b.ball(jade,0,.314,.632,.542,.782,.652,.442,0,0,.055);
  b.ball(milk,0,.128,.89,.452,.586,.512,.407);
  for(let i=0;i<5;i++) {
    b.ball([hot,sun,"#82f9ad",hot,violet][i],0,.527-.087*i,.628-i*.312,.282,.424,.173,-.86,0,0,.032);
  }
  for(const i of sides){
    b.ball(jade,i*.441,-.411,.399,.199,.304,.222,-.5,0,.18*i,.038);
    b.ball(jade,i*.411,-.327,-.67,.189,.297,.273,-.48,0,.27*i,.029);
    for(let j=0;j<3;j++) {
      b.jewel(milk,i*(.346+j*.101),-.667,.539,.073,.139,.079,-.69,0,0,.019);
      b.jewel(milk,i*(.308+j*.101),-.561,-.53,.067,.112,.068,-.65,0,0,.014);
    }
    b.jewel(alloy,i*.568,-.033,.384,.266,.509,.445,-.88,0,.12*i,.034,A1);
    b.jewel(gold,i*.588,.413,.111,.244,.513,.272,-.674,0,-.517*i,.025,A2);
  }
  // A line of mobile vertebrae and a fan at the end of the tail.
  tail.ball(jade,0,0,0,.513,.456,.584,0,0,0,.04);
  tail.ball(milk,0,-.134,0,.398,.342,.488);
  tail.ball(sun,0,.458,-.056,.116,.349,.19,-.61,0,0,.018);
  tail.line("#104997",[0,0,.143],[0,0,-.266],.547,.58,.043,A1);
  tail.line(alloy,[0,0,.154],[0,0,.059],.599,.584,.024,A1);
  tail.jewel(gold,0,.397,-.173,.332,.568,.214,-.612,0,0,.022,A2);
  for(const i of sides) {
    tail.ball(hot,i*.448,.083,-.155,.161,.104,.338,.114,-i*.42,0,.014);
    fin.ball(hot,i*.307,.033,-.524,.211,.089,.462,.13,-i*.596,0,.02);
    fin.ball(sun,i*.307,.106,-.524,.138,.042,.361,.135,-i*.596);
  }
  fin.ball(milk,0,.023,-.644,.219,.129,.666,.109,0,0,.041);

  // Axolotl frills, forked antlers and an independently opening jaw.
  h.ball(jade,0,0,.061,.749,.581,.741,.016,0,0,.051);
  h.ball(milk,0,-.123,.694,.56,.297,.621,.073,0,0,.04);
  h.ball(jade,0,.011,.659,.591,.319,.681,.03);
  h.ball(ink,0,-.256,.699,.563,.159,.648);
  jaw.ball(jade,0,0,.436,.543,.168,.576,0,0,0,.032);
  jaw.ball(hot,0,.095,.446,.427,.117,.504);
  for(const i of sides) {
    for(let j=0;j<4;j++) {
      const zz=.571+j*.19;
      h.line(milk,[i*(.521-.013*j*j),-.16,zz],[i*(.557-.013*j*j),-.378,zz],.077,0,.012);
      if(j%2) jaw.line(milk,[i*.397,.064,zz-.276],[i*.402,.25,zz-.284],.056,0,.013);
    }
    h.ball(dark,.199*i,.244,1.037,.06,.033,.088,.379);
    h.ball(jade,i*.462,.282,.224,.368,.361,.349,0,0,0,.019);
    eye(h,i*.516,.312,.381,.302,"#40ec73",i*.57,.514);
    // Feathered sunburst gills.
    for(let j=0;j<5;j++){
      const a=(j-2)*.605;
      h.ball([hot,"#b791ff",sun,"#ffc646",sun][j],i*(.533+.334*Math.cos(a)),Math.sin(a)*.53,-.376,.172,.147,.519,.861*Math.sin(a),-.98*i*Math.cos(a),0,.039);
    }
    h.curve(hot,[[.331*i,.283,-.173],[.412*i,.651,-.326],[.54*i,.839,-.618],[.412*i,.91,-.983]],.084,.026);
    h.curve(hot,[[.517*i,.811,-.573],[.749*i,.867,-.637],[.898*i,.994,-.819]],.064,.019,0,5);
    h.line(hot,[.474*i,.859,-.776],[.518*i,1.164,-.807],.069,.039,.015);
    h.jewel(alloy,.391*i,.124,.997,.249,.147,.432,.345,0,0,.026,A1);
    h.curve(sun,[[.596*i,.376,-.136],[.724*i,.692,-.513],[.974*i,.873,-.729]],.091,.026,A2,6);
  }
  largeHelm(h,palettes[0],.694,.31,.684);
  h.jewel(sun,0,.573,.083,.161,.111,.218,0,0,0,.014);
  for(const i of sides) {
    const f=i===1?wingR:wingL;
    const stack=[milk,sun,mango,hot,"#c66cea",jade];
    for(let j=5;j>=0;j--) {
      // Offset feathers in overlapping tiers from the leading shoulder.
      const a=.941+j*.251,len=1.251-.045*j;
      const x=i*Math.sin(a)*len,z=Math.cos(a)*len-.135;
      f.ball(stack[j],x,.176-j*.033,z,.376,.117,len+.168,.052,i*a,0,.05);
      f.ball(stack[(j+4)%6],x*.743,.235-j*.033,z*.748,.279,.107,len*.724,.056,i*a,0,.021);
    }
    f.curve(jade,[[0,.074,0],[.826*i,.259,.479],[1.341*i,.325,.737],[2.211*i,.206,1.269]],.127,.038);
    f.curve(alloy,[[.112*i,.113,.11],[.826*i,.313,.483],[1.498*i,.338,.868],[2.286*i,.261,1.266]],.229,.031,A1,6);
    for(let j=0;j<3;j++) {
      const x=(.577+j*.466)*i,z=.221+j*.282;
      f.jewel("#115491",x,.502,z,.351,.177,.617,.077,.627*i,0,.043,A1);
      f.jewel(jade,x,.601,z,.288,.149,.529,.082,.629*i,0,.017,A1);
      f.jewel(gold,x,.564,z+.415,.189,.186,.685,-.271,.392*i,0,.047,A2);
      f.jewel(sun,x,.669,z+.438,.136,.163,.618,-.266,.418*i,0,.019,A2);
    }
    f.line(milk,[1.31*i,.313,.723],[1.61*i,.417,1.317],.123,0,.02);
  }
}

function moth(model) {
  const {body:b,head:h,tail,wingL,wingR,feelers}=model;
  b.ball("#df3790",0,0,-.076,.577,.542,.882,0,0,0,.041);
  for(let j=0;j<9;j++){
    const a=TAU*j/9;
    b.ball(j%2?"#ffe0c2":"#ffacc3",.484*Math.sin(a),.47*Math.cos(a),.427,.243,.221,.299,.127,0,0,.023);
  }
  for(const i of sides) {
    b.ball(palettes[1].steel,i*.511,.149,.059,.207,.23,.401,.124,0,0,.021,A1);
    b.jewel(sun,i*.558,.236,-.109,.151,.294,.147,-.596,0,-i*.534,.029,A2);
    b.curve(violet,[[.25*i,-.268,.107],[.613*i,-.654,.244],[.856*i,-.36,.54]],.079,.013);
    b.ball(hot,i*.855,-.336,.551,.154,.18,.171,0,0,0,.023);
  }
  // Fluffy ruff and big, round, concentric pupils.
  h.ball("#ffaac7",0,0,0,.887,.713,.698,0,0,0,.053);
  h.ball("#ffb7c9",0,.108,.099,.797,.687,.714);
  for(let i=0;i<10;i++) {
    const a=TAU*i/10;
    h.ball(i%2?hot:"#ff9fc0",.693*Math.sin(a),.527*Math.cos(a),-.237,.216,.234,.319,.014,0,0,.022);
  }
  for(const i of sides) {
    eye(h,i*.416,.273,.539,.371,jade,i*.43,.441,true);
  }
  largeHelm(h,palettes[1],.692,.284,.754);
  h.ball(ink,0,-.069,.806,.101,.13,.042);
  h.ball(mango,0,-.101,.832,.072,.05,.032);
  h.ball(sun,0,.669,.466,.171,.163,.113,-.391,0,0,.017);
  h.ball("#ffacc8",.07,.737,.493,.132,.116,.111);
  for(let j=1;j<7;j++) {
    const x=.096*j-.024;
    feelers.ball(hot,x,j*.137,0,.108,.297,.091,0,.043,-1.072,.021);
    feelers.ball(hot,x-.102,j*.137,.014,.076,.233,.065,0,.16,-.207,.011);
  }
  feelers.curve(sun,[[0,0,0],[.16,.418,.09],[.42,.727,.1],[.536,.891,.081]],.052);
  tail.ball(hot,0,0,-.349,.476,.394,.633,0,0,0,.046);
  tail.ball(mango,0,0,-.766,.374,.343,.238,0,0,0,.022);
  tail.ball(hot,0,0,-.97,.267,.272,.412,0,0,0,.049);
  tail.line(palettes[1].steel,[0,0,-.248],[0,0,-.543],.519,.537,.024,A1);
  tail.jewel(gold,0,.264,-.739,.285,.251,.619,.238,0,0,.033,A2);

  for(const i of sides) {
    const f=i===1?wingR:wingL;
    f.curve(palettes[1].steel,[[.137*i,.224,.038],[.453*i,.259,.414],[.708*i,.194,.804],
      [1.302*i,.135,1.332],[2.103*i,.126,1.483]],.163,.033,A1,6);
    for(let j=0;j<3;j++) {
      f.jewel(gold,(.696+j*.419)*i,.246+j*.037,.998+j*.234,.174,.157,.424,.231,.324*i,0,.026,A2);
    }
    for (const j of sides) {
      // Mirrored, overlapping butterfly wings. Fold around the thorax,
      // with nested raised eyespots on the upper surface of each wing.
      const a=i*(j===1?.951:2.266), x=(j===1?1.288:1.101)*i;
      const z=j===1?.684:-.904;
      const length=j===1?1.538:1.36;
      const y=j===1?.053:-.093;
      f.ball(palettes[1].enamel,x,y-.06,z,1.081,.146,length*1.186,0,a,0,.066,A1);
      f.ball(palettes[1].steel,x,y-.033,z,1.011,.142,length*1.098,0,a,0,.038,A1);
      f.jewel(gold,x*1.443,y+.062,z*1.696,.531,.169,1.215,.047,a,0,.036,A2);
      f.jewel(hot,x*1.446,y+.172,z*1.696,.372,.092,1.048,.057,a,0,.014,A2);
      f.ball(hot,x,y,z,.883,.101,length,0,a,0,.062);
      f.ball(jade,x,y+.046,z,.794,.089,length*.893,0,a);
      f.ball(sun,x,y+.094,z,.697,.082,length*.803,0,a);
      for(let k=0;k<4;k++) {
        const dx=Math.sin(k*1.52)*.111;
        f.ball(hot,(.632+k*.363)*i,y-.022,z*1.59-.139*k*j+dx,.359,.107,.351,0,0,0,.031);
        f.ball(mango,(.647+k*.367)*i,y+.056,z*1.58-.139*k*j+dx,.26,.069,.229);
      }
      const cx=x+.256*i, cz=z+.123*j;
      f.ball(hot,cx,y+.136,cz,.535,.069,.814,0,a,0,.019);
      f.ball(sun,cx,y+.173,cz,.401,.066,.644,0,a);
      f.ball(jade,cx,y+.209,cz,.29,.063,.412,0,a);
      f.ball(violet,cx,y+.23,cz,.164,.088,.203,0,a);
      f.ball(milk,cx-.059*i,y+.303,cz+.045,.058);
      f.group(cx,y+.331,cz,a,-PI*.5,0,()=>star(f,0,0,0,.358,sun,.074,A2));
    }
  }
}

export function creature(side,type) {
  const model={body:new Form()};
  const make=(...parts)=>parts.forEach(k=>model[k]=new Form());
  if(type==="dragon"||type==="moth") {
    make("head","wingL","wingR","tail");
    if(type==="dragon") { make("jaw","fin"); dragon(model) }
    else {make("feelers");moth(model)}
  } else {
    make("head","weapon");
    if(type==="horse") make("stalk","flail","scarf");
    else make("leg");
    if(type==="sword"||type==="pike"||type==="bow") {
      make("cape");
      mantle(model.cape,palettes[side]);
      if(type!=="bow") {make("shield");shield(model.shield,palettes[side])}
    }
    if(type==="pike") make("ear");
    if(type==="sage") make("orb");
    const draw={sword:flower,pike:rabbit,horse:snail,bow:leafArcher,sage,spore:mushroom};
    draw[type](model,palettes[side],side?1:-1);
  }
  return Object.fromEntries(Object.entries(model).map(([k,f])=>[k,f.finish()]));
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
      varying float ink;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalMatrix*mat3(instanceMatrix)*normal;
        face=normalize(n);
        ink=detail.x;
        if(ink>0.) {
          p.xyz+=n*ink*1.53;
          p.z-=ink*1.21;
        }
        // The instance carries flash intensity and both equipment tiers.
        float level=detail.y>2.5?instanceColor.z+2.:instanceColor.y;
        bool hidden=detail.y<-1.5?level!=0.:detail.y<0.?level!=1.:level<detail.y;
        gl_Position=hidden ? vec4(2.,2.,2.,1.) : projectionMatrix*p;
        tint=mix(color,vec3(1.,.98,.75),instanceColor.x);
        if(detail.y!=0. && detail.y>-1.5){
          float glint=max(0.,sin(time*3.+p.x*2.-p.y*4.));
          tint+=color*glint*glint*.54;
        }
      }`,
    fragmentShader:`
      varying vec3 tint,face;
      varying float ink;
      void main(){
        vec3 n=normalize(face);
        float l=dot(n,vec3(-.44,.72,.52));
        float bright=mix(.08,.87,smoothstep(.0,.53,l))+.12*l;
        vec3 shaded=mix(tint*vec3(.67,.44,.65)+vec3(.018,.0,.033),tint,bright);
        shaded+=max(0.,l-.87)*.091;
        gl_FragColor=vec4(ink>0.?vec3(.068,.007,.043):shaded,1.);
        #include <colorspace_fragment>
      }`
  });
}
