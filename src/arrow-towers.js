// The paired archer galleries rise from the first ring of defenses. Keep
// the existing arm indices so old match snapshots still select the same tower.
import * as T from "three";
import {ease} from "./fortify.js";
import {Masonry,STONE,PLAIN,ROUGH,IRON,COURT,tone} from "./masonry.js";
import {TAU} from "./geometry.js";

const deck=2.5,windowY=1.62,radius=.91,step=TAU/8;
const {sin,cos}=Math;
const houses=[
  {wall:"#243065",base:"#13203e",cap:"#298479",trim:"#41d9ad",lit:"#bcff55",lamp:"#aaff64",roof:"#107270"},
  {wall:"#764375",base:"#321a46",cap:"#c1256b",trim:"#ff598e",lit:"#ffeee0",lamp:"#ff619e",roof:"#9b215b"},
  {wall:"#164391",base:"#0a183e",cap:"#1762a4",trim:"#ffbf4b",lit:"#62fff7",lamp:"#6effff",roof:"#19348e"},
  {wall:"#aa4b2a",base:"#511937",cap:"#d27b37",trim:"#ffb63e",lit:"#51fff4",lamp:"#ffd259",roof:"#a6432b"}
];
const gold="#ffd989",ivory="#fff8c7";
const polar=(a,h,r)=>[r*sin(a),h,r*cos(a)];

// Join two polygonal rings, allowing each eave to curl, twist or flare.
// The ridges can catch light independently of the dark field between.
function skirt(k,n,profiles,colors,offset=0) {
  const rows=profiles.map(([h,r,yaw=0,up=0,flare=0])=>
    Array.from({length:n},(_,j)=>polar((j+offset)*TAU/n+yaw,h+up*(j%2),r+flare*(j%2))));
  for(let i=1;i<rows.length;i++) for(let j=0;j<n;j++) {
    const m=(j+1)%n,lower=rows[i-1],upper=rows[i];
    const c=colors[i-1],fill=j%2===0?c:tone(c,.79);
    k.face(fill,[lower[j],lower[m],upper[m],upper[j]],i===1?PLAIN:IRON,[.92,1.29,1.86,1.28]);
  }
  return rows;
}

// Flat inlaid strips sit on the masonry. Their hidden back faces need no
// geometry and they can still pick up light from an open chamber.
function strip(k,c,y,z,w,h,type=IRON) {
  k.face(c,[[-w*.5,y-h*.5,z],[w*.5,y-h*.5,z],[w*.5,y+h*.5,z],[-w*.5,y+h*.5,z]],type);
}

function base(k,p) {
  k.drum(p.base,0,.089,0,.878,.991,.369,8,STONE);
  k.drum(p.wall,0,.564,0,.709,.848,.711,8,STONE);
  k.drum(p.cap,0,.237,0,.913,.944,.125,8,IRON);
  k.drum(p.lit,0,.324,0,.884,.909,.046,8,PLAIN);
  k.drum(p.base,0,.86,0,1.002,.718,.279,8,STONE);
  k.drum(p.trim,0,1.004,0,1.012,1.003,.074,8,IRON);
  k.drum(p.wall,0,1.108,0,.918,.976,.154,8,ROUGH);
  for(let i=0;i<8;i++) {
    const a=(i+.5)*step;
    k.group(0,0,0,a,()=>{
      k.slab(p.base,0,.081,.774,.214,.812,.236,.187,.136,STONE);
      k.face(p.cap,[[-.055,.409,.941],[.055,.409,.941],[.055,1.074,1.079],[-.055,1.074,1.079]],IRON);
      strip(k,p.lit,.926,1.076,.098,.135,PLAIN);
    });
    const fin=(h,w,r)=>polar(i*step+w,h,r);
    k.face(p.base,[fin(.423,-.15,.773),fin(.423,.15,.773),fin(.761,0,.706)],ROUGH);
    k.face(p.trim,[fin(.442,-.08,.786),fin(.442,.08,.786),fin(.695,0,.737)],IRON);
  }
}

// A deep outward splay opens each vertical loophole to a wider field of
// fire. The inner passage catches a narrow strip of light beside the bolt.
function gallery(k,p) {
  k.cut();
  k.drum(p.base,0,1.622,0,.556,.549,1.038,8,STONE);
  k.drum(p.cap,0,1.203,0,.86,.912,.116,8,IRON);
  k.drum(p.base,0,2.037,0,.989,.832,.157,8,IRON);
  for(let i=0;i<8;i++) {
    k.group(0,0,0,i*step,()=>{
      for(const sign of [-1,1]) {
        const at=(x,y,z)=>[x*sign,y,z];
        const jamb=[at(.148,1.247,.82),at(.121,1.733,.819),at(0,1.945,.81)];
        const inner=[at(.062,1.281,.512),at(.055,1.703,.51),at(0,1.822,.51)];
        const back=[at(.338,1.247,.82),at(.338,1.733,.819),at(.336,1.945,.81)];
        for(let j=0;j<2;j++) {
          k.face(p.wall,[jamb[j],back[j],back[j+1],jamb[j+1]],STONE,[.68,1,1,.96]);
          k.face(p.base,[inner[j],jamb[j],jamb[j+1],inner[j+1]],ROUGH,[.48,.92,1,.62]);
          const strip=(point,d)=>[point[0]+sign*d,point[1],point[2]+.032];
          k.face(j?p.trim:p.cap,[strip(jamb[j],0),strip(jamb[j+1],0),strip(jamb[j+1],.055),strip(jamb[j],.055)],IRON);
        }
        k.face(p.lit,[at(.071,1.343,.565),at(.042,1.757,.565),at(.023,1.655,.564),at(.024,1.329,.565)],PLAIN);
      }
      k.face(p.trim,[[-.201,1.293,.913],[.201,1.293,.913],[.188,1.291,.587],[-.188,1.291,.587]],IRON);
      strip(k,p.trim,1.258,.913,.403,.076);
      strip(k,p.lit,1.259,.922,.207,.052,PLAIN);
      k.face(p.lit,[[0,1.856,.861],[.072,1.941,.863],[0,2.019,.867],[-.072,1.941,.863]],PLAIN);
      strip(k,p.lit,1.52,.714,.134,.456,PLAIN);
      strip(k,ivory,1.498,.732,.052,.261,PLAIN);
      strip(k,p.base,windowY,.788,.184,.041);
    });
    k.group(0,0,0,(i+.5)*step,()=>{
      k.slab(p.base,0,1.096,.874,.147,.904,.158,.117,.146,ROUGH);
      strip(k,p.cap,1.578,.972,.091,.881);
      strip(k,p.trim,1.904,.99,.153,.098,PLAIN);
    });
  }
  k.drum(p.lit,0,2.055,0,1.017,1.007,.049,8,PLAIN);
  k.drum(p.base,0,2.143,0,.986,1.046,.134,8,COURT);
}

function bud(k,p) {
  // Folded copper leaves with an open cleft at the end of each fold.
  const rings=skirt(k,16,[[2.118,.882],[2.187,1.024,0,.11,.037],
    [2.289,.938,.017,.087,.024],[2.432,.647,.186,.031,.089],
    [2.656,.442,.442,.012,.064],[2.963,.129,.791,.044,.034],[3.076,.021,1]],
    [p.cap,p.lit,p.roof,p.trim,p.cap,p.lit]);
  for(let i=1;i<16;i+=2) {
    for(let j=1;j<5;j++) {
      const a=rings[j][i],b=rings[j+1][i],edge=pt=>[pt[0]-.061,pt[1]+.034,pt[2]+.031];
      k.face(p.lit,[a,b,edge(b),edge(a)],PLAIN);
    }
    k.face(p.lit,[rings[1][i],rings[2][i-1],rings[3][i]],PLAIN,[.79,.64,1]);
  }
  k.drum(gold,0,3.039,0,.084,.139,.106,6,IRON);
  k.rod(p.lit,[0,3.086,0],[.114,3.489,.027],.08,.003,5,PLAIN);
  for(const sign of [-1,1]) {
    const tip=[.386*sign,3.413,-.031],root=[0,3.053,0];
    const mid=[.151*sign,3.283,.106];
    k.face(p.trim,[root,[.208*sign,3.085,.022],tip,mid],IRON);
    k.face(p.lit,[root,mid,tip,[.105*sign,3.313,-.019]],PLAIN);
  }
}

function rose(k,p) {
  skirt(k,16,[[2.114,.941],[2.204,1.018,.032,.093],
    [2.329,.884,.032,.149],[2.524,.431,.032,.124],[2.704,.216,0]],
    [p.trim,p.cap,p.roof,p.trim]);
  k.drum(p.base,0,2.631,0,.395,.298,.136,8,IRON);
  k.drum(p.trim,0,2.75,0,.32,.394,.098,8,IRON);
  for(let j=0;j<8;j++) {
    const a=j*step;
    const side=(r,h,d=0)=>polar(a+d,h,r);
    const foot=side(1.053,2.161),tip=side(.564,3.137),peak=side(.859,2.629);
    const inner=side(.792,2.624);
    k.face("#ff428d",[foot,side(.811,2.574,.13),tip,peak],PLAIN);
    k.face("#ffdab1",[peak,tip,side(.849,2.599,-.063),inner],PLAIN);
    for(const s of [-1,1]) {
      const edge=side(.568,2.507,.191*s);
      k.face(s===1?p.trim:"#f51676",[foot,edge,tip,peak],PLAIN);
    }
  }
  skirt(k,6,[[2.756,.165],[2.946,.281],[3.238,.224],[3.778,.004]],
    ["#bdefff",tone("#fff9fd",1.77),tone("#ffb1ed",1.96)]);
}

function shell(k,p) {
  // A swept roof and curled sea-glass ribs echo the breaking wave.
  const rings=skirt(k,16,[[2.128,.89],[2.194,.986,.04,.161,.143],
    [2.27,.946,.073,.154,.143],[2.456,.619,.34,.103,.094],
    [2.621,.397,.651,.07,.081],[2.858,.209,.911,.091],[2.977,.128,1.14]],
    [p.roof,p.trim,p.cap,p.roof,"#168abe",p.lit]);
  for(let i=1;i<16;i+=2) {
    for(let j=2;j<6;j++) {
      const a=rings[j][i],b=rings[j+1][i];
      k.face(p.lit,[a,b,[b[0]+.046,b[1]-.029,b[2]],[a[0]+.046,a[1]-.029,a[2]]],PLAIN);
    }
  }
  k.drum(p.trim,0,2.977,0,.243,.21,.066,7,IRON);
  k.drum(ivory,0,3.122,0,.119,.188,.217,8,PLAIN);
  k.drum(p.lit,0,3.391,0,.006,.129,.371,7,PLAIN);
}

function sun(k,p) {
  // Stepped sandstone, bronze merlons and a luminous blue mineral lens.
  k.drum(p.wall,0,2.279,0,.933,1.011,.188,8,STONE);
  k.drum(p.trim,0,2.384,0,.937,.959,.054,8,IRON);
  k.drum(p.roof,0,2.49,0,.617,.71,.23,8,ROUGH);
  k.drum(p.trim,0,2.628,0,.586,.646,.114,8,IRON);
  k.drum(p.lit,0,2.733,0,.349,.54,.169,8,PLAIN);
  k.drum(p.base,0,2.87,0,.202,.413,.136,8,IRON);
  k.drum(gold,0,2.998,0,.107,.276,.187,8,IRON);
  for(let i=0;i<8;i++) k.group(0,0,0,i*step,()=>{
    k.slab(p.base,0,2.365,.821,.341,.275,.214,.259,.179,ROUGH);
    strip(k,p.trim,2.608,.932,.318,.072,PLAIN);
    strip(k,p.lit,2.501,.943,.093,.144,PLAIN);
  });
  k.drum(p.trim,0,3.213,0,.024,.117,.327,5,IRON);
}

// The launch light shares one texture across keeps. Put it inside the
// selected slit so the tower itself can occlude a shot from the far side.
let halo;
function glow(color) {
  if(!halo) {
    const n=64,data=new Uint8Array(n*n*4);
    for(let i=0;i<n*n;i++) {
      const x=2*((i%n+.5)/n)-1,y=2*((Math.floor(i/n)+.5)/n)-1;
      const r=Math.hypot(x,y),d=Math.min(Math.abs(x),Math.abs(y));
      const a=Math.exp(-4.73*r)+.64*Math.exp(-42*d)*Math.max(0,1-r);
      data.set([255,255,255,Math.floor(255*Math.min(1,a))],i*4);
    }
    halo=new T.DataTexture(data,n,n);
    halo.minFilter=halo.magFilter=T.LinearFilter;
    halo.needsUpdate=true;
  }
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map:halo,color,blending:T.AdditiveBlending,depthWrite:false,transparent:true
  }));
  sprite.name="arrow-flash";
  sprite.scale.set(2.61,2.61,1);
  sprite.visible=false;
  return sprite;
}

function tower(parent,faction,sign) {
  const mount=new T.Group(),k=new Masonry(781+faction*57),p=houses[faction];
  mount.name="archer-gallery";
  parent.add(mount);
  base(k,p);gallery(k,p);k.cut();
  [bud,rose,shell,sun][faction](k,p);
  k.mesh(mount,"arrow-tower",true);
  const origin=new T.Object3D();
  origin.name="arrow-slit";
  mount.add(origin);
  const flash=glow(p.lamp);
  origin.add(flash);
  let fired=-Infinity,previous=-Infinity,orientation=null;
  const aim=new T.Vector3(),local=new T.Vector3(),out=new T.Vector3();
  function reset() {
    origin.position.set(0,windowY,radius);
    fired=previous=-Infinity;
    flash.visible=false;
    orientation=null;
  }
  reset();
  return {
    reset,
    muzzle:()=>origin.getWorldPosition(out),
    animate(pose,portrait,clock,missile,quiet) {
      const rise=ease((pose.engines-(sign>0?.14:0))/.86);
      mount.visible=rise>0;
      if(!mount.visible || clock<previous || (!missile && clock===0)) reset();
      previous=clock;
      if(!mount.visible) return;
      mount.position.set(sign*3.65,deck+pose.wallY-3.778*(1-rise),portrait&&faction===2?1.15:2.25);
      // Store aim once, even if live targets move or a snapshot replaces
      // the missile object. A portrait flip turns the keep in world space.
      if(missile && missile.start!==fired) {
        fired=missile.start;
        aim.set(missile.to.x,0,missile.to.z);
        orientation=null;
      }
      if(missile && orientation!==portrait) {
        orientation=portrait;
        mount.worldToLocal(local.copy(aim));
        const a=Math.round(Math.atan2(local.x,local.z)/step)*step;
        origin.position.set(radius*sin(a),windowY,radius*cos(a));
      }
      const age=clock-fired;
      flash.visible=!quiet && age>=0 && age<.223;
      if(flash.visible) flash.material.opacity=1.55*(1-ease(age/.223));
    }
  };
}

export function arrowTowers(parent,faction) {
  const left=tower(parent,faction,-1),right=tower(parent,faction,1);
  return {
    reset(){left.reset();right.reset()},
    muzzle:sign=>(sign<0?left:right).muzzle(),
    animate(pose,portrait,clock,missile,quiet) {
      left.animate(pose,portrait,clock,missile?.arm===-1?missile:null,quiet);
      right.animate(pose,portrait,clock,missile?.arm===1?missile:null,quiet);
    }
  };
}
