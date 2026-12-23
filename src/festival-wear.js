// The costumes are sewn in the same local coordinates as the limbs. Even
// the embroidery and the LEDs are baked into the regular articulated draws.
import * as T from "three";
import {PI,TAU,sides} from "./creature-kit.js";

const skin={briar:"#ffae70",vesper:"#bf6040",marina:"#ff9961",khepri:"#b96c47"};
const night="#241633",plum="#4b2b55",gold="#ffc947",cream="#fff4df",rose="#ff1998",
  ivy="#00763d",pine="#004e2a",lime="#b3ff24",coral="#ff3446",berry="#ae173d",
  tan="#edb06f",aqua="#15e9ed",ice="#e7faff",purple="#821574";
const {cos,sin}=Math;
const color=new T.Color();

// Vertex paint allows the cloth to shade from creases to raised seams with
// no extra texture or material. Each batch becomes a single Form component.
class Patch {
  p=[]; c=[]; n=[]; i=[];
  point(x,y,z,paint,light=1) {
    color.set(paint).multiplyScalar(light);
    this.c.push(color.r,color.g,color.b);
    return this.p.push(x,y,z)/3-1;
  }
  quad(a,b,c,d) { this.i.push(a,b,c,b,d,c); }
  sew(f,stroke=0,glow=0) {
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);
    if(this.n.length)g.setAttribute("normal",new T.Float32BufferAttribute(this.n,3));
    else g.computeVertexNormals();
    f.add(g,new T.Matrix4(),cream,stroke);
    if(glow)f.forms.at(-1).led=glow;
    g.dispose();
    return g.attributes.normal.array;
  }
}

// Rings run from bottom to top. Columns are height, radii, dye, and
// optional center offset in Z. Return a sampler for printing on the exact
// triangles, including the folds and wrap seam at the back.
function cut(f,rings,n=12,stroke=.009,pleat=0) {
  const cloth=new Patch();
  for(let i=0;i<rings.length;i++) {
    const [y,rx,rz,dye,z=0]=rings[i];
    for(let j=0;j<n;j++) {
      const a=TAU*j/n,fold=pleat*(.8*sin(a*5+y*6)+.35*cos(a*3-y*10));
      const k=cloth.point((rx+fold)*sin(a),y,z+(rz+fold)*cos(a),dye,Math.min(1,1+fold*14));
      if(i) {
        const next=k+1-(j===n-1?n:0);
        cloth.quad(k-n,next-n,k,next);
      }
    }
  }
  const last=(rings.length-1)*n;
  for(let j=1;j<n-1;j++)cloth.i.push(0,j+1,j,last,last+j,last+j+1);
  const normals=cloth.sew(f,stroke);
  return sampler(cloth.p,normals,rings,n);
}

function sampler(points,normals,rings,n,open=false) {
  return function sample(a,y,lift=.005) {
    // The kimono is a flat strip curled around the shoulders. Unlike the
    // closed shirts it has two independent front edges at x=±.75.
    const x=open?(a+.75)/1.5*(n-1):(a/TAU-Math.floor(a/TAU))*n;
    const j=Math.max(0,Math.min(open?n-2:n-1,Math.floor(x)));
    let row=1;
    while(row<rings.length-1&&rings[row][0]<y)row++;
    const u=x-j,v=(y-rings[row-1][0])/(rings[row][0]-rings[row-1][0]);
    const l=(row-1)*n+j,r=(row-1)*n+(j+1)%n;
    const [a0,b,c,t,h]=u+v<=1?[l,r,l+n,u,v]:[r+n,l+n,r,1-u,1-v];
    function at(attr,k){return attr[3*a0+k]*(1-t-h)+attr[3*b+k]*t+attr[3*c+k]*h}
    const normal=[at(normals,0),at(normals,1),at(normals,2)];
    return {p:normal.map((m,k)=>at(points,k)+m*lift),normal};
  };
}

// Coordinates on the cutting table are actual dimensions. A sleeve is
// stretched along the bone at draw time, so its prints use the bone length.
function printOn(f,sample,r,scale=1) {
  const sheet=new Patch();
  function pin(x,y,c,lift) {
    const q=sample(x/r,y/scale,lift);
    sheet.n.push(...q.normal);
    return sheet.point(...q.p,c);
  }
  function line(points,width,dye,lift=.005) {
    points.forEach(([x,y],i)=>{
      const [x0,y0]=points[i-1]||points[i],[x1,y1]=points[i+1]||points[i];
      const h=width*.5/Math.hypot(x1-x0,y1-y0);
      const dx=(y1-y0)*h,dy=(x0-x1)*h;
      const a=pin(x-dx,y-dy,dye,lift);
      pin(x+dx,y+dy,dye,lift);
      if(i)sheet.quad(a-2,a-1,a,a+1);
    });
  }
  function rosette(x,y,size,petals,dye,outline=0) {
    const lift=petals?.007:.013;
    const n=petals?petals*(outline?6:4):7;
    const center=outline?0:pin(x,y,dye,lift);
    for(let i=0;i<n;i++) {
      const a=TAU*i/n,rad=size*(petals?.595+.405*Math.pow(.5-.5*cos(a*petals),.55):1);
      const p=pin(x+rad*cos(a),y+rad*sin(a),dye,lift);
      if(outline) {
        pin(x+(rad-outline)*cos(a),y+(rad-outline)*sin(a),dye,.007);
        const q=i===n-1?p+2-2*n:p+2;
        sheet.quad(p,q,p+1,q+1);
      } else sheet.i.push(center,p,i===n-1?center+1:p+1);
    }
  }
  return {line,rosette,sew:(glow=0)=>sheet.sew(f,0,glow)};
}

// Each wrist faces down local +Z. Keep the handle channel centered on
// z=1, with a curled fist and raised thumb on the leading knuckle.
function hands(f,hue,pal) {
  cut(f,[
    [.67,.068,.071,hue],[.728,.065,.071,hue],[.815,.071,.073,hue],
    [.938,.091,.093,hue],[1.076,.084,.085,hue],[1.17,.039,.045,hue]
  ],8,.006);
  cut(f,[
    [.627,.081,.085,night],[.652,.086,.088,pal.enamel],
    [.67,.089,.091,pal.base],[.733,.085,.087,pal.base],[.744,.074,.079,plum]
  ],8,0);
  for(let i=0;i<4;i++) {
    const u=(i-1.5)*.04;
    f.ball(hue,.002,1.085-.016*i,u,.088,.129-.007*i,.028,.19,0,.04);
  }
  f.ball(hue,.061,.969,-.058,.047,.15,.044,.57,.1,-.07,.004);
}

function legs(type,f,pal) {
  const briar=type==="briar",vesper=type==="vesper",marina=type==="marina";
  const trim=briar?rose:vesper?pal.base:marina?coral:"#ff9337";
  const shade=briar?"#142543":vesper?"#381949":marina?"#433465":"#392039";
  const knee=briar?skin[type]:shade;
  const thigh=[
    [-.758,.084,.087,knee,-.004],[-.638,.099,.107,knee,.038],
    [-.527,.093,.106,knee,.069],[-.468,.104,.114,knee,.066],
    [-.29,.13,.137,knee,.043],[-.139,.143,.146,knee,.021],
    [.031,.124,.126,night],[.092,.078,.08,night]
  ];
  // Keep a short overlap under the shorts and boot, including at a bent knee.
  cut(f,thigh.slice(vesper?2:marina?1:0,briar||vesper?6:8),10,.007,.002);
  if(briar||vesper) {
    const hem=briar?-.292:-.218;
    cut(f,[
      [hem,.149,.153,night,.047],[hem+.018,.155,.158,trim,.046],
      [hem+(vesper?.049:.038),.156,.158,shade,.046],[-.105,.169,.174,shade,.019],
      [.021,.143,.142,night],[.098,.086,.085,night]
    ],10,.006,.003);
  }
  // Boots have a real instep and a raised contrasting sole. The ankle
  // stays centered on the existing foot placement through the walk cycle.
  const height=vesper?-.438:marina?-.548:briar?-.647:-.7;
  const z=vesper?.064:marina?.062:briar?.031:.018;
  const leather=marina?berry:vesper?"#582467":briar?pine:"#603243";
  const boot=cut(f,[
    [-1.021,.104,.177,night,.044],[-1.006,.116,.201,night,.051],
    [-.977,.117,.207,night,.051],[-.971,.117,.207,pal.base,.051],
    [-.95,.116,.206,pal.base,.051],[-.945,.116,.203,leather,.051],
    [-.902,.113,.181,leather,.036],[-.866,.108,.13,night,-.011],
    [-.82,.101,.113,leather,-.029],[height-.077,.11,.118,leather,z-.017],
    [height-.062,.119,.128,trim,z-.012],[height-.015,.116,.126,trim,z-.004],
    [height,.106,.114,night,z]
  ],10,.007);
  const thread=printOn(f,boot,.11);
  for(let i=0;i<2;i++)for(const sign of sides) {
    const y=-.874+i*.052;
    thread.line([[sign*.063,y],[0,y+.026],[-sign*.063,y+.05]],.011,cream,.006);
  }
  thread.sew();
}

function undercoat(f,type) {
  const hue=skin[type];
  cut(f,[
    [-.137,.152,.086,night],[-.101,.242,.125,night],[-.046,.323,.166,night],
    [.043,.328,.174,night],
    [.182,.289,.167,night],[.257,.253,.155,night]
  ],12,0);
  cut(f,[
    [.747,.147,.131,hue,.011],[.91,.125,.125,hue,.017],
    [1.044,.119,.121,hue,.033],[1.155,.135,.122,hue,.035]
  ],12,.006);
}

// Raised strips are cut on the same table as the base jacket. Each row
// gives a new pair of edges, allowing collars to overlap and fold back.
function panel(f,surface,rows,dye,lift=.006,stripes=[0,.25,.5,.75,1]) {
  const patch=new Patch(),n=stripes.length;
  rows.forEach(([y,l,r],i)=>{
    stripes.forEach((u,j)=>{
      const c=typeof dye==="function"?dye(u,i):dye;
      const q=surface((l+(r-l)*u)/.29,y,lift+.004*sin(PI*u));
      patch.n.push(...q.normal);
      const a=patch.point(...q.p,c);
      if(i&&j)patch.quad(a-n-1,a-n,a-1,a);
    });
  });
  patch.sew(f);
}

function waistband(f,pal,y,rx,rz,accent) {
  cut(f,[
    [y-.076,rx+.038,rz+.018,night],[y-.065,rx+.044,rz+.026,accent],
    [y-.046,rx+.032,rz+.026,accent],[y-.033,rx+.024,rz+.019,pal.enamel],
    [y-.012,rx+.013,rz+.013,pal.silk],[y-.005,rx+.012,rz+.015,pal.base],
    [y+.044,rx+.007,rz+.012,pal.base],[y+.052,rx,rz,pal.enamel],
    [y+.075,rx-.008,rz,night]
  ],14,0);
  f.jewel(gold,0,y+.005,rz+.015,.094,.09,.034,0,0,0,.008);
  f.jewel(pal.enamel,0,y+.005,rz+.036,.064,.061,.025);
  f.jewel(pal.base,0,y+.005,rz+.051,.045,.044,.019);
}

function blossoms(s,x,y,r) {
  s.rosette(x,y,r,5,rose,.016);
  s.rosette(x,y,r*.18,0,rose);
  for(let i=0;i<5;i++) {
    const a=(i+.5)*TAU/5;
    s.line([[x,y],[x+.42*r*cos(a),y+.42*r*sin(a)]],.009,rose,.008);
  }
}

function vine(s,x,y,side=1,k=1) {
  function draw(points,width=.014) {
    s.line(points.map(([u,v])=>[x+u*side*k,y+v*k]),width*k*1.36,rose);
  }
  draw([[-.089,-.097],[-.049,-.038],[.002,.002],[.063,.024],[.092,.054],[.09,.084],
    [.067,.103],[.041,.103],[.023,.084],[.025,.063],[.045,.059],[.052,.071]]);
  draw([[-.039,-.03],[-.082,.006],[-.095,.043],[-.1,.091],[-.061,.071],[-.035,.04],[-.039,-.03]],.012);
  draw([[-.047,-.01],[-.079,.049]],.008);
  draw([[-.014,-.008],[.029,-.038],[.07,-.043],[.11,-.026],[.064,-.007],[.027,-.006],[-.014,-.008]],.011);
}

// Both halves of the loose robe share the same waist ring. The shoulders
// stay pinned to the torso. All stitching below the waist lives on the
// billowing joint, including the two open lapels and their folded lining.
const obi=[.355,.312,.218,.407,0];
function silkPanel(f,rows,loose,pal) {
  const face=new Patch(),lining=new Patch(),n=loose?33:25;
  for(const [y,rx,rz,opening,z] of rows)for(let j=0;j<n;j++) {
    const t=j/(n-1),a=opening+(TAU-2*opening)*t;
    const hem=Math.max(0,.355-y);
    const pleat=cos(t*TAU*6+.31*sin(8*y))+.43*cos(t*TAU*9-y);
    const fold=(.007+.017*hem)*pleat;
    const lift=(.068*cos(PI*t)**8+.081*Math.exp(-92*(t-.5)**2))*hem*hem;
    const x=(rx+fold)*sin(a),depth=z+(rz+fold)*cos(a),h=y+lift;
    const edge=Math.min(j,n-1-j);
    const border=edge===0||y<=-.69;
    const braid=y>=-.662&&y<=-.613;
    const dye=border?rose:edge===1||y>.89?pine:braid?pal.base:ivy;
    const shade=Math.min(1,.92+.26*pleat);
    const k=face.point(x,h,depth,dye,shade);
    lining.point(x,h,depth,border?rose:braid?pal.silk:pine,shade);
    if(j&&k>=n) {
      face.quad(k-n-1,k-n,k-1,k);
      lining.quad(k-n-1,k-1,k-n,k);
    }
  }
  const normal=face.sew(f);
  lining.sew(f);
  const locate=sampler(face.p,normal,rows,n,true);
  const ink=printOn(f,(a,y,lift=.005)=>locate(a,y,lift+(loose&&Math.abs(a)<.656?.013:.003)),1);
  for(const sign of sides) {
    const border=x=>rows.map(([y])=>[x*sign,y]);
    ink.line(border(.739),.015,rose);
    ink.line(border(.662),.015,rose);
    for(let i=1;i<rows.length;i++) {
      const [y]=rows[i-1],d=rows[i][0]-y;
      if(d<.047)continue;
      ink.line([[.701*sign,y+d*.19],[.701*sign,y+d*.69]],.012,lime);
    }
    if(loose) {
      blossoms(ink,.524*sign,-.457,.103);
      blossoms(ink,.418*sign,-.034,.096);
      vine(ink,.543*sign,-.219,sign);
      vine(ink,.531*sign,.176,sign);
      vine(ink,.247*sign,-.433,-sign,1.06);
      vine(ink,.234*sign,.119,-sign);
    } else {
      blossoms(ink,.543*sign,.718,.101);
      blossoms(ink,.311*sign,.487,.077);
      vine(ink,.538*sign,.501,sign,.87);
      vine(ink,.241*sign,.702,-sign);
    }
  }
  if(loose) {
    blossoms(ink,0,-.189,.162);
    blossoms(ink,0,.183,.095);
  } else blossoms(ink,0,.617,.139);
  ink.sew();
}

function kimono(f,robe,pal) {
  // Keep the plain tee and sash underneath, visible down the full front.
  cut(f,[
    [.041,.333,.185,night],[.132,.319,.179,night],[.335,.264,.151,night],
    [.515,.286,.179,"#341632"],[.703,.307,.183,night],[.78,.326,.18,night],
    [.841,.263,.163,night],[.87,.197,.148,skin.briar],[.929,.136,.131,skin.briar]
  ],14,.006);
  waistband(f,pal,.214,.284,.166,rose);
  silkPanel(f,[
    obi,[.459,.319,.208,.386,0],[.576,.337,.219,.36,0],
    [.699,.352,.228,.351,0],[.794,.362,.21,.411,0],
    [.86,.306,.195,.519,0],[.925,.18,.149,.77,.009]
  ],false,pal);
  silkPanel(robe,[
    [-.712,.724,.496,1.315,-.153],[-.696,.721,.494,1.309,-.151],
    [-.685,.718,.492,1.303,-.149],[-.673,.715,.49,1.297,-.147],
    [-.659,.711,.487,1.291,-.145],[-.621,.699,.48,1.282,-.139],
    [-.609,.696,.477,1.279,-.136],[-.544,.67,.466,1.272,-.132],
    [-.46,.631,.449,1.249,-.123],[-.382,.59,.431,1.23,-.11],
    [-.308,.565,.407,1.203,-.099],[-.233,.534,.385,1.173,-.086],
    [-.165,.501,.367,1.135,-.076],[-.097,.478,.343,1.071,-.066],
    [.01,.438,.318,.951,-.043],[.107,.403,.283,.795,-.017],
    [.193,.367,.255,.584,0],[.269,.336,.229,.484,0],obi
  ],true,pal);
}

function kimonoArm(f,pal) {
  const silk=cut(f,[
    [-.201,.047,.047,pine],[-.139,.108,.11,ivy],[.028,.143,.146,ivy],
    [.266,.145,.151,ivy],[.541,.146,.153,ivy],[.83,.158,.17,ivy],
    [.89,.164,.175,rose],[.927,.161,.175,rose],[.941,.163,.173,pine],[.962,.164,.174,pal.silk],[1.027,.168,.179,pal.base],
    [1.061,.17,.182,pine],[1.085,.173,.18,rose],[1.111,.164,.17,pine]
  ],16,.007,.005);
  const ink=printOn(f,silk,.151,.463);
  for(let j=0;j<4;j++) {
    const a=j*.151*PI/2;
    blossoms(ink,a,.098,.084);
    vine(ink,a+.075,.286,j%2?1:-1,.88);
  }
  ink.sew();
}

function windbreaker(f,pal) {
  const lilac="#c690cf",melon="#ff6471";
  const jacket=cut(f,[
    [.063,.358,.219,berry],[.069,.373,.226,berry],[.074,.376,.227,pal.base],
    [.124,.367,.223,pal.base],[.132,.36,.218,berry],[.154,.349,.21,coral],
    [.221,.276,.17,berry],[.349,.248,.168,coral],[.487,.268,.196,coral],
    [.635,.319,.227,coral,.018],[.73,.331,.218,coral,.017],
    [.817,.349,.201,melon],[.894,.228,.164,coral],[.917,.15,.126,berry]
  ],20,.01,.008);
  panel(f,jacket,[[.723,-.003,.003],[.817,-.086,.086],[.894,-.127,.127],
    [.917,-.165,.165]],skin.marina,.012);
  const trim=printOn(f,jacket,.29);
  const zip=[.069,.13,.154,.221,.349,.487,.635,.73].map(y=>[0,y]);
  trim.line(zip,.04,berry,.007);
  trim.line(zip,.017,"#ffd48e",.011);
  for(const sign of sides) {
    trim.line([[.075*sign,.165],[.129*sign,.201],[.205*sign,.242]],.018,berry);
    trim.line([[.226*sign,.289],[.217*sign,.349],[.24*sign,.489],[.263*sign,.599]],.012,berry);
    trim.line([[.192*sign,.306],[.197*sign,.357],[.209*sign,.421]],.011,melon);
    trim.line([[.727*sign,.117],[.758*sign,.234],[.747*sign,.352],[.68*sign,.48]],.013,berry);
  }
  trim.sew();
  // A folded hood with a soft, shaded lining. The rear tip hangs free,
  // the rolled rim wraps from shoulder to shoulder and meets at the clasp.
  f.sweep([[0,.432,-.255,.028,lilac],[0,.515,-.253,.165,cream],
    [0,.638,-.25,.277,cream],[0,.791,-.212,.343,lilac],
    [0,.896,-.201,.319,cream],[0,.947,-.18,.291,lilac],
    [0,.949,-.124,.195,"#9159a0"]],[0,.1,-1],.37,.009,0,12);
  for(const side of sides) {
    const collar=[
      [.019,.703,.244,.022,berry],[.121,.768,.203,.061,coral],
      [.252,.807,.144,.075,melon],[.324,.841,.048,.077,coral],
      [.389,.816,-.082,.071,berry],[.359,.749,-.176,.063,berry],
      [.293,.656,-.199,.047,berry]];
    const fold=[
      [.022,.731,.236,.007,cream],[.111,.826,.188,.045,cream],
      [.193,.886,.112,.081,cream],[.251,.908,.008,.098,cream],
      [.288,.909,-.107,.087,cream],[.248,.915,-.224,.092,lilac],
      [.153,.928,-.281,.08,cream],[.0,.912,-.297,.068,cream]];
    const reflect=pts=>pts.map(([x,...rest])=>[side*x,...rest]);
    f.sweep(reflect(collar),[0,.8,.9],.62,.008,0,8);
    f.sweep(reflect(fold),[0,.91,.36],.74,.008,0,8);
    f.sweep(reflect([[.002,.526,-.328,.008,lilac],[.126,.617,-.333,.023,lilac],
      [.213,.722,-.301,.012,lilac],[.254,.798,-.289,.003,lilac]]),[0,0,-1],.37);
  }
  f.sweep([[-.117,.706,.254,.03,aqua],[-.1,.706,.254,.055,aqua],
    [.102,.706,.254,.055,aqua],[.117,.706,.254,.03,aqua]],[0,0,1],.65,.01,0,8);
  f.round(night,.017,.706,.29,.058,.016,.007);
  f.ball(cream,.08,.732,.286,.017,.01,.009);
  f.jewel(pal.enamel,0,.627,-.361,.103,.112,.022,0,0,0,.006);
  f.jewel(pal.base,0,.628,-.38,.08,.091,.024);
  f.jewel(ice,0,.639,-.397,.036,.049,.013);
}

function windbreakerArm(f,pal) {
  const sleeve=cut(f,[
    [-.212,.05,.042,berry],[-.143,.106,.099,coral],[.012,.143,.147,coral],
    [.211,.142,.148,coral],[.409,.133,.137,coral],[.62,.13,.123,coral],
    [.841,.117,.124,berry],[.917,.126,.121,coral],[1.068,.099,.105,berry]
  ],14,.007,.008);
  const ink=printOn(f,sleeve,.136,.463);
  for(let j=0;j<4;j++) {
    const u=j*.136*PI/2;
    ink.line([[u-.054,.045],[u-.037,.138],[u-.029,.253],[u-.01,.31]],.012,berry);
    ink.line([[u-.035,.055],[u,.137],[u-.01,.177]],.009,"#ff888d");
    ink.line([[u+.038,.346],[u+.079,.315],[u+.119,.246]],.014,berry);
  }
  ink.sew();
  cut(f,[
    [.53,.138,.141,berry],[.561,.142,.146,pal.enamel],
    [.577,.142,.146,pal.base],[.706,.14,.144,pal.base],[.727,.137,.14,pal.enamel]
  ],12,0);
}

function daisy(ink,u,v,r,dark) {
  ink.rosette(u,v,r,5,dark?"#ff6516":cream);
  ink.rosette(u,v,r*.32,0,dark?"#ffdf37":"#ff8722");
}

function blazer(f,pal) {
  const amber="#c97b53",lapel="#ffc681";
  const linen=cut(f,[
    [.017,.385,.219,amber],[.027,.401,.24,tan],[.074,.397,.238,tan],
    [.133,.374,.219,tan],[.21,.313,.2,amber],[.306,.293,.182,tan],
    [.437,.316,.197,tan],[.57,.342,.206,tan],[.718,.361,.223,tan],
    [.799,.376,.203,tan],[.86,.318,.17,lapel],[.925,.155,.137,amber]
  ],20,.01,.004);
  const print=printOn(f,linen,.29);
  for(const sign of sides) {
    daisy(print,.209*sign,.093,.066,sign>0);
    daisy(print,.382*sign,.154,.073,sign<0);
    daisy(print,.198*sign,.247,.078,sign<0);
    daisy(print,.353*sign,.401,.099,sign>0);
    daisy(print,.302*sign,.589,.075,sign<0);
    daisy(print,.414*sign,.747,.091,sign>0);
    daisy(print,.624*sign,.632,.095,sign<0);
    daisy(print,.766*sign,.435,.096,sign>0);
    daisy(print,.593*sign,.294,.082,sign<0);
    daisy(print,.761*sign,.134,.083,sign>0);
    daisy(print,.593*sign,.098,.077,sign>0);
  }
  daisy(print,PI*.29,.658,.113,true);
  daisy(print,PI*.29,.29,.111,false);
  daisy(print,PI*.29,.102,.071,true);
  print.sew();
  const tee=[[.017,-.131,.131],[.027,-.125,.125],[.074,-.099,.099],[.133,-.071,.071],
    [.21,-.044,.044],[.305,-.059,.059],[.436,-.083,.083],
    [.57,-.11,.11],[.718,-.13,.13],[.799,-.152,.152],[.86,-.16,.16]];
  panel(f,linen,tee,night,.011);
  for(const sign of sides) {
    const fold=[[.195,.04,.05],[.305,.055,.113],[.437,.073,.167],
      [.57,.101,.238],[.679,.114,.277],[.703,.121,.177],
      [.742,.12,.271],[.811,.133,.249],[.86,.148,.231]];
    panel(f,linen,fold.map(([y,l,r])=>sign<0?[y,-r,-l]:[y,l,r]),
      u=>u===0||u===1?plum:lapel,.021,[0,.105,.5,.895,1]);
    const pocket=printOn(f,linen,.29);
    pocket.line([[sign*.107,.149],[sign*.192,.162],[sign*.284,.175]],.039,amber,.014);
    pocket.line([[sign*.107,.157],[sign*.192,.17],[sign*.284,.183]],.029,lapel,.018);
    pocket.sew();
  }
  f.ball(gold,.057,.26,.221,.028,.028,.015,0,0,0,.003);
  f.ball(gold,.065,.151,.245,.028,.028,.015,0,0,0,.003);
  // Narrow band below the lapel, plus the same team braid on each cuff.
  for(const s of sides) {
    const epaulet=[[s*.212,.852,-.13,.023,pal.enamel],[s*.292,.865,-.05,.053,pal.base],
      [s*.321,.864,.037,.052,pal.base],[s*.304,.829,.113,.04,pal.enamel]];
    f.sweep(epaulet,[0,1,0],.44,.005);
  }
}

function blazerArm(f,pal) {
  const sleeve=cut(f,[
    [-.213,.039,.038,"#bf7648"],[-.152,.093,.095,tan],[-.024,.136,.137,tan],
    [.203,.141,.143,tan],[.526,.126,.132,tan],[.725,.119,.118,tan],
    [.922,.124,.123,"#ca8456"],[1.1,.096,.104,tan]
  ],16,.007,.004);
  const ink=printOn(f,sleeve,.132,.463);
  for(let j=0;j<4;j++) {
    const a=j*.132*PI*.5;
    daisy(ink,a,.067,.08,j%2===0);
    daisy(ink,a+.094,.218,.071,j%2===1);
    daisy(ink,a+.018,.297,.046,j%2===0);
  }
  ink.sew();
  cut(f,[
    [.724,.124,.125,pal.enamel],[.738,.13,.131,pal.silk],
    [.756,.13,.137,pal.base],[.903,.13,.134,pal.base],[.924,.126,.13,gold]
  ],12,0);
}

// The warp runs around the neck and down the train. Alternating its
// phase along the weft produces interlocking zigzags even as it twists.
const cherry="#ff205e",orange="#ffa812",ocean="#00c5cc";
const weave=[purple,purple,cherry,cherry,purple,purple,orange,orange,
  purple,purple,ocean,ocean,purple,purple,cherry,cherry];
const phase=[0,.049,.068,.227,.248,.302,.324,.517,.54,.595,.612,.783,.803,.853,.875,.983];
function scarf(f,tail,pal,w) {
  // A loose roll around the nape and one narrower, overlapping fold across
  // the chest. Narrow purple stitches border the blocks of woven color.
  for(const front of [false,true]) {
    const patch=new Patch(),n=front?28:64,m=8;
    for(let j=0;j<m;j++) {
      const b=TAU*j/m,k=cos(b);
      const shift=(.159*Math.abs(sin(b))+.067*sin(b));
      for(let i=0;i<n;i++) {
        const dye=weave[i%weave.length],lit=.87+.12*sin(b+.51);
        const warp=Math.floor(i/16)+phase[i%16]+shift;
        if(front) {
          const t=warp/1.91,roll=sin(PI*t);
          patch.point(-.244+.484*t+.027*sin(b),.91-.18*t-.082*roll+(.053+.028*roll)*sin(b),
            .097+.223*roll+(.043+.024*roll)*k,dye,lit);
        } else {
          const a=TAU*warp/4;
          patch.point((.237+.089*k)*sin(a),
            .918-.117*Math.max(0,cos(a))+.038*sin(a+.4)+.105*sin(b),
            (.201+.098*k)*cos(a)-.017,dye,lit);
        }
        if(front&&i===n-1)continue;
        const u=j*n+i,v=j*n+(i+1)%n;
        patch.quad(u,v,(u+n)%(n*m),(v+n)%(n*m));
      }
    }
    patch.sew(f,front?.006:0);
  }
  // The short folded end drapes over the shirt opposite the mace hand.
  const ends=[[.704,.078,.284,orange],[.63,.067,.26,purple],[.616,.061,.251,cherry],
    [.559,.047,.235,cherry],[.548,.049,.235,purple],[.533,.049,.234,pal.enamel],
    [.518,.051,.233,pal.base],[.422,.069,.226,pal.base],[.402,.073,.224,pal.enamel],
    [.394,.072,.224,orange]];
  f.sweep(ends.map(([y,x,z,c])=>[-x*w,y,z,.065,c]),[0,0,1],.27,.005,0,6);
  const ribbon=new Patch(),cols=10,rows=32;
  function fabric(t,x,depth) {
    const twist=.23+.442*sin(4.3*t),width=.102+.031*t+.012*sin(6*t);
    return [x*width*cos(twist)+.052*sin(7.4*t),-t*1.138,
      -.017-.156*t-.034*sin(7*t)-x*width*sin(twist)+depth*.019];
  }
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<cols;i++) {
      const a=i*TAU/cols,x=sin(a);
      const base=(Math.floor(j/16)+phase[j%16])*.5;
      const t=base+.049*(1-2*Math.abs(x))*sin(PI*base);
      const dye=j>=26&&j<=29?pal.base:j===25||j===30?pal.enamel:weave[j%weave.length];
      const k=ribbon.point(...fabric(t,x,cos(a)),dye,.77+.22*cos(a*2));
      const next=k+1-(i===cols-1?cols:0);
      if(j)ribbon.quad(k,next,k-cols,next-cols);
    }
  }
  for(let i=1;i<cols-1;i++)ribbon.i.push(rows*cols,rows*cols+i+1,rows*cols+i);
  ribbon.sew(tail);
  for(let i=-3;i<=3;i++) {
    const p=fabric(1,i/3,0);
    tail.line(weave[(i+4)%weave.length],p,[p[0]+.019*i,p[1]-.087-.023*cos(i*2),p[2]-.025],.014,.009);
  }
}

const bulbs=["#ff04dd","#06deff","#d2ff00","#ffdc00"];
const white="#fffaed",lilac="#d8b6e3";

// Clumps overlap like shingles, but the nap curls outward at each tip.
// Blend their normals toward the whole roll so they read as soft fur.
function tuft(p,x,y,z,a,length,width,i) {
  const u=sin(a),v=cos(a),lean=width*.67*sin(i*5.37);
  const shade=i%3===1?"#ffeffb":white;
  const first=p.p.length/3;
  for(const [t,w,loft,c] of [[0,.59,0,lilac],[.31,1,.042,shade],[.707,.58,.062,white]]) {
    for(const side of [-1,0,1]) {
      const s=side*w*width+lean*t*t,d=loft+(side?0:.026);
      const k=p.point(x+u*d+v*s,y-t*length,z+v*d-u*s,c,side?.88:1);
      p.n.push(u+.51*side*v,.68-.63*t,v-.51*side*u);
      if(side>-1&&t>0)p.quad(k-4,k-1,k-3,k);
    }
  }
  const end=p.point(x+u*.093+v*lean,y-length,z+v*.093-u*lean,shade);
  p.n.push(u,-.14,v);
  p.i.push(end-3,end,end-2,end-2,end,end-1);
  // A shaded reverse face keeps pointed locks visible along the outline.
  p.i.push(first,first+2,end,first+2,first+5,end,first,end,first+3);
}

// The bulb, a bright core, and the pool it paints on the fur share one
// curved surface. No per-light draw call or transparent particle sorting.
function light(f,x,y,z,a,i,size=1,stretch=1,tilt=-.22) {
  const tint=bulbs[(i+bulbs.length)%bulbs.length];
  const lens=new Patch(),n=8;
  for(const [w,h,d,c] of [[.068,.095,-.044,"#ddd1e5"],[.032,.056,.018,tint],
      [.019,.039,.024,tint]]) {
    for(let j=0;j<n;j++) {
      const b=TAU*j/n;
      const at=lens.point(w*cos(b)*size,h*sin(b)*size*stretch,d,c);
      if(at>=n) {
        const next=j===n-1?at+1-n:at+1;
        lens.quad(at-n,next-n,at,next);
      }
    }
  }
  const center=lens.point(0,0,.031,"#fffef5");
  for(let j=0;j<n;j++)lens.i.push(2*n+j,2*n+(j+1)%n,center);
  f.group(x,y,z,a,tilt,.7*cos(7.8*i),()=>lens.sew(f,0,1));
}

function stole(f,pal) {
  cut(f,[
    [.124,.302,.191,night],[.26,.266,.167,night],[.44,.225,.153,plum],
    [.544,.268,.207,night,.014],[.628,.301,.22,night,.02],
    [.722,.31,.197,night,.013],[.741,.309,.193,rose,.012],
    [.753,.306,.185,skin.vesper,.012],[.857,.254,.164,skin.vesper],
    [.922,.132,.129,skin.vesper]
  ],14,.006,.004);
  waistband(f,pal,.23,.286,.185,rose);
  // The back is a quilted shell. Two padded front rolls turn around the
  // shoulders, leaving an open V over the dark dance top.
  f.sweep([[0,.038,-.105,.314,lilac],[0,.119,-.118,.396,white],
    [0,.353,-.123,.353,lilac],[0,.627,-.114,.394,white],
    [0,.806,-.083,.451,white],[0,.938,-.093,.332,white],
    [0,.955,-.059,.261,lilac]],[0,0,1],.56,.007,0,12);
  const down=new Patch();
  for(const sign of sides) {
    const shape=[[.312,.031,.098,.072,lilac],[.279,.123,.131,.127,white],
      [.247,.276,.135,.128,lilac],[.222,.463,.169,.145,white],
      [.227,.598,.196,.166,white],[.237,.734,.183,.185,white],
      [.292,.834,.119,.199,white],[.335,.859,-.01,.191,white],
      [.245,.869,-.157,.187,lilac],[.132,.859,-.207,.147,white],
      [.007,.842,-.201,.141,white]];
    f.sweep(shape.map(([x,...p])=>[x*sign,...p]),[sign,.51,.12],.89,.008,0,10);
    // Fan the nap over each shoulder. The upper bulbs face the overhead
    // camera and the outer wisps curl away from the hair and earrings.
    for(let j=0;j<6;j++) {
      const z=.176-.071*j,spread=sin(PI*j/5),height=.977+.039*spread;
      const tip=.451+.073*spread+.021*sin(7*j);
      f.sweep([[sign*.291,.881,z,.041,lilac],
        [sign*.351,height-.026,z,.077,white],
        [sign*(tip-.056),height+.005,z-.01,.045,white],
        [sign*tip,height-.03+.018*cos(9*j),z-.025,.003,white]],
        [0,1,0],.61,0,0,4);
    }
    light(f,sign*.398,.988,.126,sign*.906,sign+3,1.16,1,-.95);
    light(f,sign*.382,1.006,-.091,sign*2.021,sign+2,1.03,1,-1.204);
    for(let i=0;i<7;i++) {
      const y=.968-i*.134;
      const x=.248+.05*cos(i*.96);
      const front=[.218,.308,.321,.302,.253,.212,.183][i];
      for(let k=-1;k<=1;k++) {
        const t=sign*(.38+k*.59);
        tuft(down,sign*(x+.083*k+.018*sin(i*4)),y+.021*cos(i*5+k),front-.048*k*k,
          t,.174+.038*sin(i*2+k),.078+.014*cos(i*2+k),i*3+k);
      }
      const d=i%2===0?.051:-.047;
      light(f,sign*(x+d),y-.069+.014*sin(2*i+sign),front+.073,
        sign*(.35+d*5),i+(sign<0?1:0),1.045+.127*sin(i*5));
    }
  }
  for(let i=0;i<6;i++)for(let j=0;j<11;j++) {
    const a=1.307+(TAU-2.614)*(j+.147*sin(i*11+j))/10;
    const y=.968-i*.156+.037*sin(j+i*4);
    const x=sin(a)*(.364+.046*cos(i*1.11)),z=cos(a)*.264-.023;
    tuft(down,x,y,z,a,.199+.034*cos(i+j*8),.096,i*17+j);
    if((i*3+j)%4===1)light(f,x+sin(a)*.085,y-.082,z+cos(a)*.084,a,j+2*i,1.07);
  }
  down.sew(f);
}

function furArm(f,cuff=false) {
  if(cuff)cut(f,[
    [-.22,.093,.094,lilac],[-.09,.129,.13,white],[.11,.151,.153,white],
    [.35,.15,.141,white],[.519,.134,.131,lilac],[.613,.12,.115,white],
    [.666,.077,.081,lilac]
  ],10,.007,.005);
  else cut(f,[
    [-.303,.043,.042,lilac],[-.206,.157,.154,white],[-.012,.188,.185,white],
    [.239,.181,.185,white],[.499,.174,.17,lilac],[.729,.166,.161,white],
    [.898,.142,.149,white],[1.13,.127,.127,lilac]
  ],12,.007,.006);
  // Local Y is the sleeve length. Flipping the frame here lets each lock
  // point along the arm and keeps its cross-section almost circular.
  f.group(0,0,0,0,PI,0,()=>{
    const down=new Patch();
    for(let i=0;i<(cuff?2:3);i++)for(let j=0;j<8;j++) {
      const a=TAU*(j+.45*i)/8,x=sin(a),z=cos(a);
      const y=(cuff?.021:.166)-i*(cuff?.266:.347)+.047*sin(j*2);
      const r=cuff?.112-.015*i:.158-i*.014;
      const size=cuff?.85:1;
      tuft(down,x*r,y,z*r,a,(.387+.074*cos(j*7+i))*size,.084*size,j+13*i);
      if((i+j)%3===0)light(f,x*(r+.077),y-.154,z*(r+.078),a,(j+2*i)%4,size*1.05,1.6);
    }
    down.sew(f);
  });
}

function sleeves(type,arm,forearm,pal) {
  const hue=skin[type],fur=type==="vesper",sea=type==="marina";
  arm.group(0,0,0,0,PI/2,0,()=>{
    if(type==="briar")kimonoArm(arm,pal);
    if(type==="khepri")blazerArm(arm,pal);
    if(fur)furArm(arm);
    if(sea)windbreakerArm(arm,pal);
  });
  forearm.group(0,0,0,0,PI/2,0,()=>{
    const dye=sea?coral:type==="khepri"?tan:hue;
    if(fur)furArm(forearm,true);
    else cut(forearm,[
      [-.175,.078,.075,dye],[-.084,.096,.1,dye],[.09,.106,.107,dye],
      [.294,.105,.105,dye],[.496,.094,.088,dye],[.623,.078,.08,dye],
      [.701,.068,.066,dye]
    ],10,type==="briar"?0:.005,.003);
    if(sea||type==="khepri") {
      const trim=sea?berry:"#c87a51";
      cut(forearm,[
        [.395,.101,.102,trim],[.463,.113,.112,dye],
        [.526,.11,.111,dye],[.551,.115,.116,trim],
        [.584,.115,.114,dye],[.609,.109,.107,dye],[.632,.093,.09,trim]
      ],8,0);
    }
    hands(forearm,hue,pal);
  });
}

export function dress(type,model,pal,w) {
  const {body,arm,forearm,leg}=model;
  undercoat(body,type);
  if(type==="briar")kimono(body,model.robe,pal);
  if(type==="marina")windbreaker(body,pal);
  if(type==="vesper")stole(body,pal);
  if(type==="khepri") {
    blazer(body,pal);
    scarf(body,model.scarf,pal,w);
  }
  sleeves(type,arm,forearm,pal);
  legs(type,leg,pal);
}
