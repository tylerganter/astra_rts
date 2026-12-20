// Tide's deep-sea spirits and Dune's sun guardians.
import {PI,TAU,sides,dark,ink,violet,milk,sun,mango,hot,A1,A2,W1,W2,W0,W1ONLY,
  pearl,gold,dune,plate,ringEye,star,largeHelm} from "./creature-kit.js";

const sea="#2547af", foam="#91fffd", reef="#ff725c", sky="#34c7ee", mint="#38eaba",
      crimson="#bc1747", coral="#ff9671",
      ice="#c5ffdf", lilac="#ae83fa";

export function jelly({body:b,thread},pal) {
  // A pearl diver's bell with a double, scalloped hem.
  b.ball(sea,0,.057,0,1.041,.708,.956,0,0,0,.046);
  b.ball(sky,0,.134,0,1.017,.698,.928);
  b.ball(pal.base,0,.323,-.024,.922,.566,.829,.068);
  b.ball("#65acff",-.073,.469,-.03,.78,.453,.762,.075);
  // Butter-yellow speckles race around the high-water mark of the bell.
  for(let j=0;j<9;j++) {
    const a=TAU*(j+.4)/9;
    b.ball(milk,.45*Math.sin(a)-.073,.852,.385*Math.cos(a)-.03,.062,.041,.079);
  }
  b.ball(pearl,-.326,.785,.154,.238,.091,.126,.283,0,.162);
  b.ball(violet,0,-.184,.004,.946,.355,.891,0,0,0,.04);
  for(let j=1;j<=7;j++) {
    const a=TAU*j/8;
    b.group(.647*Math.sin(a),.673,.574*Math.cos(a),a,-.71,0,()=>{
      b.ball(j%2?milk:ice,0,0,0,.11,.142,.065);
      b.ball(pearl,.139,.129,-.021,.051);
    });
  }
  for(let j=0;j<12;j++) {
    const a=TAU*j/12,x=Math.sin(a),z=Math.cos(a);
    b.group(.837*x,-.192,.783*z,a,.087,0,()=>{
      b.ball(milk,0,-.094,0,.278,.232,.218,0,0,0,.021);
      b.ball(j%2?hot:lilac,0,-.057,.026,.277,.243,.216);
      b.ball(foam,0,.017,.042,.277,.237,.214);
      b.ball(pal.base,0,.072,.063,.278,.223,.219);
      if(j>1 && j<11) {
        b.ball(milk,0,.147,.112,.28,.272,.167,.37,0,0,.023);
        b.ball(foam,0,.229,.117,.28,.243,.177,.37);
        b.ball(sky,0,.311,.109,.28,.231,.176,.37);
        b.ball("#6185ff",0,.396,.073,.28,.182,.179,.37);
        b.ball(milk,0,.512,.243,.073,.097,.052);
        b.jewel(pal.steel,0,.307,.203,.303,.398,.211,.311,0,0,.022,A1);
        b.jewel(pal.enamel,0,.334,.267,.233,.29,.201,.31,0,0,.017,A1);
        if(j%2===0) {
          b.jewel(gold,0,.712,.091,.212,.659,.192,-.481,0,0,.029,A2);
          b.jewel(pal.gem,0,.726,.139,.144,.528,.171,-.47,0,0,.019,A2);
        }
      }
    });
  }
  for(const i of sides) {
    ringEye(b,.396*i,.157,.762,.363,i*.426,.276);
    b.ball(hot,.642*i,-.074,.815,.157,.068,.069,.122,i*.423);
    b.ball(milk,.554*i,.531,.515,.079,.083,.074);
  }
  b.ball(dark,0,-.078,1.044,.094,.128,.067,0,0,0,.017);
  b.ball(hot,0,-.123,1.094,.072,.06,.044);
  b.group(0,.741,.627,0,-.831,0,()=>{
    const starPoints=Array.from({length:10},(_,j)=>{
      const a=TAU*j/10+.176,r=j%2?.126:.294;
      return [-r*Math.sin(a),r*Math.cos(a)];
    });
    plate(b,starPoints,.033,.054,sun,0,.018);
  });
  // One ribbon, one bead chain and one trailing wisp on each of six joints.
  thread.sweep([[0,0,0,.174,hot],[.173,-.306,.028,.164,lilac],
    [.113,-.486,.151,.143,sky],[-.134,-.661,.233,.151,foam],
    [-.168,-.836,.317,.119,mint],[-.008,-1.004,.408,.097,pal.base],
    [.192,-1.116,.39,.071,hot],[.228,-1.221,.377,.057,coral],
    [.152,-1.319,.409,.035,gold],[.05,-1.291,.391,.012,milk]],[0,0,1],.738,.023,0,4);
  thread.sweep([[-.12,.039,-.14,.136,violet],[-.247,-.422,-.211,.156,pal.base],
    [-.12,-.743,-.137,.143,hot],[-.207,-1.053,-.122,.096,coral],
    [-.36,-1.201,.009,.017,sun]],[0,0,1],.863,.015,0,4);
  for(let j=0;j<8;j++) {
    const a=.746*j;
    thread.ball(j===7?sun:milk,.263+.115*Math.sin(a),-.227-.134*j,.236+.047*j,j===7?.111:.081,
      j===7?.134:.085,j===7?.105:.084,0,0,0,.013);
  }
  thread.jewel(pal.glow,.161,-1.17,.546,.122,.268,.123,-.137,0,0,.02,A2);
}

// A wake under the belly curls up either side of the neck. It stays
// planted on the surface while the head and the long spine swim above it.
function wake(w) {
  for(const i of sides) {
    w.sweep([[0,.019,1.509,.057,pearl],[.528*i,.12,1.351,.274,foam],
      [.913*i,.144,.866,.347,sky],[1.083*i,.147,.283,.33,sea],
      [1.037*i,.096,-.56,.275,sky],[.793*i,.068,-1.156,.206,mint],
      [.816*i,.056,-1.606,.031,ice]],[0,1,0],.842,.025,0,4);
    w.sweep([[0,.137,1.49,.041,foam],[.682*i,.214,1.249,.192,sky],
      [1.075*i,.471,.844,.249,mint],[1.25*i,.64,.483,.193,foam],
      [1.354*i,.714,.244,.126,milk],[1.414*i,.68,.044,.067,pearl],
      [1.399*i,.578,-.005,.011,pearl]],[1,0,0],.868,.024,0,4);
    for(let j=0;j<6;j++) {
      const a=.384*j;
      w.ball(j%2?ice:pearl,i*1.227*Math.sin(a),.195+.376*Math.sin(a)*Math.sin(a),
        1.49*Math.cos(a),.111+j*.012,.128,.143,0,0,0,.015);
    }
    w.ball(ice,i*1.551,.929,.352,.096,.139,.085,-.494,0,-i*.456,.017);
    w.ball(foam,i*1.407,1.079,.106,.056);
    w.ball(pearl,i*1.31,.242,-.873,.088,.081,.16,.048,.117*i);
  }
}

export function leviathan({body:b,head:h,wingL,wingR,tail,fin,jaw,wave},pal) {
  wake(wave);
  // A high seahorse neck rising out of a koi's body. Three rows of
  // overlapping shell scales catch the light as the neck bends.
  b.ball(sea,0,.018,-.162,.761,.703,1.102,.17,0,0,.046);
  b.ball(sky,0,.121,-.048,.719,.662,1.028,.217);
  b.ball(milk,0,-.145,.138,.628,.536,.987,.184);
  b.ball(mint,0,.716,.55,.698,1.287,.739,.34,0,0,.043);
  for(const i of sides) {
    for(let j=0;j<4;j++) for(let k=0;k<2;k++) {
      const y=.313+j*.327+.158*k,z=.319+.152*j+.362*k;
      b.ball(k?mint:sky,(.637-.034*j)*i,y,z,.156,.275,.219,.185,.4*i,.14*i,.024);
      b.ball(k?foam:mint,(.66-.034*j)*i,y+.061,z,.143,.212,.21,.185,.4*i,.14*i);
    }
  }
  for(let j=0;j<4;j++) {
    b.ball(milk,0,.077+j*.337,1.014+j*.135,.565,.332,.432,.269,0,0,.024);
    b.sweep([[0,.793-j*.095,.674-j*.397,.124,hot],
      [0,1.085-j*.072,.389-j*.397,.177,reef],
      [0,1.074-j*.09,.152-j*.397,.129,gold],
      [0,1.128-j*.093,-.051-j*.397,.011,milk]],[1,0,0],.768,.023,0,4);
  }
  for(const i of sides) {
    const fan=i===1?wingR:wingL;
    for(let j=0;j<4;j++) {
      const z=.412-j*.311,y=.051-j*.028,x=2.018-j*.211;
      fan.sweep([[.15*i,0,0,.197,crimson],[.811*i,y,z*.784,.371,hot],
        [1.183*i,y+.094,z-.181,.389,j%2?pal.base:reef],
        [(x-.251)*i,y+.086,z-.467,.263,j%2?foam:gold],
        [x*i,y+.089,z-.562,.116,milk],[(x+.023)*i,y+.09,z-.779,.013,mango]],[0,1,0],.405,.039,0,4);
      fan.sweep([[.468*i,.135,z*.526,.044,milk],[.922*i,.195,z*.94,.103,sun],
        [1.187*i,.252,z-.134,.09,milk],[(x-.207)*i,.229,z-.432,.015,gold]],[0,1,0],.471,0,0,3);
    }
    fan.jewel(pal.steel,1.083*i,.218,.206,.29,.204,1.087,-.071,i*1.381,0,.035,A1);
    fan.jewel(pal.enamel,1.109*i,.299,.22,.213,.177,.914,-.067,i*1.38,0,.021,A1);
    fan.jewel(gold,1.587*i,.295,.249,.261,.173,.986,-.047,i*1.409,0,.027,A2);
    b.jewel(pal.steel,.658*i,.245,.507,.298,.576,.636,-.41,0,0,.03,A1);
    b.jewel(pal.enamel,.695*i,.261,.544,.283,.477,.611,-.42,0,0,.024,A1);
  }

  // Each segment overlaps its neighbor. The scallops expose a cream belly.
  tail.ball(sea,0,0,0,.513,.504,.636,0,0,0,.037);
  tail.ball(sky,0,.079,0,.505,.474,.611);
  tail.ball(milk,0,-.183,.012,.409,.358,.537);
  tail.sweep([[0,.304,.152,.138,crimson],[0,.568,-.055,.177,hot],
    [0,.704,-.327,.131,reef],[0,.693,-.656,.017,gold]],[1,0,0],.725,.021,0,4);
  tail.line(pal.steel,[0,0,.146],[0,0,-.074],.553,.587,.024,A1);
  tail.jewel(gold,0,.606,-.083,.185,.609,.264,-.664,0,0,.028,A2);
  for(const i of sides) {
    tail.ball(mint,.362*i,.256,-.068,.201,.147,.368,.235,-.341*i,-.412*i,.026);
    tail.ball(pal.base,.446*i,.284,-.043,.11,.11,.284,.242,-.351*i,-.411*i);
    tail.ball(ice,.487*i,.116,.187,.073,.059,.095);
    for(let j=0;j<3;j++) {
      const x=.197+.31*j,z=-1.43-.148*j;
      fin.sweep([[0,0,.127,.163,sea],[x*.476*i,.027,-.514,.296,hot],
        [x*i,.071,-1.181,.251,j===1?pal.base:reef],[1.33*x*i,.06,z,.207,j===1?foam:gold],
        [1.45*x*i,.174,z-.29,.147,milk],[1.314*x*i,.247,z-.55,.017,gold]],[0,1,0],.663,.026,0,4);
    }
  }
  h.ball(sea,0,.023,.071,.813,.691,.857,.072,0,0,.053);
  h.ball(mint,0,.063,.132,.785,.674,.827);
  h.ball(foam,0,-.044,.672,.692,.424,.784,.137,0,0,.029);
  h.ball(ink,0,-.271,.761,.609,.205,.632);
  h.ball(milk,0,-.133,.855,.617,.186,.668,.112,0,0,.026);
  h.ball(mint,0,.029,.911,.586,.232,.654,.108);
  jaw.ball(mint,0,-.123,.496,.575,.199,.736,0,0,0,.037);
  jaw.ball(milk,0,-.103,.524,.559,.179,.734,.053);
  jaw.ball(ink,0,-.032,.489,.501,.145,.682,.071);
  jaw.ball(hot,0,.014,.707,.336,.113,.422,.066);
  for(const i of sides) {
    ringEye(h,i*.554,.271,.601,.424,i*.769,.337);
    h.sweep([[.269*i,.375,.828,.047,sea],[.552*i,.64,.677,.087,mint],
      [.766*i,.715,.499,.077,foam],[.912*i,.723,.197,.017,foam]],[0,0,1],1,.023,0,4);
    h.ball(sea,.215*i,.171,1.344,.071,.068,.096);
    for(let j=0;j<2;j++) {
      const x=(.311+j*.177)*i,z=1.313-.306*j;
      h.line(milk,[x,-.194,z],[x,-.486,z+.045],.114,.002,.019);
      jaw.line(milk,[x,-.102,z-.375],[x,.107,z-.327],.089,.002,.014);
    }
    h.sweep([[.394*i,-.073,1.351,.083,mango],[.811*i,-.136,1.61,.074,gold],
      [1.204*i,-.483,1.607,.069,sun],[1.383*i,-.884,1.318,.062,gold],
      [1.44*i,-1.013,.917,.056,sun],[1.442*i,-.961,.65,.054,milk],
      [1.412*i,-.837,.626,.043,sun],[1.391*i,-.787,.733,.036,gold],
      [1.29*i,-.823,.834,.01,milk]],[0,1,0],1,.019);
    for(let j=0;j<4;j++) {
      const y=.602-j*.31,x=.363+.168*j,z=-1.815+.164*j;
      h.sweep([[x*.74*i,y*.54,.327,.173,crimson],[x*i,y,-.079,.319,j%2?gold:hot],
        [(x+.211)*i,y+.19,-.532,.289,j%2?sun:reef],
        [(x+.286)*i,y+.14,-.882,.263,j%2?mango:hot],
        [(x+.371)*i,y+.287,z+.279,.181,j%2?gold:reef],
        [(x+.422)*i,y+.447,z,.093,j%2?sun:coral],
        [(x+.443)*i,y+.311,z-.206,.014,j%2?milk:hot]],[1,0,0],.91,.032,0,4);
      h.sweep([[(x+.146)*i,y+.091,-.223,.072,gold],[(x+.39)*i,y+.181,-.594,.121,hot],
        [(x+.458)*i,y+.26,-.912,.096,gold],[(x+.52)*i,y+.329,z+.225,.009,sun]],
        [1,0,0],.841,.013,0,3);
      h.ball(milk,(.735-.054*j)*i,-.1-j*.113,.156-j*.157,.124,.137,.188,.215,.207*i,0,.017);
    }
    h.sweep([[i*.278,.555,.109,.149,reef],[i*.391,.831,-.217,.21,hot],
      [i*.582,1.169,-.674,.168,mango],[i*.559,1.297,-1.034,.106,gold],
      [i*.419,1.24,-1.317,.071,sun],[i*.354,1.078,-1.461,.011,hot]],[1,0,0],.884,.031,0,4);
  }
  star(h,0,.606,.601,.194,sun);
  largeHelm(h,pal,.724,.344,.85);
}

const {mulberry,clay,ochre,sand,brass,turquoise,patina}=dune;
// Purple desert varnish, with exposed orange ochre between the plates.
const basalt="#45204e",jasper="#733460",quartz="#bd688d",carmine="#f83167";
function rock(f,x,y,z,w,h,d,roll=0,paint=jasper,tier=0) {
  f.group(x,y,z,0,0,roll,()=>{
    const cap=paint===jasper?quartz:sand;
    f.sweep([[0,-h,0,w*.542,basalt],[-w*.053,-h*.55,0,w*.946,basalt],
      [-w*.024,-h*.31,0,w*.953,paint],[0,h*.379,0,w,paint],
      [w*.054,h*.731,0,w*.916,paint],[w*.077,h,0,w*.731,cap]],[0,0,1],d/w,.033,tier);
  });
}

export function smith({body:b,head:h,leg,weapon:s},pal) {
  // The Titan carries polished turquoise in seams between the slabs.
  b.ball(ochre,0,.914,.005,.679,.686,.558,0,0,0,.033);
  b.ball(gold,0,.944,.106,.639,.623,.519);
  rock(b,0,.512,0,.612,.29,.494);
  // A brass sundial is set into the back of the mantle.
  rock(b,0,1.019,-.411,.581,.578,.271);
  b.line(ink,[0,.983,-.538],[0,.983,-.713],.453,.443,.032);
  b.line(turquoise,[0,.983,-.711],[0,.983,-.733],.381,.37);
  b.line(gold,[0,.983,-.735],[0,.983,-.746],.309,.292);
  star(b,0,.983,-.753,.382,patina);
  b.ball(milk,0,.983,-.869,.107,.107,.043);
  for(const i of sides) {
    b.jewel(pal.base,i*.492,1.161,-.614,.137,.301,.129,.11,0,-i*.246,.019);
    rock(b,.542*i,.735,-.456,.173,.241,.186,.283*i);
  }
  b.jewel(turquoise,0,.744,.552,.249,.369,.134,.014,0,0,.018);
  b.jewel(sun,0,.748,.614,.166,.249,.096);
  for(const i of sides) {
    rock(b,.317*i,.814,.391,.23,.311,.253,-i*.163);
    rock(b,.513*i,1.041,.161,.274,.236,.237,.196*i);
    b.ball(ochre,.704*i,.944,-.011,.461,.454,.498);
    rock(b,.761*i,.689,.076,.352,.398,.412,-.188*i);
    rock(b,.808*i,.965,-.062,.424,.251,.465,-.307*i);
    rock(b,.633*i,1.239,-.088,.354,.264,.377,.273*i);
    b.line(gold,[.637*i,.949,.239],[.761*i,1.274,.187],.067,.052);
    b.jewel(pal.base,.824*i,1.156,.157,.317,.195,.265,.097,0,-i*.352,.017);
    rock(b,.805*i,1.349,-.387,.227,.266,.192,-.29*i);
    // Irregular seams of sunstone on the forearms and shoulder caps.
    b.sweep([[.581*i,1.347,.201,.018,ochre],[.747*i,1.202,.264,.047,gold],
      [.724*i,1.111,.369,.058,brass],[.96*i,1.077,.302,.04,gold],
      [1.044*i,.998,.283,.009,ochre]],[0,0,1],.848,0,0,3);
    b.sweep([[.615*i,.784,.383,.027,ochre],[.807*i,.765,.43,.059,sun],
      [.932*i,.692,.368,.048,brass],[.894*i,.581,.407,.026,ochre],
      [1.029*i,.546,.341,.01,brass]],[0,0,1],.811,0,0,3);
    rock(b,.89*i,.659,-.039,.23,.168,.314,-.632*i,clay);
    rock(b,.779*i,1.091,-.052,.483,.303,.547,-.207*i,pal.enamel,A1);
    b.line(pal.steel,[.614*i,1.147,.011],[.717*i,1.324,-.03],.502,.468,.032,A1);
    b.jewel(pal.base,.805*i,1.347,-.064,.366,.232,.465,0,0,.273*i,.021,A1);
    for(let j=0;j<2;j++) {
      const x=(.903+j*.195)*i,y=1.55-.182*j;
      b.jewel(gold,x,y,-.146,.246,.652,.256,-.586,0,-i*.525,.029,A2);
      b.jewel(pal.gem,1.047*x,y+.033,-.083,.219,.508,.208,-.566,0,-i*.52,.019,A2);
    }
  }
  rock(leg,0,-.089,.063,.259,.247,.288);
  leg.line(brass,[0,-.153,.068],[0,-.277,.092],.277,.305,.012);
  rock(leg,0,-.349,.106,.358,.194,.474);
  leg.jewel(pal.base,0,-.318,.501,.193,.147,.137,0,0,0,.018);

  h.ball(patina,0,0,.027,.594,.505,.497,0,0,0,.035);
  rock(h,0,.097,-.067,.626,.507,.592);
  h.ball(dark,0,.061,.243,.548,.346,.36);
  h.ball(ink,0,-.223,.365,.519,.199,.249);
  for(const i of sides) {
    rock(h,.487*i,.067,.021,.197,.304,.309,.117*i);
    ringEye(h,.292*i,.089,.492,.257,i*.481,.129);
    rock(h,.303*i,.287,.567,.361,.124,.173,i*.376);
    h.sweep([[.021*i,.206,.725,.023,basalt],[.269*i,.31,.745,.048,quartz],
      [.511*i,.393,.699,.052,quartz],[.622*i,.392,.626,.009,jasper]],[0,0,1],.72,0,0,3);
    rock(h,.492*i,-.158,.27,.145,.197,.205,-.262*i);
    h.jewel(basalt,.251*i,-.191,.54,.294,.219,.236,.154,0,0,.024);
    h.jewel(quartz,.266*i,-.162,.635,.251,.166,.197,.134,0,0);
    h.sweep([[i*.476,.174,-.091,.106,clay],[i*.571,.349,-.084,.119,ochre],
      [i*.634,.497,-.097,.071,gold],[i*.59,.61,-.187,.014,milk]],[0,0,1],.87,.016,0,4);
  }
  h.jewel(quartz,0,-.145,.692,.201,.179,.187,.043,0,0,.021);
  rock(h,0,-.426,.33,.431,.098,.289);
  h.jewel(pal.base,0,-.416,.583,.161,.127,.139);
  // A fan of sunlit sandstone and amber forms a crown over the split
  // summit. Its tallest shard grows out of the left mesa, as on the keep.
  rock(h,-.169,.49,-.179,.312,.216,.24,.211);
  rock(h,.191,.444,-.132,.179,.217,.234,-.129);
  for(let j=-2;j<=2;j++) {
    const x=j*.156,r=.167-.015*Math.abs(j),y=1.096-.134*Math.abs(j)+.156*Math.cos(j*1.986+.97);
    h.sweep([[x,.381,-.198,r*.66,clay],[x*1.1,.571,-.114,r,carmine],
      [x*1.23-.071,.72*y,-.147,.146,reef],[x*1.4-.04,.917*y,-.201,.097,gold],
      [x*1.36+.02,y+.031,-.272,.043,brass],[x*1.311-.08,y+.116,-.317,.008,carmine]],[0,0,1],.921,.018,0,4);
    h.sweep([[x,.519,-.007,.111,ochre],[x*1.179-.041,.74*y,-.01,.076,gold],
      [x*1.39-.021,.882*y,-.066,.041,sun],[x*1.39+.019,.96*y,-.129,.008,milk]],[0,0,1],.931,0,0,3);
  }
  h.jewel(brass,0,.424,.461,.147,.154,.085,0,0,0,.019);
  h.jewel(turquoise,0,.427,.518,.079,.104,.051);
  largeHelm(h,pal,.386,.188,.69);

  // The stone mallet gains enamel caps, then a crown of brass spikes.
  s.line(mulberry,[0,.017,-.58],[0,0,0],.236,.21,.03);
  s.line(gold,[0,-.387,0],[0,1.069,0],.091,.118,.025);
  for(let j=0;j<3;j++) s.line(ink,[-.083,.234+j*.146,.037],[.079,.344+j*.146,.083],.018);
  rock(s,0,0,0,.273,.229,.243,.089);
  rock(s,0,.053,.151,.229,.136,.156,-.087);
  s.line(patina,[0,.614,0],[0,.747,0],.146,.173,.019);
  for(const [tier,r,hue] of [[W0,.939,jasper],[W1ONLY,1.094,pal.enamel],[W2,1.216,patina]]) {
    s.group(0,1.032,0,0,PI/2,0,()=>{
      rock(s,0,0,0,.391*r,.495*r,.446*r,0,hue,tier);
      for(const i of sides) {
        s.line(tier===W0?quartz:gold,[0,.344*i*r,0],[0,.513*i*r,0],.463*r,.403*r,.027,tier);
        s.line(mulberry,[0,.512*i*r,0],[0,.538*i*r,0],.311*r,.297*r,.014,tier);
        s.jewel(tier===W0?brass:pal.glow,0,.552*i*r,0,.218*r,.051,.223*r,0,0,0,0,tier);
        s.jewel(tier===W0?turquoise:pal.glow,.403*i*r,0,0,.093,.246*r,.261*r,0,0,0,.022,tier);
        s.jewel(tier===W0?gold:milk,.472*i*r,0,0,.071,.133*r,.152*r,0,0,0,.01,tier);
        for(const k of sides) s.ball(gold,.221*i*r,.247*k*r,-.336*r,.047,.051,.062,0,0,0,.009,tier);
      }
    });
  }
  for(const i of sides) {
    s.jewel(pal.glow,0,1.046,.598*i,.21,.291,.233,0,0,0,.031,W1);
    s.jewel(sun,0,1.55,.241*i,.208,.458,.188,.31*i,0,0,.031,W2);
  }
}

export function phoenix({body:b,head:h,wingL,wingR,tail},pal) {
  b.ball(mulberry,0,0,-.115,.637,.694,1.058,.178,0,0,.049);
  b.ball(ochre,0,.147,.034,.593,.68,.918,.266);
  b.ball(milk,0,.284,.476,.534,.872,.771,.402);
  // Staggered coverts under the throat carry the portrait's bands of
  // mint and rose from the breast all the way across each moving wing.
  for(const i of sides) for(let j=0;j<3;j++) {
    const y=.521-.266*j,z=.816-.237*j;
    b.sweep([[.317*i,y+.207,z,.08,milk],[.531*i,y+.017,z-.064,.211,[coral,mint,gold][j]],
      [.651*i,y-.145,z-.351,.201,[hot,foam,sun][j]],[.732*i,y-.181,z-.531,.09,milk],
      [.753*i,y-.147,z-.633,.014,milk]],[0,0,1],.833,.021,0,4);
  }
  for(const i of sides) {
    b.jewel(pal.base,.486*i,.234,.364,.347,.54,.49,.215,0,-i*.659,.037);
    b.jewel(pal.steel,.52*i,.134,.418,.379,.576,.688,.234,0,-.591*i,.041,A1);
    b.sweep([[.283*i,-.393,-.216,.117,brass],[.32*i,-.701,-.098,.091,gold],
      [.311*i,-.726,.156,.069,sun],[.303*i,-.821,.251,.009,milk]],[1,0,0],.864,.021,0,4);
    // Seven long flight feathers, then two overlapping bands of coverts.
    // The bands are geometry so their markings also read from underneath.
    const wing=i===1?wingR:wingL;
    for(let j=0;j<7;j++) {
      const k=j/6,x=.492+2.579*k,z=-2.011+2.327*k*k,y=.239+.183*k;
      const root=.094+.247*j,front=.188+.474*Math.sin(.191*j);
      wing.sweep([[root*i,.054,front,.216,mulberry],[(root+.12)*i,y,(front+z)*.5+.21,.362,carmine],
        [(x-.458)*i,y+.026,z+.567,.335,hot],[(x-.102)*i,y-.024,z+.311,.263,j%2?reef:carmine],
        [x*i,y-.109,z+.109,.151,j%2?hot:coral],[(x+.156)*i,y-.159,z+.031,.019,sun]],
        [0,1,0],.464,.041,0,4);
      wing.sweep([[root*i,y,front,.192,brass],[(root+.166)*i,y+.112,(front+z)*.5+.42,.306,gold],
        [(x*.846)*i,y+.186,z*.734+.199,.285,sun],
        [(x*.913)*i,y+.197,z*.722-.062,.085,milk]],[0,1,0],.678,.032,0,4);
      if(j<5) {
        const a=.167+.333*j;
        wing.sweep([[a*i,.324,front,.138,patina],[(a+.142)*i,.527,front-.226,.309,mint],
          [(a+.38)*i,.583,front-.52,.27,foam],[(a+.551)*i,.61,front-.671,.041,pal.base]],[0,1,0],.633,.034,0,4);
      }
    }
    wing.sweep([[.029*i,.171,.066,.203,mulberry],[.519*i,.485,.336,.344,hot],
      [1.072*i,.591,.607,.333,carmine],[1.876*i,.602,.763,.254,reef],
      [2.601*i,.503,.698,.133,gold],[2.934*i,.398,.509,.012,hot]],[0,1,0],.853,.043,0,4);
    wing.jewel(pal.enamel,1.113*i,.718,.568,.362,.253,1.309,.139,1.291*i,0,.041,A1);
    wing.jewel(pal.glow,1.144*i,.837,.571,.231,.221,1.167,.132,1.29*i,0,.026,A1);
    for(let j=0;j<3;j++) {
      wing.jewel(gold,(.635+j*.541)*i,.746+.079*j,.773,.243,.19,.579,.304,.614*i,0,.039,A2);
    }
  }
  // Three streamers with individual lift and yaw follow the diving body.
  tail.sweep([[0,0,0,.166,mulberry],[.133,.055,-.708,.268,carmine],
    [.052,.013,-1.37,.307,reef],[-.137,.086,-1.856,.339,hot],
    [-.179,.257,-2.299,.241,carmine],[.035,.336,-2.779,.118,coral],
    [.034,.529,-2.943,.015,hot]],[0,1,0],.541,.041,0,4);
  tail.sweep([[0,.123,0,.071,turquoise],[.141,.221,-.706,.151,pal.base],
    [.067,.169,-1.345,.173,milk],[-.128,.258,-1.869,.139,sun],
    [-.169,.419,-2.337,.021,milk]],[0,1,0],.633,.017,0,3);
  tail.line(pal.steel,[0,.015,-.381],[0,-.049,-.696],.299,.316,.023,A1);
  tail.jewel(gold,.004,.337,-.552,.121,.491,.223,-.471,0,0,.024,A2);

  h.ball(mulberry,0,.073,.023,.721,.673,.716,.069,0,0,.046);
  h.ball(brass,0,.097,.096,.683,.637,.668);
  h.ball(milk,0,-.171,.225,.551,.449,.686,.053);
  for(const i of sides) {
    for(let j=0;j<4;j++) {
      const x=(.247+j*.158)*i,y=.422-.197*j,z=-1.854+.19*j;
      h.sweep([[x*.776,y*.661,.216,.207,mulberry],[x,y,-.079,.314,j%2?gold:carmine],
        [x*1.302,y+.167,-.638,.288,j%2?sun:hot],
        [x*1.352,y+.086,z+.427,.217,j%2?brass:reef],
        [x*1.375,y+.354,z+.195,.138,j%2?gold:carmine],
        [x*1.403,y+.383,z,.079,j%2?gold:hot],
        [x*1.389,y+.294,z-.16,.012,j%2?sun:hot]],[1,0,0],.944,.032,0,4);
    }
    ringEye(h,.449*i,.187,.555,.411,i*.676,.26);
    h.sweep([[.173*i,.402,.763,.031,mulberry],[.482*i,.599,.61,.071,hot],
      [.681*i,.704,.181,.084,reef],[.833*i,.756,-.347,.013,sun]],[0,0,1],.938,.022,0,4);
  }
  h.sweep([[0,-.139,.653,.229,ink],[0,-.351,1.004,.176,dark],
    [0,-.419,1.261,.107,ochre],[0,-.328,1.445,.019,gold]],[1,0,0],1.295,.029);
  h.sweep([[0,.038,.606,.228,brass],[0,.106,.936,.257,gold],
    [0,.132,1.239,.201,sun],[0,.053,1.398,.127,sun],
    [0,-.181,1.471,.014,milk]],[1,0,0],1.473,.037);
  h.sweep([[0,.429,.196,.149,mulberry],[0,.68,-.023,.263,carmine],
    [0,.981,-.425,.221,hot],[0,.994,-.856,.176,coral],
    [0,1.044,-1.263,.097,carmine],[0,1.286,-1.495,.019,hot]],[1,0,0],1.112,.031);
  star(h,0,.602,.327,.234,sun);
  largeHelm(h,pal,.671,.269,.741);
}
