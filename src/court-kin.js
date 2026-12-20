// Core classes share a set of readable weapons and upgrade silhouettes.
// Faces and mounts are specific to their home court, even in a mirror duel.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,jade,hot,A1,A2,pearl,gold,
  flame,eye,plate,star} from "./creature-kit.js";

const moon="#daadff", midnight="#35277d", royal="#8457ec", dusk="#bc72fb",
      sea="#157ab4", foam="#74fff5", reef="#ff725c", melon="#ffba92", sky="#41c4ef",
      lava="#fc4535", ash="#402155", crimson="#c32350";

export function face(model,pal,role) {
  if(pal.faction===1) gloom(model,pal,role);
  if(pal.faction===2) tide(model,pal,role);
  if(pal.faction===3) cinder(model,pal,role);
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
    // The coral fan sits behind the face so the blade is still easy to find.
    h.ball(foam,0,.013,0,.452,.37,.382,0,0,0,.037);
    h.ball(milk,0,-.134,.132,.381,.206,.267);
    gaze(h,pal,.157,.21,.037,.272);
    grin(h,-.152,.382);
    for(const i of sides) {
      for(let k=-1;k<=1;k++) {
        const x=.518-.053*Math.abs(k),y=.276*k+.056;
        h.ball(reef,i*x,y,-.118,.253,.105,.144,.028,i*.38,.804*k*i,.023);
        h.ball(mango,i*x,y,.004,.184,.046,.059,.022,i*.38,.804*k*i);
        h.ball(melon,i*(x+.153),y+.117*k,-.164,.075,.066,.066);
      }
      h.ball(pal.base,.181*i,.287,.118,.077,.071,.071);
    }
    h.jewel(gold,0,.308,.182,.082,.157,.078,.611,0,0,.012);
  } else if(role==="pike") {
    h.ball(gold,0,0,-.026,.462,.413,.396,0,0,0,.037);
    h.ball(milk,0,-.112,.111,.403,.289,.339);
    gaze(h,pal,.181,.19,.055,.313);
    h.ball(reef,0,-.125,.457,.124,.098,.077,0,0,0,.018);
    h.ball(dark,0,-.127,.52,.058,.052,.028);
    for(let j=0;j<9;j++) {
      const a=TAU*j/9;
      h.jewel(pal.base,.425*Math.sin(a),.359*Math.cos(a),-.088,.083,.227,.103,-.426,0,-a,.017);
    }
    ear.jewel(sea,0,.224,-.141,.179,.431,.153,-.651,0,0,.019);
    ear.jewel(foam,0,.266,-.116,.116,.339,.111,-.704);
    ear.ball(reef,0,.491,-.343,.115,.119,.115,0,0,0,.018);
  } else if(role==="horse") {
    h.ball(sky,0,0,-.047,.46,.415,.414,0,0,0,.028);
    eye(h,0,.021,.308,.235,pal.base,0,.11);
    grin(h,-.224,.316);
    for(const i of sides) {
      h.ball(reef,i*.397,.132,-.144,.248,.132,.188,.086,i*.61,i*.536,.023);
      h.jewel(mango,i*.41,.169,-.143,.25,.082,.098,.086,i*.61,i*.536);
    }
    h.curve(sea,[[0,.351,.034],[0,.622,.21],[0,.506,.518]],.037,.018,0,6);
    h.ball(sun,0,.473,.528,.113,.123,.119,0,0,0,.019);
  } else {
    // A pointed cuttlefish mantle with two fluttering fins.
    h.ball(pal.base,0,.086,-.088,.457,.532,.428,-.274,0,0,.035);
    h.line(sky,[0,.269,-.068],[0,.857,-.533],.357,.031,.029);
    for(const i of sides) {
      h.jewel(reef,i*.327,.285,-.141,.267,.38,.125,-.54,0,-i*.518,.024);
      h.jewel(mango,i*.321,.295,-.049,.179,.277,.064,-.54,0,-i*.528);
      eye(h,i*.18,.048,.269,.161,sea,i*.418,.117);
      for(let k=0;k<2;k++) {
        const x=i*(.097+k*.153),d=.269-.039*k;
        h.curve(k?sky:foam,[[x,-.126,d],[x,-.323,d+.025],[x+.074*i,-.423,d+.122]],.087,.018,0,5);
      }
    }
    star(h,0,.313,.232,.156,sun);
  }
}

function cinder({head:h,ear},pal,role) {
  if(role==="bow") {
    // A hatchling whose molten plumage flows away from its bow.
    h.ball(lava,0,.026,-.057,.428,.413,.373,.084,0,0,.038);
    h.ball(mango,0,-.022,.108,.384,.32,.274);
    for(const i of sides) {
      h.jewel(crimson,i*.294,.198,-.226,.151,.492,.301,-.759,0,-i*.429,.025);
      h.jewel(pal.base,i*.296,.223,-.092,.13,.398,.263,-.866,0,-i*.427,.018);
      eye(h,i*.179,.071,.261,.172,sun,i*.407,.162);
      h.jewel(ash,i*.193,.224,.273,.206,.087,.107,0,i*.362,i*.22,.018);
      h.ball(sun,i*.303,-.09,.216,.09,.084,.075);
    }
    h.jewel(gold,0,-.087,.391,.159,.152,.231,.263,0,0,.022);
    h.curve(sun,[[0,.31,.092],[0,.554,-.125],[0,.622,-.397]],.089,.021,0,6);
  } else if(role==="pike") {
    h.ball(crimson,0,0,-.019,.456,.361,.364,0,0,0,.034);
    h.ball(mango,0,.007,.091,.412,.321,.289);
    h.ball(milk,0,-.098,.246,.319,.213,.237);
    gaze(h,pal,.143,.191,.059,.277);
    h.ball(ink,0,-.058,.473,.102,.062,.061);
    h.ball(lava,0,-.205,.467,.062,.096,.032);
    for(const i of sides) {
      h.jewel(sun,i*.403,-.022,-.003,.241,.162,.203,.18,.563*i,i*.483,.02);
      h.jewel(ash,i*.204,.184,.287,.177,.061,.066,.156,.372*i,.336*i);
    }
    ear.jewel(crimson,0,.261,-.089,.202,.541,.15,-.477,0,0,.024);
    ear.jewel(flame,0,.284,-.019,.183,.441,.157,-.489,0,0,.019);
    ear.jewel(sun,0,.242,.041,.118,.34,.127,-.478);
    ear.ball(pal.base,0,.579,-.256,.082,.163,.086,-.481,0,0,.012);
  } else {
    const rider=role==="horse";
    h.ball(ash,0,.018,-.039,.454,.408,.436,0,0,0,.038);
    h.ball(lava,0,-.012,.097,.434,.332,.321);
    h.ball(crimson,0,-.052,.153,.412,.257,.276);
    if(rider) eye(h,0,.035,.346,.207,pal.base,0,.201);
    else gaze(h,pal,.178,.186,.041,.326);
    grin(h,-.176,.39,.152);
    for(const i of sides) {
      h.curve(mango,[[i*.272,.212,-.108],[i*.478,.322,-.108],[i*.523,.549,-.239]],.094,.018,0,6);
      h.line(sun,[i*.522,.531,-.237],[i*.424,.694,-.339],.095,0,.017);
      h.jewel(pal.base,i*.42,-.036,-.105,.215,.107,.218,.063,i*.551,i*.567,.026);
    }
    h.jewel(flame,0,.349,-.05,.239,.344,.24,-.376,0,0,.027);
    h.jewel(sun,0,.339,.091,.129,.265,.118,-.258);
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
  b.ball(crimson,0,.637,-.051,.744,.355,.838,0,0,0,.041);
  b.ball(reef,0,.83,-.104,.774,.466,.901,.096,0,0,.032);
  b.ball(melon,0,.641,.432,.668,.244,.456);
  b.ball(ink,0,.711,.864,.166,.069,.034);
  for(const i of sides) {
    b.line(mango,[.215*i,.875,.412],[.336*i,1.144,.749],.073,.065,.02);
    eye(b,.324*i,1.162,.723,.183,pal.base,.257*i,.572);
    b.line(crimson,[.452*i,.525,.189],[.758*i,.654,.607],.142,.147,.025);
    // The pincers point out, framing the rider's flail.
    b.ball(reef,i*.797,.81,.816,.232,.284,.284,.287,0,0,.029);
    b.line(reef,[i*.892,.91,.884],[.772*i,1.291,1.183],.169,.019,.022);
    b.line(mango,[i*.723,.725,.907],[.604*i,1.037,1.224],.137,.025,.022);
    b.ball(melon,.893*i,.937,.901,.072,.133,.096,.505);
    b.jewel(pal.base,i*.421,1.049,-.41,.118,.476,.221,-1.078,0,-i*.661,.021);
    b.ball(sun,.537*i,.977,-.346,.126,.086,.126);
    b.ball(foam,.481*i,.942,-.554,.066);
  }
  leg.line(mango,[0,0,0],[0,.08,.236],.105,.091,.017);
  leg.line(reef,[0,.08,.236],[0,-.424,.371],.107,.017,.019);
  leg.ball(milk,0,.088,.235,.104,.091,.103);
}

function boar({body:b,leg},pal) {
  b.ball(ash,0,.749,-.136,.613,.557,.923,-.057,0,0,.042);
  b.ball(crimson,0,.743,.613,.563,.586,.548,-.15,0,0,.034);
  b.ball(lava,0,.736,.699,.518,.465,.536);
  b.ball(mango,0,.666,1.147,.348,.244,.191,.211,0,0,.033);
  for(const i of sides) {
    b.ball(ash,i*.117,.716,1.304,.057,.086,.048,.247);
    b.jewel(crimson,.419*i,1.161,.382,.248,.398,.147,-.586,0,-i*.718,.026);
    b.jewel(mango,.454*i,1.196,.429,.162,.309,.091,-.556,0,-i*.753);
    eye(b,i*.298,1.01,.924,.156,pal.base,.521*i,.433);
    b.jewel(ash,.299*i,1.183,.939,.245,.089,.064,.179,.389*i,.462*i,.021);
    b.curve(milk,[[.317*i,.522,.937],[.483*i,.657,1.131],[.509*i,.836,1.236]],.088,.02,0,5);
    b.line(milk,[.509*i,.837,1.237],[.444*i,1.086,1.241],.089,.014,.017);
    b.jewel(pal.base,.522*i,.806,-.401,.151,.442,.289,-.427,0,-.224*i,.021);
    for(let k=0;k<3;k++) {
      const z=.215-k*.332;
      b.jewel(k===1?flame:mango,i*(.336-k*.058),1.144,z,.165,.422,.166,-.916,0,-i*.43,.022);
    }
  }
  b.curve(lava,[[0,.837,-.923],[0,1.139,-1.367],[0,1.116,-1.641],[0,.931,-1.483]],.061,.018,0,7);
  b.ball(sun,0,.967,-1.423,.124,.134,.163,0,0,0,.014);
  leg.ball(ash,0,-.113,-.012,.157,.251,.201,-.11,0,0,.021);
  leg.line(flame,[0,-.208,.04],[0,-.337,.063],.161,.139,.016);
  leg.ball(ink,0,-.363,.099,.147,.098,.194,0,0,0,.021);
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
