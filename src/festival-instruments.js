// Each tool is built around the actual fist, with its business end up and
// the decorated face towards +Z. These parts share the hero's weapon batch.
import * as T from "three";
import {W1,W2,TAU,PI,sides,frond,plate,star,gold,sun,pearl,milk,dark} from "./creature-kit.js";

const front=[0,0,1],mint="#27ffdc",rose="#ff238c",berry="#a41779",aqua="#49ddff",indigo="#252280";
const {sin,cos}=Math;
function glow(f,emission,polish=.5) {
  const part=f.forms.at(-1);
  part.emission=emission;
  part.polish=polish;
}
function glint(f,...args) {
  const start=f.forms.length;
  star(f,...args);
  for(let i=start;i<f.forms.length;i++) f.forms[i].emission=1;
}

// Keep the swept form light near the grip while interpolating the visible
// crest, with individual color, width and height stops along the stroke.
function swell(f,points,steps,depth,stroke,tier=0) {
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const tint=new T.Color(),other=new T.Color();
  const path=Array.from({length:steps+1},(_,i)=>{
    const u=i/steps,t=u*(points.length-1),k=Math.min(points.length-2,Math.floor(t)),v=t-k;
    const a=points[k],b=points[k+1];
    tint.set(a[4]).lerp(other.set(b[4]),v);
    return [...curve.getPoint(u),a[3]*(1-v)+b[3]*v,tint.getHex()];
  });
  f.sweep(path,front,depth,stroke,tier,6);
}
function cuff(f,y,r,c,tier=0) {
  f.line(c,[0,y-.031,0],[0,y+.031,0],r,r*.956,0,tier);
}

// Cream daisies and a luminous pink corolla repeat the flower glasses
// and the embroidery of Briar's green festival shirt.
function briar(f,p,w) {
  const root="#025451",green="#35d73b",leaf="#b6ff22";
  swell(f,[[.033*w,-.819,-.009,.024,root],[.051*w,-.686,-.023,.043,green],
    [-.03*w,-.372,0,.039,root],[0,-.157,0,.045,green]],8,1,.012);
  swell(f,[[0,.151,0,.043,root],[-.042*w,.487,0,.051,green],
    [.042*w,.715,0,.054,leaf],[0,1.046,.012,.056,root]],9,1,.013);
  f.line("#98454f",[0,-.157,0],[0,.169,0],.053,.053,.012);
  for(const s of sides) cuff(f,s*.159,.067,gold);
  f.jewel(rose,.041*w,-.798,0,.071,.092,.068,0,0,-w*.128,.009);
  f.ball(gold,.045*w,-.735,-.009,.077,.044,.068);
  frond(f,[.01,.528,0],[.136*w,.64,.003],[.263*w,.812,-.016],.083,green,leaf,front,.012);
  frond(f,[.017,.737,.006],[-.122*w,.747,.057],[-.281*w,.866,.068],.071,root,leaf,front,.011);
  f.group(0,1.09,0,0,-.29,.126*w,()=>{
    for(let i=0;i<7;i++) {
      const a=i*TAU/7;
      f.round(milk,.194*sin(a),.194*cos(a),.019,.106,.142,.066,.163*cos(a),-.163*sin(a),-a,.01);
      f.ball("#ff4a94",.205*sin(a+.442),.205*cos(a+.442),-.053,.118,.157,.084,0,0,-a-.442,.009,W2);
    }
    // A green calyx opens on the side that faces the camera in a charge.
    f.round(root,0,0,-.045,.14,.141,.091);
    for(let j=0;j<5;j++) {
      const a=j*TAU/5,x=sin(a),y=cos(a);
      frond(f,[0,0,-.133],[.095*x,.095*y,-.121],[.215*x,.215*y,-.065],.06,green,leaf,front,0);
    }
    f.ball(gold,0,0,-.14,.065,.065,.032);
    f.round("#ff8e0e",0,0,.063,.148,.147,.091);
    f.round(sun,0,0,.097,.122,.121,.071);
    glow(f,.48);
    f.round(pearl,-.047,.047,.153,.032,.035,.019);
    glow(f,.92);
    glint(f,0,0,.17,.111,rose,.025,W2);
  });
  // Two buds break from the stem, then open into a second ring of petals.
  for(const s of sides) {
    const x=s*.232,y=.46+s*w*.094;
    f.sweep([[0,.249,.018,.026,green],[x*.61,y-.144,.042,.029,leaf],[x,y,.031,.024,green]],front,.846,0,W1,4);
    f.round(rose,x,y,.032,.084,.112,.084,0,0,-s*.628,.014,W1);
    glow(f,.4,.4);
    f.ball("#ffdcdd",x+s*.03,y+.059,.07,.04,.05,.038,0,0,0,0,W1);
    frond(f,[0,.194,0],[s*.154,.218,.071],[s*.288,.322,.033],.063,p.enamel,p.light,front,.01,W2);
  }
  f.curve(p.light,[[.032*w,-.714,.03],[-.028*w,-.471,.049],[-.058*w,-.266,-.019],[0,-.191,-.054]],.021,0,W1,5);
}

// A curved cutting edge with a real central ridge. Keep both faces finished
// so the crescent still catches the light when either wrist turns over.
function crescent(f,w) {
  const g=new T.BufferGeometry(),positions=[],colors=[],indices=[],c=new T.Color();
  const n=16;
  for(let i=0;i<=n;i++) {
    const u=i/n,a=PI*u,b=sin(a);
    const edge=-.171+.125*(1-u)**5+.046*u+.397*b,y=.438-.278*cos(a);
    const span=.208*b**1.28+.001;
    for(const [t,z,paint] of [[0,0,"#fff9f7"],[.31,.037,"#ff96f5"],[.572,.059,"#ff0081"],
      [1,0,"#640284"],[.572,-.059,"#ff0081"],[.31,-.037,"#ff96f5"]]) {
      positions.push((edge-t*span)*w,y-.011*b*t,z*b);
      c.set(paint);
      colors.push(c.r,c.g,c.b);
    }
    if(i) for(let j=0;j<6;j++) {
      const p=(i-1)*6+j,q=(i-1)*6+(j+1)%6;
      if(w>0) indices.push(p,p+6,q,q,p+6,q+6);
      else indices.push(p,q,p+6,q,q+6,p+6);
    }
  }
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  f.add(g,new T.Matrix4(),rose,.012);
  glow(f,.62,.75);
  g.dispose();
}

function vesper(f,p,w) {
  f.line("#572260",[0,-.184,0],[0,.228,0],.042,.049,.012);
  cuff(f,-.148,.058,p.glow);
  f.jewel(gold,0,-.189,0,.059,.051,.061);
  crescent(f,w);
  const frame=Array.from({length:10},(_,i)=>{
    const a=i*TAU/10+.16,r=i%2?.088:.158;
    return [-sin(a)*r,cos(a)*r];
  });
  // A solid star-shaped crossguard with a dark lens on each side.
  f.group(0,.196,0,0,-.074,0,()=>{
    const shape=new T.Shape(frame.map(([x,y])=>new T.Vector2(x,y)));
    const guard=new T.ExtrudeGeometry(shape,{depth:.108,bevelEnabled:false});
    const {normal}=guard.attributes,hue=new T.Color(rose),rim=new T.Color(berry),paint=[];
    for(let i=0;i<normal.count;i++) {
      const c=Math.abs(normal.getZ(i))>.5?hue:rim;
      paint.push(c.r,c.g,c.b);
    }
    guard.setAttribute("color",new T.Float32BufferAttribute(paint,3));
    f.add(guard,new T.Matrix4().makeTranslation(0,0,-.054),rose,.008);
    guard.dispose();
    glow(f,.64);
    const inner=frame.map(([x,y])=>[x*.63,y*.63]);
    for(const s of sides) {
      plate(f,inner,.055*s,.038,dark,0,0);
      f.jewel(pearl,0,.001,.097*s,.033,.041,.018);
      glow(f,.68);
    }
  });
  frond(f,[0,.164,-.014],[-.106*w,.128,.004],[-.213*w,.218,.006],.049,p.steel,p.glow,front,.011,W1);
  glint(f,-.085*w,.458,0,.123,sun,.157,W1);
  swell(f,[[.118*w,.247,-.011,.035,berry],[.227*w,.294,.004,.05,p.glow],
    [.274*w,.429,.005,.044,mint],[.211*w,.665,-.004,.003,pearl]],9,.78,.009,W2);
  glow(f,.53,.62);
  glint(f,-.179*w,.544,-.011,.052,mint,0,W2);
  f.jewel(mint,.171*w,.439,.067,.044,.09,.027,0,0,0,0,W2);
}

function marina(f,p,w) {
  const sea="#045dc5",foam="#a9fffa",coral="#ff3b60";
  f.line(indigo,[0,-.352,0],[0,.247,0],.042,.042,.013);
  cuff(f,-.164,.069,milk);cuff(f,.177,.082,gold);
  f.ball(coral,0,-.322,0,.096,.078,.09,0,0,0,.011);
  f.ball(milk,0,-.361,0,.061,.048,.054);
  swell(f,[[0,.181,0,.054,sea],[.077*w,.467,.008,.086,aqua],[.218*w,.661,.024,.097,sea],
    [.245*w,.89,.009,.088,mint],[.184*w,1.084,.008,.094,aqua],
    [.035*w,1.152,.027,.064,foam],[-.101*w,1.092,.044,.022,pearl]],19,.872,.012);
  swell(f,[[0,.199,-.011,.045,sea],[-.136*w,.554,.019,.081,mint],
    [-.251*w,.696,.043,.087,aqua],[-.216*w,.898,.043,.055,foam],[-.153*w,.972,.016,.005,pearl]],12,.84,.011);
  // A nacre wash follows the sphere around to the reverse of the wand.
  const sphere=new T.SphereGeometry(1,16,10),color=new T.Color();
  const normals=sphere.attributes.normal,colors=[];
  const blush=new T.Color("#ffe5e1"),ice=new T.Color("#afffff");
  for(let i=0;i<normals.count;i++) {
    const u=normals.getY(i)*.5+.5;
    color.set("#b16efc").lerp(blush,T.MathUtils.smoothstep(u,.04,.597));
    color.lerp(ice,T.MathUtils.smoothstep(u,.53,1));
    colors.push(color.r,color.g,color.b);
  }
  sphere.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  f.add(sphere,new T.Matrix4().makeScale(.171,.171,.171).setPosition(.013*w,.843,.011),milk,.013);
  glow(f,.18,.94);
  sphere.dispose();
  for(const s of sides) {
    f.ball(pearl,-.042*s,.914,.011+.14*s,.046,.047,.031);
    glow(f,1,.91);
  }
  f.curve(foam,[[.094*w,.581,.071],[.197*w,.661,.086],[.231*w,.871,.098],[.164*w,1.069,.076]],.015,0,0,9);
  glow(f,.84);
  f.ball(foam,-.214*w,1.04,.012,.045,.057,.049,0,0,0,.006);
  for(const s of sides) {
    frond(f,[0,.261,0],[s*.143,.376,.041],[s*.269,.526,-.03],.083,coral,"#ffbea2",front,.011,W1);
    frond(f,[.009,.545,.042],[s*.166,.546,.102],[s*.338,.725,.082],.062,p.shade,p.light,front,.011,W2);
  }
  f.jewel(gold,0,.433,.086,.074,.111,.056,0,0,0,.009,W1);
  f.curve(mint,[[-.223*w,.75,.102],[-.139*w,.699,.203],[.022*w,.695,.23],
    [.177*w,.774,.188],[.27*w,.941,.073]],.023,0,W2,9);
  glow(f,1);
  glint(f,-.112*w,1.066,.052,.113,sun,.22,W2);
}

function khepri(f,p,w) {
  const amber="#ffa21c",flame="#ff4a21",blue="#00dfcd",umber="#58203f";
  f.line(umber,[0,-.336,0],[0,.529,0],.057,.074,.014);
  cuff(f,-.176,.081,amber);cuff(f,.193,.089,amber);
  f.jewel(p.base,0,-.313,0,.106,.104,.095,0,0,.036,.011);
  f.line(rose,[0,.213,0],[0,.317,0],.084,.113);
  f.jewel(blue,0,.259,.105,.041,.053,.029);
  cuff(f,.314,.117,blue);
  f.group(0,.676,0,0,-.434,.04*w,()=>{
    // A heavy fluted drum with a sunburst striking face and a bronze rim.
    f.round(umber,0,0,0,.27,.272,.242,0,0,0,.016);
    f.round(amber,0,0,-.137,.219,.22,.128);
    f.round(dark,0,0,-.185,.167,.175,.098);
    f.round(sun,0,0,-.241,.125,.125,.071);
    glow(f,.55,.7);
    for(let j=0;j<8;j++) {
      const a=j*TAU/8;
      f.group(0,0,0,0,0,a,()=>{
        f.jewel(j%2?flame:amber,0,.233,.003,.106,.121,.184,0,0,0,.009);
        f.jewel(gold,0,.219,.126,.068,.09,.073);
        f.jewel(p.light,0,.223,-.113,.067,.09,.074,0,0,0,0,W1);
        if(j%2) {
          f.jewel(sun,0,.298,.055,.064,.122,.113,0,0,0,0,W2);
          glow(f,.58);
        }
      });
    }
    f.round(gold,0,0,.129,.218,.21,.133);
    f.round(dark,0,0,.181,.18,.178,.097);
    f.round(sun,0,0,.232,.126,.126,.072);
    glow(f,.55,.7);
    f.jewel("#fffad7",-.032,.038,.291,.048,.046,.032);
    glow(f,.95);
    for(let i=0;i<4;i++) {
      const a=(i+.5)*PI/2;
      f.jewel(blue,.174*sin(a),.174*cos(a),.208,.064,.072,.079,0,0,-a,0,W1);
      glow(f,.83);
    }
    glint(f,0,0,.307,.155,flame,-.137,W2);
    glint(f,0,0,-.316,.155,flame,.137,W2);
  });
  for(const s of sides) {
    frond(f,[0,.168,.01],[s*.161,.288,.035],[s*.218,.49,.017],.069,umber,p.glow,front,.013,W1);
    f.jewel(blue,.119*s,.321,.079,.041,.083,.048,0,0,-.405*s,0,W2);
  }
}

const tools={briar,vesper,marina,khepri};
export function armHero(type,weapon,pal,w) {
  tools[type](weapon,pal,w);
}
