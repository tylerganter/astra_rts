import * as T from "three";
import {
  Form,PI,TAU,sides,quat,matrix,dark,ink,violet,milk,sun,mango,jade,hot,
  palettes,W1,W2,A1,A2,W1ONLY,W0,alloy,pearl,gold,
  eye,ringEye,frond,cap,shoes,overcoat,plate,mantle,shield,helmet,largeHelm,blade,star
} from "./creature-kit.js";
import {face,steed} from "./court-kin.js";
import {jelly,leviathan} from "./elementals.js";
import {smith,phoenix} from "./desert.js";
import {festivalHero} from "./festival-heroes.js";
import {heroModels} from "./hero-models.js";
export {creaturePaint,equip} from "./creature-kit.js";

const rose="#ff3b78",lemon="#ffed53",meadow="#63e994",bud="#c2f64a",leaf="#139c87";
// The mantle opens in front to show a faction-colored suit underneath.
function collar(b,pal,colors,y=.825,r=.41) {
  for(let j=-3;j<=3;j++) {
    const a=j*.81,x=Math.sin(a),z=-Math.cos(a);
    frond(b,[x*.17,y,z*.17],[r*x,y-.122,r*z],[x*(r+.118),y-.311,z*(r+.145)],
      .184,colors[Math.abs(j)%colors.length],pal.base,[x,.56,z],.013);
  }
}

// Every wrist meets its moving grip, even at full reach. The sleeve is a
// single instanced part pointing along +Z, with its elbow dipped slightly.
function bracer(arm,pal,archer) {
  arm.sweep([[0,0,-.058,.121,pal.shade],[0,-.033,.213,.13,pal.base],
    [0,-.106,.43,.103,pal.shade],[0,-.098,.586,.117,pal.silk],
    [0,-.066,.788,.089,pal.shade],[0,-.032,.842,.098,pal.accent],
    [0,-.016,.904,.082,pal.accent],[0,0,1,.063,pal.light]],[0,1,0],1,.017,0,5);
  if(!archer) arm.jewel(pal.steel,0,-.019,.67,.117,.101,.236,-.161,0,0,.012,A1);
}

function flower(model,pal,w) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);overcoat(b,pal);
  if(!pal.faction) {
    // The overlapping petals curl clockwise around a single huge eye.
    for(let j=0;j<10;j++) {
      const a=j*TAU/10+.052*Math.sin(j*3.7),r=j%2?.66:.703;
      h.group(0,0,0,0,0,a,()=>{
        h.sweep([[0,.258,-.093,.084,"#c42867"],[-.023,.403,-.028,.166,rose],
          [.021,r-.109,.027,.156,hot],[.071,r-.031,.022,.101,"#ff7796"],
          [.089,r,.006,.026,hot]],[0,0,1],.72,.022);
      });
    }
    h.round(jade,0,0,.049,.399,.404,.32,0,0,0,.027);
    ringEye(h,0,.099,.289,.257,0,.116);
    h.ball(ink,0,-.198,.329,.129,.071,.048,0,0,-.104);
    for(const i of sides) {
      h.ball(milk,.04*i,-.174,.374,.03,.031,.014);
      h.ball(rose,i*.225,-.156,.286,.056,.035,.031,0,i*.43);
      frond(b,[i*.12,.732,-.066],[i*.314,.793,-.195],[i*.615,.88,-.398],.159,leaf,meadow);
      b.ball(milk,.234*i,.684,.21,.224,.138,.175,.044,0,-.42*i,.019);
      b.ball(rose,.267*i,.697,.359,.047,.054,.022);
    }
    h.ball(hot,.006,-.232,.372,.054,.02,.014);
  } else face(model,pal,"sword");
  helmet(h,pal,"sword");
  // A crescent cutlass with a split flame tip on the second weapon upgrade.
  b.ball(pal.shade,-w*.323,.649,.209,.149,.184,.142,0,0,0,.027);
  s.ball(pal.light,0,0,0,.13,.14,.147,0,0,0,.026);
  s.line(ink,[0,-.21,0],[0,.21,0],.055);
  s.ball(mango,0,.148,0,.088,.081,.242,.2,0,0,.019);
  // The blade runs all the way to its tip. A curling wave and a hooked
  // scimitar pick out the two elemental courts without changing weapon reach.
  const tide=pal.faction===2,dune=pal.faction===3;
  const spine=[[-.07,.17],[.018,.43],[.047,.71],[.01,.946],[-.076,1.177],
    tide?[-.249,1.443]:dune?[-.207,1.506]:[-.31,1.49]];
  const bevel=[[-.041,1.264],[.08,1.053],[.132,.762],[.103,.481],[.018,.17]];
  const tip=tide?[[.002,1.414],[.123,1.328],[.188,1.202],[.241,1.072]]:
    dune?[[.102,1.365],[.207,1.146],[.208,1.063],[.298,1.117]]:[[-.02,1.342],[.183,1.137]];
  blade(s,[...spine,...tip,[.285,.834],[.256,.516],[.118,.17]],.111,milk,.025,W0);
  blade(s,[...spine,...bevel],.127,tide?"#87e7eb":dune?"#ffb44a":"#ffe382",0,W0);
  for(const i of sides) s.jewel(pal.base,i*.091,.192,.013,.056,.098,.08,0,0,0,.01,W0);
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
  if(!pal.faction) {
    h.round(lemon,0,0,-.012,.437,.377,.351,0,0,0,.031);
    h.ball(sun,0,-.115,.14,.352,.219,.239);
    h.ball(ink,0,-.177,.348,.18,.107,.058,0,0,.097);
    h.ball(hot,.021,-.222,.392,.082,.049,.018);
    collar(b,pal,[rose,violet,hot]);
    b.ball(lemon,-w*.271,.57,.221,.126,.15,.12);
    for(const i of sides) {
      ringEye(h,i*.194,.063,.242,.197,i*.39,.14);
      for(let j=0;j<3;j++) {
        frond(h,[.254*i,-.027-j*.03,.017],[.381*i,-.015-j*.064,.024-j*.064],
          [i*(.58-j*.064),.022-j*.123,-.163-j*.069],.082,lemon,sun,[0,.3,1],.012);
      }
      h.ball(milk,i*.042,-.122,.399,.029,.038,.022);
      h.ball(hot,.279*i,-.114,.232,.054,.029,.032,0,.46*i);
    }
    h.ball(hot,0,-.068,.381,.057,.037,.043,0,0,0,.011);
    b.ball(milk,0,.427,-.348,.136,.135,.14,0,0,0,.017);
    // The ears are continuous ribbons, bent at the tips like a hare in a gust.
    ear.sweep([[0,0,-.018,.08,lemon],[0,.212,-.031,.134,sun],[0,.449,-.118,.156],
      [0,.619,-.298,.151],[0,.68,-.53,.116],[0,.591,-.726,.083],[0,.525,-.827,.025]],
      [1,0,0],.957,.023);
    ear.sweep([[0,.049,.047,.034,hot],[0,.282,.063,.078],[0,.513,-.047,.089],
      [0,.698,-.268,.085],[0,.758,-.52,.065],[0,.638,-.714,.01]],[1,0,0],.93);
  } else face(model,pal,"pike");
  helmet(h,pal,"pike");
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

function hood(h,fabric,trim) {
  h.round(fabric,0,0,-.039,.426,.438,.405,0,0,0,.034);
  h.ball(trim,0,-.036,.173,.357,.324,.224);
  h.round(dark,0,-.031,.219,.344,.303,.203);
  for(const i of sides) {
    h.ball(sun,i*.121,-.011,.404,.052,.101,.025,.068,.37*i,.186*i);
    h.ball(milk,i*.113,.028,.424,.022);
  }
}
// Outer limb profiles in local Z,Y. Repeat each cut on the quiver flights
// so an archer turning away still shows the faction and research rank.
const bowTrims=[
  [ // Bloom • thorn, venom
    ["#11bb71","#8fff75",[[.077,.209],[.266,.283],[.312,.368],[.387,.564],[.176,.49],[.041,.359]]],
    ["#41e340","#d4ff42",[[.068,.204],[.232,.253],[.378,.39],[.28,.386],[.349,.622],[.228,.568],[.115,.473],[.08,.6],[.014,.401]]]
  ],
  [ // Gloam • crescent, hex
    ["#9757e9","#eddaff",[[.342,.163],[.223,.264],[.197,.38],[.24,.521],[.341,.606],[.158,.551],[.067,.434],[.075,.314],[.167,.208]]],
    ["#6f34ff","#ffc5ff",[[.335,.145],[.189,.295],[.154,.402],[.201,.53],[.322,.658],[.119,.565],[.015,.414],[.086,.266],[.163,.201]]]
  ],
  [ // Tide • static, lightning
    ["#2289ef","#8beaff",[[.063,.215],[.268,.288],[.241,.366],[.372,.389],[.147,.624],[.187,.467],[.044,.419]]],
    ["#075bff","#30fff7",[[.053,.165],[.34,.324],[.263,.376],[.406,.451],[.125,.677],[.19,.494],[.023,.431],[.132,.338]]]
  ],
  [ // Canta • ember, fire
    ["#ff6f29","#ffc343",[[.055,.234],[.169,.208],[.266,.248],[.315,.341],[.285,.422],[.322,.567],[.197,.505],[.09,.431]]],
    ["#ff3035","#ff9918",[[.058,.224],[.237,.217],[.359,.341],[.388,.489],[.306,.413],[.291,.533],[.316,.662],[.157,.556],[.127,.446],[.053,.523],[.036,.377]]]
  ]
];

function leafArcher(model,pal,w) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);overcoat(b,pal,false);
  if(!pal.faction) {
    hood(h,leaf,bud);
    collar(b,pal,[leaf,bud,meadow]);
    // A mantle of hanging leaves and a living coral twig through the hood.
    for(const i of sides) {
      for(let j=0;j<4;j++) {
        const z=.161-j*.138;
        frond(h,[.156*i,.337,z],[.384*i,.173-.033*j,z-.045],
          [(.517+.041*j)*i,-.087-.04*j,z-.183],.161,j%2?meadow:leaf,j%2?bud:meadow,[.65*i,1,.64],.017);
      }
      frond(h,[0,.319,.151],[.124*i,.277,.319],[.241*i,.104,.381],.104,meadow,bud,[0,.6,1]);
      frond(h,[.174*i,.236,.155],[.331*i,.12,.239],[.393*i,-.163,.227],.103,leaf,bud,[.41*i,0,1]);
      frond(h,[0,.341,-.118],[.171*i,.423,-.271],[.265*i,.532,-.469],.093,meadow,bud);
    }
    frond(h,[-.024,.328,.17],[-.034,.266,.335],[.057,.114,.437],.085,meadow,bud,[0,0,1]);
    h.curve(hot,[[-.22,.21,.08],[-.319,.46,-.046],[-.545,.608,-.189],[-.549,.69,-.214]],.04,.011,0,5);
    h.curve(hot,[[-.319,.46,-.046],[-.337,.618,-.103],[-.276,.718,-.169]],.035,.01,0,4);
    h.curve(hot,[[-.345,.487,-.088],[-.527,.424,-.121],[-.659,.449,-.195]],.037,.01,0,4);
  } else face(model,pal,"bow");
  // The nock, shaft and point stay the same size on every bow. Color the
  // point, then put the enchantment on the limbs and quiver instead.
  s.line(milk,[0,0,-.398],[0,0,.667],.032);
  const trims=bowTrims[pal.faction];
  const point=(color,tier)=>s.jewel(color,0,0,.694,.082,.066,.191,0,0,0,.015,tier);
  point(pal.edge,W0);
  s.ball(pal.base,0,-.083,.149,.119,.107,.136,0,0,0,.025);
  s.ball(pal.light,0,0,-.386,.088,.101,.102,0,0,0,.016);
  s.curve(pal.base,[[0,-.693,-.18],[0,-.428,.089],[0,0,.152],[0,.446,.087],[0,.697,-.18]],.061,.025,W0);
  b.line(pal.edge,[-w*.25,.37,-.243],[-w*.303,.922,-.331],.112,.126,.021,W0);
  for(const i of sides) {
    s.line(milk,[0,.664*i,-.162],[0,0,-.385],.019);
    s.ball(pal.light,0,.688*i,-.174,.079,.071,.071,0,0,0,.017,W0);
    b.line(sun,[-w*.301,.804,-.342],[-w*.35+i*.069,1.138,-.391],.025,.025,0,W0);
    b.ball(pal.accent,-w*.35+i*.069,1.148,-.411,.051,.098,.045,0,0,0,0,W0);
    if(pal.faction===1 || pal.faction===3) {
      s.sweep([[0,.623*i,-.117,.063,pal.base],[0,.734*i,-.212,.073],
        [0,.793*i,-.18,.056],[0,.797*i,-.096,.046],[0,.744*i,-.073,.023]],
        [1,0,0],.817,.014,W0,5);
    }
  }

  // Tide's shell helmet overhangs the shoulders. Cant the quiver outward
  // to leave the forked flights visible above its rim.
  const offset=pal.faction===2?.2:0;
  b.line(pal.enamel,[-w*.22,.417,-.236],[-w*.51,1.046,-.581-offset],.136,.191,.024,W1);
  for(const [rank,[edge,fill,vane]] of trims.entries()) {
    const tier=rank?W2:W1ONLY;
    point(fill,tier);
    // A folded plume and paired flights keep the upgrade visible from behind.
    b.line(edge,[-w*.458,.923,-.517-offset*.8],[-w*.515,1.06,-.598-offset],.196,.2,.014,tier);
    frond(h,[0,.241,-.275],[0,.506,-.522],[0,.722,-.859],.16,edge,fill,[1,0,0],.017,tier);
    for(const i of sides) {
      const x=-w*(.578+i*.081),z=-.702+i*.114-offset*1.45;
      b.line(milk,[-w*.5,1.012,-.574-offset],[x,1.363+offset*.6,z],.031,.031,.009,tier);
      b.group(x,1.329+offset*.6,z,0,-.415,w*.261,()=>{
        blade(b,vane.map(([z,y])=>[(z-.186)*.68,(y-.386)*.65]),.107,fill,.013,tier);
      });
      // The string meets the inside of the recurve. Keep the ornaments on
      // the outer edge so the gap between the string and limb stays open.
      s.sweep([[0,.018*i,.149,.062,pal.enamel],[0,.216*i,.174,.091,edge],
        [0,.384*i,.132,.079,fill],[0,.54*i,.028,.067,edge],
        [0,.664*i,-.162,.05],[0,.756*i,-.146,.056,fill],
        [0,.788*i,-.042,.016,pearl]],[1,0,0],.83,.019,tier);
      blade(s,vane.map(([z,y])=>[z,i*y]),.11,edge,.015,tier);
      blade(s,vane.map(([z,y])=>[.055+z*.683,(.1+y*.738)*i]),.142,fill,0,tier);
      s.jewel(pal.faction===3?sun:pearl,0,.343*i,.167,.091,.107,.036,.26*i,0,0,0,tier);
      if(pal.faction===1 && rank) s.jewel(fill,0,.391*i,.309,.076,.121,.083,0,0,0,.012,tier);
      s.jewel(pearl,0,.599*i,-.061,.069,.067,.073,0,0,0,0,tier);
    }
  }
  // Small catches of light on the arrowhead and lower string.
  s.group(0,.721,-.167,w*PI*.5,-.68,.11,()=>star(s,0,0,0,.117,pearl,0,W1ONLY));
  s.group(0,.071,.641,w*PI*.5,-.68,-.18,()=>star(s,0,0,0,.081,trims[0][1],0,W1ONLY));
  const [edge,fill]=trims[1];
  for(const [z,y] of [[.676,-.031],[-.162,-.698]]) {
    if(!pal.faction) {
      s.sweep([[0,y,z,.022,pearl],[0,y-.107,z,.057,fill],
        [0,y-.159,z,.049,edge],[0,y-.185,z,.01]],[1,0,0],.95,.009,W2);
      s.ball(pearl,w*.039,y-.098,z,.021,.034,.019,0,0,0,0,W2);
    } else if(pal.faction===1) {
      s.jewel(edge,0,y-.09,z,.062,.091,.066,0,0,0,.009,W2);
      s.jewel(fill,0,y-.09,z,.074,.058,.035,0,0,0,0,W2);
    } else if(pal.faction===2) {
      blade(s,[[z+.061,y],[z-.069,y-.095],[z,y-.095],[z-.033,y-.181],
        [z+.085,y-.064],[z+.016,y-.064]],.061,fill,.008,W2);
    } else {
      s.sweep([[0,y,z,.056,edge],[0,y+.08,z-.056,.046,fill],
        [0,y+.136,z-.092,.008,sun]],[1,0,0],.94,.009,W2);
      s.jewel(sun,0,y+.154,z-.158,.034,.046,.028,0,0,0,0,W2);
    }
  }
}

function shell({body:b,stalk,foot},pal) {
  // Overlapping scallops move under the shell in one instanced batch.
  foot.sweep([[0,0,-.272,.211,pal.shade],[0,0,-.107,.516,pal.shade],
    [0,0,.093,.531,pal.base],[0,0,.24,.283,pal.light]],[0,1,0],.392,.018,0,6);
  b.ball(pal.base,0,.401,.072,.483,.284,1.06,0,0,0,.034);
  b.ball(pal.base,0,.669,.727,.412,.522,.398,.37,0,0,.035);
  b.ball(pal.light,0,.667,.895,.369,.341,.32);
  b.ball(ink,0,.661,1.211,.174,.098,.052);
  b.ball(hot,.013,.627,1.249,.107,.051,.031);
  for(const i of sides) b.ball(milk,i*.056,.721,1.259,.034,.03,.018);
  for(const i of sides) {
    b.jewel(pal.accent,.293*i,.907,.856,.141,.369,.144,-.58,0,-.63*i,.021);
    b.ball(mango,.298*i,.638,1.104,.072,.044,.046);
  }
  b.ball(rose,0,.836,-.326,.547,.646,.71,0,0,0,.043);
  for(const i of sides) {
    b.round("#ff966e",.447*i,.859,-.334,.126,.465,.487);
    const trail=[];
    for(let j=0;j<=14;j++) {
      const a=j*.676,r=.41-.024*j;
      trail.push([( .473+.126*Math.sqrt(Math.max(0,1-(r/.47)**2)) )*i,.86+Math.sin(a)*r,-.333+Math.cos(a)*r]);
    }
    b.curve("#fe3768",trail,.063,.016,0,25);
    for(let j=0;j<3;j++) frond(b,[.294*i,.746,-.6],[.432*i,.775+.139*j,-.961],
      [.415*i,.721+.252*j,-1.335+.092*j],.126,bud,milk,[i,.055,0],.018);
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
  stalk.sweep([[0,0,0,.097,pal.shade],[0,.221,.05,.081,pal.base],
    [0,.397,.119,.059,pal.base],[0,.589,.186,.101,pal.base]],[1,0,0],1,.016);
  ringEye(stalk,0,.626,.205,.197,.12,.557);
}

function cavalry(model,pal,w) {
  const {body:b,head:h,weapon:s,flail,scarf}=model;
  if(pal.faction) steed(model,pal);
  else shell(model,pal);
  b.sweep([[0,1.179,-.17,.335,pal.silk],[0,1.386,-.204,.298,pal.shade],
    [0,1.451,-.182,.31,sun],[0,1.527,-.149,.279,mango],[0,1.717,-.093,.351,pal.base],
    [0,1.811,-.074,.302,pal.shade],[0,1.955,-.048,.169,ink]],[0,0,1],.926,.024);
  b.jewel(pal.accent,0,1.643,.193,.125,.177,.07,0,0,0,.015);
  for(const i of sides) {
    // Crooked knees hug the saddle. Stirrup plates hang clear of the flanks.
    b.sweep([[.192*i,1.317,-.195,.174,pal.shade],[.439*i,1.217,.048,.153,pal.silk],
      [.582*i,1.091,.119,.14,pal.silk],[.629*i,.873,-.07,.099,dark],
      [.653*i,.827,.092,.083,pal.accent]],[i,0,0],.795,.019,0,5);
    b.jewel(pal.accent,i*.647,1.102,.116,.068,.153,.139,.18,0,0,.014);
    b.jewel(pal.steel,i*.325,1.737,-.038,.243,.192,.269,0,0,0,.019,A1);
    b.jewel(gold,i*.394,1.826,-.093,.143,.323,.158,-.512,0,-i*.612,.011,A2);
  }
  b.ball(pal.light,-w*.276,1.444,.414,.094,.105,.125,0,0,0,.014);
  b.curve(ink,[[-w*.374,1.019,.763],[-w*.252,1.411,.429],[w*.197,1.193,.646],
    [w*.371,1.01,.743]],.033,.009,0,5);
  if(!pal.faction) {
    hood(h,violet,"#b353ea");
    h.sweep([[0,.194,-.116,.357,violet],[0,.444,-.245,.309],[0,.596,-.453,.227],
      [0,.581,-.679,.166],[0,.437,-.798,.131],[0,.279,-.744,.083],[0,.269,-.655,.051]],[1,0,0],.781,.029);
    h.ball("#b271f6",0,.266,-.668,.132,.111,.13,0,0,0,.021);
  } else face(model,pal,"horse");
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
  scarf.curve(pal.light,[[0,-.061,0],[0,.031,-.32],[0,-.083,-.782],[0,-.068,-1.27]],.059);
  scarf.add(ribbon,matrix(-.074,-.064,-.053,1.186,1.394,1,quat(-.154,PI/2,0)),pal.enamel,.035,A1);
  scarf.add(ribbon,matrix(.022,-.04,-.095,1.249,1.413,.866,quat(.258,PI/2,0)),pal.gem,.037,A2);
  b.ball(pal.base,w*.327,1.493,.033,.183,.114,.293,.28);
}

function sage(model,pal,w) {
  const {body:b,head:h,leg,weapon:s,orb}=model;
  cap(b,[[0,.201,-.11,.003,violet],[0,.201,-.11,1.035,violet],[0,.245,-.11,1.089,hot],
    [0,.319,-.11,1.074,hot],[0,.381,-.11,1.021,violet],[0,1.276,.01,.542,"#562c94"]],1,.04);
  b.sweep([[0,.363,.126,.588,pal.shade],[0,.572,.238,.686,pal.base],
    [0,.956,.238,.741,pal.base],[0,1.236,.138,.626,pal.shade],[0,1.54,.088,.37,pal.base]],
    [0,0,1],.827,.032);
  b.ball(milk,0,.888,.465,.574,.518,.413);
  for(const i of sides) {
    frond(b,[i*.186,1.088,.744],[i*.414,.794,.717],[i*.784,.294,.728],
      .217,violet,rose,[0,0,1],.021);
    frond(b,[i*.533,1.226,.382],[i*.768,1.339,.042],[i*1.249,1.486,-.222],
      .228,meadow,bud,[0,0,1],.021);
  }
  for(let i=0;i<10;i++) {
    const a=TAU*i/10;
    b.ball(sun,.766*Math.sin(a),1.092,.766*Math.cos(a),.283,.21,.281,0,a,0,.027);
    b.ball(hot,.721*Math.sin(a),1.229,.721*Math.cos(a),.238,.18,.211,0,a,0,.024);
  }
  b.jewel(ink,0,.857,.892,.155,.208,.088);
  b.jewel(sun,0,.857,.967,.134,.167,.066);
  b.ball(pal.base,-w*.764,.898,.433,.219,.296,.272,.36,0,0,.032);
  leg.ball(pal.shade,0,.461,-.266,.363,.417,.444,.79,0,0,.037);
  leg.ball(pal.base,0,.193,.01,.358,.209,.49,0,0,0,.032);
  for(let i=-1;i<=1;i++) leg.ball(pal.base,i*.148,.106,.33,.116,.101,.226,0,i*.3,0,.022);

  h.ball(jade,0,0,0,1.079,.625,.711,0,0,0,.055);
  h.ball(milk,0,-.283,.201,.901,.378,.577);
  h.ball(ink,0,-.064,.726,.3,.19,.084);
  h.ball(hot,0,-.108,.787,.187,.082,.051);
  for(const i of sides) {
    h.ball(jade,i*.56,.269,.244,.417,.385,.362,0,0,0,.03);
    eye(h,.56*i,.29,.485,.316,sun,.39*i,.316);
    h.ball(ink,i*.067,.201,.674,.037);
    h.ball(hot,i*.834,-.043,.442,.124,.107,.059,0,i*.77);
    h.ball(hot,i*.948,-.135,.272,.066,.069,.048);
    h.ball(rose,i*.704,-.134,.523,.057,.047,.049);
  }
  eye(h,0,.372,.502,.189,sun,0,.316);
  // Tall flopped witch's hat with sandy stars.
  h.group(0,.611,-.136,0,-.096,.084,()=>cap(h,[
    [0,-.023,0,.001,violet],[0,-.023,0,1.127,"#622895"],[0,.043,0,1.24,violet],
    [0,.107,0,1.241,hot],[0,.168,0,1.142,hot],[0,.185,0,.898,"#c64292"],
    [0,.229,0,.825,violet],[-.037,.422,-.043,.651,"#6435ab"],[-.147,.732,-.109,.455,violet],
    [-.31,.946,-.168,.306,"#b05bea"],[-.466,1.03,-.19,.097,violet]
  ],.801,.044));
  h.sweep([[-.189,1.21,-.219,.266,violet],[-.471,1.38,-.34,.285,violet],
    [-.771,1.433,-.287,.216,"#ad5ce5"],[-.973,1.274,-.189,.146,violet],[-.918,1.074,-.172,.074,violet],
    [-.821,1.081,-.17,.04,violet]],[0,0,1],.841,.029);
  h.ball(sun,-.831,1.043,-.138,.104,.101,.111,0,0,0,.022);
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
  h.group(0,1.078,.359,.03,-.645,.2,()=>star(h,0,0,.026,.199));
  for(const i of sides){
    h.group(i*.493,.978,-.03,i*1.136,-.61,.27,()=>star(h,0,0,.087,.157));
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
  star(orb,0,0,0,.312,sun);
  orb.ball(sun,0,0,0,.104);
}

function mushroom(model,pal) {
  const {body:b,head:h,weapon:s,leg}=model;
  shoes(leg,pal);
  b.ball(pal.base,0,.586,0,.438,.391,.438,0,0,0,.041);
  b.ball(violet,0,.534,.177,.264,.216,.252);
  collar(b,pal,[hot,meadow,"#ffbdc3"],.887,.445);
  for(let i=0;i<8;i++) {
    const t=TAU*i/8;
    b.ball(milk,.336*Math.sin(t),.868,.319*Math.cos(t),.151,.108,.162,0,t,0,.016);
  }
  h.round(violet,0,-.063,.036,.466,.414,.439,0,0,0,.032);
  for(const i of sides) {
    ringEye(h,i*.211,-.001,.337,.172,i*.287,.125);
    h.ball("#642b8e",i*.211,.092,.403,.192,.079,.114,0,.286*i,.326*i,.011);
    h.ball(hot,i*.308,-.16,.326,.077,.043,.031,0,.48*i);
    h.line(milk,[i*.081,-.194,.441],[i*.102,-.296,.415],.046,0,.008);
    b.ball(pal.steel,i*.389,.721,.061,.216,.249,.297,.156,0,0,.027,A1);
    b.jewel(gold,i*.487,.762,.027,.129,.292,.164,-.327,0,-i*.682,.02,A2);
  }
  h.ball(ink,0,-.211,.421,.127,.066,.048);
  // Puffball beret, ring of creamy spots following its surface.
  h.group(0,.213,-.041,0,-.106,.091,()=>{
    cap(h,[[0,.071,0,.003,pal.base],[0,.004,0,.646,"#ffacc1"],[0,.022,0,.711,hot],
      [0,.058,0,.722,rose],[0,.179,0,.682,"#ff514a"],[0,.338,0,.546,"#ff7156"],
      [0,.457,0,.382,"#f3464a"],[0,.549,0,.163,rose],[0,.566,0,.001,rose]],.973,.027);
    for(let j=0;j<12;j++) {
      const a=j*TAU/12,x=Math.sin(a),z=Math.cos(a);
      h.line(milk,[.34*x,.027,.34*z],[.667*x,.006,.646*z],.014,.022);
      if(j%2===0) h.ball(milk,.561*x,.305,.546*z,.115,.124,.042,-.713,a,0,.011);
      else if(j%4===1) h.ball(milk,.28*x,.485,.272*z,.123,.128,.044,-1.139,a,0,.011);
    }
  });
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
  s.round(ink,0,0,0,.332,.331,.336,0,0,0,.025);
  s.ball(violet,.093,.179,.243,.082,.073,.051);
  for(const i of sides) s.ball(pal.base,i*.269,-.019,.116,.101,.142,.148,0,0,0,.024);
  s.line(sun,[0,.266,0],[.049,.348,.036],.094);
  s.curve(milk,[[.049,.348,.036],[.186,.498,.152],[.389,.538,.191]],.03,.009,0,5);
  star(s,.389,.538,.191,.182,mango,.28);
  star(s,.389,.538,.213,.108,sun,.28);
}

function dragon(model,pal) {
  const {body:b,head:h,jaw,tail,fin,wingL,wingR}=model;
  b.ball(pal.base,0,0,-.166,.663,.563,1.084,.139,0,0,.051);
  b.ball(milk,0,-.221,.237,.566,.432,.881,.173);
  b.ball(jade,0,.424,.686,.517,.893,.631,.444,0,0,.044);
  // Pale, overlapping belly plates echo the stripes down the portrait's neck.
  for(let j=0;j<5;j++) {
    b.ball(milk,0,-.266+.244*j,.775+.162*j-.017*j*j,.49-.022*j,.261,.452,.329,0,0,.022);
    frond(b,[0,.229,.68-j*.31],[0,.519-.081*j,.588-j*.31],
      [0,.811-.071*j,.153-j*.31],.216,j%2?hot:rose,j%2?mango:sun,[1,0,0],.028);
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
  tail.ball(pal.base,0,0,0,.513,.456,.584,0,0,0,.04);
  tail.ball(milk,0,-.134,0,.398,.342,.488);
  tail.ball(sun,0,.458,-.056,.116,.349,.19,-.61,0,0,.018);
  tail.line("#104997",[0,0,.143],[0,0,-.266],.547,.58,.043,A1);
  tail.line(alloy,[0,0,.154],[0,0,.059],.599,.584,.024,A1);
  tail.jewel(gold,0,.397,-.173,.332,.568,.214,-.612,0,0,.022,A2);
  for(const i of sides) {
    tail.ball(hot,i*.448,.083,-.155,.161,.104,.338,.114,-i*.42,0,.014);
    for(let j=0;j<3;j++) {
      frond(fin,[.08*i,0,-.09],[i*(.211+j*.093),.037*j,-.532+.072*j],
        [i*(.368+j*.223),.097+j*.069,-1.178+.294*j],.154,j%2?hot:jade,j%2?lemon:rose,[0,1,0],.022);
    }
  }
  frond(fin,[0,.031,-.079],[0,.074,-.637],[0,.22,-1.481],.207,lemon,milk,[0,1,0],.032);

  // Axolotl frills, forked antlers and an independently opening jaw.
  h.ball(jade,0,0,.061,.749,.581,.741,.016,0,0,.051);
  h.ball(ink,0,-.172,.751,.541,.147,.669);
  h.ball(jade,0,.026,.719,.568,.279,.729,.037,0,0,.024);
  jaw.ball(jade,0,0,.497,.512,.167,.66,0,0,0,.029);
  jaw.ball(ink,0,.089,.497,.459,.135,.625);
  jaw.ball(hot,0,.16,.523,.345,.092,.506);
  for(const i of sides) {
    for(let j=0;j<4;j++) {
      const zz=.594+j*.206,offset=i*(.523-.018*j*j);
      h.line(milk,[offset,-.116,zz],[offset,-.347-(j%2)*.096,zz-.061],.09,0,.013);
      jaw.line(milk,[offset*.893,.079,zz-.279],[offset*.917,.292,zz-.32],.067,0,.011);
    }
    h.ball(dark,.192*i,.19,1.169,.047,.041,.073,.391);
    h.ball(jade,i*.462,.282,.224,.368,.361,.349,0,0,0,.019);
    ringEye(h,i*.528,.308,.427,.262,i*.653,.347);
    frond(h,[.239*i,.477,.588],[.508*i,.582,.471],[.904*i,.659,.138],
      .089,leaf,lemon,[0,.562,1],.017);
    // Serrated frills fan out in three ruffs. The outer two stay visible
    // when the wing rises across the body.
    for(let j=0;j<7;j++){
      const dy=(j-3)*.28;
      const x=i*(1.018-.143*dy*dy),y=dy+.011,z=-.611-.173*(j%2);
      frond(h,[.394*i,.041,.025],[x*.805,y*.58,-.348],[x,y,z],.176,
        j%2?rose:mango,j%2?hot:sun,[i,.11,.97],.021);
      frond(h,[.394*i,.029,.056],[x*.679,y*.476,-.105],[x*.861,y*.873,z*.537],.165,
        j%2?mango:lemon,sun,[i,.11,.97],.019);
    }
    h.sweep([[.251*i,.313,-.156,.076,rose],[.306*i,.625,-.222,.103,rose],
      [.396*i,.851,-.476,.083,hot],[.517*i,.992,-.816,.071,hot],
      [.405*i,1.071,-1.036,.058,hot],[.281*i,1.193,-1.171,.021,milk]],[i,0,0],.83,.02);
    h.curve(hot,[[.384*i,.838,-.471],[.564*i,1.015,-.437],[.601*i,1.184,-.506]],.064,.014,0,5);
    h.curve(hot,[[.509*i,.98,-.812],[.691*i,.997,-.776],[.847*i,1.073,-.928]],.055,.014,0,5);
    h.jewel(alloy,.391*i,.124,.997,.249,.147,.432,.345,0,0,.026,A1);
    h.curve(sun,[[.596*i,.376,-.136],[.724*i,.692,-.513],[.974*i,.873,-.729]],.091,.026,A2,6);
  }
  largeHelm(h,pal,.694,.31,.684);
  h.jewel(sun,0,.573,.083,.161,.111,.218,0,0,0,.014);
  for(const i of sides) {
    const f=i===1?wingR:wingL;
    const stack=[milk,sun,mango,rose,"#c66cea",pal.base,jade,hot];
    for(let j=7;j>=0;j--) {
      // Long primary feathers bend back at the tips, above two shorter rows.
      const a=.942+j*.197,len=2.84-.102*j;
      const x=i*Math.sin(a)*len,z=Math.cos(a)*len-.191,y=.157-j*.014;
      f.sweep([[.241*i,.114,-.07,.138,pal.base],[x*.394,y,z*.391,.29,stack[(j+6)%8]],
        [x*.686,y+.014,z*.691,.351,stack[j]],[x*.914,y+.043,z*.912-.123,.221,stack[j]],
        [x,y+.06,z-.263,.024,milk]],[0,1,0],.302,.031);
      frond(f,[.276*i,.153,-.13],[x*.568,y+.153,z*.552],[x*.838,y+.134,z*.823-.093],
        .211,stack[(j+2)%8],stack[(j+1)%8],[0,1,0],.023);
      frond(f,[.256*i,.31,-.05],[x*.359,y+.279,z*.371],[x*.612,y+.226,z*.613-.108],
        .165,pal.base,j%2?pal.light:pal.base,[0,1,0],.021);
    }
    f.curve(pal.base,[[0,.074,0],[.826*i,.259,.479],[1.341*i,.325,.737],[2.211*i,.206,1.269]],.127,.038);
    f.curve(alloy,[[.112*i,.113,.11],[.826*i,.313,.483],[1.498*i,.338,.868],[2.286*i,.261,1.266]],.229,.031,A1,6);
    for(let j=0;j<3;j++) {
      const x=(.577+j*.466)*i,z=.221+j*.282;
      f.jewel(pal.enamel,x,.502,z,.351,.177,.617,.077,.627*i,0,.043,A1);
      f.jewel(pal.base,x,.601,z,.288,.149,.529,.082,.629*i,0,.017,A1);
      f.jewel(gold,x,.564,z+.415,.189,.186,.685,-.271,.392*i,0,.047,A2);
      f.jewel(sun,x,.669,z+.438,.136,.163,.618,-.266,.418*i,0,.019,A2);
    }
    f.line(milk,[1.31*i,.313,.723],[1.61*i,.417,1.317],.123,0,.02);
  }
}

function moth(model,pal) {
  const {body:b,head:h,tail,wingL,wingR,feelers}=model;
  b.ball("#df3790",0,0,-.076,.577,.542,.882,0,0,0,.041);
  for(let j=0;j<14;j++){
    const a=TAU*j/14,x=Math.sin(a),y=Math.cos(a);
    frond(b,[.219*x,.22*y,.438],[.577*x,.542*y,.271],[.68*x,.64*y,-.113],
      .235,j%2?hot:"#ffacc3",j%2?"#ff9061":"#ffe0c2",[x,y,.2],.023);
  }
  for(const i of sides) {
    b.ball(pal.steel,i*.511,.149,.059,.207,.23,.401,.124,0,0,.021,A1);
    b.jewel(sun,i*.558,.236,-.109,.151,.294,.147,-.596,0,-i*.534,.029,A2);
    // Swept forelegs and hooked claws below the forewings.
    b.sweep([[.279*i,-.211,.107,.088,violet],[.577*i,-.603,.261,.113,rose],
      [.783*i,-.556,.697,.092,hot],[.818*i,-.423,.874,.059,mango],
      [.724*i,-.332,.973,.014,lemon]],[0,1,0],1,.017,0,5);
  }
  // A folded ruff frames the star eyes.
  h.ball("#ffaac7",0,0,0,.887,.713,.698,0,0,0,.053);
  h.ball("#ffb7c9",0,.108,.099,.818,.692,.733);
  for(let i=0;i<10;i++) {
    const a=TAU*i/10;
    h.ball(i%2?hot:"#ff9fc0",.693*Math.sin(a),.527*Math.cos(a),-.237,.216,.234,.319,.014,0,0,.022);
  }
  for(const i of sides) {
    eye(h,i*.418,.18,.648,.305,jade,i*.451,.261,true);
    frond(h,[.163*i,.412,.604],[.449*i,.531,.421],[.907*i,.589,.161],
      .091,violet,rose,[0,.326,1],.018);
  }
  largeHelm(h,pal,.692,.284,.754);
  h.jewel(mango,0,-.087,.818,.092,.131,.064,0,0,0,.014);
  h.sweep([[.132,.799,.287,.021,sun],[.011,.755,.411,.058,sun],
    [-.089,.637,.536,.064,sun],[-.024,.535,.652,.059,sun],
    [.098,.54,.656,.04,sun],[.132,.643,.583,.012,sun]],[0,1,1],.78,.013);
  // Paired feather barbs share a joint, giving the antenna a soft wave
  // as the moth banks without adding another animation channel.
  for(let j=0;j<6;j++) {
    const k=(j+1)/7,x=.759*k*k,y=.307+1.118*k;
    const r=.297-.02*j;
    for(const d of sides) frond(feelers,
      [x,y,0],[x+d*r*.441+.052,y+.149,.046*d],[x+.137+d*r,y+.304-.1*d,.088*d],
      .094,rose,d===1?lemon:hot,[0,0,1],.014);
  }
  feelers.curve(mango,[[0,0,0],[.041,.549,.026],[.337,1.05,.011],[.733,1.433,.034]],.041,.011);
  tail.ball(hot,0,0,-.349,.476,.394,.633,0,0,0,.046);
  tail.ball(mango,0,0,-.766,.374,.343,.238,0,0,0,.022);
  tail.ball(hot,0,0,-.97,.267,.272,.412,0,0,0,.049);
  for(const i of sides) frond(tail,[.129*i,.012,-.643],[.306*i,.089,-1.267],
    [.462*i,.278,-1.697],.132,rose,sun,[0,1,0],.019);
  tail.line(pal.steel,[0,0,-.248],[0,0,-.543],.519,.537,.024,A1);
  tail.jewel(gold,0,.264,-.739,.285,.251,.619,.238,0,0,.033,A2);

  for(const i of sides) {
    const f=i===1?wingR:wingL;
    f.curve(pal.steel,[[.137*i,.224,.038],[.453*i,.259,.414],[.708*i,.194,.804],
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
      f.ball(pal.enamel,x,y-.06,z,1.081,.146,length*1.186,0,a,0,.066,A1);
      f.ball(pal.steel,x,y-.033,z,1.011,.142,length*1.098,0,a,0,.038,A1);
      f.jewel(gold,x*1.443,y+.062,z*1.696,.531,.169,1.215,.047,a,0,.036,A2);
      f.jewel(pal.base,x*1.446,y+.172,z*1.696,.372,.092,1.048,.057,a,0,.014,A2);
      // One curved membrane with painted rings replaces a pile of
      // overlapping spheres. Its hem is scalloped like a velvet cloak.
      f.group(x,y,z,a,0,0,()=>{
        cap(f,[[0,-.076,0,.001,rose],[0,-.063,0,.805,hot],[0,-.012,0,.911,pal.base],
          [0,.023,0,.934,rose],[0,.059,0,.831,hot],[0,.063,0,.81,mango],
          [0,.097,0,.723,sun],[0,.102,0,.711,pal.base],[0,.131,.039,.613,pal.base],
          [0,.14,.051,.602,rose],[0,.178,.111,.467,hot],[0,.185,.113,.451,lemon],
          [0,.211,.166,.359,lemon],[0,.217,.171,.341,jade],[0,.232,.194,.225,jade],
          [0,.236,.194,.221,violet],[0,.253,.205,.005,violet]],length/.903,.031);
        for(let k=-2;k<=2;k++) {
          const m=.43*k,dx=Math.cos(m)*.754*i*-j,dz=Math.sin(m)*length*.91;
          f.sweep([[dx*.702,.038,dz*.628,.132,rose],[dx,.022,dz,.207,hot],
            [dx*1.123,.051,dz*1.074,.172,mango],[dx*1.214,.047,dz*1.141,.054,milk]],
            [0,1,0],.463,.016,0,4);
        }
        f.ball(milk,-.057,.249,.292,.049);
      });
      const cx=x+.165*i, cz=z+.119*j;
      f.group(cx,y+.331,cz,a,-PI*.5,0,()=>star(f,0,0,0,.358,sun,.074,A2));
    }
  }
}


// Side controls handedness. Faction controls anatomy. Mirror opponents can
// share both the mount and the uniform cut, but fly different colors.
// Side sets the weapon hand. Faction sets the body, and its assigned
// palette distinguishes two armies fielding the same creatures.
export function creature(side,type,faction=side,slot=faction,human=false) {
  const model={body:new Form()},pal={...palettes[slot],faction};
  const make=(...parts)=>parts.forEach(k=>model[k]=new Form());
  if(heroModels[type] && human) {
    make("head","weapon","arm","forearm","leg");
    if(type==="khepri") make("scarf");
    if(type==="briar") make("robe");
    if(type==="vesper") make("lenses");
    festivalHero(type,model,pal,(side&1)?-1:1);
  } else if(heroModels[type]) {
    make("head","weapon","arm");
    if(type==="marina") make("tentacle");
    else make("leg");
    if(type==="vesper") make("tail");
    heroModels[type](model,pal,(side&1)?-1:1);
  } else if(type==="jelly") {
    make("thread");
    jelly(model,pal);
  } else if(type==="smith") {
    make("head","leg","arm","fist","weapon");
    smith(model,pal,(side&1)?1:-1);
  } else if(["dragon","moth","leviathan","phoenix"].includes(type)) {
    make("head","wingL","wingR","tail");
    if(type==="dragon" || type==="leviathan") make("jaw","fin");
    if(type==="leviathan") make("wave");
    if(type==="moth") make("feelers");
    const draw={dragon,moth,leviathan,phoenix};
    draw[type](model,pal);
  } else {
    make("head","weapon","arm");
    bracer(model.arm,pal,type==="bow");
    if(type==="horse") {
      make("flail","scarf");
      if(faction===0) make("stalk","foot");
      else make("leg");
    } else make("leg");
    if(type==="sword"||type==="pike") {
      make("cape","shield");
      mantle(model.cape,pal);
      shield(model.shield,pal);
    }
    if(type==="pike") make("ear");
    if(type==="sage") make("orb");
    const draw={sword:flower,pike:rabbit,horse:cavalry,bow:leafArcher,sage,spore:mushroom};
    draw[type](model,pal,(side&1)?1:-1);
  }
  return Object.fromEntries(Object.entries(model).map(([k,f])=>[k,f.finish()]));
}
