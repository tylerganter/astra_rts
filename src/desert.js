// Dune's court wears the same lapis cloth, sun disks and turquoise settings
// as its guardian statues. Color at the sash still identifies the player.
import {BoxGeometry} from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import {PI,sides,quat,matrix,ink,dark,gold,pearl,hot,W0,W1,W2,W1ONLY,A1,A2,
  ringEye,frond,largeHelm,cap} from "./creature-kit.js";

const cream="#fff3d4",sand="#ffd587",clay="#b75436",honey="#fda53e",light="#fff175",
      rose="#ff3483",pink="#ff8eaa",indigo="#352253",lapis="#2648a6",blue="#116998",
      teal="#12cdbf",aqua="#84ffde",ochre="#dd7639",brass="#ffbf31",blush="#f87958";

function amulet(f,x,y,z,r,gem=teal) {
  f.jewel(brass,x,y,z,r*.92,r*1.25,r*.49,0,0,0,.014);
  f.jewel(gem,x,y,z+r*.292,r*.608,r*.88,r*.374);
  f.jewel(cream,x-r*.142,y+r*.258,z+r*.558,r*.127,r*.164,r*.114);
}

function mantle(b,pal,owl) {
  const wrap=pal.base;
  for(const i of sides) {
    b.sweep([[0,.636,.352,.074,wrap],[i*.243,.684,.261,.115,wrap],
      [i*.364,.724,.01,.133,pal.light],[i*.365,.726,-.223,.108,wrap],
      [i*.291,.749,-.327,.06,lapis]],[0,1,0],.834,.018,0,5);
    frond(b,[i*.243,.692,-.126],[i*.452,.554,-.251],[i*.491,.427,-.425],
      .129,pal.base,cream,[i,.5,0]);
  }
  if(!owl) b.sweep([[-.107,.674,-.241,.101,pal.shade],[-.287,.744,-.416,.156,wrap],
    [-.366,.655,-.683,.126,wrap],[-.456,.743,-.91,.1,pal.light],[-.49,.721,-1.019,.062,brass]],
    [1,0,0],.498,.016,0,4);
  amulet(b,0,.658,.406,.113);
}

// A dark rim behind the cream fringe makes the big upright fennec ears
// distinguishable even in a group. The tail curls back up behind the sash.
function fennec({head:h,body:b}) {
  h.round(honey,0,.004,-.033,.459,.405,.391,0,0,0,.032);
  h.ball(sand,0,.058,.064,.432,.336,.338);
  for(const i of sides) {
    h.sweep([[.248*i,.132,-.027,.161,clay],[.389*i,.266,-.092,.237,honey],
      [.518*i,.52,-.172,.243,sand],[.623*i,.728,-.227,.176,honey],
      [.703*i,.896,-.226,.094,ochre],[.72*i,.969,-.224,.019,indigo]],[0,.176,1],.751,.026);
    h.sweep([[.32*i,.198,.091,.113,cream],[.412*i,.371,.066,.168,cream],
      [.567*i,.571,.008,.152,pink],[.655*i,.758,-.082,.092,blush],
      [.704*i,.891,-.154,.013,rose]],[0,.231,1],.556,.013,0,5);
    frond(h,[.243*i,.244,.175],[.459*i,.302,.145],[.575*i,.458,.078],.072,cream,pearl,[0,0,1],0);
    // Cream cheek fans just below the ears.
    h.sweep([[.068*i,-.179,.216,.177,cream],[.234*i,-.183,.165,.184,cream],
      [.396*i,-.143,.084,.112,sand],[.585*i,-.036,.025,.018,cream]],[0,0,1],1.04,.018,0,5);
    frond(h,[.251*i,-.137,.16],[.389*i,-.217,.071],[.511*i,-.183,-.019],.081,sand,cream,[0,0,1],.013);
    ringEye(h,.206*i,.036,.276,.194,.391*i,.158);
    h.ball(blush,.326*i,-.121,.299,.069,.029,.032,0,i*.54);
    h.ball(cream,.182*i,.221,.302,.059,.026,.038,0,i*.31,.248*i);
    h.ball(brass,.479*i,.231,.096,.054,.056,.054,0,0,0,.01);
    h.jewel(teal,.48*i,.147,.105,.049,.088,.047,0,0,0,.01);
  }
  h.ball(cream,0,-.182,.248,.279,.185,.194);
  h.ball(ink,0,-.225,.423,.128,.09,.051,0,0,.091);
  h.ball(hot,.012,-.262,.457,.074,.041,.028);
  for(const i of sides) {
    h.ball(cream,i*.073,-.146,.383,.111,.066,.108);
    h.line(pearl,[i*.079,-.194,.463],[i*.066,-.245,.469],.02,.004);
  }
  h.ball(indigo,0,-.086,.465,.079,.05,.044);
  h.ball(cream,-.014,-.064,.501,.021,.012,.013);
  amulet(h,0,.244,.343,.082);
  b.sweep([[0,.463,-.189,.104,honey],[-.099,.392,-.387,.131,clay],
    [-.168,.389,-.603,.206,honey],[-.173,.547,-.792,.209,sand],
    [-.121,.71,-.847,.161,cream],[-.039,.826,-.873,.073,cream],
    [.046,.857,-.979,.016,cream]],[1,0,0],.892,.024,0,5);
}

function jerboa({head:h,ear,body:b}) {
  h.round(ochre,0,0,-.023,.423,.41,.384,0,0,0,.031);
  h.round(sand,0,.032,.043,.43,.391,.371);
  h.ball(cream,0,-.146,.123,.423,.238,.286);
  for(const i of sides) {
    ringEye(h,.208*i,.073,.292,.204,i*.407,.193);
    h.ball(hot,i*.319,-.067,.326,.071,.046,.032,0,.562*i);
    h.ball(cream,.147*i,.249,.298,.055,.026,.023,0,.35*i,-.209*i);
    for(let j=0;j<2;j++) {
      const y=-.128-.054*j;
      h.sweep([[i*.218,y,.366,.012,indigo],[i*.383,y+.052,.402,.014],
        [i*(.534-j*.041),y+.087-j*.099,.367,.006]],[0,0,1],1,0,0,3);
    }
  }
  h.ball(ink,0,-.193,.398,.131,.101,.048);
  h.ball(rose,0,-.237,.422,.081,.035,.032);
  for(const i of sides) {
    h.ball(pearl,i*.034,-.162,.441,.035,.059,.018);
    h.ball(cream,i*.071,-.089,.383,.127,.072,.078);
  }
  h.ball(rose,0,-.044,.455,.066,.048,.042,0,0,0,.011);
  h.ball(cream,-.021,-.031,.495,.019,.013,.009);
  for(let j=-1;j<=1;j++) frond(h,[0,.308,.007],[j*.082,.441,.028],
    [j*.112,.522-.064*Math.abs(j),-.072],.068,honey,sand,[0,0,1],.011);
  // The pink cups and rolled rims travel with the pike's hinged ear joints.
  ear.sweep([[0,0,0,.071,honey],[0,.216,-.036,.093,sand],[0,.456,-.102,.194,honey],
    [0,.693,-.199,.224,sand],[0,.831,-.328,.153,cream],[0,.912,-.45,.082,cream],
    [0,.922,-.504,.018,honey]],[0,.397,1],.732,.023,0,7);
  ear.sweep([[0,.179,.036,.031,blush],[0,.371,.023,.092,rose],[0,.57,.006,.165,pink],
    [0,.751,-.068,.156,pink],[0,.868,-.234,.093,blush],[0,.926,-.416,.008,blush]],
    [0,.381,1],.527,.009,0,5);
  ear.ball(teal,0,.192,-.034,.121,.048,.109,-.184,0,0,.012);
  // Long pencil-tail with a black-and-cream brush, unlike Bloom's bobtail.
  b.curve(honey,[[0,.493,-.238],[.012,.342,-.501],[.092,.507,-.709],
    [.144,.739,-.73],[.099,.861,-.811]],.041,.014,0,6);
  b.sweep([[.099,.845,-.816,.037,clay],[.068,.904,-.946,.094,indigo],
    [-.006,.896,-1.082,.074,cream],[-.057,.851,-1.167,.016,cream]],[1,0,0],.78,.013,0,4);
}

function nomad(h,pal) {
  h.round(indigo,0,0,.028,.442,.438,.421,0,0,0,.035);
  h.round(dark,0,-.005,.186,.376,.298,.321);
  h.sweep([[0,.284,-.113,.345,rose],[0,.459,-.202,.294,hot],[0,.608,-.454,.209,pink],
    [0,.592,-.715,.137,hot],[0,.488,-.839,.081,rose],[0,.395,-.852,.022,hot]],
    [1,0,0],1.09,.024);
  h.group(0,.099,-.019,0,-.055,-.166,()=>{
    cap(h,[[0,-.071,0,.127,pal.enamel],[0,-.023,0,.47,pal.shade],[0,.053,0,.535,pal.base],
      [0,.157,0,.523,pal.base],[0,.188,0,.483,pal.shade],[0,.225,0,.516,rose],
      [0,.315,0,.469,hot],[0,.387,0,.396,pink],[0,.416,0,.289,sand],
      [0,.451,0,.006,cream]],.943,.02);
    h.sweep([[-.368,.116,.14,.087,cream],[0,.189,.381,.086,sand],
      [.297,.248,.271,.089,cream],[.458,.297,.068,.041,brass]],[0,0,1],.913,.016,0,5);
    amulet(h,.079,.16,.498,.144);
  });
  for(const i of sides) {
    h.round(light,.146*i,-.007,.489,.063,.114,.053,.065,.12*i,-.071*i);
    h.ball(pearl,.146*i,.044,.536,.021);
    h.sweep([[.018*i,-.231,.366,.124,pal.base],[.261*i,-.177,.292,.156,pal.shade],
      [.433*i,-.116,.069,.158,pal.light],[.466*i,.118,-.127,.134,pal.base],
      [.383*i,.329,-.218,.089,pal.shade]],[0,0,1],.867,.017);
    h.ball(brass,.361*i,-.189,.23,.066,.07,.047);
    h.jewel(pal.base,.385*i,-.279,.224,.046,.09,.041,0,0,0,.01);
  }
  h.sweep([[-.389,-.181,.186,.061,pal.shade],[-.203,-.264,.353,.132,pal.base],[.019,-.244,.414,.131,pal.light],
    [.289,-.157,.327,.124,pal.base],[.435,-.05,.162,.054,pal.shade]],[0,0,1],.651,.022);
}

function owl({head:h,body:b}) {
  h.round(clay,0,.013,-.023,.5,.476,.426,0,0,0,.036);
  h.round(honey,0,.055,.012,.492,.46,.423);
  h.ball(cream,0,-.184,.143,.384,.246,.28);
  for(const i of sides) {
    h.round(cream,.206*i,.022,.209,.296,.319,.247,0,.274*i,.116*i, .015);
    h.ball(indigo,.217*i,.028,.326,.258,.254,.112,0,.316*i);
    ringEye(h,i*.216,.021,.357,.221,i*.289,.187);
    h.sweep([[.012*i,.206,.483,.036,clay],[.152*i,.285,.472,.064,cream],
      [.295*i,.314,.383,.063,cream],[.47*i,.361,.18,.011,sand]],[0,0,1],.832,.016,0,5);
    for(let k=0;k<3;k++) {
      const t=k*.109;
      h.ball(cream,(.096+t)*i,.425-.06*k,.241-.008*k,.033,.045,.034,-.164,.18*i,.43*i);
      frond(b,[.211*i,.721,.123-t],[.339*i,.659,.182-.118*k],[.407*i,.379,-.11-.124*k],
        .139,k===2?ochre:honey,k===0?cream:clay,[i,.31,0],.012);
    }
    h.ball(blush,.353*i,-.147,.355,.079,.04,.025,0,i*.43);
    frond(h,[.35*i,-.064,-.008],[.436*i,-.174,-.056],[.481*i,-.212,-.169],.109,honey,sand,[0,0,1],.014);
  }
  h.sweep([[0,.006,.439,.064,light],[0,-.064,.508,.103,brass],
    [0,-.158,.549,.061,ochre],[0,-.214,.523,.011,indigo]],[1,0,0],.844,.017);
  amulet(h,0,.338,.362,.091);
}

export function duneFace(model,pal,role) {
  if(role==="horse") return nomad(model.head,pal);
  mantle(model.body,pal,role==="bow");
  if(role==="sword") fennec(model);
  else if(role==="pike") jerboa(model);
  else owl(model);
}

export function scarab({body:b,leg},pal) {
  b.ball(indigo,0,.654,-.167,.701,.566,1.002,0,0,0,.039);
  b.ball(lapis,0,.781,-.196,.719,.515,.979);
  // A gold suture and engraved wing cases are visible from the high camera.
  for(const i of sides) {
    b.round(brass,i*.316,.844,-.423,.452,.511,.837,.185,0,.126*i,.022);
    b.round(teal,i*.326,.891,-.447,.431,.499,.785,.171,0,.126*i);
    b.ball(aqua,i*.427,1.202,-.748,.107,.058,.212,.37,.264*i,-.196*i);
    for(let j=0;j<3;j++) {
      const z=-.376-.245*j;
      b.sweep([[i*.179,1.264-.057*j,z,.047,brass],[i*(.486-.026*j),1.314-.051*j,z-.098,.047,light],
        [i*(.693-.041*j),1.128-.073*j,z-.209,.044,brass],[i*(.744-.036*j),.901-.071*j,z-.19,.027,ochre]],
        [i,.87,0],.946,0,0,4);
    }
    b.jewel(lapis,.698*i,.939,-.72,.081,.211,.131,.238,0,.448*i,.017);
    b.jewel(pal.base,.738*i,.961,-.72,.068,.124,.093,.238,0,.448*i);
  }
  b.line(gold,[0,1.23,-.167],[0,.861,-1.235],.052,.037,.011);
  b.round(blue,0,.774,.637,.598,.527,.598,.082,0,0,.037);
  b.round(teal,0,.871,.638,.61,.485,.563,.012);
  b.ball(aqua,0,.734,.927,.503,.374,.361);
  for(const i of sides) {
    ringEye(b,.292*i,1.014,.973,.249,i*.569,.246);
    b.ball(hot,.357*i,.765,1.128,.076,.032,.054,0,.58*i);
    b.sweep([[.101*i,.534,1.106,.113,lapis],[.289*i,.516,1.192,.109,indigo],
      [.337*i,.613,1.346,.077,brass],[.254*i,.68,1.431,.019,cream]],[0,1,0],.768,.018,0,5);
    b.curve(brass,[[.417*i,1.167,.588],[.548*i,1.306,.632],[.629*i,1.371,.779]],.035,.009,0,4);
    b.ball(hot,.629*i,1.371,.779,.061,.092,.077,.589,0,0,.014);
    b.curve(indigo,[[.32*i,1.584,.186],[.454*i,1.343,.39],[.443*i,1.15,.691]],.034,0,0,5);
  }
  // Twin gold mandibles curve forward, then cup the air like pincers.
  for(const i of sides) {
    b.sweep([[.117*i,1.089,.793,.123,ochre],[.195*i,1.264,.944,.091,brass],
      [.291*i,1.396,1.111,.085,gold],[.346*i,1.539,1.227,.128,brass],
      [.339*i,1.679,1.282,.12,gold],[.258*i,1.802,1.217,.076,light],
      [.146*i,1.848,1.146,.017,cream]],[0,0,1],.871,.021);
    frond(b,[.321*i,1.503,1.262],[.249*i,1.529,1.309],[.176*i,1.604,1.321],
      .063,brass,gold,[0,0,1],.012);
    b.curve(gold,[[.301*i,.65,1.154],[.554*i,.737,.847],[.591*i,1.005,.621],
      [.396*i,1.243,.416]],.047,.012,0,5);
  }
  b.curve(indigo,[[-.143,.707,1.268],[0,.663,1.291],[.143,.707,1.268]],.022,0,0,4);
  // A six-legged walking rig, with metallic cuffs at the bent tarsus.
  leg.sweep([[0,0,.013,.109,lapis],[0,.125,.203,.105,teal],
    [0,.177,.37,.095,teal],[0,.099,.466,.112,aqua],[0,-.171,.519,.084,teal],
    [0,-.412,.61,.047,blue],[0,-.425,.683,.013,indigo]],[1,0,0],.782,.018,0,5);
  leg.ball(brass,0,.157,.361,.094,.089,.088);
}

// Small inlays and cuffs are cut square. Use the rounded bevel only on
// the large slabs and mallet, where a chipped corner catches the light.
const slab=mergeVertices(new RoundedBoxGeometry(2,2,2,1,.227).deleteAttribute("uv"));
const tile=new BoxGeometry(2,2,2);
const stone="#f7ab50",limestone="#ffe39e",umber="#aa4c3e";
function block(f,x,y,z,w,h,d,hue=stone,roll=0,tier=0,stroke=.017) {
  f.add(w*h*d<.026?tile:slab,matrix(x,y,z,w,h,d,quat(0,0,roll)),hue,stroke,tier);
}
function glyph(f,x,y,z,r,dir,hue,tier=0) {
  const shape=[[-.94,-.78],[-.94,.74],[.721,.74],[.721,-.599],[-.358,-.599],[-.358,.146],[.109,.146]];
  f.sweep(shape.map(([u,v],j)=>[x+dir*r*u,y+r*v,z,r*.137,j?null:hue]),[0,0,1],.693,0,tier,4);
}

export function smith({body:b,head:h,leg,weapon:s},pal) {
  // Broad stepped sandstone pauldrons with bands of glazed tile.
  block(b,0,.864,-.089,.624,.538,.486,ochre);
  block(b,0,.534,.039,.596,.196,.49,stone);
  block(b,0,.748,.142,.614,.093,.432,teal,0,0,.012);
  block(b,0,.988,.076,.681,.243,.497,limestone);
  block(b,0,1.227,-.088,.644,.164,.438,stone);
  b.jewel(brass,0,.983,.592,.464,.388,.131,0,0,0,.024);
  b.jewel(blue,0,.974,.689,.287,.281,.093);
  b.jewel(pal.base,0,.991,.736,.236,.245,.093);
  b.jewel(pearl,-.051,1.053,.812,.066,.102,.034);
  block(b,0,.974,-.544,.446,.418,.131,limestone);
  for(const i of sides) {
    glyph(b,.196*i,1.004,-.681,.174,i,ochre);
    block(b,.419*i,.784,.449,.153,.377,.154,stone,-.257*i);
    b.jewel(pal.base,.462*i,.786,.61,.114,.239,.073,0,0,-.257*i,.011);
    block(b,.769*i,.821,-.054,.329,.443,.396,ochre,-i*.196);
    block(b,.827*i,.668,.257,.353,.255,.293,limestone,-i*.281);
    block(b,.832*i,1.09,.007,.42,.271,.458,pal.base,-i*.186);
    block(b,.794*i,1.306,-.064,.358,.147,.409,limestone,-i*.18);
    glyph(b,.856*i,1.073,.476,.218,i,pal.enamel);
    b.group(1.221*i,1.038,0,i*PI*.5,0,0,()=>glyph(b,0,0,0,.222,i,pal.enamel));
    b.jewel(teal,1.146*i,.829,.174,.105,.136,.101,0,0,0,.015);
    // Enamel bands, then carved winged shoulder arches at full armor.
    block(b,.846*i,1.207,.002,.431,.122,.517,pal.enamel,-i*.203,A1);
    block(b,.824*i,1.349,-.094,.387,.143,.435,pal.base,-i*.176,A1);
    b.jewel(pal.base,.87*i,1.249,.493,.204,.16,.085,0,0,0,.019,A1);
    for(let k=0;k<2;k++) {
      const x=(.879+.167*k)*i,y=1.498-.184*k;
      b.sweep([[x-.086*i,y-.178,-.141,.159,brass],[x,y,-.123,.183,gold],
        [x+.177*i,y+.188,-.164,.152,pal.gem],[x+.338*i,y+.341,-.227,.022,cream]],
        [0,0,1],1.173,.018,A2,5);
    }
  }
  // Stacked sandstone greaves with a floating keystone over each knee.
  block(leg,0,-.094,.015,.224,.226,.222,ochre);
  block(leg,0,-.248,.016,.266,.076,.274,teal);
  block(leg,0,-.414,-.023,.237,.169,.248,limestone);
  block(leg,0,-.489,.014,.27,.044,.277,brass);
  block(leg,0,-.63,.111,.287,.144,.396,stone);
  leg.jewel(brass,0,-.309,.294,.186,.211,.084,0,0,0,.014);
  leg.jewel(teal,0,-.302,.339,.114,.16,.077,0,0,0,.009);

  // A stepped nemes, two heavy lintels over the eyes and a fluted chin.
  block(h,0,.039,-.033,.568,.456,.526,stone);
  block(h,0,.027,.286,.584,.271,.257,umber);
  block(h,0,.327,-.092,.576,.199,.525,limestone);
  block(h,0,.542,-.162,.419,.151,.431,stone);
  for(const i of sides) {
    block(h,.551*i,.077,-.13,.196,.349,.467,limestone,-i*.12);
    block(h,.521*i,-.204,.128,.176,.18,.384,stone,i*.177);
    ringEye(h,.271*i,.078,.528,.222,i*.296,.126);
    block(h,.265*i,.274,.624,.337,.122,.154,limestone,.295*i);
    block(h,.536*i,.159,.393,.101,.222,.171,stone);
    block(h,.498*i,.591,-.064,.145,.116,.326,honey);
    h.jewel(pal.base,.639*i,.112,.475,.09,.122,.081,0,0,.086*i,.009);
  }
  h.jewel(ochre,0,-.033,.601,.109,.148,.144);
  block(h,0,-.346,.453,.467,.167,.26,ochre);
  for(let k=-1;k<=1;k++) block(h,.286*k,-.296,.602,.143,.166,.142,
    k===0?limestone:sand,-.107*k,0,.011);
  h.jewel(cream,0,.445,.507,.331,.391,.209,0,0,0,.016);
  amulet(h,0,.469,.718,.212,pal.base);
  largeHelm(h,pal,.632,.001,.718);

  s.line(ochre,[0,.017,-.58],[0,0,0],.228,.212,.028);
  s.line(honey,[0,-.416,0],[0,1.121,0],.104,.128,.021);
  for(let j=0;j<3;j++) s.line(j===1?lapis:teal,[0,.274+j*.118,0],[0,.34+j*.118,0],.121,.135);
  block(s,0,0,0,.246,.224,.231,stone,.051);
  for(let j=-1;j<=1;j++) block(s,.136*j,.015,.192,.074,.146,.099,sand,.092);
  // Wide hammer faces point along the swing axis, with carved side panels.
  for(const [tier,r,hue] of [[W0,.937,limestone],[W1ONLY,1.073,pal.steel],[W2,1.192,teal]]) {
    const y=1.036;
    block(s,0,y,0,.316*r,.334*r,.673*r,hue,0,tier,.028);
    s.group(0,y+.341*r,0,PI*.5,-PI*.5,0,()=>{
      for(const d of sides) glyph(s,d*.307*r,0,0,.138*r,d,tier===W0?ochre:lapis,tier);
      s.jewel(blue,0,0,.014,.172*r,.24*r,.069,0,0,0,.009,tier);
      s.jewel(pal.glow,0,0,.043,.123*r,.187*r,.056,0,0,0,0,tier);
    });
    for(const i of sides) {
      block(s,0,y,.545*i*r,.343*r,.36*r,.097*r,tier===W0?stone:gold,0,tier);
      s.group(i*.325*r,y,0,i*PI*.5,0,0,()=>{
        for(const d of sides) glyph(s,d*.297*r,0,0,.14*r,d,tier===W0?ochre:lapis,tier);
        s.jewel(blue,0,0,.01,.172*r,.261*r,.082,0,0,0,.012,tier);
        s.jewel(pal.glow,0,0,.049,.137*r,.212*r,.077,0,0,0,0,tier);
      });
    }
  }
  for(const i of sides) s.jewel(pal.glow,0,1.036,.792*i,.243,.232,.209,0,0,0,.029,W2);
  s.jewel(gold,0,1.463,0,.253,.339,.165,0,0,0,.022,W1);
  s.jewel(pal.gem,0,1.663,0,.187,.217,.154,0,0,0,.019,W2);
}

// The Sun Falcon keeps the original network type. A golden disk rises
// behind a striped hood. Three separate lapis tail feathers trail the dive.
export function phoenix({body:b,head:h,wingL,wingR,tail},pal) {
  b.round(cream,0,.027,-.117,.666,.697,1.143,.176,0,0,.032);
  b.ball(cream,0,.311,.488,.537,.844,.659,.421);
  for(const i of sides) {
    b.ball(lapis,.437*i,.158,-.171,.356,.511,.974,.212,0,0,.022);
    for(let j=0;j<4;j++) {
      const x=.321+.091*j,z=.829-.227*j;
      frond(b,[.183*i,.38,z],[i*x,.093,z],[i*(x+.097),-.29,z-.233],
        .218,cream,j%2?sand:cream,[0,.32,1],.01);
    }
    b.sweep([[.243*i,-.392,-.26,.072,honey],[.307*i,-.622,-.141,.081,brass],
      [.346*i,-.734,.076,.059,light],[.318*i,-.792,.118,.016,indigo]],
      [1,0,0],.824,.014,0,4);
    // Blue flight feathers fan out, the shorter coverts curve over them.
    const wing=i===1?wingR:wingL;
    for(let j=0;j<8;j++) {
      const u=j/7,x=.632+2.363*u,y=.246+.269*u,z=-1.824+2.06*u*u;
      const root=.166+.19*j,front=.117+.591*Math.sin(j*.219);
      wing.sweep([[root*i,.014,front,.139,lapis],[(root+.07)*i,y-.122,.43*z,.259,blue],
        [(x-.322)*i,y,z+.46,.296,j%2?teal:blue],[x*i,y,z,.208,j%2?lapis:"#4c76d4"],
        [(x+.24*u)*i,y-.094,z-.255,.103,lapis],[(x+.316*u)*i,y-.112,z-.383,.015,indigo]],
        [0,1,0],.533,.021,0,4);
      frond(wing,[root*i,.329,front],[(x*.681+.036)*i,y+.229,z*.323+.203],
        [(x*.847+.024)*i,y+.129,z*.698],.304,pal.base,j%2?pal.light:pal.base,[0,1,0],.019);
      if(j<6) {
        const a=.173+j*.316;
        frond(wing,[a*i,.396,front],[(a+.218)*i,.633,front-.094],
          [(a+.39)*i,.568,front-.574],.197,pal.silk,j%2?pal.base:cream,[0,1,0],.012);
      }
    }
    wing.sweep([[.023*i,.183,.037,.154,brass],[.463*i,.44,.303,.209,cream],
      [1.093*i,.556,.561,.216,cream],[1.801*i,.636,.657,.201,sand],
      [2.604*i,.592,.528,.123,brass],[2.904*i,.477,.393,.025,cream]],
      [0,1,0],.923,.027);
    for(let k=0;k<4;k++){
      const x=(.452+k*.454)*i,y=.646+.119*Math.sin(k*.917);
      wing.jewel(k%2?gold:pal.base,x,y,.369+k*.054,.189,.087,.129,0,.266*i);
      wing.jewel(pal.steel,x,y+.136,.38,.242,.148,.599,.201,.211*i,.04*i,.029,A1);
      wing.jewel(pal.glow,x,y+.208,.28,.17,.129,.448,.226,.231*i,.051*i,.019,A1);
      wing.jewel(gold,x,y+.258,.49,.194,.26,.569,.326,.318*i,.106*i,.029,A2);
    }
  }
  // Two concentric pectoral bands, set with alternating blue tiles.
  for(let k=-4;k<=4;k++) {
    const a=.309*k,x=Math.sin(a),z=Math.cos(a);
    b.sweep([[x*.476,.612,.41+z*.524,.108,brass],
      [x*.609,.331,.427+z*.64,.135,k%2?teal:lapis],
      [x*.639,.178,.43+z*.668,.134,k%2?aqua:teal],
      [x*.651,.115,.43+z*.676,.129,gold]],[x,0,z],.387,.008,0,4);
    b.ball(brass,x*.637,.057,.44+z*.683,.069);
  }
  amulet(b,0,.076,1.161,.207,pal.base);
  tail.sweep([[0,.12,-.058,.14,lapis],[.033,.079,-.864,.239,teal],
    [.103,.088,-1.652,.292,lapis],[.082,.144,-2.073,.31,blue],
    [.063,.251,-2.289,.318,sand],[.019,.288,-2.628,.231,cream],
    [.004,.307,-2.772,.029,brass]],[0,1,0],.537,.039,0,5);
  tail.jewel(pal.base,0,.24,-1.428,.114,.083,.953,.049);
  tail.jewel(pal.steel,0,.277,-1.57,.153,.141,1.163,.063,0,0,.023,A1);
  tail.jewel(gold,0,.317,-1.865,.18,.197,.937,.137,0,0,.027,A2);

  h.round(cream,0,.052,.003,.718,.643,.742,.069,0,0,.038);
  h.ball(pearl,0,-.242,.144,.617,.542,.628);
  h.round(lapis,0,.311,-.229,.747,.523,.645,0,0,0,.024);
  h.group(0,.524,-.619,0,-.188,0,()=>{
    h.round(ochre,0,0,0,.841,.834,.128,0,0,0,.037);
    h.round(gold,0,0,.054,.786,.779,.125);
    for(let k=-5;k<=5;k++) {
      const a=.284*k;
      h.sweep([[.118*Math.sin(a),.118*Math.cos(a),.176,.014,ochre],
        [.657*Math.sin(a),.657*Math.cos(a),.145,.024,brass],
        [.766*Math.sin(a),.766*Math.cos(a),.111,.012,cream]],[0,0,1],1,0,0,3);
    }
    h.ball(light,0,.123,.193,.396,.396,.046);
  });
  for(const i of sides) {
    // The dark kohl sweeps beneath the eye and splits toward the nape.
    h.sweep([[.097*i,.168,.668,.071,indigo],[.366*i,.143,.516,.247,indigo],
      [.632*i,.079,.357,.199,indigo],[.791*i,.093,-.154,.024,indigo]],
      [0,0,1],.926,.014);
    frond(h,[.489*i,.113,.627],[.583*i,-.077,.528],[.632*i,-.343,.359],
      .119,indigo,lapis,[0,0,1],.014);
    ringEye(h,i*.418,.132,.594,.284,i*.636,.19);
    h.sweep([[.052*i,.228,.847,.083,indigo],[.347*i,.39,.785,.109,gold],
      [.657*i,.528,.283,.092,light],[.81*i,.297,-.317,.074,brass]],
      [0,0,1],.858,.017);
    for(let j=0;j<3;j++) {
      const z=-.048-j*.186;
      h.sweep([[.511*i,.492,z,.09,brass],[.697*i,.384,z,.148,j%2?teal:lapis],
        [.742*i,.021,z-.246,.149,j%2?aqua:lapis],[.787*i,-.197,z-.479,.14,j%2?teal:blue],
        [.883*i,-.217,z-.816,.078,brass],[.927*i,-.164,z-.929,.024,gold]],
        [i,.287,0],.613,.015,0,5);
      frond(h,[.286*i,-.278,.541-j*.133],[.461*i,-.474,.576-j*.17],
        [.493*i,-.681,.327-j*.2],.176,cream,j===2?sand:pearl,[0,0,1],.013);
    }
  }
  h.sweep([[0,-.108,.644,.203,indigo],[0,-.237,.901,.179,ink],
    [0,-.263,1.126,.094,honey],[0,-.329,1.23,.016,gold]],[1,0,0],1.284,.019);
  h.sweep([[0,.117,.567,.192,honey],[0,.124,.877,.271,gold],
    [0,.088,1.179,.218,light],[0,-.047,1.337,.128,brass],
    [0,-.241,1.377,.011,ochre]],[1,0,0],1.192,.027);
  for(const i of sides) h.ball(umber,.219*i,.148,1.037,.049,.04,.09,.092,-.311*i);
  amulet(h,0,.508,.704,.145);
  largeHelm(h,pal,.732,.196,.672);
}
