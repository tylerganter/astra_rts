// Core classes share a set of readable weapons and upgrade silhouettes.
// Faces and mounts are specific to their home court, even in a mirror duel.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,jade,hot,A1,A2,pearl,gold,
  dune,eye,ringEye,plate,star} from "./creature-kit.js";

const moon="#daadff", midnight="#35277d", royal="#8457ec", dusk="#bc72fb",
      sea="#157ab4", foam="#74fff5", reef="#ff725c", melon="#ffba92", sky="#41c4ef",
      crimson="#c32350";
const {mulberry,clay,ochre,sand,brass,turquoise,patina}=dune;

export function face(model,pal,role) {
  if(pal.faction===1) gloom(model,pal,role);
  if(pal.faction===2) tide(model,pal,role);
  if(pal.faction===3) duneFace(model,pal,role);
  if(pal.faction<2 || role==="horse") return;
  const b=model.body;
  // A necklace of pearls for the reef, a striped wrap for the desert.
  if(pal.faction===2) {
    for(let j=-2;j<=2;j++) b.ball(j?milk:sun,.129*j,.623+.034*j*j,.343-.029*j*j,j?.069:.089);
    for(const i of sides) b.sweep([[.163*i,.659,.131,.076,hot],[.261*i,.714,.051,.141,reef],
      [.396*i,.785,-.113,.153,melon],[.53*i,.797,-.225,.031,milk]],[0,1,1],.757,.016);
  } else {
    for(const i of sides) {
      b.sweep([[0,.607,.338,.091,patina],[.259*i,.673,.198,.155,turquoise],
        [.369*i,.67,-.088,.148,milk],[.418*i,.525,-.306,.115,ochre],
        [.439*i,.49,-.452,.114,brass],[.456*i,.492,-.491,.103,patina],
        [.485*i,.525,-.576,.081,turquoise],[.514*i,.552,-.631,.018,milk]],
        [0,1,0],.774,.019);
    }
    b.jewel(brass,0,.646,.392,.148,.155,.071,0,0,0,.015);
    b.jewel(turquoise,0,.645,.446,.087,.107,.053);
  }
}

export function steed(model,pal) {
  if(pal.faction===1) frog(model,pal);
  if(pal.faction===2) crab(model,pal);
  if(pal.faction===3) boar(model,pal);
  harness(model.body,pal);
}

// A scalloped moon is easier to spot at battle scale than a painted mark.
function crescent(h,x,y,z,r) {
  const arc=[];
  for(let k=0;k<=6;k++) {
    const a=.985+4.26*k/6;
    arc.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z]);
  }
  h.curve(sun,arc,r*.268,.012,0,8);
  star(h,x+r*.43,y+r*.11,z,r*.61,milk);
}

function grin(h,y,z,w=.128) {
  h.ball(ink,0,y,z,w,.064,.043);
  for(const i of sides) h.line(milk,[.58*w*i,y+.041,z+.039],[w*.462*i,y-.023,z+.039],.027,0);
  h.ball(hot,.012,y-.028,z+.034,w*.41,.021,.02);
}

function gaze(h,pal,r=.161,spacing=.18,y=.034,z=.261) {
  for(const i of sides) {
    eye(h,i*spacing,y,z,r,pal.base,i*.461,.191);
    h.ball(hot,i*(spacing+.107),y-r*.892,z,.071,.034,.044,0,i*.448);
  }
}

function gloom({head:h,ear},pal,role) {
  if(role==="sword"||role==="horse") {
    // Mushroom duelist and the smaller, pointy-cap frog jockey.
    const rider=role==="horse",cap=rider?pal.base:royal;
    h.ball(moon,0,-.058,.032,.419,.364,.365,0,0,0,.036);
    if(rider) eye(h,0,-.023,.314,.196,sun,0,.174);
    else gaze(h,pal,.165,.17,-.021,.315);
    grin(h,-.235,.335);
    h.ball(pal.base,0,.15,-.093,.584,.127,.524,.076,0,0,.033);
    h.ball(cap,0,.273,-.125,.606,.278,.53,.024,0,-.136,.031);
    h.ball(cap,-.092,.44,-.177,.428,.302,.388,.132,0,.358,.026);
    if(rider) h.line(pal.base,[-.141,.514,-.193],[-.301,.976,-.428],.263,.023,.03);
    for(const i of sides) {
      h.ball(milk,i*.445,.34,.193,.117,.083,.064,.33,i*.684);
      h.ball(pal.base,i*.41,.462,-.008,.088,.063,.089,0,0,-i*.79);
      h.ball(sun,i*.299,.433,-.477,.069,.079,.059,0,-i*.79);
    }
    crescent(h,-.067,.417,.343,.127);
  } else if(role==="pike") {
    h.ball(royal,0,.002,-.03,.459,.361,.396,0,0,0,.041);
    h.ball(moon,0,-.115,.15,.399,.26,.217);
    gaze(h,pal,.18,.183,.052,.259);
    grin(h,-.177,.346,.166);
    h.ball(midnight,0,-.075,.381,.089,.062,.072,0,0,0,.014);
    // The forked wings fold like enormous bat ears.
    ear.line(midnight,[0,-.038,0],[0,.763,-.362],.197,.01,.03);
    ear.line(pal.base,[0,.011,.084],[0,.634,-.229],.126,.023,.014);
    ear.jewel(moon,0,.166,.122,.067,.244,.098,-.316);
    ear.jewel(sun,0,.668,-.292,.082,.177,.086,-.415,0,0,.014);
    for(const i of sides) {
      h.jewel(midnight,i*.449,-.009,-.134,.326,.17,.232,0,0,i*.44,.022);
      h.jewel(royal,i*.413,-.137,-.126,.25,.139,.241,0,0,i*.144,.015);
    }
  } else {
    // A cowled moth with yellow eyes and a crescent brooch.
    h.ball(pal.base,0,0,-.093,.478,.471,.421,0,0,0,.034);
    h.ball(midnight,0,-.02,.032,.439,.435,.361);
    h.ball(dark,0,-.033,.191,.371,.329,.229);
    for(const i of sides) {
      h.ball(sun,i*.154,-.058,.399,.069,.138,.048,.14,i*.373,i*.259);
      h.ball(milk,i*.154,-.012,.438,.026);
      h.ball(royal,i*.432,.201,-.157,.179,.401,.179,-.638,0,-.732*i,.026);
      h.ball(moon,i*.487,.288,-.19,.104,.295,.096,-.541,0,-.774*i);
      h.ball(pal.base,i*.366,-.128,-.147,.172,.344,.172,-1.946,0,-.237*i,.026);
      h.curve(violet,[[i*.162,.31,.131],[i*.217,.547,-.042],[i*.38,.64,-.219]],.034,.013,0,5);
      h.ball(sun,i*.38,.634,-.22,.088,.076,.084,0,0,0,.011);
    }
    crescent(h,0,.266,.311,.116);
  }
}

function tide({head:h,ear},pal,role) {
  if(role==="sword") {
    // A laughing axolotl. The branching external gills give each cheek
    // three arcs of coral, still legible when facing away from the camera.
    h.ball(sea,0,.025,-.048,.524,.403,.39,0,0,0,.04);
    h.ball(foam,0,0,.056,.523,.377,.398);
    h.ball(milk,0,-.144,.19,.416,.216,.311);
    h.ball(ink,0,-.158,.478,.187,.096,.048,.176);
    h.ball(hot,.036,-.197,.508,.103,.051,.027);
    for(const i of sides) {
      ringEye(h,i*.245,.074,.346,.205,i*.424,.12);
      h.ball(hot,i*.378,-.088,.333,.097,.054,.037,.02,.6*i);
      h.line(pearl,[i*.129,-.106,.515],[i*.114,-.175,.535],.034,0);
      for(let k=-1;k<=1;k++) {
        const a=.825*k+.387,x=Math.cos(a)*i,y=Math.sin(a),w=.334*i;
        h.sweep([[w,.014,-.039,.076,crimson],
          [w+x*.178,y*.244+.044,-.076,.142,hot],
          [w+x*.307,y*.437+.125,-.098,.131,reef],
          [w+x*.42,y*.564+.179,-.176,.041,melon]], [0,0,1],.815,.022);
        h.line(milk,[w+x*.112,y*.15+.027,.032],[w+x*.348,y*.497+.132,-.046],.031,.006);
        h.ball(hot,w+x*.261-.084*y*i,y*.337+.076+.089*x*i,-.106,.085);
      }
      h.ball(pal.base,.175*i,.306,.153,.076);
    }
    for(const i of sides) h.ball(ink,.047*i,.008,.46,.021);
  } else if(role==="pike") {
    // A round puffer. Spots, radiating spines and a ridiculous open mouth.
    h.ball(mango,0,0,-.018,.512,.49,.457,0,0,0,.042);
    h.ball(sun,0,.047,.044,.499,.447,.424);
    h.ball(milk,0,-.147,.117,.446,.31,.397);
    for(let j=0;j<9;j++) {
      const a=TAU*j/9,x=Math.sin(a),y=Math.cos(a),r=j%2?.717:.64;
      h.line(y<0?milk:gold,[.412*x,.411*y,-.037],[x*r,y*r,-.128],.109,.012,.021);
    }
    for(const i of sides) {
      ringEye(h,.224*i,.098,.353,.231,.428*i,.128);
      h.ball(reef,i*.363,-.068,.34,.074,.06,.047);
      for(let j=0;j<2;j++) h.ball(sky,.479*i,.051+.102*j,.045+.101*j,.064);
    }
    h.ball(reef,0,-.142,.482,.167,.149,.133,0,0,0,.025);
    h.ball(dark,0,-.133,.592,.098,.092,.05);
    h.ball(hot,0,-.181,.626,.047,.028,.026);
    // Animated fins sweep back rather than standing upright like bunny ears.
    ear.sweep([[0,.003,.042,.089,sea],[0,.189,-.172,.211,pal.base],
      [0,.336,-.463,.225,sky],[0,.432,-.668,.166,foam],
      [0,.387,-.89,.013,sun]],[0,1,1],.583,.027);
    ear.ball(milk,0,.362,-.496,.065,.066,.089);
  } else if(role==="horse") {
    // A deep-water imp rides its crab with a luminous lure overhead.
    h.ball(sea,0,0,-.077,.493,.469,.449,0,0,0,.04);
    h.ball(pal.base,0,-.063,.068,.461,.392,.406);
    h.ball(dark,0,-.009,.161,.399,.35,.366);
    ringEye(h,0,.048,.369,.304,0,.121);
    grin(h,-.231,.449,.189);
    for(const i of sides) {
      h.sweep([[i*.324,.068,-.09,.098,crimson],[i*.557,.168,-.193,.215,reef],
        [i*.699,.323,-.387,.071,mango],[i*.699,.49,-.514,.007,sun]],[0,0,1],.675,.029);
      h.ball(milk,i*.397,-.115,.224,.055,.069,.073);
    }
    h.curve(sea,[[0,.298,-.18],[0,.717,-.08],[0,.812,.442],[0,.587,.648]],.048,.015,0,8);
    h.ball(gold,0,.566,.643,.162,.176,.16,0,0,0,.023);
    h.ball(sun,0,.588,.668,.147);
    h.ball(pearl,-.052,.637,.759,.064);
  } else {
    // The archer's mantle streams backwards over a black-ink face.
    h.sweep([[0,-.22,.017,.239,midnight],[0,.073,-.012,.527,midnight],
      [0,.312,-.087,.522,sea],[0,.58,-.247,.382,pal.base],
      [0,.795,-.496,.222,foam],[0,.858,-.691,.114,foam],[0,.774,-.83,.015,pearl]],[0,0,1],.966,.039);
    h.ball(dark,0,.061,.181,.418,.325,.272);
    for(const i of sides) {
      h.sweep([[i*.362,-.011,-.116,.064,crimson],[i*.491,.211,-.254,.213,reef],
        [i*.452,.454,-.377,.213,hot],[i*.214,.711,-.517,.026,gold]],[0,0,1],.595,.026);
      ringEye(h,i*.202,.103,.362,.197,i*.381,.099);
      for(let j=0;j<2;j++) {
        const x=(.104+j*.193)*i,z=.403-.106*j;
        h.sweep([[x,-.08,z,.11,sea],[x*.892,-.253,z+.054,.101,pal.base],
          [1.26*x,-.398-j*.11,z+.089,.08,foam],[x+i*.189,-.337-j*.144,z+.208,.024,milk]],[0,0,1],1,.019);
      }
      h.ball(milk,i*.263,.372,.258,.077,.084,.063);
      h.sweep([[i*.417,.215,.158,.016,sky],[i*.327,.398,.232,.041,foam],
        [i*.327,.581,.059,.044,milk],[i*.213,.754,-.316,.013,foam]],[0,0,1],.9);
    }
    star(h,0,.429,.358,.197,sun);
  }
}

function duneFace({head:h,ear,body:b},pal,role) {
  if(role==="bow") {
    // Owlets are almost all eyes, framed by an off-white heart-shaped ruff.
    h.ball(mulberry,0,.042,-.088,.518,.495,.443,.084,0,0,.043);
    h.ball(sand,0,-.003,.077,.479,.397,.361);
    for(const i of sides) {
      h.sweep([[i*.291,.063,-.107,.176,clay],[i*.424,.328,-.207,.234,brass],
        [i*.544,.531,-.364,.141,sand],[i*.641,.616,-.631,.05,sun],
        [i*.59,.739,-.722,.008,milk]],[0,0,1],.713,.031);
      h.ball(milk,i*.208,.02,.207,.277,.299,.262,0,0,-i*.53);
      ringEye(h,i*.225,.068,.363,.221,i*.29,.065);
      h.sweep([[i*.057,.238,.431,.034,mulberry],[i*.254,.337,.37,.089,patina],
        [i*.437,.381,.217,.077,ochre],[i*.577,.539,.054,.013,sun]],[0,0,1],.822,.02);
      h.ball(hot,i*.353,-.114,.349,.083,.056,.052);
    }
    h.jewel(ink,0,-.121,.491,.122,.163,.142,.469,0,0,.014);
    h.jewel(gold,0,-.102,.525,.121,.139,.152,.368);
    h.sweep([[0,.254,.084,.139,patina],[0,.47,.042,.174,turquoise],
      [0,.681,-.163,.116,brass],[0,.614,-.434,.009,milk]],[0,0,1],.91,.026);
  } else if(role==="pike") {
    // A desert fox with white cheek tufts, oversized ears and a tipped brush.
    h.ball(clay,0,0,-.019,.477,.402,.38,0,0,0,.038);
    h.ball(ochre,0,.017,.065,.459,.366,.353);
    h.ball(milk,0,-.105,.231,.329,.219,.308);
    for(const i of sides) {
      h.sweep([[i*.175,-.177,.152,.116,milk],[i*.377,-.071,.079,.198,milk],
        [i*.536,.014,.004,.113,sun],[i*.728,.261,-.101,.014,gold]],[0,0,1],.993,.022);
      ringEye(h,i*.222,.08,.334,.181,.472*i,.102);
      h.jewel(mulberry,i*.203,.246,.318,.211,.091,.096,-.081,.392*i,.37*i);
      h.ball(hot,.408*i,-.078,.198,.071,.048,.056);
    }
    h.ball(dark,0,-.043,.536,.118,.077,.071);
    h.ball(ink,0,-.184,.49,.122,.067,.038);
    h.ball(hot,0,-.232,.516,.073,.089,.048);
    ear.sweep([[0,-.048,-.116,.09,clay],[0,.247,-.094,.267,ochre],
      [0,.516,-.199,.213,sand],[0,.728,-.222,.119,clay],
      [0,.974,-.428,.009,mulberry]],[0,0,1],.585,.028);
    ear.sweep([[0,.121,.054,.034,clay],[0,.337,.049,.135,mulberry],
      [0,.573,-.079,.097,clay],[0,.756,-.174,.008,hot]],[0,0,1],.583);
    ear.ball(brass,0,.242,.087,.082);
    ear.ball(turquoise,0,.242,.129,.053);
    b.sweep([[0,.392,-.246,.128,clay],[0,.459,-.549,.24,ochre],
      [0,.644,-.845,.257,sand],[0,.918,-.936,.174,milk],
      [0,1.144,-.816,.019,milk]],[1,0,0],.873,.03);
  } else {
    const rider=role==="horse";
    h.ball(mulberry,0,.05,-.08,.512,.455,.434,0,0,0,.045);
    h.ball(ochre,0,-.008,.084,.459,.397,.366);
    h.ball(rider?dark:clay,0,-.058,.133,.441,.318,.351);
    if(rider) ringEye(h,0,.054,.359,.289,0,.134);
    else for(const i of sides) ringEye(h,.211*i,.067,.341,.206,i*.451,.135);
    h.ball(dark,0,-.183,.452,.222,.113,.082,.312);
    h.ball(hot,.034,-.223,.509,.124,.068,.04,.413);
    for(const i of sides) {
      h.line(milk,[i*.154,-.126,.499],[i*.125,-.215,.522],.049,.002);
      h.jewel(pal.base,i*.48,-.023,-.066,.271,.169,.253,.081,i*.526,i*.443,.029);
      if(rider) {
        h.sweep([[i*.314,.214,-.082,.119,clay],[i*.506,.324,-.208,.144,gold],
          [i*.675,.283,-.548,.075,sun],[i*.722,.446,-.697,.01,milk]],[0,0,1],1,.024);
      } else {
        // Arching horns curve up and back in a different silhouette
        // from the taller, straight ears of the desert foxes.
        h.sweep([[i*.261,.223,-.109,.142,clay],[i*.475,.302,-.133,.168,gold],
          [i*.593,.414,-.111,.139,sand],[i*.629,.551,-.087,.103,sun],
          [i*.559,.683,-.044,.077,gold],[i*.411,.769,.016,.009,milk]],[0,0,1],1,.027);
      }
    }
    const high=rider?1.33:1;
    // The rider and swordsmen bind their plume with a sun-stamped headwrap.
    h.ball(patina,0,.289,-.062,.493,.127,.45,0,0,-.078,.021);
    h.ball(turquoise,0,.356,-.082,.469,.106,.426,0,0,.074,.012);
    h.sweep([[0,.197,.061,.214,clay],[0,.454,.004,.23,ochre],
      [0,.627*high,-.203,.138,sand],[0,.631*high,-.451,.095,sun],
      [0,.782*high,-.591,.014,milk]],[1,0,0],.95,.025);
    star(h,0,.366,.394,.156,sun);
  }
}

// Each animal's shoulder and hip positions are shared with the gait in
// troops.js. The fore and hind limbs swing in opposing diagonal pairs.
function frog({body:b,leg},pal) {
  b.ball(midnight,0,.695,-.188,.623,.533,.854,.031,0,0,.039);
  b.ball(royal,0,.832,-.259,.607,.49,.737);
  b.ball(dusk,0,.799,.523,.651,.49,.623,-.116,0,0,.04);
  b.ball(moon,0,.657,.738,.606,.339,.491);
  b.ball(ink,0,.801,1.137,.407,.077,.095);
  b.ball(hot,.063,.771,1.206,.226,.061,.074);
  for(const i of sides) {
    b.ball(royal,.347*i,1.104,.666,.294,.282,.301,0,0,0,.027);
    eye(b,.369*i,1.183,.823,.246,pal.base,i*.358,.536,true);
    b.ball(ink,.109*i,.988,1.07,.035,.059,.047);
    b.ball(pal.base,.551*i,.609,-.414,.217,.293,.537,-.278,0,0,.03);
    b.ball(pal.accent,.64*i,.717,-.502,.119,.154,.316,-.389);
    b.ball(sun,i*.489,.933,.831,.084,.051,.113);
    b.ball(hot,.522*i,.824,1,.096,.067,.047,0,i*.667);
    b.jewel(pal.base,.398*i,.911,-.69,.192,.589,.117,-1.161,0,-i*.839,.023);
  }
  leg.ball(royal,0,-.117,-.041,.158,.25,.185,.498,0,0,.029);
  leg.ball(moon,0,-.322,.113,.176,.131,.281,.041,0,0,.022);
  for(let j=-1;j<=1;j++) leg.ball(sun,j*.126,-.378,.29,.061,.057,.095,.046,j*.389,0,.013);
}

function crab({body:b,leg},pal) {
  // The crab raises its pincers like quotation marks either side of its
  // rider. The thin eye stalks and snapping grin stay clear of the flail.
  b.ball(crimson,0,.637,-.051,.793,.376,.883,0,0,0,.041);
  b.ball(reef,0,.83,-.093,.822,.467,.936,.083,0,0,.031);
  b.ball(milk,0,.627,.432,.696,.271,.534);
  b.ball(ink,0,.774,.864,.267,.145,.103,.26);
  b.ball(hot,.053,.73,.94,.136,.074,.054);
  for(const i of sides) {
    b.line(milk,[i*.14,.862,.94],[i*.113,.743,.984],.054,.005);
    b.line(gold,[.214*i,.864,.461],[.362*i,1.33,.849],.067,.053,.023);
    ringEye(b,.378*i,1.338,.87,.211,.241*i,.488);
    b.line(crimson,[.463*i,.488,.117],[.84*i,.652,.626],.122,.145,.023);
    b.group(.839*i,.742,.723,i*.69,-.216,i*.217,()=>{
      b.ball(crimson,0,.007,0,.269,.294,.275,0,0,0,.031);
      b.sweep([[.05*i,0,0,.201,reef],[.17*i,.156,.114,.179,hot],
        [.253*i,.435,.169,.153,reef],[.214*i,.596,.166,.109,mango],
        [0,.758,.117,.009,melon]],[0,0,1],.974,.027);
      b.sweep([[-.051*i,0,.047,.157,reef],[-.161*i,.168,.096,.152,hot],
        [-.218*i,.363,.151,.112,reef],[-.143*i,.571,.162,.007,melon]],[0,0,1],.971,.021);
      b.ball(melon,.063*i,.021,.233,.069,.087,.056);
    });
    b.ball(foam,.677*i,.979,.163,.101,.14,.142,.459,.349*i);
    b.ball(pal.base,.704*i,.978,-.134,.078,.102,.107);
    b.ball(sun,.624*i,.989,-.404,.079);
  }
  leg.line(mango,[0,0,0],[0,.128,.246],.112,.083,.017);
  leg.sweep([[0,.134,.222,.093,hot],[0,.062,.316,.124,reef],
    [0,-.168,.408,.073,mango],[0,-.432,.437,.008,melon]],[1,0,0],.884,.022);
  leg.ball(milk,0,.115,.256,.082,.052,.081);
}

function boar({body:b,leg},pal) {
  // A wild boar with oversized ivory tusks, a pink snout and a bright
  // flowing mane swept out of the rider's way.
  b.ball(mulberry,0,.711,-.144,.679,.588,.972,-.057,0,0,.042);
  b.ball(dark,0,.732,.611,.623,.609,.599,-.118,0,0,.039);
  b.ball(mulberry,0,.827,.732,.592,.493,.598);
  b.ball(hot,0,.692,1.246,.389,.278,.224,.216,0,0,.037);
  for(const i of sides) {
    b.ball(mulberry,i*.121,.735,1.421,.078,.127,.047,.293,0,.224*i);
    b.sweep([[.32*i,.922,.53,.139,mulberry],[.536*i,1.153,.343,.197,clay],
      [.748*i,1.336,.156,.016,brass]],[0,0,1],.846,.031);
    ringEye(b,i*.334,1.055,1.013,.188,.57*i,.405);
    b.jewel(patina,.334*i,1.223,1.038,.299,.108,.104,.181,.449*i,.491*i,.024);
    b.sweep([[.311*i,.522,.937,.144,melon],[.513*i,.541,1.172,.13,milk],
      [.692*i,.695,1.301,.134,milk],[.731*i,.977,1.37,.081,pearl],
      [.596*i,1.258,1.387,.008,pearl]],[0,0,1],1,.023);
    for(let j=0;j<3;j++) {
      const x=(.166+j*.135)*i,y=1.234-j*.096,z=.97-j*.163;
      b.sweep([[x,y,z,.103,clay],[x*1.145,y+.23,z-.274,.219,j===2?patina:ochre],
        [x*1.306,y+.233,z-.691,.171,j===1?pal.base:j===2?turquoise:sand],
        [x*1.382,y+.294,z-.917,.101,j===1?pal.base:gold],
        [x*1.44,y+.21,z-1.139,.011,j===1?pal.light:sun]],[0,1,0],.738,.022);
    }
    b.jewel(pal.base,.579*i,.832,-.392,.144,.427,.307,-.487,0,-.23*i,.02);
    b.jewel(brass,.689*i,.817,-.392,.063,.294,.173,-.487,0,-.23*i,.013);
    b.jewel(patina,.741*i,.811,-.392,.036,.153,.106,-.487,0,-.23*i);
  }
  b.sweep([[0,.731,-.868,.094,clay],[0,1.087,-1.196,.167,hot],
    [0,1.076,-1.514,.132,sand],[0,1.263,-1.821,.01,sun]],[1,0,0],.886,.025);
  leg.ball(mulberry,0,-.113,-.012,.157,.251,.201,-.11,0,0,.021);
  leg.line(brass,[0,-.208,.04],[0,-.337,.063],.161,.139,.016);
  leg.ball(patina,0,-.363,.099,.147,.098,.194,0,0,0,.021);
}

function harness(b,pal) {
  for(const i of sides) {
    b.ball(pal.base,.374*i,1.195,-.164,.188,.157,.512,.06,0,0,.017);
    b.ball(dark,.431*i,1.144,.124,.099,.232,.103,.265);
    b.ball(pal.light,.437*i,1.015,.194,.11,.094,.166);
    // Plates hug the flanks, leaving the animal's original profile intact.
    b.group(.665*i,.859,-.233,PI*.5*i,-.243,0,()=>{
      const shape=[[0,.422],[-.47,.249],[-.432,-.119],[0,-.526],[.432,-.119],[.47,.249]];
      plate(b,shape,0,.142,pal.steel,A1,.03);
      plate(b,shape.map(([x,y])=>[x*.83,y*.814]),.091,.158,pal.enamel,A1,.017);
      b.jewel(pal.base,0,-.039,.25,.211,.277,.088,0,0,0,.021,A1);
      b.jewel(sun,0,-.039,.327,.086,.139,.043,0,0,0,.01,A1);
    });
    b.jewel(gold,i*.627,1.13,-.432,.224,.679,.213,-1.034,0,-i*.468,.029,A2);
    b.jewel(pal.gem,i*.697,1.184,-.41,.153,.584,.18,-1.031,0,-i*.466,.019,A2);
  }
}
