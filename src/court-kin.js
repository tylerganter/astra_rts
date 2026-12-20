// Core classes share a set of readable weapons and upgrade silhouettes.
// Faces and mounts are specific to their home court, even in a mirror duel.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,jade,hot,A1,A2,pearl,gold,
  eye,ringEye,plate,star,frond,cap} from "./creature-kit.js";

import {duneFace,scarab} from "./desert.js";

const moon="#daadff", midnight="#35277d", royal="#8457ec", dusk="#bc72fb",
      sea="#157ab4", foam="#74fff5", reef="#ff725c", melon="#ffba92", sky="#41c4ef",
      crimson="#c32350";


export function face(model,pal,role) {
  if(pal.faction===1) gloom(model,pal,role);
  if(pal.faction===2) tide(model,pal,role);
  if(pal.faction===3) duneFace(model,pal,role);
  if(pal.faction!==2 || role==="horse") return;
  const b=model.body;
  // A necklace of pearls for the reef.
  for(let j=-2;j<=2;j++) b.ball(j?milk:sun,.129*j,.623+.034*j*j,.343-.029*j*j,j?.069:.089);
  for(const i of sides) b.sweep([[.163*i,.659,.131,.076,hot],[.261*i,.714,.051,.141,reef],
    [.396*i,.785,-.113,.153,melon],[.53*i,.797,-.225,.031,milk]],[0,1,1],.757,.016);
}

export function steed(model,pal) {
  if(pal.faction===1) frog(model,pal);
  if(pal.faction===2) crab(model,pal);
  if(pal.faction===3) scarab(model,pal);
  harness(model.body,pal);
}

// Each moon is an actual tapered crescent, readable even from an oblique
// angle. A clasp, a cap pin and a pendant all use the same goldwork.
function crescent(f,x,y,z,r) {
  const arc=[];
  for(let j=0;j<=10;j++) {
    const u=j*.1,a=1.362+4.996*u;
    arc.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z,r*(.051+.463*Math.sin(u*PI)),
      j<3?milk:j>8?mango:sun]);
  }
  f.sweep(arc,[0,0,1],.953,.013,0,4);
}

const mauve="#c580e4",shell="#ffa1cc",plum="#5b207f",orchid="#a466d8";
function grin(h,y,z,w=.135) {
  h.ball(ink,0,y,z,w,.101,.062,0,0,.089);
  h.ball(hot,.015,y-.042,z+.041,w*.535,.039,.027,0,0,-.146);
  for(const i of sides) h.line(milk,[.61*w*i,y+.061,z+.052],[w*.517*i,y-.009,z+.061],.029,.005);
}

// Overlapping feathers and a soft throat ruff, like the trim on the
// elder wizard. Leave a panel of the army's colour visible at the back.
function ruff(b,pal,role) {
  const bat=role==="pike",cap=role==="sword";
  for(const i of sides) {
    frond(b,[.084*i,.755,.081],[.357*i,.669,-.064],[.518*i,.368,-.367],.173,plum,orchid,[i,.42,0]);
    frond(b,[.147*i,.814,.04],[.331*i,.752,-.009],[.572*i,.654,-.136],.152,
      mauve,cap?shell:milk,[0,.6,1]);
    frond(b,[.088*i,.781,.129],[.238*i,.674,.237],[.298*i,.515,.293],.119,moon,bat?moon:milk,[0,0,1]);
    frond(b,[.032*i,.784,.206],[.092*i,.702,.319],[.046*i,.532,.398],.097,
      milk,cap?milk:moon,[0,0,1],.013);
  }
  if(bat) crescent(b,0,.539,.427,.089);
  else b.jewel(pal.base,0,.667,.39,.055,.08,.031,0,0,0,.009);
}
function witchHat(h) {
  cap(h,[[0,0,0,.003,ink],[0,.021,0,.685,plum],[0,.056,0,.718,mauve],
    [0,.105,0,.68,mauve],[0,.133,0,.499,plum],[0,.194,0,.41,plum],
    [-.047,.344,-.035,.324,plum],[-.189,.5,-.073,.239,plum],[-.279,.579,-.11,.018,plum]]);
  h.sweep([[-.137,.345,-.032,.135,plum],[-.301,.471,-.089,.192,plum],
    [-.527,.498,-.099,.15,plum],[-.693,.406,-.066,.126,midnight],
    [-.731,.275,-.032,.104,plum],[-.673,.207,-.023,.067,orchid],
    [-.573,.262,-.021,.024,mauve]],[0,0,1],.915,.024);
  for(const i of sides) {
    star(h,.287*i,.224,.239,.085,milk);
    h.ball(sun,.357*i,.236,-.114,.048,.063,.077,0,0,.425*i);
  }
  star(h,-.509,.517,.058,.078,shell);
  crescent(h,0,.3,.348,.149);
}
function mushroom(h) {
  cap(h,[[0,0,0,.001,shell],[0,0,0,.416,shell],[0,.019,0,.683,hot],
    [0,.061,0,.717,hot],[0,.113,0,.713,hot],[0,.128,0,.707,plum],
    [0,.246,0,.617,violet],[0,.452,0,.464,plum],[0,.573,0,.269,violet],[0,.614,0,.002,violet]]);
  for(let j=0;j<6;j++) {
    const a=(j+.5)*TAU/6+(j===0?.128:j===5?-.128:0),r=j%2?.122:.096;
    h.ball(milk,Math.sin(a)*.568,.288,Math.cos(a)*.501,r,.104,.047,-.64,a,0,.011);
    h.line(plum,[Math.sin(a)*.348,-.009,Math.cos(a)*.281],
      [Math.sin(a)*.665,.007,Math.cos(a)*.577],.014);
  }
  h.ball(milk,.071,.597,-.076,.154,.031,.141,0,0,-.128);
  crescent(h,0,.256,.562,.148);
}

function duskBat({head:h,ear,body:b}) {
  h.round(orchid,0,.002,-.03,.447,.351,.396,0,0,0,.031);
  h.ball(orchid,0,-.122,.146,.393,.249,.234);
  grin(h,-.194,.352,.158);
  h.ball(hot,0,-.038,.429,.095,.081,.077,0,0,0,.014);
  // The cupped ears flex independently. Long pinions carry a scalloped
  // membrane out past the shoulders, clear of the striped pike.
  ear.sweep([[0,-.067,-.036,.116,orchid],[0,.142,-.015,.192,orchid],
    [0,.368,-.039,.184,midnight],[0,.587,-.114,.127,midnight],[0,.763,-.195,.012,orchid]],
    [0,0,1],.736,.024);
  ear.sweep([[0,.033,.054,.054,hot],[0,.172,.096,.131,hot],
    [0,.358,.069,.122,hot],[0,.538,-.016,.069,shell],[0,.669,-.098,.009,shell]],[0,0,1],.571,.012);
  for(const i of sides) {
    ringEye(h,.199*i,.056,.268,.195,i*.398,.179);
    h.ball(ink,.038*i,-.034,.492,.018,.033,.019,0,0,.102*i);
    for(let j=0;j<3;j++) {
      frond(h,[.18*i,-.133,0],[.355*i,-.046-j*.078,-.009],
        [(.59-.071*j)*i,.083-.134*j,-.132],.098,orchid,j===2?moon:orchid,[0,.4,1]);
    }
    b.group(.244*i,.626,-.158,i*.519,.109,i*.013,()=>{
      const outline=[[-.154,.039],[.082,.214],[.343,.263],[.609,.246],[.847,.124],
        [.729,.069],[.672,-.04],[.618,-.261],[.491,-.139],[.376,-.097],[.191,-.117],
        [.086,-.208],[-.073,-.041]];
      const wing=outline.map(([x,y])=>[x*i,y]);
      plate(b,i>0?wing.reverse():wing,0,.078,plum,0,.026);
      for(const points of [
        [[0,0,0,.05,midnight],[.236,.187,.048,.048],[.505,.212,.022,.044],[.815,.131,0,.016,mauve]],
        [[.392,.202,.036,.052,midnight],[.511,.015,.037,.037,orchid],[.609,-.232,0,.015,hot]]
      ]) b.sweep(points.map(([x,...p])=>[x*i,...p]),[0,0,1],.898,.009,0,4);
    });
  }
}

function mouseHood(h) {
  h.round(midnight,0,.016,-.096,.49,.449,.425,0,0,0,.031);
  h.round(violet,0,-.006,.059,.464,.386,.356);
  h.ball(dark,0,-.063,.204,.389,.313,.246);
  for(const i of sides) {
    h.ball(sun,i*.139,-.051,.435,.064,.123,.033,.089,i*.371,i*.145);
    h.ball(midnight,i*.421,.326,-.068,.251,.28,.129,0,i*.331,-i*.445,.024);
    h.ball(hot,i*.42,.329,.011,.174,.199,.08,0,i*.331,-i*.445);
    h.sweep([[0,.309,.147,.081,midnight],[.237*i,.253,.19,.101,violet],
      [.392*i,.097,.168,.097,midnight],[.427*i,-.067,.098,.098,midnight],
      [.536*i,-.15,-.117,.123,violet],[.66*i,-.206,-.415,.083,midnight],
      [.611*i,-.22,-.511,.021,plum]],[0,.63,1],1.486,.019);
    frond(h,[.192*i,.122,-.099],[.369*i,.069,-.291],[.611*i,-.201,-.494],.194,midnight,plum,[0,.69,1]);
  }
  crescent(h,0,.338,.278,.109);
}

function gloom(model,pal,role) {
  const {head:h,body:b}=model;
  if(role!=="horse") ruff(b,pal,role);
  if(role==="bow") return mouseHood(h);
  if(role==="pike") return duskBat(model);
  const rider=role==="horse";
  h.round(moon,0,-.063,.031,.443,.368,.365,0,0,0,.028);
  for(const i of sides) {
    if(!rider) ringEye(h,i*.192,.014,.292,.193,i*.401,.191);
    for(let j=0;j<3;j++) frond(h,[.173*i,-.157,.03],[.342*i,-.139-j*.053,.016],
      [(.526-.074*j)*i,-.111-.123*j,-.108],.095,moon,j?moon:dusk,[0,.367,1]);
  }
  if(rider) ringEye(h,0,.004,.331,.233,0,.168);
  grin(h,-.232,.338,rider?.121:.148);
  h.group(0,.186,-.041,0,-.189,rider?.117:-.124,()=>rider?witchHat(h):mushroom(h));
}

// A single sweep gives each coral branch a scalloped silhouette. Its
// pale spine and lobes are baked into the moving head, even in profile.
function coralGill(h,i,k) {
  const a=.91*k+.27,dx=Math.cos(a)*i,dy=Math.sin(a);
  const point=(u,v=0,z=0)=>[.31*i+dx*.572*u-dy*v*i,.013+dy*.73*u+v*dx*i,-.055-.171*u+.043*Math.sin(u*PI)+z];
  const rim=[[0,.082,crimson],[.245,.135,hot],[.34,.097,reef],
    [.422,.166,hot],[.517,.123,reef],[.61,.171,hot],[.69,.126,reef],
    [.778,.147,hot],[.855,.097,reef],[.943,.11,hot],[1,.064,reef],[1.016,.008,melon]];
  h.sweep(rim.map(([u,r,c])=>[...point(u),r,c]),[0,0,1],.69,.017,0,4);
  h.sweep([[.13,.12],[.42,.12],[.63,.121],[.89,.078]].map(([u,d],j)=>
    [...point(u,.02,d),.038-.01*j,j<2?milk:melon]),[0,0,1],.79,0,0,3);
}

function tide({head:h,ear,body:b},pal,role) {
  if(role==="sword") {
    // The axolotl carries pearls and a pink spiral carved into a shell.
    h.ball(sea,0,.025,-.048,.543,.407,.394,0,0,0,.04);
    h.ball(foam,0,0,.056,.551,.394,.398);
    h.ball("#a5ffdb",0,-.127,.159,.456,.264,.335);
    h.ball(dark,0,-.153,.472,.242,.139,.067,.176);
    h.ball(hot,.024,-.21,.511,.128,.068,.05,.355);
    for(const i of sides) {
      ringEye(h,i*.251,.083,.346,.224,i*.434,.19);
      h.ball(hot,i*.394,-.081,.343,.084,.038,.024,.02,.6*i);
      h.line(pearl,[i*.15,-.086,.528],[i*.129,-.18,.546],.043,0);
      h.line(milk,[i*.054,-.066,.538],[i*.05,-.129,.542],.034,.007);
      h.ball(ink,.053*i,.008,.456,.023);
      for(let k=-1;k<=1;k++) coralGill(h,i,k);
      h.ball(pal.base,.175*i,.319,.16,.06);
      b.group(.337*i,.711,.043,1.24*i,-.41,0,()=>{
        b.sweep([[-.17,.145,0,.113,hot],[0,.079,.082,.207,melon],[.21,-.067,.088,.205,milk],
          [.308,-.092,.051,.147,milk],[.414,-.147,.09,.012,milk]],[0,0,1],.67,.021,0,4);
        b.curve(hot,[[.104,.018,.212],[.068,.112,.218],[-.029,.097,.213],
          [-.025,-.011,.218],[.113,-.063,.218],[.203,.021,.211]],.023,0,0,8);
      });
    }
  } else if(role==="pike") {
    // Fins ride the pike's animated ear joints. A ring of alternating
    // long and short spines leaves both eyebrows exposed.
    h.ball(mango,0,0,-.018,.551,.515,.479,0,0,0,.042);
    h.ball(sun,0,.047,.044,.532,.479,.45);
    h.ball(milk,0,-.158,.12,.49,.323,.411);
    for(let j=0;j<15;j++) {
      const a=TAU*j/15,x=Math.sin(a),y=Math.cos(a),r=j%2?.732:.661;
      const tint=y<0?milk:sun;
      h.sweep([[.445*x,.426*y,.018,.089,tint],[x*r,y*r,-.037,.006,tint]],[0,0,1],1,.017,0,4);
    }
    for(const i of sides) {
      ringEye(h,.245*i,.098,.353,.244,.428*i,.139);
      for(let j=0;j<3;j++) {
        h.ball(j===1?sea:sky,.493*i,.154-.115*j,.079+.058*(j%2),.052,.051,.074);
        const a=1.08*(j-1);
        h.sweep([[i*(.27+.147*Math.cos(a)),-.194+.105*Math.sin(a),.342,.061,milk],
          [i*(.352+.188*Math.cos(a)),-.273+.132*Math.sin(a),.49,.003,milk]],[0,0,1],1,.013,0,4);
      }
      // A fan of rounded fins, with ink ribs and a warm yellow rim.
      for(let k=-1;k<=1;k++){
        const x=i*(.702-.053*k*k),y=.009+.166*k;
        h.sweep([[.343*i,.013,-.038,.065,sea],[.597*i,y,-.162,.114,pal.base],
          [x,y,-.222,.125,foam],[x*1.087,y*1.083,-.286,.087,sun],
          [x*1.113,y*1.168,-.31,.018,sun]],[0,0,1],.655,.013,0,4);
        h.line(midnight,[.488*i,.029+.051*k,-.012],[x,y+.029,-.159],.018,.005);
      }
    }
    h.ball(reef,0,-.143,.506,.182,.164,.127,0,0,0,.022);
    h.ball(crimson,0,-.14,.587,.129,.125,.076);
    h.ball(dark,0,-.134,.623,.103,.101,.058);
    h.ball(hot,.046,-.18,.657,.043,.037,.028);
    ear.sweep([[0,.004,.034,.064,sea],[0,.143,-.123,.196,pal.base],
      [0,.292,-.318,.198,foam],[0,.374,-.528,.095,sky],
      [0,.279,-.611,.097,pal.base],[0,.331,-.779,.009,sun]],[0,1,1],.616,.022,0,4);
    ear.sweep([[0,.134,-.061,.061,sky],[0,.3,-.177,.135,foam],
      [0,.476,-.338,.101,pal.base],[0,.559,-.539,.009,sun]],[0,1,1],.573,.017,0,4);
  } else if(role==="horse") {
    // A lantern fish with a chin full of pearls and little frilled fins.
    h.ball(sea,0,0,-.077,.493,.469,.449,0,0,0,.04);
    h.ball(sky,0,-.063,.068,.47,.392,.406);
    h.ball("#3252a2",0,-.071,.143,.43,.344,.363);
    ringEye(h,0,.066,.37,.345,0,.143);
    h.ball(ink,0,-.225,.457,.22,.119,.068,.183);
    h.ball(hot,.045,-.267,.503,.105,.061,.036,.354);
    for(const i of sides) {
      for(let j=0;j<3;j++) {
        const y=.004+.17*j;
        h.sweep([[i*.291,.018,-.078,.074,midnight],[i*.521,y-.096,-.137,.128,hot],
          [i*.733,y-.119,-.227,.132,melon],[i*.814,y-.073,-.29,.014,hot]],[0,0,1],.626,.019,0,4);
        h.ball(foam,i*(.438-j*.039),.016+j*.086,.193,.043);
      }
      h.line(milk,[i*.142,-.156,.522],[i*.107,-.248,.535],.042,.005);
      h.line(midnight,[i*.131,.262,-.169],[i*.292,.543,-.327],.142,.01,.019);
      for(let j=0;j<3;j++) b.ball(j===0?gold:milk,i*(.065+.137*j),1.536+.033*j*j,.254-.064*j,.086,.084,.081,0,0,0,.011);
    }
    h.curve(sea,[[0,.298,-.18],[0,.777,-.08],[0,.862,.442],[0,.607,.73]],.059,.017,0,9);
    h.ball(gold,0,.571,.733,.175,.179,.169,0,0,0,.023);
    h.ball(sun,0,.588,.749,.149);
    h.ball(pearl,-.052,.637,.843,.061);
  } else {
    // A striped squid hood with a swinging beard of curling tentacles.
    const bell=[[0,-.199,.016,.255,midnight],[0,.088,-.017,.569,sea],
      [0,.307,-.046,.556,sky],[0,.562,-.239,.413,pal.base],
      [0,.758,-.472,.275,foam],[0,.858,-.746,.137,foam],[0,.808,-.896,.07,milk],
      [0,.751,-.94,.009,pearl]];
    h.sweep(bell,[0,0,1],.967,.039);
    h.ball(foam,0,.062,.166,.49,.353,.316);
    h.ball(sea,0,.043,.213,.452,.327,.29);
    for(const i of sides) {
      for(let j=0;j<3;j++) {
        const y=.185-.166*j;
        h.sweep([[.351*i,y,-.074,.082,crimson],[.556*i,y+.124,-.153,.137,hot],
          [.701*i,y+.144,-.31,.137,melon],[.799*i,y+.156,-.378,.099,sun],
          [.927*i,y+.258,-.462,.015,reef]],[0,0,1],.742,.024,0,4);
      }
      // Trace the bell's curvature rather than floating a decal over it.
      for(const offset of [.56,1.43,2.32]) {
        const stripe=bell.slice(1,-1).map(([,y,z,r],j)=>{
          const a=offset+.209*Math.sin(j*2.23),p=bell[j],n=bell[j+2];
          const tilt=Math.atan2(p[2]-n[2],n[1]-p[1]),d=.841*r*Math.cos(a);
          return [i*Math.sin(a)*r*.971,y+Math.sin(tilt)*d,z+Math.cos(tilt)*d,.147*r,j%2?milk:foam];
        });
        h.sweep(stripe,[0,0,1],.91,0,0,4);
      }
      ringEye(h,i*.224,.078,.395,.219,i*.38,.083);
      h.sweep([[i*.019,.179,.599,.022,sea],[i*.226,.264,.532,.076,sky],
        [i*.431,.353,.314,.063,foam],[i*.581,.272,.074,.011,milk]],[0,0,1],.888,.016,0,4);
      for(let j=0;j<3;j++) {
        const x=(.079+j*.111)*i,z=.437-.046*j,t=.038*j;
        h.sweep([[x,-.078,z,.085,sea],[x-.079*i,-.225,z+.081,.092,sky],
          [x+.079*i,-.384-t,z+.148,.069,pal.base],[x+.143*i,-.529+t,z+.115,.064,foam],
          [x+.084*i,-.622+t,z+.153,.049,milk],[x+.042*i,-.579+t,z+.215,.009,foam]],[0,0,1],.948,.014,0,4);
      }
    }
    star(h,0,.452,.371,.241,ink);
    star(h,0,.452,.392,.222,sun);
  }
}

function frog({body:b,leg},pal) {
  // A pale throat, a lopsided smile and a trail of mint spots, from
  // the temples to the hind legs. The spots stay on the moving feet.
  b.ball(midnight,0,.689,-.226,.641,.556,.892,.011,0,0,.035);
  b.ball(violet,0,.811,-.268,.616,.491,.768);
  b.ball(mauve,0,.849,.541,.661,.512,.637,-.137,0,0,.039);
  b.ball(milk,0,.588,.584,.604,.375,.718,-.119);
  b.ball(ink,0,.793,1.129,.452,.168,.171,-.157,0,.104);
  b.ball(hot,.041,.746,1.226,.291,.088,.087,-.148,0,-.067);
  for(const i of sides) {
    b.ball(violet,.357*i,1.143,.657,.311,.304,.33,0,0,0,.026);
    eye(b,.364*i,1.198,.833,.301,pal.base,i*.371,.541,true);
    b.ball(ink,.098*i,.982,1.121,.035,.049,.051);
    b.sweep([[.319*i,.469,-.783,.177,midnight],[.547*i,.676,-.616,.283,violet],
      [.653*i,.757,-.394,.216,orchid],[.613*i,.694,-.091,.162,pal.base],
      [.474*i,.487,.065,.047,violet]],[i,0,0],.874,.024);
    b.ball(jade,.748*i,.797,-.533,.117,.129,.193,-.354,0,.243*i);
    b.ball(jade,.513*i,.903,.897,.124,.079,.132,-.263,i*.646);
    b.ball(jade,.612*i,.901,.605,.091,.118,.142);
    b.ball(jade,.402*i,.892,1.08,.072,.052,.051,0,i*.667);
    b.jewel(pal.base,.398*i,.911,-.69,.192,.589,.117,-1.161,0,-i*.839,.023);
    b.sweep([[.373*i,1.476,-.147,.042,shell],[.46*i,1.293,.097,.035,hot],
      [.587*i,.879,.391,.04,hot],[.559*i,.697,.839,.047,hot],
      [.389*i,.557,1.086,.039,hot],[0,.465,1.277,.034,shell]],[i,.31,0],.819,.01,0,4);
  }
  leg.ball(violet,0,-.117,-.041,.154,.245,.182,.512,0,0,.027);
  leg.ball(orchid,0,-.301,.093,.156,.119,.23,.061,0,0,.022);
  leg.ball(jade,0,-.159,.118,.103,.041,.124,.51);
  for(let j=-1;j<=1;j++) {
    leg.line(violet,[.064*j,-.324,.22],[.139*j,-.354,.412],.058,.046);
    leg.ball(mauve,.154*j,-.353,.417,.054,.051,.087,0,j*.393,0,.009);
  }
}

function crab({body:b,leg},pal) {
  // The crab raises its pincers like quotation marks either side of its
  // rider. The thin eye stalks and snapping grin stay clear of the flail.
  b.ball(crimson,0,.637,-.051,.793,.376,.883,0,0,0,.041);
  b.ball(reef,0,.83,-.093,.822,.467,.936,.083,0,0,.031);
  b.ball(milk,0,.627,.432,.696,.271,.534);
  b.ball(dark,0,.794,.889,.332,.207,.139,-.318);
  b.ball(hot,.066,.719,.983,.166,.114,.06,.312);
  for(const i of sides) {
    b.line(milk,[i*.205,.883,.991],[i*.167,.784,1.02],.056,.006);
    b.line(milk,[i*.062,.903,1.012],[i*.044,.798,1.059],.053,.004);
    b.line(gold,[.214*i,.964,.581],[.377*i,1.446,.849],.059,.05,.023);
    ringEye(b,.387*i,1.454,.868,.192,.292*i,.513);
    b.line(crimson,[.463*i,.488,.117],[.84*i,.652,.626],.122,.145,.023);
    b.group(.883*i,.772,.731,i*.497,-.223,-i*.221,()=>{
      b.ball(crimson,0,.007,0,.269,.294,.275,0,0,0,.031);
      b.sweep([[.051*i,.013,0,.201,reef],[.149*i,.185,.093,.216,hot],
        [.257*i,.361,.128,.163,reef],[.228*i,.478,.147,.187,hot],
        [.272*i,.564,.151,.121,reef],[.199*i,.675,.142,.108,hot],
        [.071*i,.847,.111,.009,melon]],[0,0,1],.94,.027,0,4);
      b.sweep([[-.051*i,0,.047,.157,reef],[-.177*i,.168,.096,.154,hot],
        [-.225*i,.331,.151,.12,reef],[-.162*i,.456,.167,.136,hot],
        [-.184*i,.521,.179,.088,reef],[-.117*i,.651,.173,.009,melon]],[0,0,1],.941,.021,0,4);
      b.ball(melon,.063*i,.021,.233,.069,.087,.056);
    });
    for(const [x,y,z,r] of [[.629,1.063,.251,.144],[.513,1.146,.006,.122],
      [.689,.967,-.412,.087],[.549,1.101,-.464,.14],[.638,.986,.391,.071]]) {
      b.ball(z>0?foam:pal.base,x*i,y,z,r*.53,r*.726,r,.45,.35*i,.086*i);
    }
    b.ball(sun,.531*i,1.09,-.338,.072);
  }
  leg.line(mango,[0,0,0],[0,.128,.246],.112,.083,.017);
  leg.sweep([[0,.134,.222,.093,hot],[0,.062,.316,.124,reef],
    [0,-.168,.408,.073,mango],[0,-.432,.437,.008,melon]],[1,0,0],.884,.022,0,4);
  leg.ball(milk,0,.115,.256,.082,.052,.081);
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
