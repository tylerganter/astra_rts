// Core classes share a set of readable weapons and upgrade silhouettes.
// Faces and mounts are specific to their home court, even in a mirror duel.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,jade,hot,A1,A2,pearl,gold,
  dune,eye,ringEye,plate,star,frond,cap} from "./creature-kit.js";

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

function gloom({head:h,ear,body:b},pal,role) {
  if(role!=="horse") {
    // Notched collars point away from the face like the tips of bat wings.
    for(const i of sides) {
      frond(b,[0,.79,.216],[.303*i,.692,.139],[.589*i,.628,-.082],.149,midnight,royal,[0,.7,1]);
      frond(b,[0,.76,.201],[.159*i,.66,.246],[.336*i,.472,.328],.12,royal,moon,[0,0,1]);
    }
    b.ball(sun,0,.697,.354,.056,.061,.04,0,0,0,.012);
  }
  if(role==="sword"||role==="horse") {
    // A toadstool duelist and a tiny witch perched on the leaping frog.
    const rider=role==="horse";
    h.round(moon,0,-.063,.036,.419,.369,.364,0,0,0,.028);
    if(rider) ringEye(h,0,-.032,.327,.214,0,.172);
    else gaze(h,pal,.183,.189,-.007,.301);
    grin(h,-.232,.342,.145);
    h.group(0,.172,-.046,0,-.09,rider?.08:-.121,()=>{
      if(rider) {
        cap(h,[[0,0,0,.003,violet],[0,0,0,.569,pal.base],[0,.062,0,.607,royal],
          [0,.126,0,.496,midnight],[0,.197,0,.401,midnight],[0,.217,0,.381,pal.base],
          [0,.296,0,.321,pal.base],[0,.316,0,.302,midnight],[-.068,.496,-.056,.219,royal],
          [-.227,.626,-.163,.117,midnight],[-.445,.62,-.27,.01,midnight]]);
        h.sweep([[0,.497,-.157,.16,midnight],[-.34,.599,-.184,.164,midnight],
          [-.526,.441,-.169,.126,royal],[-.68,.279,-.089,.03,midnight]],[0,0,1],.86,.023);
      } else {
        cap(h,[[0,0,0,.001,moon],[0,.012,0,.526,"#fba8cf"],[0,.045,0,.649,"#fba8cf"],
          [0,.091,0,.668,midnight],[0,.121,0,.673,royal],[0,.278,0,.604,"#ae72f1"],
          [0,.397,0,.468,dusk],[0,.505,0,.294,royal],[0,.551,0,.003,royal]]);
        for(let j=0;j<7;j++) {
          const a=.478+j*TAU/7;
          h.ball(j%2?milk:pal.base,Math.sin(a)*.513,.344,Math.cos(a)*.452,
            .121,.132,.051,-.664,a,0,.013);
        }
        h.ball(milk,.094,.522,-.061,.105,.039,.093);
      }
      crescent(h,0,rider?.289:.305,rider?.347:.504,rider?.124:.154);
    });
  } else if(role==="pike") {
    h.round(royal,0,.002,-.03,.462,.361,.396,0,0,0,.031);
    h.ball(moon,0,-.115,.15,.399,.26,.217);
    gaze(h,pal,.191,.191,.052,.259);
    grin(h,-.185,.356,.166);
    h.ball(midnight,0,-.079,.379,.065,.042,.055,0,0,0,.009);
    // Big cupped ears hinged at the base. Their pink lining stays legible
    // against the pointed tufts on either side of the cheeks.
    ear.sweep([[0,-.046,-.028,.097,royal],[0,.139,-.021,.181,midnight],
      [0,.337,-.034,.168,midnight],[0,.549,-.131,.118,midnight],[0,.716,-.244,.016,midnight]],
      [0,0,1],.652,.026);
    ear.sweep([[0,.074,.079,.051,hot],[0,.219,.096,.113,hot],
      [0,.419,.032,.087,"#fc6ab2"],[0,.616,-.11,.011,dusk]],[0,0,1],.537,.011);
    for(const i of sides) {
      frond(h,[.231*i,-.046,.021],[.414*i,.035,-.04],[.669*i,.143,-.216],.147,royal,midnight,[0,.38,1]);
      frond(h,[.232*i,-.116,.018],[.384*i,-.121,-.089],[.607*i,-.122,-.271],.101,dusk,royal,[0,.38,1]);
    }
  } else {
    // Soft moth hood, inner ear panels, bent feelers and a crescent clasp.
    h.round(midnight,0,0,-.093,.477,.471,.422,0,0,0,.027);
    h.ball(royal,0,-.014,.081,.418,.397,.341);
    h.round(dark,0,-.033,.215,.38,.349,.239);
    for(const i of sides) {
      h.ball(sun,i*.14,-.054,.439,.052,.115,.029,.122,i*.362,i*.206);
      h.ball(milk,i*.14,-.012,.468,.021);
      h.sweep([[.249*i,.019,-.05,.088,midnight],[.411*i,.147,-.027,.18,midnight],
        [.532*i,.315,-.061,.169,royal],[.558*i,.466,-.111,.106,midnight],
        [.518*i,.553,-.144,.036,midnight]],[0,0,1],.74,.026);
      frond(h,[.29*i,.111,.052],[.468*i,.244,.087],[.553*i,.509,-.041],.129,hot,dusk,[0,0,1],.01);
      frond(h,[.26*i,-.063,-.063],[.415*i,-.151,-.194],[.543*i,-.196,-.403],.135,dusk,moon,[0,.3,1]);
      h.curve(midnight,[[i*.137,.31,.131],[i*.153,.547,-.006],[i*.295,.712,-.151]],.03,.01,0,5);
      h.ball(sun,i*.295,.712,-.151,.071,.074,.068,0,0,0,.011);
    }
    crescent(h,0,.27,.308,.128);
  }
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

// Windblown crests and gold underfeathers. Each stripe follows the same
// centerline as the outer feather, so the colors hold up as the head turns.
function sunQuill(f,x,y,z,yaw,pitch,roll,length,width,shade,tip,barb=true) {
  f.group(x,y,z,yaw,pitch,roll,()=>{
    const w=width,l=length;
    f.sweep([[0,0,0,w*.46,mulberry],[-.083*l,.27*l,-.047*l,w,shade],
      [.019*l,.538*l,-.098*l,w*.846,shade],[.079*l,.76*l,-.158*l,w*.574,tip],
      [.011*l,.914*l,-.217*l,w*.282,tip],[-.104*l,l,-.289*l,.009,shade]],[0,0,1],.938,.021,0,4);
    if(barb) f.sweep([[0,.1*l,w*.314,w*.219,shade],[-.066*l,.274*l,-.047*l+w*.981,w*.52,tip],
      [.019*l,.53*l,-.098*l+w*.839,w*.406,tip],[.077*l,.75*l,-.152*l+w*.543,.008,sun]],
      [0,0,1],.432,0,0,4);
  });
}

function duneFace({head:h,ear,body:b},pal,role) {
  const petal="#ff4b6b",poppy="#e92258",russet="#cf3456",garnet="#8e284f",aubergine="#58255c";
  const rider=role==="horse";
  if(!rider) {
    // Two layers of feathers along the back of the mantle stay visible
    // from above and behind as the player sends an army up the map.
    for(let j=-2;j<=2;j++) {
      const a=.558*j;
      b.group(Math.sin(a)*.337,.703,-Math.cos(a)*.309,PI-a,0,0,()=>{
        b.sweep([[0,.081,0,.083,mulberry],[0,-.043,.125,.207,j%2?russet:brass],
          [.053,-.192,.226,.18,j%2?petal:sun],[.073,-.261,.319,.089,j%2?hot:milk],
          [.025,-.253,.437,.011,j%2?hot:milk]],[0,0,1],.694,.024,0,4);
        b.sweep([[0,.108,.012,.039,clay],[0,.066,.17,.163,j%2?brass:russet],
          [.039,-.048,.317,.121,j%2?gold:petal],[.077,-.082,.441,.012,j%2?milk:hot]],
          [0,0,1],.657,.018,0,4);
      });
    }
  }
  if(role==="bow") {
    // The angry desert owlet has three staggered ruffs. Leave the tall
    // feathers on the cheeks clear of its sweeping violet eyebrows.
    h.ball(mulberry,0,.042,-.088,.518,.495,.443,.084,0,0,.043);
    h.ball(ochre,0,-.003,.077,.51,.415,.361);
    for(const i of sides) {
      for(let j=0;j<4;j++) {
        const r=[.895,.782,.758,.552][j];
        sunQuill(h,.317*i,.241-j*.124,-.112,.19*i,-.381,-i*(.287+j*.367),r,.175,
          j%2?poppy:ochre,j%2?gold:petal);
      }
      h.ball(sand,i*.208,.02,.207,.312,.321,.289,0,0,-i*.53);
      ringEye(h,i*.24,.072,.385,.242,i*.32,.077);
      h.sweep([[i*.021,.188,.563,.03,mulberry],[i*.173,.28,.562,.081,aubergine],
        [i*.376,.404,.446,.113,violet],[i*.503,.522,.336,.082,"#d775f5"],
        [i*.612,.564,.171,.009,petal]],[0,0,1],.97,.028,0,4);
      h.sweep([[i*.149,-.174,.339,.064,brass],[i*.301,-.161,.286,.119,gold],
        [i*.442,-.09,.22,.123,sun],[i*.603,.043,.098,.023,sand]],[0,0,1],.895,.022,0,4);
    }
    h.ball(dark,0,-.14,.475,.154,.201,.147,.174,0,0,.012);
    h.ball(petal,0,-.208,.597,.097,.094,.053,.259);
    h.sweep([[0,-.019,.451,.139,ochre],[0,.001,.579,.124,gold],
      [0,-.009,.679,.072,sun],[0,-.099,.723,.012,milk]],[1,0,0],1.332,.017);
    sunQuill(h,0,.34,.076,0,-.407,.217,.649,.139,petal,gold);
  } else if(role==="pike") {
    // Fennec fox with a white muzzle, sunlit brush and curling ear tips.
    h.ball(clay,0,0,-.019,.477,.402,.38,0,0,0,.038);
    h.ball(ochre,0,.017,.065,.478,.393,.38);
    h.ball(milk,0,-.113,.231,.367,.24,.337);
    for(const i of sides) {
      for(let j=0;j<3;j++) {
        const y=-.162+.095*j,x=.697-.039*j;
        h.sweep([[i*.184,y*.65,.2,.098,milk],[i*.348,y,.177,.11,milk],
          [i*.467,y+.015,.11,.089,milk],[x*i,y+.094+.042*j,-.041,.008,milk]],
          [0,0,1],.921,.014,0,4);
      }
      ringEye(h,i*.214,.09,.351,.199,.472*i,.102);
      h.jewel(garnet,i*.203,.272,.349,.124,.048,.067,-.081,.392*i,.37*i);
      h.ball(milk,.096*i,-.097,.501,.148,.087,.108);
      h.ball(hot,.408*i,-.078,.198,.067,.048,.056);
    }
    h.ball(dark,0,-.035,.57,.111,.071,.069);
    h.ball(milk,-.027,-.008,.619,.032,.012,.018);
    h.ball(ink,0,-.186,.503,.173,.094,.071);
    h.sweep([[.041,-.195,.563,.082,poppy],[.013,-.281,.642,.091,petal],
      [-.016,-.356,.697,.061,hot],[-.067,-.348,.723,.009,melon]],[0,0,1],.76,.012,0,4);
    for(const i of sides) h.line(pearl,[i*.127,-.137,.56],[i*.113,-.214,.588],.031,.002);
    sunQuill(ear,0,-.097,-.108,0,.029,.011,1.127,.276,poppy,hot,false);
    ear.sweep([[0,.126,.059,.051,brass],[-.043,.298,.093,.142,gold],
      [.018,.483,.024,.127,sun],[.063,.641,-.071,.074,gold],
      [.039,.815,-.193,.016,petal]],[0,0,1],.599,0,0,4);
    ear.sweep([[-.013,.225,.12,.074,sun],[.166,.384,.041,.061,sun],
      [.198,.519,-.017,.006,gold]],[0,0,1],.54,0,0,3);
    ear.sweep([[.047,.207,.127,.07,sun],[-.161,.431,.057,.062,sun],
      [-.195,.556,.001,.009,gold]],[0,0,1],.54,0,0,3);
    b.sweep([[0,.347,-.213,.129,crimson],[-.013,.313,-.594,.207,petal],
      [-.101,.468,-.857,.229,ochre],[-.155,.683,-.99,.171,gold],
      [-.228,.937,-.972,.121,sun],[-.213,1.082,-.857,.074,gold],
      [-.153,1.108,-.759,.009,sand]],[1,0,0],.839,.029,0,4);
  } else {
    // A sunset imp in a purple hood. The rider has one eye and a long
    // swept crest, the swordsman has carved, curling gazelle horns.
    h.ball(aubergine,0,.05,-.072,.53,.469,.45,0,0,0,.045);
    h.ball(garnet,0,-.034,.126,.489,.395,.368);
    h.ball("#ff6657",0,-.041,.159,.466,.369,.357);
    if(rider) {
      ringEye(h,0,.071,.392,.328,0,.112);
      for(const i of sides) sunQuill(h,.195*i,.25,-.139,.627*i,-.888,-i*.292,1.132,.22,poppy,gold);
    } else {
      for(const i of sides) ringEye(h,.225*i,.074,.361,.227,i*.445,.156);
      h.ball(garnet,0,-.046,.508,.036,.026,.032);
    }
    h.ball(dark,0,-.183,.481,.228,.119,.084,.265);
    h.ball(hot,.031,-.235,.538,.124,.062,.039,.332);
    for(const i of sides) {
      h.line(milk,[i*.146,-.11,.547],[i*.114,-.207,.566],.043,.002);
      h.sweep([[i*.329,-.004,.019,.09,mulberry],[i*.521,.047,.017,.176,aubergine],
        [i*.687,.148,-.046,.086,mulberry],[i*.873,.26,-.143,.012,mulberry]],[0,0,1],.749,.022,0,4);
      h.sweep([[i*.409,.006,.127,.031,poppy],[i*.537,.049,.139,.096,petal],
        [i*.73,.171,.009,.015,hot]],[0,0,1],.582,0,0,3);
      h.ball(brass,i*.454,-.121,.128,.072,.077,.066,0,0,0,.014);
      h.ball(pal.base,i*.463,-.125,.168,.041);
      if(!rider) {
        h.sweep([[i*.262,.227,-.111,.14,ochre],[i*.482,.281,-.129,.169,brass],
          [i*.596,.36,-.096,.145,gold],[i*.66,.509,-.047,.114,sun],
          [i*.622,.673,.014,.087,gold],[i*.486,.774,.061,.047,sun],
          [i*.383,.733,.084,.008,milk]],[0,0,1],1,.031);
        h.curve(ochre,[[i*.485,.242,.009],[i*.537,.321,.037],[i*.581,.41,.019]],.023);
      }
    }
    h.ball(brass,0,.426,.052,.116,.076,.131,0,0,0,.019);
    sunQuill(h,0,.459,.043,0,rider?-.641:-.149,-.157,rider?.993:.579,rider?.201:.144,poppy,gold);
    for(const i of sides) sunQuill(h,.074*i,.459,.01,.174*i,-.376,-.397*i,
      rider?.778:.379,rider?.121:.073,petal,brass);
  }
}

// Each animal's shoulder and hip positions are shared with the gait in
// troops.js. The fore and hind limbs swing in opposing diagonal pairs.
function frog({body:b,leg},pal) {
  b.ball(midnight,0,.695,-.188,.623,.533,.854,.031,0,0,.039);
  b.ball(royal,0,.832,-.259,.607,.49,.737);
  b.ball(dusk,0,.799,.523,.651,.49,.623,-.116,0,0,.04);
  b.ball(moon,0,.657,.738,.606,.339,.491);
  b.ball(ink,0,.794,1.144,.437,.111,.097);
  b.ball(hot,.036,.756,1.204,.263,.075,.069);
  for(const i of sides) {
    b.ball(royal,.347*i,1.104,.666,.294,.282,.301,0,0,0,.027);
    eye(b,.369*i,1.183,.823,.272,pal.base,i*.358,.536,true);
    b.ball(ink,.109*i,.988,1.07,.035,.059,.047);
    b.sweep([[.308*i,.531,-.789,.164,midnight],[.492*i,.688,-.637,.271,royal],
      [.628*i,.755,-.394,.224,dusk],[.616*i,.693,-.092,.163,pal.base],
      [.492*i,.541,.065,.056,pal.base]],[i,0,0],.832,.029);
    b.round(jade,.639*i,.804,-.551,.128,.103,.24,-.343,0,.221*i,.015);
    b.ball(sun,i*.489,.933,.831,.084,.051,.113);
    b.ball(hot,.522*i,.824,1,.096,.067,.047,0,i*.667);
    b.jewel(pal.base,.398*i,.911,-.69,.192,.589,.117,-1.161,0,-i*.839,.023);
  }
  leg.ball(royal,0,-.117,-.041,.158,.25,.185,.498,0,0,.029);
  leg.ball(moon,0,-.322,.113,.176,.131,.281,.041,0,0,.022);
  for(let j=-1;j<=1;j++) {
    leg.line(midnight,[.064*j,-.353,.276],[.151*j,-.365,.368],.046,.032);
    leg.ball(sun,j*.166,-.375,.388,.054,.052,.066,.046,j*.389,0,.012);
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

function boar({body:b,leg},pal) {
  // A wild boar with oversized ivory tusks, a pink snout and a bright
  // flowing mane swept out of the rider's way.
  b.ball("#572965",0,.711,-.144,.679,.588,.972,-.057,0,0,.042);
  b.ball(dark,0,.732,.611,.623,.609,.599,-.118,0,0,.039);
  b.ball("#632960",0,.827,.732,.592,.493,.598);
  b.ball(hot,0,.692,1.246,.389,.278,.224,.216,0,0,.037);
  for(const i of sides) {
    b.ball(mulberry,i*.121,.735,1.421,.078,.127,.047,.293,0,.224*i);
    b.sweep([[.32*i,.922,.53,.139,mulberry],[.536*i,1.153,.343,.197,clay],
      [.748*i,1.336,.156,.016,brass]],[0,0,1],.846,.031,0,4);
    ringEye(b,i*.334,1.055,1.013,.188,.57*i,.405);
    b.sweep([[.031*i,1.054,1.231,.018,mulberry],[.242*i,1.189,1.2,.092,dark],
      [.449*i,1.272,1.032,.111,mulberry],[.578*i,1.339,.849,.056,clay],
      [.689*i,1.377,.744,.011,hot]],[0,0,1],1,.026,0,4);
    b.sweep([[.311*i,.522,.937,.144,melon],[.513*i,.541,1.172,.13,milk],
      [.692*i,.695,1.301,.134,milk],[.731*i,.977,1.37,.081,pearl],
      [.596*i,1.258,1.387,.008,pearl]],[0,0,1],1,.023);
    for(let j=0;j<3;j++) {
      const x=(.166+j*.135)*i,y=1.234-j*.096,z=.97-j*.163;
      b.sweep([[x,y,z,.103,mulberry],[x*1.145,y+.23,z-.274,.219,j===2?clay:crimson],
        [x*1.306,y+.233,z-.691,.171,j===1?brass:hot],
        [x*1.382,y+.294,z-.917,.101,j===1?gold:reef],
        [x*1.44,y+.21,z-1.139,.011,j===1?sun:melon]],[0,1,0],.738,.022,0,4);
      b.sweep([[.32*i,.891-j*.127,.667,.083,dark],[.624*i,.996-j*.119,.573,.12,mulberry],
        [.684*i,1.09-j*.129,.381,.127,j===0?clay:mulberry],[.811*i,1.168-j*.129,.199,.012,j===0?hot:clay]],
        [0,0,1],.771,.019,0,4);
    }
    b.jewel(pal.base,.579*i,.832,-.392,.144,.427,.307,-.487,0,-.23*i,.02);
    b.jewel(brass,.689*i,.817,-.392,.063,.294,.173,-.487,0,-.23*i,.013);
    b.jewel(patina,.741*i,.811,-.392,.036,.153,.106,-.487,0,-.23*i);
  }
  b.sweep([[0,.731,-.868,.094,clay],[0,1.087,-1.196,.167,hot],
    [0,1.076,-1.514,.132,sand],[0,1.263,-1.821,.01,sun]],[1,0,0],.886,.025,0,4);
  leg.ball(mulberry,0,-.113,-.012,.157,.251,.201,-.11,0,0,.021);
  leg.line(brass,[0,-.208,.04],[0,-.337,.063],.161,.139,.016);
  leg.ball(clay,0,-.363,.099,.147,.098,.194,0,0,0,.021);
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
