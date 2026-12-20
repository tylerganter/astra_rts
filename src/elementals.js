// Tide's deep-sea spirits and Cinder's living furnaces.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,hot,A1,A2,W1,W2,W0,W1ONLY,
  pearl,gold,flame,eye,star,largeHelm} from "./creature-kit.js";

const sea="#2547af", foam="#91fffd", reef="#ff725c", sky="#34c7ee", mint="#38eaba",
      lava="#ff4b2d", ash="#3f254f", crimson="#bc1747", coral="#ff9671", copper="#f25d35";

export function jelly({body:b,thread},pal) {
  // A frosted-glass bell. The clothesline of six beaded stingers beneath
  // it contracts when the jelly discharges an electric sting.
  b.ball(sea,0,0,0,1.012,.65,.928,0,0,0,.051);
  b.ball(sky,0,.113,0,.994,.656,.916);
  b.ball(pal.base,0,.28,-.01,.896,.544,.812,.121,0,0,.016);
  b.ball(foam,-.171,.557,-.017,.586,.268,.559,.089);
  b.ball(pearl,-.365,.702,.193,.233,.108,.159,.333,0,.173);
  b.ball(pearl,-.551,.602,.341,.087,.056,.084);
  b.ball(violet,0,-.249,.004,.921,.343,.883,0,0,0,.036);
  for(let j=0;j<10;j++) {
    const a=TAU*j/10,x=Math.sin(a),z=Math.cos(a);
    b.ball(j%2?foam:sky,.825*x,-.145,.784*z,.283,.257,.21,.264,a,0,.028);
    b.ball(pal.accent,.969*x,-.116,.918*z,.068,.076,.067);
    b.jewel(pal.steel,.932*x,.023,.863*z,.311,.385,.164,.411,a,0,.022,A1);
    b.jewel(pal.enamel,.97*x,.073,.901*z,.202,.261,.146,.456,a,0,.018,A1);
    if(j%2) {
      b.jewel(gold,.86*x,.526,.788*z,.223,.643,.179,-.444,a,0,.028,A2);
      b.jewel(pal.gem,.921*x,.538,.878*z,.153,.505,.146,-.428,a,0,.014,A2);
    }
  }
  for(const i of sides) {
    eye(b,.369*i,.262,.672,.329,pal.base,i*.407,.446,true);
    b.ball(hot,i*.665,.008,.682,.144,.071,.069,.064,i*.513);
    b.ball(mint,i*.79,.282,.406,.093,.098,.087);
    b.ball(sun,i*.863,.249,-.272,.089,.111,.084);
  }
  b.ball(ink,0,.013,.937,.109,.084,.067);
  b.ball(hot,0,-.005,.994,.071,.039,.038);
  star(b,0,.597,.602,.203,sun);
  // Burn a single polyline into one joint, then articulate each copy.
  thread.curve(foam,[[0,0,0],[.067,-.39,.194],[-.158,-.769,.102],[-.081,-1.146,.315]],.049,.013,0,7);
  thread.ball(pal.base,-.116,-.669,.124,.089,.108,.084,0,0,0,.019);
  thread.ball(sun,-.084,-1.148,.312,.126,.156,.107,0,0,0,.024);
  thread.ball(pearl,-.06,-1.115,.392,.046);
  thread.jewel(pal.glow,-.077,-1.14,.291,.149,.277,.139,-.118,0,0,.017,A2);
}

export function leviathan({body:b,head:h,wingL,wingR,tail,fin,jaw},pal) {
  // Lacquer scales, striped koi fins and a curling pair of whiskers. The
  // pectoral fins scull horizontally while the spine undulates behind them.
  b.ball(sea,0,0,-.162,.654,.609,1.086,.131,0,0,.05);
  b.ball(sky,0,.107,-.048,.624,.577,1.013,.174);
  b.ball(milk,0,-.174,.137,.494,.456,.96,.157);
  b.ball(mint,0,.264,.622,.539,.818,.673,.48,0,0,.041);
  b.ball(foam,0,.093,.832,.411,.568,.592,.41);
  for(let j=0;j<5;j++) {
    const y=.569-.062*j,z=.674-j*.322;
    b.jewel(pal.base,0,y,z,.181,.613,.313,-.847,0,0,.034);
    b.jewel(foam,0,y+.06,z,.197,.446,.28,-.814);
  }
  for(const i of sides) {
    const fin=i===1?wingR:wingL;
    for(let j=0;j<5;j++) {
      const a=i*(1.401+.265*j),length=.998-j*.097,x=length*Math.sin(a),z=length*Math.cos(a);
      fin.ball(j%2?pal.base:reef,x,.025*j,z,.277,.097,length+.25,.036,a,0,.035);
      fin.ball(j%2?foam:gold,x*.74,.065+.024*j,z*.74,.191,.082,length*.803,.056,a,0);
    }
    fin.jewel(sun,1.086*i,.16,.176,.249,.157,.311,-.139,.227*i,0,.021);
    fin.jewel(pal.steel,1.024*i,.142,.161,.25,.177,1.313,-.071,i*1.379,0,.034,A1);
    fin.jewel(gold,1.582*i,.214,.234,.224,.173,.927,-.047,i*1.408,0,.021,A2);
    b.jewel(pal.steel,.548*i,.017,.366,.293,.468,.631,-.477,0,0,.031,A1);
    b.jewel(pal.enamel,.596*i,.066,.341,.266,.361,.556,-.482,0,0,.021,A1);
  }

  tail.ball(sea,0,0,0,.461,.434,.582,0,0,0,.042);
  tail.ball(sky,0,.058,0,.452,.429,.582);
  tail.ball(foam,0,-.174,.037,.378,.318,.501);
  tail.jewel(reef,0,.431,-.096,.094,.512,.356,-.763,0,0,.021);
  tail.line(pal.steel,[0,0,.146],[0,0,-.074],.526,.568,.024,A1);
  tail.jewel(gold,0,.55,-.083,.185,.543,.213,-.664,0,0,.028,A2);
  for(const i of sides) {
    tail.ball(pal.base,.401*i,.122,-.013,.173,.069,.468,.138,-i*.561,0,.019);
    for(let j=0;j<3;j++) {
      const a=-i*(.289+.257*j),x=i*(.173+j*.211),z=-.791+j*.111;
      fin.ball(j===1?pal.base:reef,x,0,z,.187,.099,.818+.099*j,.143,a,0,.027);
      fin.ball(j===1?foam:gold,x,.067,z,.109,.061,.671,.13,a);
    }
  }
  h.ball(sea,0,.023,.071,.711,.646,.79,.068,0,0,.058);
  h.ball(sky,0,.018,.145,.697,.594,.812);
  h.ball(foam,0,-.081,.592,.643,.41,.647,.137,0,0,.025);
  h.ball(ink,0,-.236,.751,.545,.183,.584);
  h.ball(reef,0,-.13,.874,.564,.177,.524,.093,0,0,.028);
  jaw.ball(mint,0,.025,.466,.57,.193,.619,0,0,0,.037);
  jaw.ball(reef,0,.051,.569,.526,.17,.606,.071);
  for(const i of sides) {
    eye(h,i*.413,.324,.526,.298,pal.base,i*.574,.384);
    h.ball(sea,.173*i,.129,1.077,.057,.049,.076);
    h.line(milk,[i*.354,-.179,1.064],[i*.372,-.431,1.066],.092,0,.018);
    h.curve(gold,[[.414*i,-.123,1.142],[.926*i,-.136,1.257],[1.158*i,.111,.625],[1.041*i,.338,.457]],.057,.019,0,9);
    h.ball(sun,i*1.043,.323,.466,.106,.099,.11,0,0,0,.02);
    for(let j=0;j<4;j++) {
      const a=.854-j*.586;
      h.jewel(j%2?pal.base:reef,i*(.682+.187*Math.cos(a)),.526*Math.sin(a),-.261,.161,.166,.682,.574*a,-.903*i,0,.029);
    }
    h.curve(foam,[[.308*i,.377,-.018],[.523*i,.697,-.461],[.473*i,.924,-.877],
      [.257*i,.829,-1.038]],.128,.029,0,7);
    h.ball(gold,i*.264,.834,-1.017,.143,.151,.137,0,0,0,.017);
  }
  star(h,0,.511,.543,.169,sun);
  largeHelm(h,pal,.635,.296,.726);
}

export function smith({body:b,head:h,leg,weapon:s},pal) {
  // The gaps between the broken boulders reveal a hot center. The smith
  // carries two bellows on its back and swings an iron block.
  b.ball(lava,0,.717,0,.498,.492,.417,0,0,0,.041);
  b.line(ash,[0,.221,0],[0,.898,0],.413,.516,.031);
  b.line(crimson,[0,.466,0],[0,.538,0],.503,.506,.018);
  b.jewel(flame,0,.699,.373,.366,.414,.171,0,0,0,.019);
  b.jewel(sun,0,.695,.481,.211,.262,.144);
  for(const i of sides) {
    b.jewel(ash,.465*i,.895,-.044,.406,.381,.509,0,0,i*.229,.033);
    b.jewel(pal.base,.499*i,.979,-.055,.341,.366,.434,0,0,i*.226,.023);
    b.ball(ash,i*.495,.667,.103,.212,.268,.258,-.254,0,0,.021);
    b.line(crimson,[i*.211,.69,-.299],[i*.307,1.331,-.423],.174,.188,.023);
    b.ball(mango,i*.306,1.335,-.44,.151,.168,.143);
    b.jewel(pal.steel,.503*i,.983,-.037,.462,.324,.568,.092,0,i*.272,.048,A1);
    b.jewel(pal.enamel,.581*i,1.024,-.013,.362,.31,.469,.083,0,i*.269,.023,A1);
    b.jewel(gold,.597*i,1.284,-.095,.257,.529,.196,-.558,0,-.463*i,.036,A2);
  }
  leg.ball(ash,0,-.149,.043,.208,.276,.228,0,0,0,.024);
  leg.line(lava,[0,-.126,.087],[0,-.194,.098],.236,.211,.01);
  leg.jewel(ash,0,-.317,.102,.287,.183,.348,0,0,0,.031);
  leg.jewel(pal.base,0,-.306,.307,.151,.116,.186,0,0,0,.014);
  h.ball(lava,0,0,.025,.493,.457,.445,0,0,0,.044);
  h.jewel(ash,0,.092,-.073,.672,.661,.562,0,0,0,.044);
  h.jewel(flame,0,.261,.167,.244,.581,.259,-.376,0,0,.026);
  h.jewel(sun,0,.298,.304,.161,.439,.139,-.356);
  h.ball(ink,0,-.04,.272,.427,.223,.237);
  for(const i of sides) {
    h.jewel(sun,.163*i,-.008,.494,.133,.077,.076,.049,.491*i,.392*i);
    h.jewel(ash,.248*i,.122,.413,.277,.123,.122,.114,.48*i,.401*i,.018);
    h.jewel(ash,.382*i,-.123,.16,.208,.319,.233,.208,.402*i,-.37*i,.018);
    h.jewel(mango,.409*i,.28,-.046,.159,.427,.216,-.365,0,-.456*i,.023);
  }
  h.jewel(ash,0,-.228,.297,.367,.249,.206,.074,0,0,.022);
  h.jewel(pal.base,0,-.222,.466,.15,.093,.086);
  largeHelm(h,pal,.379,.188,.511);
  s.line(dark,[0,-.273,0],[0,.719,0],.084,.096,.023);
  s.line(ash,[0,.041,-.461],[0,-.059,0],.139,.129,.022);
  s.ball(ash,0,.023,0,.19,.204,.203,0,0,0,.025);
  s.line(mango,[0,.491,0],[0,.636,0],.138,.146,.023);
  for(const [tier,scale,ore] of [[W0,.896,ash],[W1ONLY,1.128,pal.enamel],[W2,1.32,crimson]]) {
    s.line(ore,[0,.774,-.336*scale],[0,.774,.353*scale],.322*scale,.327*scale,.031,tier);
    for(const i of sides) {
      s.line(tier===W0?mango:gold,[0,.774,.274*i*scale],[0,.774,.395*i*scale],.371*scale,.34*scale,.017,tier);
      s.jewel(tier===W0?lava:pal.glow,.302*i*scale,.787,0,.125,.239*scale,.244*scale,0,0,0,.027,tier);
      s.jewel(tier===W0?gold:milk,.4*i*scale,.787,0,.069,.126*scale,.121*scale,0,0,0,0,tier);
    }
  }
  for(const i of sides) {
    s.jewel(pal.glow,0,.782,.493*i,.208,.267,.221,0,0,0,.033,W1);
    s.jewel(sun,0,1.239,.224*i,.176,.406,.16,.31*i,0,0,.025,W2);
  }
}

export function phoenix({body:b,head:h,wingL,wingR,tail},pal) {
  b.ball(crimson,0,0,-.154,.589,.647,1.016,.164,0,0,.042);
  b.ball(flame,0,.185,.066,.56,.556,.873,.273);
  b.ball(mango,0,.289,.391,.471,.596,.612,.311);
  b.ball(milk,0,-.064,.501,.41,.507,.581,.422);
  for(const i of sides) {
    b.jewel(pal.base,.397*i,.188,.361,.336,.489,.555,.179,0,-i*.629,.037);
    b.jewel(pal.steel,.473*i,.053,.404,.372,.518,.687,.207,0,-.574*i,.026,A1);
    b.curve(mango,[[i*.231,-.317,-.169],[.237*i,-.698,.131],[.346*i,-.664,.407]],.077,.016,0,5);
    for(let j=0;j<3;j++) {
      const x=.288*i+(j-1)*.105;
      b.jewel(milk,x,-.623,.489,.066,.079,.235,-.131,(j-1)*.189,0,.011);
    }
    // Individual quills overlap like a fan. Hot golden leading edges give
    // way to a red trailing point at the outer tip of each pinion.
    const wing=i===1?wingR:wingL;
    for(let j=0;j<7;j++) {
      const x=i*(.562+.197*j),z=-.547+.183*j;
      const a=i*(2.91-.172*j),pitch=-.235+.042*j,length=.972+.073*j;
      wing.jewel(crimson,x,.074*j,z,.379,.149,length+.336,pitch,a,0,.045);
      wing.jewel(lava,x,.074*j+.042,z+.035,.341,.143,length+.194,pitch,a,0);
      wing.jewel(j%2?mango:pal.base,x*.921,.074*j+.081,z+.088,.284,.134,length-.062,pitch,a,0,.015);
      wing.jewel(sun,x*.857,.074*j+.133,z+.148,.192,.113,length-.341,pitch,a,0);
      // The nearest wing tips past the horizon at full extension.
      wing.jewel(j%2?gold:flame,x*.971,.074*j-.082,z+.042,.221,.136,length+.078,pitch,a,0,.018);
      wing.jewel(j%2?flame:pal.base,x*.92,.074*j-.143,z+.111,.155,.108,length-.103,pitch,a);
    }
    wing.curve(mango,[[0,.129,.067],[.536*i,.354,.458],[1.144*i,.484,.669],[2.073*i,.581,.694]],.206,.044,0,7);
    wing.curve(sun,[[.057*i,.204,.145],[.603*i,.429,.499],[1.212*i,.569,.716],[2.067*i,.661,.732]],.146,0,0,7);
    wing.jewel(pal.enamel,1.083*i,.533,.533,.358,.25,1.319,.137,1.294*i,0,.041,A1);
    wing.jewel(pal.glow,1.131*i,.636,.54,.254,.21,1.188,.131,1.29*i,0,.026,A1);
    for(let j=0;j<3;j++) {
      wing.jewel(gold,(.638+j*.538)*i,.564+.093*j,.748,.241,.19,.577,.307,.611*i,0,.027,A2);
    }
  }
  // The streamer mesh repeats three times, each one a separate joint.
  tail.curve(crimson,[[0,0,0],[0,.009,-.594],[.076,-.133,-1.33],[0,.068,-2.103]],.167,.026,0,8);
  tail.curve(mango,[[0,.103,0],[0,.105,-.594],[.071,-.018,-1.33],[0,.184,-2.103]],.113,0,0,8);
  tail.jewel(lava,0,.076,-2.081,.353,.156,.776,.235,0,0,.046);
  tail.jewel(gold,0,.163,-2.071,.244,.146,.662,.241);
  tail.jewel(pal.base,0,.236,-2.037,.177,.127,.454,.238);
  tail.jewel(pearl,0,.318,-2.088,.072,.113,.235,.223);
  tail.line(pal.steel,[0,.015,-.381],[0,-.049,-.696],.247,.266,.023,A1);
  tail.jewel(gold,.004,.269,-.552,.113,.429,.224,-.471,0,0,.021,A2);

  h.ball(crimson,0,.039,.012,.688,.617,.653,0,0,0,.053);
  h.ball(copper,0,.085,.092,.67,.6,.631);
  h.ball(mango,0,-.056,.208,.623,.503,.594);
  for(const i of sides) {
    h.ball(coral,.391*i,-.053,.227,.288,.347,.368);
    eye(h,.306*i,.153,.496,.261,pal.base,i*.427,.283);
    h.jewel(ash,.361*i,.385,.533,.347,.112,.121,.117,.458*i,.382*i,.023);
    for(let j=0;j<3;j++) {
      h.jewel(j===1?sun:flame,i*(.53+.139*j),.038+.177*j,-.197,.152,.164,.751,.422+j*.096,-i*.611,0,.026);
    }
  }
  h.jewel(ink,0,-.13,.733,.296,.192,.496,0,0,0,.027);
  h.jewel(gold,0,-.046,.813,.331,.231,.496,.184,0,0,.037);
  h.line(gold,[0,-.044,1.102],[0,-.366,1.246],.151,.031,.019);
  h.jewel(sun,0,.043,.879,.228,.187,.37,.241);
  h.curve(flame,[[0,.536,.124],[0,.786,-.173],[0,.717,-.589],[0,1.048,-1.156]],.181,.034,0,7);
  h.curve(sun,[[0,.571,.191],[0,.862,-.105],[0,.82,-.535],[0,1.153,-1.106]],.113,.014,0,7);
  star(h,0,.373,.543,.151,sun);
  largeHelm(h,pal,.627,.274,.671);
}
