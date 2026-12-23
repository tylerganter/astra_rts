import {growKeep} from "./fortify.js";
import {Ink} from "./ink.js";
import {KeepWork,footing,seat,beacon} from "./keep-work.js";
import {radial,opening} from "./stonecraft.js";
import {COURT,IRON,ROUGH,STONE} from "./masonry.js";
import {line,pane} from "./palace-art.js";
import {Tuff} from "./tuff.js";
import {Color} from "three";

const {sin,cos,PI}=Math,sides=[-1,1];
const soot="#321533",char="#4b2445",basalt="#884052",iron="#9d4d46",copper="#d37a47";
const mineral="#0b656e",teal="#21bea8",tile="#89ffe5",ochre="#ee903e";
const brass="#ffbe53",gold="#ffe378",sun="#fff8b3";

// Inner/outer edge, elevation, depth centre and radius of each rock bed.
// An undercut mesa, with the softer beds washed out below the hard cap.
// The smaller east shoulder joins it below the deep vertical fissure.
const west=[
  [-1.17,2.56,.84,-.17,2.11],[-1.17,1.48,2.69,-.34,1.44],
  [-.74,1.21,4.53,-.32,1.44],[-.94,2.13,4.97,-.54,1.71],
  [-1.07,4.49,5.64,-.79,1.93],[-1.17,4.49,5.91,-.86,1.88],
  [-1.09,4.87,6.12,-.93,2.04],[-.92,4.64,7.32,-.98,1.78],
  [-.77,4.21,7.74,-1.18,1.56],[-.63,3.87,7.87,-1.28,1.48],
  [-.17,3.64,8.13,-1.37,1.21]
];
const east=[
  [.45,2.41,.96,-.51,1.98],[.49,1.64,2.57,-.59,1.44],
  [.37,1.32,4.19,-.77,1.42],[.67,1.96,4.46,-.78,1.55],
  [.84,2.94,5.28,-.82,1.82],[.77,3.09,5.69,-.75,1.81],
  [.66,3.72,6.11,-.72,1.86],[.83,3.34,6.62,-.88,1.64],
  [.71,2.45,7.11,-1.12,1.29]
];
const ribs=[[0,.01],[.036,.63],[.129,.78],[.214,.93],[.278,.84],[.329,1.03],
  [.726,.83],[.846,.812],[.989,.48],[1,.07],[.97,-.47],[.73,-.81],[.19,-.89],[.024,-.75]];
const lava=["#803b32","#ac5032","#cc6e39","#b24d2e","#91422f","#cf6737",
  "#e78043","#bd522c","#a7402f","#844039","#a94936","#b55639","#ca6438","#914025"].map(c=>new Color(c));
const ash=new Color("#ffb969"),coal=new Color("#3d1b24");
function between(a,b,t) {
  return a.map((v,i)=>v+t*(b[i]-v));
}

function crag(k,rock,beds,s) {
  const strata=beds.map(([inner,outer,y,z,r],j)=>ribs.map(([t,u],i)=>{
    const x=s*(inner+(outer-inner)*t);
    const slip=.145*sin(i*2.945+j*.58)+.116*cos(j*1.13+t);
    const split=j>=7?.478*sin(i*.722-1.341*s+2.19):.217*sin(i*.624+.92*j+s);
    const lean=s<0?Math.max(0,Math.min(1,(j-5)/4)):0;
    const lift=lean*(2.504*t-.398);
    return [x+slip,y+lift+split+.211*(.48-t),z-.871*lean*t+r*u*(s===1?.91:1)+.107*sin(j*.83+i*.65)];
  }));
  // The principal joint lines run all the way through the tilted beds.
  // Each is pinched in at a different depth, not painted on the surface.
  const joints=[];
  const sections=[2,1,1,1,1,5,2,2,2,1,2,5,2,2];
  for(let i=0;i<ribs.length;i++) {
    for(let n=0;n<sections[i];n++) {
      const t=n/sections[i],last=(n+1)/sections[i];
      joints.push([i,t,0]);
      if((i+3*n)%5===0 || i===5 || i===11 || i===4) {
        const u=t+(last-t)*(.419+.39*rock.random());
        joints.push([i,u-.018,.039],[i,u,-.138-rock.random()*.142],[i,u+.024,.033]);
      }
    }
  }
  const rings=strata.map((row,j)=>joints.map(([i,t,cut],n)=>{
    const a=row[i],b=row[(i+1)%row.length];
    const [x,y,z]=between(a,b,t);
    const angle=Math.atan2(s*(a[2]-b[2]),s*(b[0]-a[0]));
    const split=cut*(.819+.32*sin(j*1.06+i*3.041));
    const offset=.066*sin(j*.581+t*4.49+i*2.548)*Math.sin(t*PI);
    return [x+sin(angle)*split+offset,y+.035*sin(n*6.538+j*2.133),z+cos(angle)*split-offset*.47];
  }));
  const seam=(a,b,t,depth,j)=>a.map((v,i)=>{
    const [x,y,z]=between(v,b[i],t);
    const tilt=.47*sin(i*3.71+j*11.68)+.45*sin(i*2.157+j*.628);
    const angle=Math.atan2(x-s*1.296,z+1.114);
    return [x+sin(angle)*depth,y+.059*tilt,z+cos(angle)*depth];
  });
  const n=joints.length;
  for(let j=1;j<rings.length;j++) {
    const a=rings[j-1],b=rings[j];
    const thick=j===1 || j===2 || j===7;
    const split=j>2 && j!==4;
    const layers=[[a,.83]];
    if(thick) {
      layers.push([seam(a,b,.313,.099,j),.95],[seam(a,b,.375,-.102,j),.32],
        [seam(a,b,.417,.117,j),.57],[seam(a,b,.483,.151,j),1.17]);
    }
    if(split || thick) layers.push([seam(a,b,.856,.026,j),1.08],[seam(a,b,.916,-.147,j),.41]);
    layers.push([b,j===6?.57:.83]);
    for(let row=1;row<layers.length;row++) {
      const [lo,below]=layers[row-1],[hi,above]=layers[row];
      for(let i=0;i<n;i++) {
        if(i%9===0) rock.cut();
        const m=(i+1)%n;
        const [column,,inset]=joints[i];
        const shade=.5*(below+above)*(inset<0?.56:1);
        const pigment=lava[column].clone().lerp(ash,(j>6?.39:.141)+.097*cos(i*3.7+j));
        pigment.lerp(coal,j<4?.417:j===6?.29:.084).multiplyScalar(shade*(.92+rock.random()*.16));
        rock.triangle(pigment,lo[i],lo[m],hi[m],s<0);
        rock.triangle(pigment,lo[i],hi[m],hi[i],s<0);
      }
    }
  }
  const lip=rings.at(-1);
  const center=s<0?[-2.39,9.243,-1.831]:[1.71,7.11,-1.36];
  const crest=lip.map(([x,y,z],i)=>[(x*2+center[0])/3,y+.073+.079*cos(i*1.321),.67*z+center[2]*.33]);
  for(let i=0;i<n;i++) {
    if(i%7===0) rock.cut();
    const m=(i+1)%n,base=lava[joints[i][0]].clone().lerp(ash,.39);
    rock.triangle(base,lip[i],lip[m],crest[m],s<0);
    rock.triangle(base,lip[i],crest[m],crest[i],s<0);
    rock.triangle(base,crest[i],crest[m],center,s<0);
  }
  // Harder plates break the top outline. Build each plate from irregular
  // fractured planes, with an exposed lower edge and a dusted upper face.
  const blocks=s<0?[
    [-3.34,9.94,-1.88,.672,.586,.562],[-2.898,9.942,-1.924,.54,.758,.605],
    [-3.89,9.593,-1.602,.624,.489,.556],[-4.22,8.91,-1.074,.786,.437,.683],
    [-4.53,7.26,-.57,.674,.476,.472],[-2.704,9.137,-.737,.651,.428,.454],
    [-2.113,8.66,-.604,.632,.314,.456],[-1.764,8.296,-.454,.606,.352,.557],
    [-3.39,8.706,-.585,.482,.541,.433],[-3.96,7.74,-.247,.714,.396,.428],
    [-3.922,6.295,.126,.552,.371,.513],[-3.357,6.157,.474,.484,.298,.341],
    [-1.41,7.914,-.299,.577,.494,.527],[-2.31,9.435,-1.779,.638,.413,.567]
  ]:[
    [1.58,6.772,-.538,.594,.437,.643],[2.323,6.482,-.546,.686,.415,.512],
    [3.137,5.87,-.338,.396,.384,.488],[2.841,5.448,.168,.512,.313,.463],
    [1.221,7.022,-1.278,.506,.447,.621],[1.903,6.89,-1.13,.539,.396,.593]
  ];
  for(const [i,[x,y,z,w,h,d]] of blocks.entries()) {
    const color=lava[(i*7+5)%lava.length].clone().lerp(ash,.13+.22*rock.random());
    rock.block(x,y,z,w,h,d,x*.791,color);
  }
  // The two cliffs still share the original turquoise inlay.
  const vein=strata.slice(2).map(row=>row[3]);
  vein.push(crest[joints.findIndex(([i])=>i===3)],center);
  rock.inlay(k.stone,vein);

}

function stairs(k,y,z,w,step,n) {
  const m=k.stone;
  k.cut();
  for(let j=0;j<n;j++) {
    const x=.26*sin(j*.582);
    const width=w+.073*j;
    m.box(soot,x,y*.476-.116,z,width,y+.217,.33,STONE,.071*cos(j*.51));
    m.box(j%2?brass:gold,x,y+.002,z,width,.036,.296,COURT,.071*cos(j*.51));
    for(const s of sides) {
      const edge=x+s*width*.5;
      m.box(mineral,edge,y,z,.156,.278,.33,ROUGH);
      m.box(teal,edge,y+.131,z,.173,.047,.274,IRON);
      if(!j || j===n-1) beacon(m,k.p,edge,y+.238,z,.139);
      m.box(copper,x+s*width*.336,y+.026,z,.046,.035,.254,IRON);
    }
    z+=.23;
    y-=step;
  }
}

function gate(k) {
  const {stone:m,p}=k;
  k.cut();
  m.group(0,.076,.32,0,()=>{
    for(const sign of sides) {
      const arch=[[1.147,.655,3.576],[.981,2.144,3.249],[1.083,2.939,2.939],[0,3.86,2.485]];
      for(let i=1;i<arch.length;i++) {
        const [x,y,z]=arch[i-1],[X,Y,Z]=arch[i];
        for(let j=0;j<4;j++) {
          const a=j/4,b=(j+.93)/4;
          const pt=t=>[sign*(x+(X-x)*t),y+(Y-y)*t,z+(Z-z)*t];
          m.beam(j%2?copper:p.foot,pt(a),pt(b),.193,.198,STONE);
        }
      }
      m.beam(char,[sign*.203,.838,3.862],[sign*.164,1.928,3.46],.057,.061,IRON);
      m.beam(iron,[sign*.164,1.928,3.46],[0,2.309,3.304],.049,.053,IRON);
      m.beam(iron,[sign*.281,1.534,3.584],[0,1.564,3.638],.043,.064,IRON);
      m.box(mineral,sign*.08,1.346,3.689,.082,.18,.074,IRON,0,-.36);
    }
    m.beam(soot,[0,.838,3.862],[0,2.306,3.316],.039,.051,IRON);
    m.box(p.metal,0,.862,3.835,.772,.057,.227,COURT);
  },.91);
  const bands=[[1.181,3.031,soot],[1.057,2.878,teal],[.927,2.656,gold],[.804,2.408,char],
    [.676,2.101,mineral],[.549,1.978,ochre],[.411,1.674,gold],[.302,1.465,sun]];
  const path=[[1,0],[.778,.531],[.873,.713],[0,1]];
  for(const [i,[r,h,c]] of bands.entries()) {
    const p=(j,s)=>[s*r*path[j][0],.852+h*path[j][1],3.55+.036*i-.37*h*path[j][1]];
    for(let j=1;j<path.length;j++) pane(k,p(j-1,-1),p(j-1,1),p(j,1),p(j,-1),c,c,true);
  }
  for(const s of sides) {
    const rim=[[1.329,.6,3.224],[.944,2.253,2.718],[1.097,2.912,2.448],[.02,3.864,2.249]];
    for(let j=1;j<rim.length;j++) {
      const [x,y,z]=rim[j],[u,v,q]=rim[j-1];
      k.box(iron,s*(x+u)/2,(y+v)/2,(z+q)*.5,.501,Math.hypot(x-u,y-v)+.172,.822,-.375,0,-s*Math.atan2(x-u,y-v));
    }
    line(k,ochre,[[s*1.327,.714,3.731],[s*1.093,2.391,3.197],[s*1.202,3.094,2.824],[0,4.026,2.501]],.078,.051,8);
    line(k,brass,[[s*1.112,.734,3.797],[s*.935,2.437,3.246],[s*.992,2.919,3.015],[0,3.833,2.866]],.046,.046,9);
    const bolt=[[.014,4.043,2.848],[.542,3.884,2.949],[1.213,3.412,3.135],[1.645,3.536,2.792],[1.761,3.86,2.583]]
      .map(([x,y,z])=>[s*x,y,z]);
    line(k,soot,bolt,.308,.045,12);
    line(k,teal,bolt.map(([x,y,z])=>[x,y+.106,z+.108]),.266,.012,12);
    line(k,gold,bolt.map(([x,y,z])=>[x,y+.174,z+.248]),.109,.017,12);
    k.box(brass,s*1.226,1.252,3.793,.174,1.039,.244,-.374,0,s*.142);
  }
  for(const [j,c] of [soot,brass,teal,gold].entries()) {
    const r=.516-.122*j;
    k.box(c,0,4.042+.022*j,3.03+.081*j,r,r,.163,-.774,0,PI/4);
  }
  stairs(k,.864,3.802,1.388,.153,6);
}

// Brass and black iron tie the split cliffs together. The gallery
// crosses the chasm while the lightwell remains clear below.
function gallery(k) {
  k.cut();
  const {stone:m}=k;
  const rails=[[-2.037,3.682,1.134],[-1.34,3.644,1.606],[-.44,3.797,1.577],
    [.48,4.116,1.487],[1.343,4.438,1.158],[2.424,4.395,.832],[2.873,4.431,-.098]];
  for(let j=1;j<rails.length;j++) {
    const p=rails[j-1],q=rails[j];
    const shift=([x,y,z],h,d)=>[x,y+h,z-d];
    m.face(copper,[p,q,shift(q,0,.735),shift(p,0,.735)],COURT);
    const [x,y,z]=p;
    m.beam(char,[x,y-.177,z],[x*.81,y-.953,z-.45],.168,.166,IRON);
    m.beam(iron,shift(q,-.27,.538),[x,y-.217,z],.103,.086,IRON);
    for(let i=1;i<4;i++) {
      const point=p.map((v,axis)=>v+(q[axis]-v)*i/4);
      m.beam(brass,point,shift(point,.383,0),.025,.025,IRON);
    }
    pane(k,p,q,shift(q,-.232,0),shift(p,-.232,0),teal,char);
  }
  for(const [i,[x,y,z]] of rails.entries()) {
    k.box(char,x,y-.021,z,.132,.894,.132);
    k.orb(brass,x,y+.451,z,.085,.085,.085,0,0,0,6);
    k.drum(i%2?teal:gold,x,y-.582,z,.136,.001,.385,4);
  }
  for(const [height,c,r] of [[.393,brass,.053],[0,soot,.09],[-.237,teal,.069]]) {
    line(k,c,rails.map(([x,y,z])=>[x,y+height,z]),r,r,14);
  }
}

// The masonry hangs from the cliff. The two outlying bastions carry the
// arrow towers and a band of vents follows the curve of the retaining wall.
function balcony(k,s) {
  k.cut();
  const {stone:m,p}=k;
  const x=2.27*s,y=s<0?2.069:2.879,z=s<0?.22:-.332;
  m.group(x,0,z,0,()=>{
    m.drum(p.foot,0,(y-.47)*.5,0,.886,1.017,y-.47,8);
    radial(m,8,.872,i=>{
      opening(m,p,0,y-1.33,0,.199,.614,i%2?"lit":"slit");
      m.beam(copper,[-.31,y-1.34,.073],[-.35,y-.248,.239],.094,.146,IRON);
    });
  });
  k.drum(soot,x,y-.45,z,1.21,.54,1.164,8,0,PI/8);
  k.drum(iron,x,y-.08,z,1.172,1.236,.437,8,0,PI/8);
  k.drum(brass,x,y+.07,z,1.26,1.28,.089,8,0,PI/8);
  k.drum(char,x,y+.18,z,1.22,1.233,.122,8,0,PI/8);
  for(let i=-1;i<=4;i++) {
    const a=i*PI/4,dx=s*sin(a),dz=cos(a);
    k.box(soot,x+dx*1.114,y+.356,z+dz*1.114,.541,.61,.241,0,a*s);
    k.box(teal,x+dx*1.114,y+.646,z+dz*1.114,.556,.128,.29,0,a*s);
  }
}

function bastion(k,s) {
  const {stone:m,p}=k;
  for(let j=0;j<10;j++) {
    if(j===2) continue;
    const a=s*(.504+j*.278),x=sin(a)*4.349,z=cos(a)*4.349;
    const h=1.284+.114*Math.max(0,j-3)+.135*(j%2);
    k.cut();
    m.group(x,0,z,a,()=>{
      m.slab(p.foot,0,-.436,0,1.531,.867,1.443,1.397,1.193);
      m.box(p.ashlar,0,h*.482,.501,1.263,h*.94,.279,STONE);
      for(const sign of sides) {
        m.beam(p.foot,[sign*.61,.036,.768],[sign*.541,h+.046,.652],.19,.149,STONE);
        m.box(p.edge,sign*.581,h*.338,.824,.222,.082,.219);
      }
    });
    k.group(x,0,z,a,()=>{
      k.box(soot,0,h*.5,0,1.362,h,.928);

      k.box(char,0,h*.55,.644,.396,h*.477,.118);
      k.box(tile,0,h*.553,.687,.172,h*.366,.117);
      k.box(brass,0,h*.482,.736,.108,h*.211,.055);
      k.box(soot,0,h-.089,0,1.374,.384,1.424);
      k.box(teal,0,h+.053,0,1.359,.173,1.416);
      k.box(char,0,h+.192,.19,1.21,.148,.999);
      k.box(soot,0,h+.361,.363,.773,.451,.603);
      k.box(brass,0,h+.579,.363,.804,.1,.619);
      if(j>3&&j<8) k.box(teal,0,h+.661,.35,.373,.137,.373,0,PI/4);
    });
  }
  k.cut();
  const x=s*3.65,z=2.25;
  m.group(x,0,z,0,()=>{
    seat(m,p,0,0,.422,1.497,8);
    radial(m,8,1.246,()=>{
      for(const sign of sides) m.beam(copper,[sign*.427,.43,.273],[sign*.403,1.97,.068],.095,.142,IRON);
      m.box(brass,0,1.832,.199,.716,.038,.161,IRON);
    });
  });
  k.drum(soot,x,1.091,z,1.159,1.529,2.182,8,0,PI/8);
  k.drum(iron,x,.217,z,1.524,1.611,.412,8,0,PI/8);
  k.drum(mineral,x,.459,z,1.49,1.526,.128,8,0,PI/8);
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    k.group(x,0,z,a,()=>{
      k.box(iron,0,1.24,1.213,.861,1.54,.346,-.168);
      k.box(soot,0,1.24,1.399,.382,.898,.121,-.168,0,PI/8);
      k.box(teal,0,1.24,1.452,.153,.603,.071,-.168,0,PI/8);
    });
  }
  k.drum(soot,x,2.072,z,1.518,1.344,.42,8,0,PI/8);
  k.drum(brass,x,2.256,z,1.541,1.51,.082,8,0,PI/8);
  k.drum(teal,x,2.347,z,1.513,1.504,.118,8,0,PI/8);
  k.drum(basalt,x,2.447,z,1.471,1.47,.106,8,0,PI/8);
}

// The watchtower rises through the split in the rock.
function lantern(k) {
  k.drum(soot,0,5.69,-.53,.787,1.329,7.49,8,0,PI/8);
  for(let i=0;i<8;i++) k.group(0,0,-.53,i*PI/4,()=>{
    k.box(iron,0,7.018,.819,.603,4.247,.156,-.045);
    k.box(teal,0,7.041,.91,.221,3.853,.078,-.045);
    k.box(tile,0,7.132,.972,.107,3.227,.05,-.045);
  });
  for(const y of [5.42,6.73,8.211]) {
    k.drum(char,0,y,-.53,1.099,.991,.323,8,0,PI/8);
    k.drum(copper,0,y+.166,-.53,1.132,1.101,.113,8,0,PI/8);
    k.drum(brass,0,y+.241,-.53,1.129,1.142,.054,8,0,PI/8);
  }
  k.drum(soot,0,9.149,-.53,1.374,.824,.47,8,0,PI/8);
  k.drum(teal,0,9.419,-.53,1.466,1.391,.204,8,0,PI/8);
  k.drum(gold,0,9.531,-.53,1.466,1.472,.098,8,0,PI/8);
  k.drum(soot,0,9.618,-.53,1.462,1.414,.146,8,0,PI/8);
  k.drum(mineral,0,9.71,-.53,1.124,1.178,.13,8,0,PI/8);
  for(const s of sides) {
    const fork=[[.396,8.489,-.44],[1.194,8.958,-.21],[1.695,9.688,-.123],[1.731,10.676,-.44],[1.343,11.295,-.563]].map(([x,y,z])=>[s*x,y,z]);
    line(k,soot,fork,.356,.015,11,6);
    line(k,teal,fork.map(([x,y,z])=>[x,y+.03,z+.135]),.317,.015,11,6);
    line(k,brass,fork.map(([x,y,z])=>[x,y+.178,z+.218]),.174,.012,11,6);
  }
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    k.box(soot,1.305*sin(a),9.826,1.305*cos(a)-.53,.553,.641,.322,0,a);
    k.box(copper,1.305*sin(a),10.17,1.305*cos(a)-.53,.565,.095,.33,0,a);
  }
}

// A circular polished bronze mirror mounted between two crescent vanes.
// The whole assembly inclines towards the sky, clear of the skyline.
function mirror(k) {
  k.group(0,0,0,0,()=>{
    for(const [i,c] of [soot,brass,teal,gold].entries()) {
      k.ring(c,0,0,.044*i,1.064-.124*i,.106,0,0,0,24);
    }
    k.orb(ochre,0,0,.126,.788,.788,.156,0,0,0,24);
    for(let i=0;i<12;i++) {
      const a=i*PI/6;
      const pt=(d,r,z)=>[r*sin(a+d),r*cos(a+d),z];
      const tip=pt(.053,1.24+.217*(i%2),0);
      pane(k,pt(-.153,.962,.04),pt(.153,.962,.04),tip,tip,ochre,gold,true);
      const peak=pt(.034,.707,.292);
      pane(k,pt(-.242,.277,.3),pt(.242,.277,.3),peak,peak,gold,sun,true);
    }
    k.orb(sun,0,0,.263,.447,.447,.143,0,0,0,16);
  },1,-.7);
}

export function kiln(parent) {
  const core=new KeepWork(3,0),outer=new KeepWork(3,1),crown=new KeepWork(3,2);
  const {stone:m,p}=core;
  footing(core,[[-1.062,3.478],[-2.275,3.245],[-3.075,2.598],[-3.562,1.668],[-4.171,.778],
    [-3.971,-.903],[-3.515,-1.871],[-2.631,-2.254],[-1.481,-3.256],[.924,-3.073],
    [1.639,-2.467],[2.833,-2.134],[3.606,-1.27],[3.852,-.393],[3.579,1.008],
    [3.068,2.267],[2.079,3.267],[1.147,3.713]],.643);
  m.drum(p.foot,0,.66,0,3.521,3.771,.456,12);
  for(const s of sides) {
    for(const [x,z,a,h] of [[1.889,3.114,.39,1.253],[2.776,2.423,.76,1.446],[3.378,1.554,1.047,1.477],
        [3.724,.621,1.376,1.764],[3.827,-.408,1.697,1.561]]) {
      m.cut();
      m.group(s*x,0,z,s*a,()=>{
        m.slab(p.foot,0,-.34,0,1.236,h+.228,.891,1.109,.676);
        m.box(p.ashlar,0,h*.531,.285,.945,h*.834,.297,STONE);
        m.box(p.edge,0,h-.069,0,1.127,.115,.709);
        m.box(char,0,h+.014,0,1.164,.098,.75);
        m.box(teal,0,h+.067,0,.91,.039,.608,IRON);
        opening(m,p,0,.468,.439,.26,h*.43,"lit");
        for(const dir of sides) {
          m.slab(iron,dir*.455,-.149,.444,.207,h+.236,.32,.149,.227);
          m.box(brass,dir*.455,h*.731,.53,.178,.059,.153,IRON);
          m.slab(p.edge,dir*.455,h+.082,.404,.234,.172,.224,.091,.166,ROUGH);
        }
        if(h>1.446) beacon(m,p,0,h+.135,0,.129);
      });
    }
  }
  core.drum(iron,0,1.22,.098,2.683,3.593,.94,10);
  core.drum(mineral,0,1.733,.098,2.535,2.684,.117,10);
  core.drum(soot,0,2.231,.13,1.889,2.554,.937,10);
  const rock=new Tuff(4782);
  crag(core,rock,west,-1);
  crag(core,rock,east,1);
  for(let j=0;j<4;j++) {
    const x=-2.86+j*.394,y=6.82+.057*j,z=.928+.071*j;
    core.box(soot,x,y,z,.336,.731,.533,-.26,-.08);
    core.box(teal,x,y,z+.255,.165,.486,.126,-.26,-.08);
    core.box(tile,x,y,z+.307,.116,.274,.056,-.26,-.08);
  }
  // Copper-lined rooms cut into the underside of the overhang. An
  // exterior gallery runs from the turquoise fault to the outermost bay.
  core.cut();
  for(const [x,y,z,a,count] of [[-2.29,6.499,1.283,-.104,4],[1.958,5.711,.981,.26,3]]) {
    m.group(x,y,z,a,()=>{
      m.box(char,0,.394,-.15,count*.418+.142,.972,.487,STONE);
      m.box(copper,0,-.081,.092,count*.442+.132,.142,.699,STONE);
      m.box(brass,0,-.036,.436,count*.448+.132,.065,.084,IRON);
      m.box(soot,0,.91,.007,count*.449+.154,.153,.388,ROUGH);
      m.box(brass,0,.94,.225,count*.449+.111,.053,.067,IRON);
      for(let i=0;i<count;i++) {
        const u=(i-(count-1)*.5)*.417;
        opening(m,{...p,lit:tile},u,.091,.105,.198,.594,"lit");
        m.beam(char,[u,-.106,.358],[u,-.479,-.216],.086,.145,IRON);
        m.box(iron,u+.196,.437,.144,.073,.94,.124,STONE);
        m.box(p.edge,u,.892,.149,.323,.145,.145);
      }
    });
  }
  line(core,char,[[-3.14,6.452,.817],[-2.29,6.539,1.334],[-1.24,6.623,1.491]],.113,.094,8);
  gallery(core);
  for(let j=0;j<11;j++) {
    const a=(j+1)*PI/6;
    core.group(3.019*sin(a),0,3.019*cos(a),a,()=>{
      core.box(soot,0,1.182,0,1.291,.719,.622,-.441);
      core.box(teal,0,1.566,-.103,1.352,.102,.685,-.441);
      core.box(brass,0,1.172,.416,.192,.324,.121,-.441,0,PI/4);
    });
  }
  for(const s of sides) balcony(core,s);
  core.group(0,.076,.32,0,()=>gate(core),.91);
  footing(outer,[[-1.307,4.096],[-2.91,4.057],[-3.584,3.211],[-4.976,2.75],
    [-4.932,1.377],[-4.509,-1.779],[-3.574,-3.213],[-1.027,-4.519],[1.442,-4.173],
    [3.915,-2.64],[4.803,-1.358],[4.578,1.886],[4.816,2.68],[3.709,3.268],
    [2.724,4.067],[1.201,4.051]],.323);
  for(const s of sides) bastion(outer,s);
  stairs(outer,.828,3.371,1.126,.093,9);
  crown.group(.616,0,-.027,0,()=>lantern(crown));
  const top=crown.finish(parent),body=core.finish(parent);
  rock.finish(body);
  const grow=growKeep(body,outer.finish(parent),top);
  const disk=new Ink();
  mirror(disk);
  const wheel=disk.finish(top);
  wheel.position.set(.616,10.923,-.528);

  return grow;
}
