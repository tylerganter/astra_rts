// The four costumes share a small facial rig. +Z is the direction of sight.
// Keep face paint on the curved surface of the cheeks and eyewear on its
// own plane so it stays readable from the elevated battle camera.
import * as T from "three";
const {sin,cos,PI,sqrt}=Math,twopi=2*PI,both=[-1,1],front=[0,0,1];
const skin={briar:"#ffae70",vesper:"#bf6040",marina:"#ff9961",khepri:"#b96c47"};
const hair={briar:"#321338",vesper:"#350c49",marina:"#007692",khepri:"#311526"};
const ink="#321029",cream="#fff3d4",white="#fff9eb",blue="#69bdff",hot="#ff259a";
const glow=(h,n=1)=>h.forms.at(-1).emission=n;

// Elliptical rings. The brim, the slouch of the crown and the head itself
// are single continuous surfaces. Ring offsets allow the hat to fold.
function loft(h,tone,rings,stroke=0,shape=null,n=18){
  const vertices=[],colors=[],indices=[],color=new T.Color();
  rings.forEach(([y,rx,rz,x=0,z=0,shade=tone],k)=>{
    color.set(shade);
    for(let i=0;i<n;i++){
      const a=twopi*i/n,s=sin(a),c=cos(a),v=[x+s*rx,y,z+c*rz];
      if(shape) shape(v,a,k,s,c);
      vertices.push(...v);
      colors.push(color.r,color.g,color.b);
      if(k){
        const l=(k-1)*n+i,r=(k-1)*n+(i+1)%n;
        indices.push(l,r,l+n,r,r+n,l+n);
      }
    }
  });
  const end=(rings.length-1)*n;
  for(let i=1;i<n-1;i++) indices.push(0,i+1,i,end,end+i,end+i+1);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  h.add(g,new T.Matrix4(),tone,stroke);
  g.dispose();
}
// Small enamel inlays, lens reflections and the flat shapes of a smile.
// Clockwise or anticlockwise outlines work, including concave stars.
function inset(h,color,points,depth,bulge=0){
  const p=points.map(([a,b])=>new T.Vector2(a,b));
  const triangles=T.ShapeUtils.triangulateShape(p,[]);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(points.flatMap(([x,y])=>[x,y,typeof depth==="function"?depth(x,y)+bulge:depth]),3));
  g.setIndex(triangles.flat());
  g.computeVertexNormals();
  h.add(g,new T.Matrix4(),color);
  g.dispose();
}
function rays(n,r,inner,spin=0){
  return Array.from({length:n*2},(_,i)=>{
    const a=spin+PI*i/n,d=i%2?inner:r;
    return [sin(a)*d,cos(a)*d];
  });
}
function spark(h,x,y,z,r){
  inset(h,white,rays(4,r,.286*r).map(([u,v])=>[x+.79*u,y+v]),z);
  glow(h);
}
const faceRows=[
  [-.347,.063,.106,0,.105],[-.312,.154,.188,0,.062],[-.254,.234,.246,0,.039],
  [-.157,.291,.291,0,.014],[-.043,.327,.314,0,.006],[.085,.333,.319],
  [.211,.31,.288],[.311,.223,.221],[.375,.106,.104]
];
function surface(x,y){
  let j=1;
  while(j<faceRows.length-1 && y>faceRows[j][0])j++;
  const l=faceRows[j-1],r=faceRows[j],k=(y-l[0])/(r[0]-l[0]);
  const between=i=>(1-k)*(l[i]||0)+k*(r[i]||0);
  return between(4)+sqrt(Math.max(.01,1-(x/between(1))**2))*between(2);
}
function onFace(h,tone,path,r=.011,z=.009,n=6){
  h.curve(tone,path.map(([x,y])=>[x,y,surface(x,y)+z]),r,0,0,n);
}
function face(h,type){
  const brown=type==="khepri",lighter=type==="briar"||type==="marina";
  const complexion=skin[type];
  loft(h,complexion,faceRows,.012,null,24);
  for(const i of both){
    h.ball(complexion,i*.311,-.083,-.005,.081,.103,.066,0,.08*i,-i*.22,.008);
    h.ball(lighter?"#e87851":"#8e3c37",i*.334,-.075,.04,.042,.056,.026);
    if(type==="marina"||type==="vesper"){
      h.ball(cream,i*.346,-.147,.066,.044,.042,.041,0,0,0,.006);
      glow(h,.47);
      if(type==="vesper"){
        h.group(i*.358,-.219,.051,i*.22,0,0,()=>{
          h.add(new T.TorusGeometry(.083,.014,5,16),new T.Matrix4(),cream,.003);
          glow(h,.53);
        });
      }
    }
    if(type==="marina"){
      for(const [x,y] of [[.126,-.082],[.165,-.106],[.187,-.066],[.217,-.091],[.09,-.099]]){
        h.ball("#ab4d3d",x*i,y,surface(x,y)+.004,.008,.008,.009);
      }
    }
    // Exposed eyes have a tiny upper lash, an ink pupil and one catchlight.
    if(type==="marina"||type==="vesper"||brown){
      const x=i*.135,y=.003;
      h.ball(ink,x,y,surface(x,y)+.009,.026,.04,.018,0,i*.33);
      h.ball(white,x-.006,y+.011,surface(x,y)+.027,.007);
      onFace(h,ink,[[i*.081,.013],[i*.127,.039],[i*.173,.032],[i*.202,.012]],.009);
      if(!brown)onFace(h,ink,[[i*.178,.025],[i*.195,.029],[i*.211,.046]],.007);
    }
    const browY=brown?.141:type==="marina"?.096:.16;
    h.sweep([[.05*i,browY-.012,surface(.05,browY)+.011,.013,hair[type]],
      [.104*i,browY+.024,surface(.104,browY)+.014,brown?.024:.016],
      [.172*i,browY+.029,surface(.172,browY)+.013,.017],
      [.222*i,browY+.002,surface(.222,browY)+.009,.004]],front,.58);
  }
  h.ball(complexion,0,-.067,.309,.047,.053,.047,-.33);
  h.curve(brown||!lighter?"#713031":"#a14933",[[-.019,-.089,.344],[.017,-.092,.35],[.039,-.076,.333]],.008,0,0,4);
  if(type==="vesper"||brown){
    const open=type==="vesper";
    const jaw=open?-.253:-.217;
    h.group(0,0,0,0,.24,open?.087:-.035,()=>{
      const y=-.086;
      const underside=open?jaw+.067:jaw+.065;
      inset(h,ink,[[-.148,y+.008],[-.08,y+.001],[.028,y+.009],[.134,y+.024],[.149,y+.005],
        [.118,underside+.022],[.066,underside-.006],[.013,underside-.014],[-.046,underside-.01],[-.104,underside+.017]],.337);
      inset(h,cream,[[-.123,y-.005],[.009,y], [.123,y+.009],[.105,y-.019],[.04,y-.029],[-.05,y-.031],[-.096,y-.019]],.34);
      glow(h,.46);
      if(open)inset(h,"#ff5e6d",[[-.066,-.178],[-.035,-.16],[.018,-.157],[.065,-.175],[.02,-.192],[-.035,-.188]],.342);
    });
  }else{
    onFace(h,ink,[[-.119,-.148],[-.078,-.165],[-.004,-.176],[.065,-.164],[.13,-.133]],.011,.012);
    onFace(h,"#b14837",[[.017,-.214],[.052,-.208],[.07,-.2]],.006,.006,3);
  }
}
function glasses(h,type,lenses){
  const star=type==="vesper",dark="#250e2d",frame=star?hot:cream;
  if(!star) h.curve(dark,[[-.085,.013,.342],[0,.037,.39],[.085,.013,.342]],.025,0,0,6);
  h.curve(frame,[[-.086,.014,.352],[0,.039,.408],[.086,.014,.352]],.015,0,0,6);
  for(const i of both){
    h.line(frame,[.3*i,.046,.247],[i*.353,.01,.012],.017,.024,star?0:.005);
    h.group(i*.177,.029,.329,i*.393,-.045,-i*(star?.107:.035),()=>{
      if(star){
        // The rim has a real opening. The two tinted inserts are a single
        // transparent draw, after the opaque face, pupils and pink temples.
        const starPath=r=>rays(5,r,r*.557).map(([x,y])=>new T.Vector2(x,y));
        const shape=new T.Shape(starPath(.218));
        shape.holes.push(new T.Path(starPath(.186).reverse()));
        const g=new T.ExtrudeGeometry(shape,{depth:.015,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.005,bevelThickness:.005});
        h.add(g,new T.Matrix4(),"#ff168c");glow(h,.72);
        const pane=new T.ShapeGeometry(new T.Shape(starPath(.199)));
        lenses.add(pane,h.frame.clone().multiply(new T.Matrix4().makeTranslation(0,0,.008)),hot);
        h.line("#ff96ce",[-.032,.158,.021],[-.005,.202,.021],.005,.001);
        glow(h,.9);
        g.dispose();pane.dispose();
      }else{
        for(let k=0;k<10;k++){
          const a=twopi*k/10;
          h.ball(cream,.133*sin(a),.133*cos(a),.021,.052,.07,.033,0,0,-a,.005);
        }
        h.round(dark,0,0,.046,.129,.129,.04,0,0,0,.005);
        spark(h,.046,.043,.089,.06);
      }
    });
  }
}

// Short bobs, longer locks and a clipped fringe all grow from the same
// hairline. Let the front clear the expression and flare the back out.
function bob(h,type){
  const teal=type==="marina",black=type==="briar";
  const shade=hair[type],base=teal?"#00bfc6":black?"#371a3b":"#460d55",
        streak=teal?"#25e5da":black?"#613353":"#761887";
  const length=teal?.273:black?.474:.282;
  loft(h,shade,[
    [-length,.411,.307,0,-.078,shade],[-length+.073,.439,.348,0,-.067,base],
    [-.075,.385,.385,0,-.037,shade],[.129,.388,.372,0,-.013,base],
    [.296,.356,.34,0,-.014,shade],[.418,.23,.255,0,-.018,base],
    [.462,.066,.071,0,-.039,base]
  ],.012,(v,a,k,s,c)=>{
    if(k<=3){
      v[1]+=(length+.168)*Math.max(0,Math.min(1,(c-.429)*3.66))*[1,.86,.6,.11][k];
      v[0]+=sin(5*a)*.016;
      v[2]-=.052*Math.max(0,c)*Number(k<3);
    }
  },24);
  // Varied cut ends distinguish the hair from a smooth helmet.
  for(let j=0;j<13;j++){
    const a=1.16+j*(twopi-2.32)/12,s=sin(a),c=cos(a);
    const sway=.05*cos(2.8*j)+.024;
    const end=-length+.046*cos(j*4.58);
    const lock=(r,y,w,p,b=0)=>[s*r+c*b,y,c*r-s*b-.031,w,p];
    h.sweep([lock(.305,.203,.038,shade),lock(.349,.106,.112,base),
      lock(.342+sway,-.054,.108,j%2?base:streak,-.049),lock(.391,end+.073,.112,base,-.065),
      lock(.444+sway,end,.063,shade,.007),lock(.488+sway,end+.075,.004,shade,.073)],
      [s,0,c],.813,0,0,7);
  }
  for(const i of both){
    const x=i*.29;
    h.sweep([[x*.77,.296,.194,.053,base],[x,.171,.211,.072,streak],
      [x*1.06,.045,.169,.056,base],[x*.969,-.064,.177,.055,base],
      [x*1.02,-.156,.184,.044,shade],[x*.98,-.203,.195,.003,base]],front,.77);
    if(!black)h.sweep([[i*.306,.226,.186,.008,streak],[i*.326,.123,.189,.02,streak],
      [i*.34,.061,.153,.003,base]],front,.61);
  }
  if(black)return;
  for(let j=-3;j<4;j++){
    const x=j*.079,y=teal?.149:.218,z=.358-x*x*1.61;
    const d=.013*cos(j*3.72);
    h.sweep([[x*.56,.39,.167,.063,shade],[x*.9-.024,.312,z-.014,.09,base],
      [x-.013,y+.074,z+.016,.073,teal?streak:base],
      [x+.022,y+d,z+.013,.047,base],[x+.023,y+d-.014,z-.001,.019,shade]],front,.777,0,0,7);
    if(j%3!==0) h.sweep([[x-.027,.31,z+.039,.005,base],
      [x-.012,y+.073,z+.073,.011,teal?"#affff1":streak],
      [x+.004,y+.047,z+.061,.002,streak]],front,.47,0,0,4);
  }
}
function bucket(h){
  // A soft, two-tone terrycloth hat with a low, rippled brim and leaf pin.
  h.group(0,.265,-.015,-.094,-.114,.093,()=>{
    const pink="#ff79ce",berry="#b950a5",lilac="#ad78ee";
    loft(h,pink,[
      [-.014,.344,.293,0,-.01,berry],[.036,.436,.423],
      [.114,.427,.408,-.011,0,pink],[.157,.409,.398,-.019,0,lilac],
      [.213,.399,.374,-.024,0,lilac],[.241,.38,.37,-.027,0,pink],
      [.315,.352,.35,-.037],[.349,.271,.274,-.033,0,"#ff9edb"],
      [.37,.059,.043,-.029,0,pink]
    ],.011,(v,a,k)=>{v[1]+=.012*sin(4*a+.254*k)+.008*cos(8*a)},26);
    loft(h,blue,[
      [-.074,.591,.545,0,0,"#8f5bd0"],[-.047,.606,.554],
      [.019,.536,.508,0,0,"#85c8ff"],[.042,.514,.485,0,0,pink],
      [.098,.416,.397,0,0,pink]
    ],.014,(v,a,k,s,c)=>{
      v[1]+=.044*Math.cos(3*a+.27)*(1-k*.135)+.053*c;
    },32);
    h.group(-.264,.106,.328,-.61,-.23,.082,()=>{
      const green="#8cee11";
      h.curve("#25402e",[[0,0,0],[.003,.109,.035],[.065,.225,.054]],.013);
      for(const [x,y,a,l] of [[-.034,.081,.46,.09],[.068,.133,-.789,.098],[.04,.213,-.52,.094]]){
        h.group(x,y,.048,0,0,a,()=>{
          h.sweep([[0,-l,0,.005,"#43910f"],[-.017,0,.018,.048,green],[.009,l,0,.001,"#caff24"]],front,.52,.005,0,6);
          h.line("#336d17",[0,-l,.016],[.004,l*.684,.028],.009,.001);
        });
      }
    });
  });
}
function redcap(h){
  // A broad mushroom-red hat. Wind the tip back to one side and wave the
  // brim in two opposing lobes to keep its silhouette in the overhead view.
  const red="#f6263f",rasp="#b80b43",shine="#ff5e60";
  h.group(0,.286,-.029,.076,-.159,-.029,()=>{
    const bend=(v,a,k,s,c)=>{
      const swirl=sin(2*a+.58)+.342*cos(3*a+.081);
      v[1]+=swirl*.079*(1-k*.18)+c*.061;
      v[2]-=.038*cos(2*a);
    };
    loft(h,red,[
      [-.131,.429,.422,0,0,"#590d42"],[-.058,.647,.581,0,0,"#911039"],
      [-.019,.692,.619,0,0,rasp],[.014,.698,.627,0,0,shine],
      [.066,.601,.536,0,0,red],[.085,.461,.408,0,0,red]
    ],.015,bend,36);
    loft(h,red,[
      [.035,.482,.44,0,0,rasp],[.143,.429,.397,.01,0,red],
      [.243,.354,.31,.015,-.023,shine],[.298,.285,.273,.012,-.044,rasp],
      [.335,.299,.264,.022,-.04,red],[.44,.256,.223,.002,-.046,red],
      [.531,.202,.174,-.069,-.044,shine],[.618,.126,.121,-.192,-.033,red],
      [.637,.089,.092,-.254,-.026,red]
    ],.011,(v,a,k,s,c)=>{v[1]+=.025*sin(2*a+.25)*(1-k*.125)+.039*c;},22);
    h.sweep([[-.101,.493,-.024,.139,rasp],[-.222,.57,-.025,.129,red],
      [-.324,.581,-.026,.089,shine],[-.411,.509,-.007,.066,red],
      [-.447,.411,.046,.051,rasp],[-.428,.343,.075,.027,red],
      [-.393,.36,.091,.005,shine]],front,1,.009,0,10);
    h.add(new T.TorusGeometry(.428,.02,5,29),new T.Matrix4().makeRotationX(PI/2+.135).setPosition(.004,.146,0),"#ffd27a",.006);
    for(const [x,y,z,r,c] of [[-.358,.097,.31,.052,cream],[-.291,.141,.351,.083,"#ffe535"],[-.19,.141,.411,.05,cream]]){
      h.group(x,y,z,-.36,-.17,x+.148,()=>{
        h.line(cream,[0,0,0],[0,r*1.317,0],r*.371,r*.287,.006);
        h.ball(c,0,r*1.302,0,r,.619*r,.947*r,0,0,0,.005);
        h.ball(white,-.23*r,r*1.64,.61*r,.172*r);
      });
    }
  });
}

// Khepri. Broad open frames, a short line of beard and
// separate earcups. Offset the high curls so the silhouette isn't radial.
function dandy(h){
  const espresso="#2c1124",crown="#402034",sheen="#633247";
  loft(h,espresso,[
    [-.162,.255,.27,0,-.096],[-.017,.34,.333,0,-.055,crown],
    [.161,.369,.328,0,-.061],[.243,.38,.34,0,-.022,crown],
    [.334,.391,.353,0,-.015],[.444,.312,.29,.011,-.011,crown],
    [.481,.15,.173,.016,-.017]
  ],.012,(v,a,k,s,c)=>{
    if(k<3) v[1]+=Math.min(1,Math.max(0,(c-.52)*3.1))*[.411,.28,.124][k];
    v[1]+=.008*sin(6*a);
  },20);
  // Crescent locks sweep up off the forehead and curl over the band.
  // Clusters of curls bend back on themselves. Smaller locks turn down
  // over his forehead so the high crown never obscures the glasses.
  for(let j=0;j<13;j++){
    const a=twopi*j/13,s=sin(a),c=cos(a),lift=.046*sin(5*a+.9)+.034*s;
    const curl=(r,y,w,b,t)=>[s*r+c*b-.019,y+lift,c*r-s*b,w,t];
    h.sweep([curl(.23,.295,.104,.081,espresso),curl(.312,.357,.111,.003,crown),
      curl(.343,.441,.089,-.035,j%2?sheen:crown),curl(.361,.491,.058,.018,crown),
      curl(.371,.478,.045,.084,crown),curl(.394,.442,.03,.114,espresso),
      curl(.408,.399,.011,.091,espresso)], [s,.16,c],.971,0,0,8);
  }
  for(let j=-2;j<=2;j++){
    const lift=.061*sin(j*1.96+.5),x=.126*j;
    h.sweep([[x-.071,.348,.033,.099,espresso],[x-.085,.462,.054,.106,crown],
      [x-.016,.518+lift,.085,.089,sheen],[x+.047,.506+lift,.114,.066,crown],
      [x+.062,.444+lift,.156,.056,espresso],[x+.024,.404+lift,.188,.03,crown],
      [x-.023,.433+lift,.191,.006,espresso]],front,1.16,0,0,8);
  }
  for(const [x,y,z,s] of [[-.186,.245,.264,-1],[.13,.223,.327,1],[-.039,.286,.349,1],[.267,.189,.264,1]]){
    h.sweep([[x-.115*s,y+.163,z-.082,.092,espresso],[x-.011*s,y+.123,z-.015,.083,sheen],
      [x+.036*s,y+.063,z+.017,.055,crown],[x+.021*s,y+.019,z+.023,.036,espresso],
      [x-.024*s,y+.012,z+.024,.019,crown],[x-.041*s,y+.043,z+.021,.001,espresso]],front,.99,0,0,8);
  }
  // Whiskers wrap around the jaw. Keep the teeth and chin inset visible.
  loft(h,espresso,[
    [-.382,.045,.111,0,.106],[-.339,.164,.209,0,.063,crown],
    [-.264,.244,.257,0,.043],[-.188,.298,.292,0,.02],
    [-.038,.336,.316,0,.016]
  ],.006,(v,a,k,s,c)=>{
    // The beard tapers to the outline of the chin. Narrow stubble points
    // follow the jaw and open around the smile.
    const amount=Math.max(0,c),chin=amount**2;
    if(k===2){v[1]-=.03*chin;v[2]-=.017*amount;}
    if(k===3){v[1]-=.099*chin;v[2]-=.024*amount;}
    if(k===4){
      v[1]-=.231*chin-.017*cos(a*17);
      v[2]-=.037*amount;
      v[0]*=1-.067*chin;
    }
  },36);
  for(const i of both){
    h.sweep([[0,-.109,.34,.01,espresso],[.067*i,-.106,.326,.019,espresso],[.133*i,-.108,.3,.021,espresso],
      [.165*i,-.141,.263,.012,crown],[.165*i,-.173,.255,.004,crown]],front,.779);
  }
  h.ball(espresso,0,-.244,.298,.041,.014,.013);
  const frame="#241429",silver="#824855";
  h.curve(frame,[[-.058,.02,.362],[0,.044,.393],[.058,.02,.362]],.014);
  for(const i of both){
    h.group(i*.159,.021,.329,i*.354,0,-i*.036,()=>{
      const corners=[[-.129,.049],[-.099,.089],[.076,.09],[.137,.061],[.126,-.038],
        [.091,-.079],[-.083,-.082],[-.116,-.061],[-.129,.049]];
      h.curve(frame,corners.map(([x,y])=>[x*i,y,.014]),.014,0,0,24);
      h.line(silver,[i*.019,.094,.03],[i*.096,.089,.03],.004,.004);
    });
    h.line(frame,[i*.281,.056,.29],[i*.336,.046,.006],.015,.017);
    // Padded headphones with a bright annular insert and beveled hub.
    h.group(i*.36,-.023,-.011,i*1.38,.014,.034,()=>{
      h.round(espresso,0,0,0,.181,.218,.09,0,0,0,.011);
      h.round("#583052",0,.005,.048,.159,.195,.074);
      h.line(frame,[0,0,.064],[0,0,.131],.15,.142,.005);
      h.add(new T.TorusGeometry(.109,.025,6,20),new T.Matrix4().makeTranslation(0,0,.13),"#ff7611",.004);
      glow(h,.51);
      h.round("#4f2543",0,0,.133,.088,.09,.022);
    });
  }
  h.curve(espresso,[[-.37,.026,-.024],[-.346,.228,-.036],[-.267,.422,-.055],
    [0,.513,-.099],[.267,.422,-.055],[.346,.228,-.036],[.37,.026,-.024]],.049,.008,0,17);
  h.curve(sheen,[[-.379,.099,-.018],[-.37,.285,-.046],[-.25,.479,-.076],
    [0,.558,-.099],[.25,.479,-.076],[.37,.285,-.046],[.379,.099,-.018]],.017,0,0,17);
}
export function portrait(type,h,lenses){
  face(h,type);
  if(type==="khepri") dandy(h);
  else bob(h,type);
  if(type==="briar") bucket(h);
  if(type==="marina") redcap(h);
  if(type==="briar"||type==="vesper") glasses(h,type,lenses);
}
