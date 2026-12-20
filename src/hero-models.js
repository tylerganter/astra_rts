// The two milestone channels are local to the hero. Blossoms, blades,
// pearls and crowns grow at levels 3 and 5 without another draw call.
import {
  PI,TAU,sides,ink,dark,violet,hot,jade,milk,pearl,sun,gold,mango,
  W1 as third,W2 as fifth,ringEye,frond,cap,blade,star
} from "./creature-kit.js";

const iris="#312054",purple="#7f49c5",dusk="#50328e",orchid="#bf7fee",plum="#281636",
      rose="#ff3e82",pink="#ff94c0",candy="#ff68ad",petal="#ffb7b4",
      mint="#75ffca",kelp="#168783",meadow="#57c65c",lime="#d7ff41",
      lapis="#2a4bae",amber="#ffb221",sand="#ffdb81";

function setting(f,x,y,z,r,hue,tier=0) {
  f.ball(gold,x,y,z,r,r*1.092,r*.483,0,0,0,.021,tier);
  f.ball(hue,x,y,z+.389*r,.748*r,.821*r,.42*r,0,0,0,0,tier);
  f.ball(pearl,x-.182*r,y+.302*r,z+.772*r,.189*r,.176*r,.142*r,0,0,0,0,tier);
}
function grin(h,x,y,z,r) {
  h.ball(ink,x,y,z,r,r*.913,r*.593,0,0,.136);
  h.ball(candy,x+.132*r,y-.297*r,z+.42*r,r*.61,r*.482,r*.207,0,0,-.17);
  h.line(milk,[x-.588*r,y+.41*r,z+.414*r],[x-.464*r,y-.064*r,z+.628*r],r*.203,.005);
}
function legs(f,coat,foot,trim) {
  f.sweep([[0,.073,-.027,.194,coat],[0,-.157,-.066,.173,coat],
    [0,-.32,-.018,.138,foot],[0,-.491,.059,.156,foot]],[0,0,1],.98,.029);
  f.ball(foot,0,-.438,.111,.206,.148,.257,.038,0,0,.027);
  f.line(trim,[0,-.298,0],[0,-.381,.049],.168,.183,.012);
  f.jewel(sun,0,-.331,.179,.071,.099,.056);
}

function flower(f,x,y,z,r,tier=0) {
  for(let j=0;j<5;j++) {
    const a=TAU*j/5;
    f.ball(j%2?rose:candy,x+Math.sin(a)*r*.592,y+Math.cos(a)*r*.592,z,r*.413,r*.521,r*.342,
      0,0,-a,.009,tier);
  }
  f.ball(sun,x,y,z+r*.301,.308*r,.298*r,.224*r,0,0,0,0,tier);
}
function sprig(f,x,y,z,r,i,tier=0) {
  frond(f,[x,y,z],[x+.481*r*i,y+.213*r,z],[x+.91*r*i,y+.696*r,z-.043],
    .303*r,meadow,lime,[0,0,1],.013,tier);
}

function antler(h,i) {
  // Wide lower tine, upturned higher tine and a spray of new growth.
  h.sweep([[.277*i,.341,-.182,.112,amber],[.411*i,.581,-.131,.114,gold],
    [.729*i,.672,-.114,.093,sun],[.934*i,.776,-.12,.071,gold],
    [1.048*i,.959,-.119,.058,amber],[1.081*i,1.122,-.098,.035,gold],
    [1.088*i,1.267,-.049,.006,sun]],[0,0,1],.971,.02);
  h.sweep([[.571*i,.637,-.102,.069,amber],[.737*i,.808,-.127,.079,gold],
    [.752*i,1.021,-.119,.062,sun],[.662*i,1.192,-.042,.042,gold],
    [.511*i,1.266,.057,.008,amber]],[0,0,1],.884,.018);
  h.sweep([[.624*i,.633,-.119,.062,gold],[.889*i,.593,-.189,.076,amber],
    [1.138*i,.629,-.217,.059,sun],[1.304*i,.819,-.217,.041,gold],
    [1.371*i,.999,-.169,.009,amber]],[0,0,1],.867,.017);
  flower(h,.67*i,.715,-.02,.145);
  sprig(h,.947*i,.611,-.223,.391,i);
  sprig(h,1.021*i,.927,-.108,.299,i);
  flower(h,.844*i,1.08,-.138,.167,third);
  flower(h,1.193*i,.694,-.152,.148,third);
  sprig(h,1.183*i,.724,-.19,.309,i,third);
  h.sweep([[.334*i,.579,-.145,.083,gold],[.37*i,.942,-.167,.073,amber],
    [.146*i,1.102,-.15,.061,sun],[0,1.28,-.101,.028,gold]],[0,0,1],.914,.016,fifth);
  sprig(h,.126*i,1.178,-.176,.474,i,fifth);
  star(h,1.289*i,1.271,-.183,.153,sun,.02,fifth);
}
function sleeve(f,coat,trim,skin) {
  f.sweep([[0,0,-.071,.173,coat],[0,-.061,.307,.215,coat],
    [0,-.051,.531,.179,trim],[0,-.041,.622,.172,trim],
    [0,-.012,.691,.137,skin],[0,.011,.984,.129,skin]],[0,1,0],.946,.021);
}

function briar({head:h,body:b,leg,weapon:s,arm},pal,w) {
  legs(leg,mint,kelp,gold);
  sleeve(arm,meadow,gold,mint);
  b.round(kelp,0,.881,-.061,.625,.551,.646,0,0,0,.036);
  b.ball(pal.base,0,.994,.243,.528,.416,.395);
  h.round(kelp,0,.037,-.061,.679,.588,.556,0,0,0,.043);
  h.round(mint,0,.021,.079,.67,.551,.513);
  h.ball(milk,0,-.232,.42,.468,.364,.362);
  grin(h,0,-.269,.704,.187);
  h.ball(milk,0,-.106,.583,.373,.153,.297);
  h.ball(plum,0,-.073,.817,.123,.079,.099,0,0,0,.011);
  h.ball(pink,-.029,-.041,.899,.041,.022,.017);
  for(const i of sides) {
    antler(h,i);
    h.sweep([[.406*i,.079,-.047,.127,kelp],[.639*i,.132,-.011,.216,mint],
      [.839*i,.218,.011,.168,mint],[1.061*i,.316,-.023,.021,kelp]],[0,0,1],.63,.022);
    h.sweep([[.572*i,.131,.124,.065,milk],[.727*i,.169,.128,.108,candy],
      [.947*i,.286,.04,.009,pink]],[0,0,1],.523,.015,0,4);
    for(let j=0;j<3;j++) {
      frond(h,[.338*i,-.063,.118],[.601*i,-.057-.112*j,.029],
        [(.873-.094*j)*i,.041-.211*j,-.221],.153,kelp,mint,[0,0,1]);
      h.line(rose,[(.458+.048*j)*i,-.119+.015*j,.412-.045*j],
        [(.419+.046*j)*i,-.195+.014*j,.437-.043*j],.017);
    }
    ringEye(h,.311*i,.119,.393,.261,i*.414,.102);
    h.sweep([[.084*i,.337,.477,.018,kelp],[.246*i,.396,.405,.036,kelp],
      [.487*i,.334,.296,.033,kelp],[.692*i,.344,.134,.01,mint]],[0,0,1],.75,.01,0,5);
    frond(h,[.156*i,-.311,.362],[.188*i,-.483,.276],[.225*i,-.567,.036],.138,milk,pearl,[0,0,1]);
  }
  flower(h,0,1.291,-.076,.214,fifth);
  for(let j=0;j<11;j++) {
    const a=TAU*j/11,x=Math.sin(a),z=Math.cos(a),q=Math.abs(x);
    frond(b,[x*.341,1.111,z*.341],[x*.655,.911,z*.695],
      [x*.834,.327+.26*q,z*.838],.257,j%3?kelp:meadow,j%3?meadow:lime,[x,.572,z],.024);
    frond(b,[x*.281,1.181,z*.281],[x*.687,1.163,z*.645],
      [x*.951,.859,z*.921],.241,rose,j%2?pink:petal,[x,.613,z],.021);
    if(j%2) frond(b,[x*.311,1.127,z*.311],[x*.776,1.287,z*.767],
      [x*1.076,1.416,z*1.018],.179,mango,sun,[x,.45,z],.02,third);
  }
  setting(b,0,1.042,.751,.196,pal.base);
  b.ball(mint,-w*.554,.837,.475,.204,.23,.192,0,0,0,.023);
  // A winding flowering branch doubles back on itself at the tip.
  s.sweep([[0,-1.09,.037,.056,"#853350"],[-.054,-.732,.038,.081,"#ad4944"],
    [.051,-.368,.039,.087,"#cb6750"],[0,0,0,.102,"#c65753"],[-.046,.413,.044,.084,"#ad4944"],
    [.071,.792,0,.078,"#ca6c4f"],[.167,1.037,-.007,.061,"#c65a51"],
    [.072,1.269,.018,.055,"#ce7253"],[-.149,1.44,0,.035,"#a94a44"]],[0,0,1],.898,.022);
  s.ball(mint,0,.038,.036,.182,.199,.151,0,0,0,.023);
  for(const i of sides) {
    s.sweep([[0,1.262,0,.055,"#b75344"],[i*.219,1.417,-.051,.042],
      [.337*i,1.605,-.097,.016]],[0,0,1],.98,.013);
    sprig(s,.039*i,.857,-.016,.309,i);
    sprig(s,.216*i,1.403,-.072,.266,i);
    flower(s,.337*i,1.605,-.093,.103,third);
  }
  flower(s,-.11,1.471,0,.218);
  flower(s,.145,.839,.031,.196);
  star(s,0,1.809,-.051,.319,sun,.1,fifth);
}

// Slit eyes are sculpted so that both the gold iris and the black upper
// lid survive a turn to profile. The night cat shares them with the jackal.
function royalEye(h,i,x,y,z,angle) {
  h.group(x*i,y,z,i*angle,-.091,.244*i,()=>{
    const almond=[[-.267,0,.009],[-.151,.004,.107],[.019,.011,.141],[.169,.024,.106],[.291,.071,.019]];
    h.sweep(almond.map(([X,Y,r])=>[i*X,Y,0,r,plum]),[0,0,1],.958,.015);
    h.sweep(almond.map(([X,Y,r])=>[.91*i*X,Y-.009,.041,r*.868,sun]),[0,0,1],1.089);
    h.ball(rose,-.028*i,.031,.148,.118,.102,.026);
    h.ball(amber,-.024*i,.043,.162,.085,.077,.025);
    h.ball(dusk,-.044*i,.067,.173,.046,.057,.024);
    h.ball(pearl,-.062*i,.074,.191,.021);
    h.sweep([[-.238*i,.027,.062,.014,plum],[-.108*i,.116,.121,.039],
      [.039*i,.156,.132,.049],[.172*i,.164,.109,.044],[.356*i,.156,.02,.011]],
      [0,0,1],.931,.011,0,5);
    for(let j=0;j<3;j++) h.line(candy,[(.149-.071*j)*i,-.133,.04+j*.019],
      [(.09-.072*j)*i,-.201,.045+j*.019],.017);
  });
}

// The cat has two little matched blades. The jackal carries a longer
// khopesh with a striking edge on the outside of the crescent.
function sickle(f,prince) {
  const scale=prince?1.219:.927;
  f.line(prince?amber:purple,[0,-.339,0],[0,.411,0],.063,.082,.021);
  f.ball(prince?iris:dusk,0,.019,0,.17,.191,.163,0,0,0,.021);
  f.ball(gold,0,-.331,0,.087,.091,.096,0,0,0,.018);
  f.line(gold,[0,.286,-.239],[0,.286,.231],.082,.08,.015);
  const hook=[[-.083,.306],[.008,.528],[.173,.649],[.294,.864],[.298,1.148],
    [.191,1.371],[-.031,1.546],[-.391,1.652],[-.081,1.692],[.219,1.598],
    [.427,1.439],[.582,1.161],[.604,.837],[.566,.661],[.488,.772],
    [.374,.704],[.191,.539],[.131,.302]];
  blade(f,hook.map(([z,y])=>[scale*z,scale*y]),.136,amber,.025,0);
  const edge=hook.slice(6,14).concat([[.552,.914],[.443,1.173],[.281,1.401],[.027,1.523]]);
  blade(f,edge.map(([z,y])=>[z*scale,y*scale]),.153,milk,0,0);
  for(const i of sides) {
    f.group(.073*i,.313,0,i*PI*.5,0,0,()=>setting(f,0,0,0,.114,jade));
    f.jewel(prince?jade:candy,.081*i,.969*scale,.449*scale,.049,.308,.098,-.058,0,0,.01,third);
    f.group(i*.102,1.257*scale,.372*scale,i*PI*.5,0,0,()=>star(f,0,0,0,.112,pearl,.112,third));
  }
  const flourish=[[-.042,.314],[-.11,.69],[-.26,.843],[.012,.791],[.113,.506],[.072,.372]];
  blade(f,flourish,.113,prince?jade:orchid,.023,fifth);
}

function vesper({head:h,body:b,leg,weapon:s,tail,arm},pal) {
  legs(leg,purple,iris,amber);
  sleeve(arm,dusk,amber,purple);
  h.round(plum,0,.046,-.078,.722,.658,.621,0,0,0,.044);
  h.round(dusk,0,-.06,.103,.647,.557,.523);
  h.ball(violet,0,-.198,.389,.419,.31,.274);
  h.ball(iris,0,-.194,.443,.36,.299,.263);
  grin(h,0,-.213,.636,.166);
  for(const i of sides) {
    h.sweep([[.339*i,.287,-.102,.257,plum],[.463*i,.538,-.125,.281,dusk],
      [.548*i,.834,-.189,.173,iris],[.58*i,1.131,-.169,.017,plum]],
      [0,0,1],.829,.026);
    h.sweep([[.421*i,.423,.073,.151,orchid],[.482*i,.623,.071,.126,candy],
      [.556*i,.984,-.087,.013,rose]],[0,0,1],.613,.014);
    for(let k=0;k<3;k++) {
      frond(h,[.369*i,-.046,.124],[.656*i,.026-.128*k,.012],
        [(.992-.093*k)*i,.148-.269*k,-.169],.161,k===2?dusk:iris,k===1?purple:dusk,[0,.29,1],.021);
    }
    royalEye(h,i,.312,.086,.493,.414);
    h.ball(dusk,.119*i,-.129,.627,.145,.107,.093,0,0,0,.009);
    h.ball(gold,.341*i,.418,.398,.074,.067,.061,0,0,0,.011);
    h.sweep([[0,.421,.382,.061,amber],[.256*i,.436,.348,.047,gold],[.467*i,.416,.241,.037],
      [.716*i,.477,.053,.011,sun]],[0,0,1],.718,.016);
    h.sweep([[0,.433,.513,.093,gold],[.146*i,.497,.461,.088,sun],
      [.19*i,.641,.405,.053],[.148*i,.72,.347,.009,amber]],[0,0,1],.866,.016);
    // A rising pair of black-and-gold wings on the level-five diadem.
    for(let j=0;j<3;j++) {
      const d=j*.097;
      frond(h,[.116*i,.548,.311],[(.334+d)*i,.691-d,.23],
        [(.531+.119*j)*i,1.006-.146*j,.038],.079,j===1?orchid:gold,sun,[0,0,1],.014,fifth);
    }
  }
  h.jewel(pink,0,-.05,.723,.091,.071,.062,0,0,0,.013);
  star(h,0,.863,.318,.187,milk,0,fifth);
  star(h,0,.863,.364,.121,candy,0,fifth);
  cap(b,[[0,.22,-.172,.049,iris],[0,.257,-.162,.658,iris],[0,.305,-.143,.708,orchid],
    [0,.411,-.122,.629,dusk],[0,1.218,0,.427,plum],[0,1.425,0,.015,dusk]],.889,.032);
  for(const i of sides) {
    // Open lapels, puffed cravat, then the vast star mantle.
    b.sweep([[.095*i,1.141,.434,.087,dusk],[.304*i,1.294,.227,.205,purple],
      [.593*i,1.412,-.037,.211,dusk],[.883*i,1.46,-.143,.142,orchid],
      [1.086*i,1.504,-.287,.013,gold]],[0,1,1],1.031,.027);
    frond(b,[.126*i,1.162,.412],[.549*i,1.519,.096],[1.079*i,1.523,-.28],.039,
      amber,sun,[0,0,1],.012);
    star(b,.667*i,1.423,.135,.114,sun);
    b.sweep([[.039*i,1.164,.427,.083,candy],[.206*i,.969,.429,.166,rose],
      [.211*i,.812,.508,.147,candy],[.117*i,.746,.516,.038,pink]],[0,0,1],.716,.013);
    b.sweep([[.367*i,1.252,-.098,.089,iris],[.581*i,.988,-.322,.219,dusk],
      [.862*i,.642,-.611,.343,purple],[1.016*i,.513,-.91,.354,orchid],
      [1.238*i,.478,-1.203,.114,gold]],[i,.5,0],.423,.026,third);
    for(let j=0;j<3;j++) {
      const a=.228*j;
      b.group((.638+.197*j)*i,1.001-.148*j,-.318-a,.951*i,-.412,0,
        ()=>star(b,0,0,0,j===1?.127:.085,milk,.134,third));
    }
  }
  tail.sweep([[0,.009,.046,.156,iris],[0,-.106,-.31,.145,dusk],[0,.053,-.627,.132,purple],
    [.027,.312,-.769,.118,iris],[.061,.594,-.701,.103,dusk],[.097,.723,-.589,.098,orchid],
    [.125,.764,-.479,.054,pink]],[1,0,0],.993,.021);
  for(let j=-2;j<=2;j++) {
    const x=j*.17;
    star(b,x,.612-.053*Math.abs(j),-.646+x*x,j?.069:.161,j?milk:pal.base);
    star(b,x,.537+.021*Math.abs(j),.444-x*x,j?.069:.123,sun,0,third);
  }
  setting(b,0,1.161,.571,.153,pal.base);
  sickle(s,false);
}

function sunDisk(h) {
  h.ball(amber,0,.739,.051,.276,.276,.119,0,0,0,.023);
  h.round(gold,0,.757,.101,.237,.241,.093);
  h.ball(sun,-.075,.844,.171,.087,.064,.038);
  for(let j=0;j<10;j++) {
    const a=j*TAU/10;
    h.group(0,.739,.03,0,0,a,()=>{
      h.sweep([[0,.198,0,.052,amber],[.014,.261,0,.063,gold],
        [.03,.361,0,.041,sun],[.011,.426,0,.012,gold]],[0,0,1],.618,.011,0,4);
    });
  }
}
function stripedHood(h,i) {
  // Broad bands over each temple. The inner flaps curl forwards and
  // narrow before the shoulder so the head and breastplate can turn.
  for(const [width,run] of [[.371,.085],[.175,.389]]) {
    const narrow=width<.2;
    const base=narrow?.486:.619;
    const rings=[];
    for(let j=0;j<=8;j++) {
      const u=j/8,x=i*(base+.147*u+.038*Math.sin(u*PI)),y=.452-1.138*u,
        z=run-.292*u+.049*Math.sin(u*PI);
      const radius=width*(.457+.585*Math.sqrt(u));
      const color=j===0||j===8?gold:j%2?purple:narrow?jade:lapis;
      rings.push([x,y,z,radius,color]);
      if(j>0 && j<8) rings.push([x+.004*i,y-.114,z-.029,radius,color]);
    }
    h.sweep(rings,[i,.074,.43],.417,.019,0,6);
  }
  h.sweep([[.074*i,.469,.297,.056,gold],[.343*i,.471,.263,.044,sun],
    [.492*i,.343,.389,.041,gold],[.534*i,-.097,.457,.041,gold],
    [.631*i,-.639,.259,.056,sun]],[0,0,1],.729,.012,0,5);
}

function khepri({head:h,body:b,leg,weapon:s,arm},pal,w) {
  legs(leg,lapis,iris,gold);
  sleeve(arm,iris,amber,lapis);
  cap(b,[[0,.303,-.121,.101,plum],[0,.277,-.163,.694,plum],
    [0,.362,-.107,.723,amber],[0,.416,-.107,.689,sand],[0,.442,-.107,.66,violet],
    [0,.911,-.056,.429,purple],[0,1.194,0,.521,lapis],[0,1.397,.04,.226,iris]],.864,.031);
  b.round(iris,0,1.322,.044,.398,.442,.381,0,0,0,.026);
  cap(b,[[0,.847,-.001,.576,lapis],[0,.906,-.017,.719,gold],[0,.971,0,.749,milk],
    [0,1.012,0,.762,amber],[0,1.186,0,.591,jade],[0,1.219,.028,.586,lapis],
    [0,1.303,0,.475,gold],[0,1.325,.029,.389,iris]],.98,.017);
  for(let j=0;j<14;j++) {
    const a=j*TAU/14;
    b.jewel(j%2?amber:lapis,.658*Math.sin(a),1.087,.649*Math.cos(a),.105,.172,.037,
      -.726,a,0,.011);
  }
  b.ball(iris,-w*.604,.903,.319,.202,.256,.267,0,0,0,.021);
  b.line(amber,[-w*.597,.948,.397],[-w*.61,.877,.537],.208,.206,.018);
  setting(b,0,1.063,.691,.197,rose);
  h.round(plum,0,.033,-.138,.668,.551,.638,0,0,0,.033);
  h.round(iris,0,.029,.087,.592,.516,.518);
  h.sweep([[0,-.123,.273,.424,plum],[0,-.134,.478,.342,iris],
    [0,-.129,.839,.204,dusk],[0,-.111,1.036,.128,iris]],[0,1,0],.733,.027,0,7);
  h.ball(dark,0,-.071,.994,.152,.127,.118,0,0,0,.017);
  h.ball(orchid,-.051,-.018,1.074,.049,.027,.023);
  for(const i of sides) {
    h.sweep([[.349*i,.238,-.182,.202,lapis],[.473*i,.482,-.173,.227,plum],
      [.539*i,.704,-.217,.151,iris],[.597*i,1.072,-.266,.066,plum],
      [.636*i,1.25,-.306,.008,gold]],[0,0,1],.881,.026);
    h.sweep([[.422*i,.456,-.016,.157,gold],[.477*i,.629,-.056,.143,gold],
      [.619*i,1.174,-.264,.018,sun]],[0,0,1],.527,.016);
    h.sweep([[.474*i,.434,.057,.087,rose],[.516*i,.657,.026,.081,candy],
      [.621*i,1.119,-.196,.012,pink]],[0,0,1],.609,.011);
    royalEye(h,i,.304,.104,.42,.503);
    h.curve(plum,[[.309*i,-.219,.492],[.249*i,-.163,.693],[.162*i,-.184,.911]],.024,0,0,5);
    stripedHood(h,i);
    h.sweep([[.068*i,.261,.526,.023,sun],[.281*i,.379,.459,.032,gold],
      [.499*i,.379,.352,.042,amber],[.538*i,.354,.325,.016,sun]],[0,0,1],.714,.009,0,5);
    // Ceremonial white linen opens into lapis, turquoise and gold wings.
    for(let j=0;j<3;j++) {
      const k=.159*j;
      frond(b,[(.316+k)*i,1.126,.011-.085*j],[(.478+k)*i,.812,.006-k],
        [(.533+k)*i,.338,-.266-k],.163,milk,j===2?sand:pearl,[i,.223,.78],.019);
      frond(b,[.369*i,1.151,.084],[.847*i,1.309-k,.109],
        [(1.366-.048*j)*i,1.477-1.433*k,.05],.147,amber,j===1?jade:gold,[.238*i,.314,1],.02,third);
      frond(h,[.316*i,.741,-.427],[.729*i,.748+k,-.388],
        [(1.287-.163*j)*i,.731+1.486*k,-.426],.136,j===2?gold:lapis,j===1?jade:gold,
        [0,0,1],.019,fifth);
    }
    setting(b,.667*i,1.138,.27,.103,pal.base);
  }
  sunDisk(h);
  star(h,0,1.301,.038,.173,milk,0,fifth);
  sickle(s,true);
}

function seaPearl(f,x,y,z,r,tier=0) {
  f.round(orchid,x,y,z,r,r,r,0,0,0,.02,tier);
  f.ball(petal,x,y+.12*r,z+.07*r,.959*r,.932*r,.904*r,0,0,0,0,tier);
  f.ball(pearl,x-.033*r,y+.293*r,z+.169*r,.787*r,.756*r,.777*r,0,0,0,0,tier);
  f.ball("#ffffff",x-.271*r,y+.571*r,z+.781*r,.258*r,.23*r,.165*r,0,0,0,0,tier);
}
function sucker(f,x,y,z,r) {
  f.ball(milk,x,y,z,r,r,.481*r);
  f.ball(jade,x,y,z+.319*r,.607*r,.58*r,.324*r);
}
function coral(f,a,b,r,tier=0) {
  const mid=a.map((x,j)=>x*.417+b[j]*.583-.055*(j===1));
  f.sweep([[...a,r,amber],[...mid,.928*r,gold],[...b,.604*r,sun]],
    [0,0,1],.981,.012,tier,5);
  f.ball(sun,...b,r*.884,r*.914,r*.877,0,0,0,.014,tier);
}

function marina({head:h,body:b,tentacle:t,weapon:s,arm},pal,w) {
  h.round(rose,0,.092,-.306,.834,.668,.858,-.164,0,0,.043);
  h.round(candy,0,.122,-.171,.843,.637,.824,-.129);
  h.round(hot,0,.014,.077,.711,.567,.613);
  h.ball(pink,0,-.209,.217,.61,.319,.462);
  grin(h,0,-.166,.619,.158);
  h.sweep([[-.799,.326,.037,.041,gold],[-.563,.502,.317,.058,amber],
    [-.287,.566,.418,.061,sun],[0,.483,.561,.074,gold],[.287,.566,.418,.061,sun],
    [.563,.502,.317,.058,amber],[.799,.326,.037,.041,gold]],[0,0,1],.883,.018);
  for(const i of sides) {
    for(const [x,y,z,r] of [[.741,.246,-.415,.172],[.779,.089,-.548,.141],
      [.672,.315,-.637,.105],[.696,-.086,-.557,.102],[.709,-.093,-.307,.117]]) {
      h.ball(orchid,x*i,y,z,.071,r,r,-.091,0,.067*i,.008);
      h.ball(pink,(x+.042)*i,y+.026,z,.048,.783*r,.737*r,-.059);
    }
    ringEye(h,.358*i,.101,.472,.27,i*.441,.204);
    for(let j=0;j<3;j++) {
      const d=j*.058;
      h.sweep([[(.469+d)*i,.289-.77*d,.478-.052*j,.039,plum],
        [(.593+d)*i,.318-.111*j,.372-.045*j,.038],[.746*i,.406-.137*j,.201,.013]],
        [0,0,1],1,.009,0,4);
      h.line(rose,[(.361+d)*i,-.133,.596-.044*j],[(.326+d)*i,-.213,.588-.045*j],.017);
    }
    // Gilded coral branches behind the central pink pearl.
    const arm=[.469*i,.736,.112];
    coral(h,[.341*i,.533,.395],arm,.067);
    coral(h,arm,[.533*i,1.072,.033],.057);
    coral(h,arm,[.792*i,.889,.01],.067);
    coral(h,[.493*i,.942,.056],[.381*i,1.035,.018],.047);
    coral(h,[.657*i,.78,.024],[.684*i,.963,-.031],.047);
    coral(h,[.514*i,.421,.113],[.863*i,.534,-.116],.061,third);
    coral(h,[.799*i,.481,-.083],[.944*i,.713,-.12],.053,third);
    coral(h,[.444*i,.862,.015],[.193*i,1.293,-.032],.051,fifth);
    coral(h,[.293*i,1.055,-.026],[.452*i,1.289,-.074],.049,fifth);
    h.ball(milk,.691*i,.715,.04,.081,.081,.079,0,0,0,.011,third);
  }
  seaPearl(h,0,.773,.371,.267);
  setting(h,0,.543,.611,.083,pal.base);
  for(let j=-2;j<=2;j++) {
    const a=j*.611;
    h.ball(milk,.319*Math.sin(a),.763+.311*Math.cos(a),.383,.056,.056,.058,0,0,0,.009,fifth);
  }
  star(h,0,1.278,.137,.246,milk,.027,fifth);
  star(h,0,1.272,.179,.153,jade,.027,fifth);

  // Three scalloped flounces over a radial swimming rig.
  b.round(purple,0,.788,-.037,.692,.557,.638,0,0,0,.032);
  b.round(pal.base,0,1.037,.058,.591,.432,.581);
  for(let j=0;j<11;j++) {
    const a=j*TAU/11,x=Math.sin(a),z=Math.cos(a);
    frond(b,[x*.414,.941,z*.414],[x*.676,.779,z*.691],
      [x*.811,.578,z*.79],.26,purple,j%2?pink:orchid,[x,.374,z],.017);
    frond(b,[x*.392,1.139,z*.392],[x*.663,1.067,z*.674],
      [x*.786,.891,z*.779],.203,orchid,j%2?milk:petal,[x,.382,z],.015);
    b.ball(j===0?gold:milk,x*.594,1.131+.127*Math.abs(x),z*.652,.083,.083,.079,0,0,0,.011);
    if(j>1 && j<10) frond(b,[x*.468,1.089,z*.468],[x*.907,1.227,z*.908],
      [x*1.339,1.479,z*1.327],.248,hot,pearl,[x,.6,z],.024,third);
  }
  // One tentacle loops over her wand. The other curls in the opposite hand.
  b.sweep([[-.403*w,1.049,.319,.193,rose],[-.773*w,.963,.432,.199,hot],
    [-.977*w,1.074,.486,.174,candy],[-1.056*w,1.351,.44,.135,pink],
    [-.964*w,1.51,.432,.109,candy],[-.823*w,1.497,.461,.092,rose],
    [-.791*w,1.39,.461,.046,candy]],[0,0,1],1,.026);
  for(const [x,y,z,r] of [[.769,.981,.612,.082],[.953,1.096,.628,.074],[1.003,1.303,.603,.067],
    [.983,1.443,.553,.05]]) sucker(b,-x*w,y,z,r);
  arm.sweep([[0,0,-.103,.186,rose],[0,-.171,.364,.16,candy],
    [.034,-.139,.68,.142,pink],[.023,-.066,.973,.114,hot]],[0,1,0],.92,.02);
  t.sweep([[0,.06,-.133,.185,rose],[.048,-.124,.171,.224,candy],
    [.135,-.319,.421,.189,hot],[.259,-.367,.628,.147,pink],
    [.47,-.254,.749,.118,hot],[.501,-.076,.781,.094,pink],
    [.414,.051,.756,.082,candy],[.331,.034,.741,.052,candy],
    [.316,-.069,.764,.022,rose]],[0,0,1],.918,.017,0,5);
  for(const [x,y,z,r] of [[.211,-.343,.698,.078],[.342,-.302,.812,.074],
    [.469,-.204,.846,.057],[.473,-.066,.862,.043]]) sucker(t,x,y,z,r);

  s.line(kelp,[0,-.959,0],[0,1.155,0],.069,.091,.019);
  s.line(jade,[0,-.976,.022],[0,1.091,.022],.041,.074);
  s.sweep([[-.172,-.182,-.066,.104,rose],[-.059,-.109,.121,.113,candy],
    [.139,.043,.053,.106,pink],[.091,.176,-.091,.084,candy],
    [-.11,.182,-.116,.071,rose],[-.198,.089,.019,.059,pink],
    [-.138,.037,.121,.016,hot]],[0,0,1],.957,.022);
  sucker(s,-.031,-.064,.212,.047);
  sucker(s,.102,.014,.171,.043);
  s.ball(gold,0,-.966,0,.097,.094,.087,0,0,0,.018);
  s.ball(gold,0,1.051,0,.201,.076,.167,0,0,0,.021);
  s.ball(milk,0,1.142,0,.179,.097,.142,0,0,0,.012);
  for(const i of sides) {
    s.sweep([[.062*i,1.116,0,.038,gold],[.192*i,1.239,0,.107,orchid],
      [.336*i,1.331,-.03,.086,pink],[.403*i,1.471,-.077,.021,milk]],[0,0,1],.593,.019);
    frond(s,[.119*i,1.114,-.069],[.47*i,1.146,-.136],[.633*i,1.363,-.191],.093,amber,gold,[0,0,1],.019,third);
    frond(s,[.174*i,1.363,-.144],[.349*i,1.562,-.223],[.186*i,1.815,-.163],.073,gold,sun,[0,0,1],.021,fifth);
  }
  seaPearl(s,0,1.392,0,.229);
}

export const heroModels={briar,vesper,marina,khepri};
