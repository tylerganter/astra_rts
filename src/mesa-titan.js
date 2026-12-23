// The Mesa Titan is assembled from tapered, stepped stone courses. The
// paint and cutwork follow the card on both faces of the hammer, the
// shoulder volutes, the brow and the breastplate.
import * as T from "three";
import {sides,PI,eye,palettes,W0,W1ONLY,W1,W2,A1,A2} from "./creature-kit.js";

const dark="#37142e",crack="#652537",clay="#a1442b",russet="#bf582b";
const umber="#9e4226",sunset="#dd7628",amber="#f49929",stone="#ffb738",sand="#ffd067";
const lime="#ffe598",sun="#ffe032",white="#fff5bb",lapis="#105380",deep="#102f52";
const gold="#ffd33a",cyan="#04d9cc",blue="#0b9dbe",mint="#89fff4",honey="#fcaf1c";
const scratch=new T.Matrix4(),paint=new T.Color();

// Face-by-face normals preserve the chiseled planes and the narrow
// highlight along the chamfer. The outer contour shares the unit ink.
class Stone {
  p=[];c=[];i=[];common=new Map();
  face(points,hue) {
    const start=this.p.length/3;
    for(let j=0;j<points.length;j++) {
      const [x,y,z,col=hue]=points[j];
      this.p.push(x,y,z);
      if(!this.common.has(points[j]))this.common.set(points[j],[]);
      this.common.get(points[j]).push(start+j);
      paint.set(col);
      this.c.push(paint.r,paint.g,paint.b);
      if(j>1)this.i.push(start,start+j-1,start+j);
    }
  }
  join(a,b,hue) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      this.face([a[i],a[j],b[j],b[i]],Array.isArray(hue)?hue[i%hue.length]:hue);
    }
  }
  add(f,stroke,tier,rock=true) {
    const g=new T.BufferGeometry();
    g.setIndex(this.i);
    g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();
    if(stroke) {
      // The facets keep sharp normals while the back-facing ink shell
      // joins across a ridge. This prevents pinholes along a chipped edge.
      const outline=g.attributes.normal.clone();
      const sum=new T.Vector3(),v=new T.Vector3();
      for(const list of this.common.values()) {
        sum.set(0,0,0);
        for(const j of list)sum.add(v.fromBufferAttribute(outline,j));
        sum.normalize();
        for(const j of list)outline.setXYZ(j,sum.x,sum.y,sum.z);
      }
      g.userData.outline=outline;
    }
    g.userData.rock=rock;
    f.add(g,scratch.identity(),sand,stroke,tier);
    g.dispose();
  }
}

const step=[[-.617,1],[.617,1],[1,.579],[1,-.518],[.604,-1],[-.604,-1],[-1,-.518],[-1,.579]];
function course(f,rows,stroke=.018,tier=0) {
  const g=new Stone();
  const sections=rows.map(([y,w,d,col,z=0,x=0])=>step.map(([u,v])=>[x+u*w,y,z+v*d]));
  for(let i=1;i<sections.length;i++)g.join(sections[i-1],sections[i],rows[i-1][3]);
  g.face(sections[0].slice().reverse(),russet);
  g.face(sections.at(-1),rows.at(-1)[3]);
  g.add(f,stroke,tier);
}

function relief(f,path,front,depth,face=sand,bevel=lime,side=amber,stroke=.016,tier=0,rim=.115) {
  let pts=path.map(([x,y])=>new T.Vector2(x,y));
  if(T.ShapeUtils.isClockWise(pts))pts.reverse();
  const mid=pts.reduce((sum,v)=>sum.add(v),new T.Vector2()).multiplyScalar(1/pts.length);
  const layer=(r,z)=>pts.map(p=>[mid.x+(p.x-mid.x)*r,mid.y+(p.y-mid.y)*r,z]);
  const g=new Stone();
  const cut=Math.min(depth*.434,rim*.55),back=layer(.93,front-depth);
  const walls=layer(1,front-cut),edge=layer(1-rim,front);
  g.join(back,walls,side);g.join(walls,edge,bevel);
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[])) {
    g.face([edge[a],edge[b],edge[c]],face);
    g.face([back[c],back[b],back[a]],side);
  }
  g.add(f,stroke,tier);
}
function diamond(f,x,y,z,w,h,tier=0,frame=sun) {
  const path=(r)=>[[x,y+r*h],[x-r*w,y],[x,y-r*h],[x+r*w,y]];
  relief(f,path(1.482),z+.014,.103,frame,lime,amber,.015,tier);
  relief(f,path(1.17),z+.028,.047,deep,dark,clay,.005,tier,.078);
  const g=new Stone(),verts=path(1).map(([a,b])=>[a,b,z+.037]);
  const top=[x-.128*w,y+.085*h,z+.045+.48*w];
  for(let j=0;j<4;j++)g.face([verts[j],verts[(j+1)%4],top],[mint,blue,cyan,"#2bfbec"][j]);
  g.face([[x-w*.128,y+h*.085,top[2]+.002],[x-w*.83,y,z+.045],[x,y+h*.81,z+.061]],white);
  g.add(f,0,tier,false);
}

// Hand-cut lines are model-space strips. Rounded scrollwork on a
// pauldron, sharp return corners on the sun mallet.
function carving(f,path,z,width,color,tier=0,raised=false) {
  const make=(h,d,w)=>f.sweep(path.map(([x,y,t=1])=>[x,y,z+d,w*t,h]),[0,0,1],.41,0,tier,6);
  if(raised)make(umber,.006,width*1.43);
  make(color,raised?width*.291+.012:.011,width);
}
const spiral=[[-.392,-.111,1.16],[-.197,-.111,1.12],[-.109,-.015],
  [-.042,.124],[.061,.188],[.176,.18],[.247,.097],[.252,.003],[.206,-.057,.94],
  [.136,-.071,.882],[.079,-.026,.77],[.082,.027,.61],[.12,.049,.34]];
const mirrored=(pts,i)=>pts.map(([x,y])=>[i*x,y]);
const crackle=(f,z,pts,tier)=>carving(f,pts,z,.009,clay,tier);

function face(h,p) {
  // The central eye recess is the absence of stone between the projected
  // brow and chin. A dark inner course is visible behind the two lenses.
  course(h,[[-.464,.382,.381,umber,-.072],[-.343,.581,.473,russet,-.096],
    [.131,.633,.508,amber,-.081],[.35,.552,.45,stone,-.117],
    [.46,.4,.388,sand,-.093]],.029);
  relief(h,[[-.618,.242],[-.415,-.261],[.423,-.266],[.62,.262],[0,.343]],
    .43,.24,dark,crack,umber,.016,0,.064);
  for(const i of sides){
    relief(h,mirrored([[.029,.143],[.542,.245],[.604,.052],[.5,-.184],
      [.294,-.264],[.061,-.239]],i),.518,.187,dark,crack,clay,.015);
    h.group(i*.286,.011,.351,i*.19,0,0,()=>{
      h.round(crack,0,.012,.087,.287,.258,.171,0,0,0,.015);
      eye(h,0,.001,.108,.23,'mesa',-i*.043,.039);
    });
    relief(h,mirrored([[.014,.106],[.119,.091],[.103,-.037],
      [.202,-.184],[.041,-.187]],i),.624,.16,crack,umber,russet,.013);
    // Cut facets under the eyes turn back into flared temple lappets.
    relief(h,mirrored([[.367,-.331],[.408,-.167],[.511,-.044],[.595,.183],
      [.731,.167],[.763,-.151],[.658,-.321]],i),.536,.478,sand,lime,stone,.019);
    h.group(i*.601,-.014,.035,i*.58,0,0,()=>{
      relief(h,[[-.191,.161],[.03,.272],[.229,.044],[.245,-.316],
        [.087,-.431],[-.204,-.34]],.274,.537,stone,sand,sunset,.019);
      relief(h,[[-.193,.067],[.123,.148],[.217,.039],[.206,-.059],
        [.107,.017],[-.189,-.04]],.286,.052,amber,sand,clay,.008);
    });
  }
  // The fluted chin is one keystone. Four tapering planes meet at
  // three cut seams, with a narrow umber shadow cast from the upper lip.
  relief(h,[[-.463,-.262],[-.353,-.537],[.354,-.534],[.488,-.261],
    [.369,-.106],[.114,-.092],[-.137,-.091],[-.382,-.112]],
    .669,.476,crack,dark,russet,.021);
  relief(h,[[-.49,-.187],[-.512,-.36],[-.411,-.472],[0,-.527],[.418,-.486],
    [.507,-.403],[.471,-.174],[.317,-.123],[-.355,-.119]],
    .751,.33,umber,stone,amber,.021,0,.103);
  relief(h,[[-.091,-.117],[0,.118],[.093,-.119]],.687,.224,honey,sand,clay,.015);
  relief(h,[[-.418,-.207],[-.352,-.161],[.329,-.154],[.411,-.199],[.474,-.459],
    [.396,-.487],[0,-.521],[-.417,-.486],[-.467,-.441]],
    .811,.194,sand,lime,amber,.017,0,.101);
  for(const i of sides){
    carving(h,[[i*.181,-.18,1],[i*.212,-.319,.65],[i*.249,-.467,1.03]],.809,.008,russet);
    carving(h,[[i*.353,-.196,.21],[i*.411,-.423,.753]],.809,.007,amber);
  }
  carving(h,[[.009,-.181,.43],[-.001,-.484,.84]],.81,.009,russet);
  // Three diminishing courses wrap over the crown and continue down the
  // back of the skull. The top is an eight-sided worn keystone.
  course(h,[[.168,.712,.594,russet,-.066],[.247,.743,.647,amber,-.059],
    [.368,.682,.624,lime,-.043],[.419,.612,.557,stone,-.048]],.023);
  course(h,[[.381,.611,.547,sunset,-.075],[.534,.572,.513,stone,-.085],
    [.591,.485,.463,sand,-.09],[.615,.315,.367,lime,-.072]],.021);
  for(const i of sides){
    h.group(i*.456,.277,-.09,i*.627,-.028,-i*.089,()=>{
      relief(h,[[-.295,.167],[.087,.197],[.319,.065],[.372,-.074],
        [-.07,-.035],[-.3,-.08]],.263,.625,sand,lime,amber,.021);
    });
  }
  relief(h,[[-.47,.261],[-.452,.46],[-.294,.65],[-.098,.692],[.268,.641],
    [.447,.461],[.476,.262],[0,.126]],.668,.453,stone,sand,amber,.018);
  // Heavy single V across the orbital opening. The lower ridge projects
  // farther than the lenses, leaving the rainbow irises visible from above.
  relief(h,[[-.692,.172],[-.722,.333],[-.577,.434],[-.33,.38],
    [0,.227],[.327,.382],[.584,.432],[.718,.321],[.694,.173],
    [.431,.16],[.064,.034],[0,.031],[-.066,.034],[-.43,.161]],
    .754,.337,lime,"#fff0ad",stone,.024,0,.104);
  relief(h,[[-.369,.443],[-.257,.662],[.024,.745],[.252,.672],
    [.374,.444],[0,.23]],.729,.255,stone,sand,amber,.014);
  diamond(h,0,.468,.778,.125,.167);
  for(const i of sides) {
    crackle(h,.759,[[i*.59,.381,.3],[i*.481,.311],[i*.512,.277,.82],[i*.458,.241,.11]]);
    // Armor ranks leave the turquoise crest and stern expression open.
    h.group(i*.54,.44,-.139,i*.67,-.21,0,()=>{
      relief(h,[[-.119,-.089],[.134,-.115],[.227,.073],[.127,.233],
        [-.173,.122]],.138,.371,p.base,p.steel,p.enamel,.016,A1);
    });
    h.sweep([[i*.452,.41,-.283,.078,amber],[i*.639,.558,-.407,.133,p.base],
      [i*.789,.777,-.477,.098,gold],[i*.879,.889,-.612,.006,lime]],[0,0,1],1,.019,A2,4);
  }
}

function mantle(b,p) {
  const mirror=p.base!==palettes[3].base;
  course(b,[[.215,.411,.342,umber],[.427,.561,.406,sunset],
    [.53,.523,.399,amber],[.71,.558,.42,clay],[1.147,.74,.472,sand],
    [1.354,.577,.423,stone]],.029);
  course(b,[[.29,.511,.394,clay],[.335,.527,.433,p.enamel],
    [.387,.568,.461,p.base],[.46,.547,.434,amber],[.481,.492,.417,sand]],.015);
  for(const i of sides){
    for(let k=0;k<3;k++) {
      const y=.43+k*.172;
      b.group(.356*i,y,.25,i*.41,-.26,i*.096,()=>{
        relief(b,[[-.16,.145],[.157,.131],[.213,-.015],[.057,-.127],
          [-.172,-.041]],.244,.215,stone,sand,russet,.013);
      });
    }
    b.group(i*.078,.927,-.432,i*2.728,0,0,()=>{
      relief(b,[[-.362,-.249],[.024,-.417],[.327,-.297],[.43,.223],[.221,.323],[-.31,.228]],
        .137,.246,stone,sand,russet,.016);
      carving(b,spiral.map(([x,y,w])=>[x*.73,y*.77,w]),.146,.044,sand,0,true);
    });
    // Flared pauldrons face outward and upward. Their thick spiral ribs
    // are still visible at an oblique angle on the march.
    b.group(i*.929,1.029,-.015,i*.545,-.362,-i*.042,()=>{
      const slab=[[-.412,-.068],[-.348,.238],[-.184,.351],[.118,.38],[.405,.243],
        [.482,.037],[.397,-.226],[.137,-.349],[-.196,-.325]];
      relief(b,mirrored(slab,i),.454,.813,amber,sand,sunset,.034);
      const pad=[[-.39,-.059],[-.31,.201],[-.121,.273],[.139,.302],
        [.356,.183],[.413,.031],[.314,-.197],[.079,-.283],[-.199,-.22]];
      relief(b,mirrored(pad,i),.499,.147,sunset,stone,clay,.017);
      carving(b,spiral.map(([x,y,w])=>[-x*i,y,w]),.504,.056,mirror?p.base:lime,0,true);
      const rim=[[-.404,.271],[-.205,.436],[.168,.453],[.426,.296],[.503,.114],
        [.336,.218],[.104,.313],[-.166,.298],[-.372,.167]];
      relief(b,mirrored(rim,i),.39,.873,mirror?p.light:lime,white,mirror?p.base:stone,.018);
      b.group(-i*.012,.441,-.032,0,-PI/2,0,()=>{
        diamond(b,0,0,.013,.106,.158,0,p.base);
      });
      relief(b,mirrored(rim.map(([x,y])=>[x*1.14,y+.111]),i),.431,.912,
        p.base,p.steel,p.enamel,.024,A1);
      b.group(-i*.012,.559,-.047,0,-PI/2,0,()=>{
        diamond(b,0,0,.018,.127,.164,A1,p.base);
      });
      for(let j=0;j<2;j++) {
        const x=.17+.179*j,y=.378-.057*j;
        b.sweep([[i*x,y,-.139,.088,amber],[i*(x+.121),y+.205,-.091,.151,p.base],
          [i*(x+.301),y+.474,-.212,.019,lime]],[0,0,1],1.27,.021,A2,5);
      }
      b.group(i*.388,-.031,.054,i*1.34,0,0,()=>{
        relief(b,[[-.245,.112],[.042,.277],[.271,.167],[.268,-.104],
          [.079,-.26],[-.197,-.191]],.062,.156,sand,stone,amber,.014);
        diamond(b,0,.014,.073,.063,.081,A1,p.base);
      });
    });
    b.group(.637*i,.931,-.083,i*1.16,-.439,-i*.216,()=>{
      relief(b,[[-.243,.296],[.231,.25],[.349,-.043],[.068,-.231],[-.25,-.221]],
        .137,.279,sand,stone,amber,.016);
    });
  }
  b.group(0,.878,.496,0,-.331,0,()=>{
    relief(b,[[-.677,.213],[-.517,.334],[0,.24],[.518,.325],[.676,.222],
      [.488,-.077],[.241,-.132],[0,-.406],[-.246,-.131],[-.537,-.051]],
      .061,.32,stone,sand,russet,.026);
    for(const i of sides) {
      relief(b,mirrored([[.201,.056],[.416,.243],[.621,.19],[.416,.089],
        [.31,-.062]],i),.115,.134,lime,white,amber,.012);
      carving(b,[[i*.279,-.118],[i*.397,.046],[i*.54,.103]],.099,.02,umber);
    }
    relief(b,[[-.34,.113],[-.182,.319],[.182,.319],[.339,.113],[.277,-.136],[0,-.401],[-.264,-.128]],
      .165,.155,honey,lime,clay,.019);
    diamond(b,0,.014,.18,.163,.203);
  });
}

function greaves(leg,p) {
  course(leg,[[-.666,.184,.176,crack],[-.451,.166,.194,p.enamel],
    [-.26,.216,.208,russet],[.073,.221,.205,amber]],.017);
  course(leg,[[-.57,.194,.192,sunset],[-.487,.235,.249,stone],
    [-.271,.262,.24,lime],[-.237,.246,.203,sand]],.016);
  course(leg,[[-.767,.281,.354,clay,.086],[-.711,.292,.374,amber,.101],
    [-.597,.263,.358,sand,.098],[-.523,.22,.267,stone,.062]],.019);
  for(let j=-1;j<=1;j++)leg.group(j*.157,-.608,.373,j*.143,-.341,0,()=>{
    relief(leg,[[-.083,-.093],[-.07,.068],[.062,.073],[.081,-.089]],
      .066,.097,sand,lime,stone,.007);
  });
  relief(leg,[[0,-.123],[-.212,-.205],[-.175,-.385],[0,-.478],
    [.179,-.375],[.224,-.199]],.32,.151,sand,lime,amber,.012);
  diamond(leg,0,-.283,.326,.065,.087,A1,p.base);
}
function gauntlet(f,p) {
  f.group(0,0,0,0,PI/2,0,()=>{
    course(f,[[0,.246,.231,russet],[.195,.254,.218,amber],
      [.489,.187,.199,clay],[.933,.204,.206,sand]],.014);
    course(f,[[.326,.281,.274,amber],[.367,.314,.304,sand],
      [.529,.286,.277,stone],[.78,.247,.239,clay],[.841,.253,.251,lime]],.014);
    course(f,[[.676,.268,.264,clay],[.709,.277,.278,p.base],
      [.761,.276,.272,sand],[.781,.266,.269,lime]],.008);
  });
}
function fist(f,i) {
  course(f,[[-.241,.214,.191,russet,-.047],[-.155,.282,.224,amber,-.059],
    [.147,.292,.234,stone,-.063],[.275,.183,.192,lime,-.063]],.021);
  for(let k=-1;k<=1;k++){
    f.group(i*.042,.168*k,.08,-i*.107,0,-.089*i,()=>{
      const w=.22-.019*Math.abs(k),d=.23-.021*Math.abs(k);
      relief(f,[[-w,-.063],[-w*.843,.052],[-w*.671,.08],[w*.567,.081],
        [w*.991,.056],[w+.012,-.033],[w*.681,-.076],[-w*.753,-.084]],
        d,.34,k===1?lime:sand,lime,stone,.013);
    });
  }
  f.group(-i*.204,.082,.117,-i*.237,-.12,-i*.194,()=>{
    relief(f,[[-.107,-.117],[-.112,.097],[-.077,.161],[.057,.161],
      [.112,.118],[.113,-.073],[.046,-.161]],.091,.271,sand,lime,amber,.013);
  });
}

function mallet(s,p,i) {
  // The stone fingers curl around the same moving shaft at every rank.
  s.line(umber,[0,-.644,0],[0,.978,0],.109,.108,.018);
  for(let k=-4;k<5;k++){
    const y=k*.142;
    s.line(k%3?stone:amber,[0,y-.065,0],[0,y+.067,0],.117,.117,.01);
  }
  course(s,[[-.726,.086,.087,amber],[-.613,.14,.143,sand],[-.542,.126,.127,honey]],.014);
  course(s,[[.4,.121,.122,clay],[.473,.156,.159,amber],[.541,.142,.142,sand],
    [.611,.216,.211,stone],[.731,.248,.248,lime]],.014);
  fist(s,i);
  for(const [tier,r,face,edge,wall] of [[W0,1,sand,lime,amber],[W1ONLY,1.082,p.steel,white,honey],
    [W2,1.178,cyan,mint,blue]]) {
    const profile=[[-.714,.204],[-.543,.364],[.531,.364],[.705,.247],
      [.705,-.191],[.58,-.328],[-.569,-.328],[-.714,-.217]];
    const path=profile.map(([x,y])=>[x*r,y*r]);
    s.group(0,.969+.046*rankOffset(tier),0,0,0,0,()=>{
      relief(s,path,.296*r,.593*r,face,edge,wall,.026,tier,.117);
      for(const d of sides) {
        s.group(0,0,0,d<0?PI:0,0,0,()=>{
          if(d<0)relief(s,path.map(([x,y])=>[x*.917,y*.917]),.301*r,.078,face,edge,wall,0,tier);
          for(const m of sides) {
            const marks=[[-.015,.239],[.538,.239],[.538,-.139],[.281,-.139],
              [.281,.097],[.408,.097],[.408,.006]];
            carving(s,marks.map(([x,y])=>[m*x*r,y*r]),.302*r,.026*r,tier===W2?deep:russet,tier);
          }
          diamond(s,0,0,.304*r,.137*r,.177*r,tier,tier===W2?gold:honey);
        });
        s.group(d*.59*r,0,0,PI*d*.5,0,0,()=>{
          const strike=[[-.271,.279],[-.333,.156],[-.336,-.196],[-.244,-.294],
            [.261,-.294],[.341,-.164],[.341,.213],[.252,.279]];
          relief(s,strike.map(([x,y])=>[x*r,y*r]),.14*r,.145*r,wall,
            tier===W2?gold:stone,tier===W2?honey:amber,.012,tier);
        });
      }
      s.group(0,.363*r,0,0,-PI/2,0,()=>{
        for(const d of sides) {
          carving(s,[[.129*d*r,.094*r],[.418*d*r,.094*r],[.418*d*r,-.107*r],
            [.285*d*r,-.107*r],[.285*d*r,-.017*r]],.007,.021*r,clay,tier);
        }
        diamond(s,0,0,.014,.084*r,.098*r,tier);
      });
    });
  }
  function rankOffset(tier){return tier===W0?0:tier===W1ONLY?1:2}
}
export function smith({body,head,leg,arm,fist:freeHand,weapon},p,hand=1){
  face(head,p);mantle(body,p);greaves(leg,p);gauntlet(arm,p);
  fist(freeHand,-hand);mallet(weapon,p,hand);
}
