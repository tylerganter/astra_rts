import {growKeep} from "./fortify.js";
import * as T from "three";
import {KeepWork,footing,seat,beacon} from "./keep-work.js";
import {opening,pair,ivy,radial} from "./stonecraft.js";
import {IRON,PLAIN,COURT,STONE,ROUGH,tone} from "./masonry.js";
import {TAU} from "./geometry.js";

const {sin,cos}=Math;
const ink="#161032",deep="#21134c",juniper="#0a686e",leaf="#77f780",lemon="#ecfa65";
const mint="#30e9bc",lime="#b1fc58",rose="#ff3393",pink="#ff85c1",gold="#fff27c";
const basalt=["#1b2258","#2c407c","#263469","#152155","#254276","#293366","#1e2859"];
const enamel=["#22cea8","#19508c","#4ce6b0","#223b74"];
const front=new T.Vector3(-.18,.74,.65);
const normal=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),tint=new T.Color();
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const polar=([x,y,z],a,r,d=r)=>[x+sin(a)*r,y,z+cos(a)*d];

// Small stone and ceramic tiles share the Ink batch. These two-sided facets
// are already in keep coordinates. Only the silhouette gets an ink stroke.
function tile(k,c,a,b,q,d,bright=false) {
  const start=k.positions.length/3;
  ab.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  ac.set(q[0]-a[0],q[1]-a[1],q[2]-a[2]);
  normal.crossVectors(ab,ac).normalize();
  if(normal.dot(front)<0) normal.negate();
  if(bright) normal.copy(front);
  tint.set(c);
  for(const p of [a,b,q,d]) {
    k.positions.push(p[0],p[1],p[2]);
    k.colors.push(tint.r,tint.g,tint.b);
    k.normals.push(normal.x,normal.y,normal.z);
    k.weights.push(0);
  }
  k.indices.push(start,start+1,start+2,start,start+2,start+3,
    start+2,start+1,start,start+3,start+2,start);
}
function rail(k,c,pts,r) {
  k.pen=r*.27;
  k.stem(c,pts,r,r,5,Math.max(5,pts.length-1));
}

// Each row gives a tower's center, height and elliptical radii at that floor.
// A slight rotation of the upper courses draws the fluting into the curl.
function tower(k,rows,n=13) {
  k.cut();
  const m=k.stone;
  function section(t) {
    const j=Math.min(rows.length-2,Math.floor(t));
    return mix(rows[j],rows[j+1],t-j);
  }
  function at(t,a,lift=0) {
    const p=section(t);
    return polar(p,a,p[3]+lift,p[4]+lift);
  }
  for(let j=0;j<rows.length-1;j++) {
    const angle=(i,f)=>(i+f*.184)*TAU/n;
    for(let i=0;i<n;i++) {
      const a=at(j,angle(i,j)),b=at(j,angle(i+1,j));
      const c=at(j+1,angle(i+1,j+1)),d=at(j+1,angle(i,j+1));
      const width=Math.hypot(a[0]-b[0],a[2]-b[2])/8;
      const base=(rows[j][1]%3)*.125,top=base+(rows[j+1][1]-rows[j][1])*.125;
      const u=(i%2)*width;
      m.face(tone(basalt[(i*5+j)%basalt.length],1.93),[a,b,c,d],STONE,[.76,.76,1,1],
        [u,base,u+width,base,u+width,top,u,top]);
      if(j && j%2===1) {
        m.beam("#59799b",a,b,.072,.069,ROUGH);
        m.beam("#305079",[a[0],a[1]-.071,a[2]],[b[0],b[1]-.071,b[2]],.053,.061,IRON);
      }
      if(j===rows.length-2) {
        const h=rows.at(-1);
        tile(k,deep,d,c,h,h);
      }
    }
  }
  return at;
}
function slit(k,at,floor,a,r=.116,h=.63,c=gold) {
  const p=at(floor,a,.041);
  const point=(w,dy,z)=>add(p,cos(a)*w+sin(a)*z,dy,cos(a)*z-sin(a)*w-dy*.157);
  tile(k,ink,point(-r,-h*.26,.013),point(-r*.09,h*.66,.013),
    point(r,-h*.19,.013),point(0,-h*.42,.013));
  tile(k,c,point(-r*.46,-h*.217,.032),point(0,h*.46,.032),
    point(r*.48,-h*.19,.032),point(0,-h*.136,.032),true);
}

// A single climbing ribbon of inlaid tiles wraps the sinuous tower wall.
function spiral(k,at,start,end,a0,turns,drop,rise=.066,pattern=true) {
  const n=Math.ceil(22*turns), top=[],foot=[];
  for(let i=0;i<=n;i++) {
    const t=i/n,f=start+(end-start)*t,a=a0+turns*TAU*t;
    const h=drop*(1-.27*t),r=rise+.064;
    const p=at(f,a,r),q=at(f-h,a-.066,r+h*.18);
    top.push(p);foot.push(q);
    if(!i) continue;
    const u=top[i-1],v=foot[i-1],left=mix(u,v,.5),right=mix(p,q,.5);
    tile(k,pattern?enamel[i%4]:lime,u,p,right,left);
    tile(k,pattern?enamel[(i+1)%4]:leaf,left,right,q,v);
  }
  for(let j=1;j<foot.length-1;j+=2) {
    const p=top[j],q=foot[j],m=k.stone;
    const low=add(q,0,-.12,0);
    m.beam(juniper,p,low,.049,.053,IRON);
    m.beam(mint,add(p,0,.064,0),add(p,0,-.06,0),.065,.065,IRON);
  }
  rail(k,lemon,top,.061);
  rail(k,lime,foot,pattern?.079:.029);
}

// A hand-shaped fiddlehead. The return contour has five overlapping lobes
// and an open spiral at the tip. Tilt the frond up to face the game camera.
function frond(k,x,y,z,s,flip=false) {
  k.cut();
  const d=flip?-1:1, profile=new T.Shape();
  profile.moveTo(-1.58*d,-1.263);
  function curve(a,b,c,e,f,g) {
    profile.bezierCurveTo(d*a,b,d*c,e,d*f,g);
  }
  curve(-1.831,-1.060,-1.048,.387,.201,.477);
  curve(1.079,.573,1.577,-.057,1.312,-.553);
  curve(1.127,-.936,.536,-.835,.638,-.473);
  curve(.717,-.192,1.034,-.298,.909,-.49);
  curve(.878,-.537,.836,-.511,.827,-.537);
  curve(.829,-.643,1.087,-.578,1.111,-.393);
  curve(1.166,-.101,.879,.006,.799,-.004);
  curve(.725,-.044,.632,-.006,.556,.057);
  curve(.449,-.288,.028,-.418,.013,-.103);
  curve(-.124,-.599,-.535,-.668,-.451,-.226);
  curve(-.601,-1.146,-1.172,-1.123,-.924,-.504);
  curve(-1.138,-.987,-1.363,-1.476,-1.58,-1.263);
  const shape=new T.ExtrudeGeometry(profile,{
    depth:.326,bevelEnabled:true,bevelThickness:.069,bevelSize:.034,bevelSegments:2,curveSegments:7
  });
  k.group(x,y,z,0,()=>{
    k.pen=.045;
    const from=k.colors.length;
    k.add(shape,leaf,0,0,-.114,1,1,1);
    const verts=shape.attributes.position;
    const hi=new T.Color("#bafa58"),mid=new T.Color("#43d97c"),low=new T.Color("#177461");
    for(let i=0;i<verts.count;i++) {
      const v=verts.getY(i),depth=verts.getZ(i);
      tint.copy(low).lerp(mid,T.MathUtils.smoothstep(depth,.029,.336));
      tint.lerp(hi,.74*T.MathUtils.smoothstep(v,-.23,.41));
      tint.toArray(k.colors,from+i*3);
    }
    const spine=[[-1.49*d,-1.106,.259],[-1.242*d,-.436,.317],[-.891*d,-.003,.352],
      [-.124*d,.334,.368],[.596*d,.324,.347],[1.162*d,-.042,.334],[1.23*d,-.527,.323],
      [.986*d,-.699,.309],[.733*d,-.526,.296],[.883*d,-.359,.291]];
    k.stem("#227954",spine,.074,.017,6,30);
    k.stem("#eafa68",spine.map(([x,y,z])=>[x,y+.033,z+.041]),.041,.009,6,30);
  },s,-.624);
  // Four fluted blades follow the scalloped underside. Each has an
  // elevated midrib and folds back under the next curl at its root.
  const blades=[
    [[-.82,-.012],[-1.21,-.401],[-1.484,-1.152],.101],
    [[-.593,.123],[-.918,-.323],[-1.137,-.817],.194],
    [[-.087,.29],[-.457,-.046],[-.689,-.448],.196],
    [[.28,.289],[-.068,.092],[-.233,-.289],.153],
    [[.648,.231],[.389,.085],[.213,-.126],.126]
  ];
  const m=k.stone;
  m.group(x,y,z,0,()=>{
    for(const [a,b,c,w] of blades) {
      const at=(t,u)=>{
        const [X,Y]=mix(mix(a,b,t),mix(b,c,t),t);
        const width=w*(.011+Math.pow(sin(Math.PI*t),.618));
        return [d*(X+u*width*.935),Y-u*width*.411,.288+width*(1-Math.abs(u)*.8)*.886+.034*(1-t)];
      };
      const styles=["#259765","#53d570","#bcfc57","#72eb6a","#25b770"];
      const spans=[-1,-.629,-.117,.096,.622,1];
      for(let i=0;i<9;i++) for(let j=0;j<5;j++) {
        const t=i/9,u=(i+1)/9;
        const lo=spans[j],hi=spans[j+1];
        m.face(styles[j],[at(t,lo),at(u,lo),at(u,hi),at(t,hi)],IRON,
          [.74+.43*t,.74+.43*u,.96+.39*u,.96+.39*t]);
      }
    }
  },s,-.624);
  shape.dispose();
}

// Each arch is built up from its footing in stepped reveals. Dark pieces
// turn back into the vault. The pink and green ribs sit proud of the stone.
function portal(k,x,y,z,w,h,main=false) {
  k.cut();
  const m=k.stone,pitch=main?.47:.263,d=main?1:.49;
  const point=(u,v,depth)=>[x+w*u,y+h*v,z+d*depth-h*v*pitch];
  const arch=(s,[u,v,depth],t)=>point(s*u*(1-t*t),v*t,depth);
  const shape=main?
    [[1.182,1.033,-.219],[1.147,1.057,.106],[1.095,1.038,.164],[1.046,1.012,.17],
      [1.004,.994,.249],[.915,.921,.241],[.861,.865,.117],[.811,.822,.148],
      [.776,.786,.218],[.699,.737,.297],[.632,.689,.293],[.549,.604,.182],
      [.471,.53,.202],[.422,.488,.283],[.381,.456,.239],[.381,.456,-.059]]:
    [[1.19,1.064,-.183],[1.154,1.064,.11],[1.031,1.022,.227],[.94,.96,.181],
      [.83,.923,.256],[.709,.832,.25],[.573,.714,.095],[.487,.616,.159],
      [.389,.519,.214],[.37,.537,.239],[.37,.537,.114]];
  const bands=main?
    ["#2e3656","#364371",juniper,leaf,lime,"#34a87b",deep,ink,"#80316a",rose,"#bc2266",ink,"#924e82",gold,"#281333"]:
    ["#362658","#284673",mint,"#783b75",rose,"#a42d68",ink,"#63527c",pink,"#301942"];
  const n=main?11:7;
  for(const s of pair) {
    for(let j=0;j<n;j++) {
      const a=j/n,b=(j+1)/n;
      const low=j===0?0:a+.037/n,high=j===n-1?1:b-.037/n;
      for(let i=0;i<bands.length;i++) {
        const left=shape[i],right=shape[i+1],c=bands[i];
        const cut=i===1 || i===4 || main&&i===9;
        const material=i<2?ROUGH:c===lime || c===pink || c===gold?PLAIN:IRON;
        const block=(lo,hi,depth=0)=>{
          const p=(side,t)=>add(arch(s,side,t),0,0,depth*d);
          return [p(left,lo),p(left,hi),p(right,hi),p(right,lo)];
        };
        if(cut) {
          m.face(ink,block(a,b,-.007),ROUGH);
          m.face(tone(c,.873+.276*m.random()),block(low,high,.018),material,[.85,1.17,1.06,.76]);
        } else m.face(c,block(a,b),material,[.79,1.001,1.17,.91]);
      }
    }
    for(const [i,c,r] of main?[[2,mint,.033],[6,leaf,.021],[9,pink,.034],[13,lemon,.024]]:[[2,juniper,.025],[5,pink,.033]]) {
      const edge=Array.from({length:n+1},(_,j)=>add(arch(s,shape[i],j/n),0,0,.027*d));
      k.stem(c,edge,d*r,d*r,5,n);
    }
    const side=shape.at(-1);
    for(let j=0;j<6;j++) {
      const p=arch(s,side,j/6),q=arch(s,side,(j+1)/6);
      const a=[x,p[1],p[2]],b=[x,q[1],q[2]];
      m.face(main?"#ffe38a":"#ffb5e6",[a,p,q,b],PLAIN,[.92,.55,.73,1.3]);
    }
    // Pierced bronze leaves slope away from a glowing central opening.
    for(let i=0;i<(main?3:1);i++) {
      const f=main?.134+.285*i:.664;
      const t=Math.sqrt(1-f);
      const a=point(s*side[0]*f,0,.007),b=point(s*side[0]*f,side[1]*t,.007);
      m.beam(ink,a,b,.058*d,.051*d,IRON);
      m.beam("#b27345",add(a,.013*s,0,.032*d),add(b,.013*s,0,.032*d),.019*d,.02*d,IRON);
    }
    for(let i=0;i<2;i++) {
      const t=.173+.328*i;
      const a=arch(s,[side[0],side[1],.047],t),b=point(0,side[1]*t,.047);
      m.beam(juniper,a,b,.069*d,.059*d,IRON);
    }
    if(!main)continue;
    for(const t of [.156,.375,.636,.815]) {
      const p=arch(s,shape[7],t);
      m.box("#541548",...add(p,0,.013,.122),.139,.14,.074,IRON,0,-.46,.785);
      m.box(gold,...add(p,0,.031,.168),.067,.067,.034,PLAIN,0,-.46,.785);
    }
    const base=point(s*.934,-.049,.246);
    m.slab("#23304c",base[0],base[1],base[2],.377,.32,.517,.302,.356);
    m.box("#5aba78",...add(base,0,.291,.009),.327,.079,.368,IRON);
    beacon(m,k.p,...add(base,0,.337,0),.118);
  }
  if(main) {
    const key=point(0,.806,.316);
    for(const [size,c,depth] of [[.343,ink,0],[.279,gold,.058],[.181,rose,.115]]) {
      m.box(c,...add(key,0,depth*.46,depth),size,size,.108,IRON,0,-.46,.785);
    }
    m.box(lime,x,y,z+.089,w*1.329,.097,.521,COURT);
    m.box(gold,x,y+.052,z+.228,w*.934,.046,.206,PLAIN);
  }
}

// The crown is a ring of individually capped blocks. Hooks beneath the
// lip carry it, leaving a recessed turquoise court with a petal mosaic.
function battlement(k,x,z,y,r,cap=lime) {
  k.cut();
  const {stone:m}=k;
  const n=Math.max(7,Math.round(14*r)),step=TAU/n;
  const point=(a,radius,height)=>[x+r*radius*sin(a),y+height,z+r*radius*cos(a)];
  m.drum("#2c2358",x,y-.148,z,r*1.016,r*.861,.284,n*2,STONE);
  m.drum("#137c77",x,y-.032,z,r*1.035,r*1.004,.068,n*2,IRON);
  m.drum(cap,x,y+.013,z,r*1.042,r*1.031,.036,n*2,PLAIN);
  m.drum("#17364e",x,y+.051,z,r*.961,r*.965,.058,n*2,COURT);
  m.drum("#127568",x,y+.093,z,r*.783,r*.782,.023,n*2,IRON);
  m.drum("#1c2856",x,y+.116,z,r*.679,r*.684,.027,n*2,COURT);
  for(let j=0;j<n;j++) {
    const a=j*step;
    const stone=point(a,1,-.14);
    m.group(stone[0],stone[1],stone[2],a,()=>{
      m.box("#354967",0,-.099,-.008,.102,.406,.142,STONE,0,.296);
      m.box(juniper,0,.024,.052,.119,.127,.137,IRON);
      m.box(j%2?mint:gold,0,.051,.137,.067,.053,.047,PLAIN);
    });
    const corner=(f,R,h)=>point(a+step*f,R,h);
    const lower=[corner(-.377,1.034,.013),corner(.377,1.034,.013),corner(.375,.776,.041),corner(-.375,.776,.041)];
    const rise=j%3===0?.243:.205;
    const ledge=[corner(-.328,1.051,rise-.071),corner(.328,1.051,rise-.071),
      corner(.332,.766,rise-.085),corner(-.332,.766,rise-.085)];
    const top=[corner(-.277,1.013,rise),corner(.277,1.013,rise),
      corner(.281,.824,rise-.012),corner(-.281,.824,rise-.012)];
    for(let i=0;i<4;i++) {
      const b=(i+1)%4;
      m.face(i===0?"#45b182":juniper,[lower[i],lower[b],ledge[b],ledge[i]],IRON,[.68,.69,1.2,1.1]);
      m.face(i===0?cap:leaf,[ledge[i],ledge[b],top[b],top[i]],PLAIN,[.75,.82,1,1]);
    }
    m.face(tone(cap,.879+.287*m.random()),top,PLAIN);
    if(r>1.1) continue;
    const mid=point(a,.096,.142),left=corner(-.318,.393,.141),right=corner(.318,.393,.141);
    const vein=point(a,.583,.159),bud=point(a,.311,.17);
    m.face("#276f79",[mid,left,vein,bud],IRON);
    m.face(j%2?"#24cab0":"#75eaa3",[mid,bud,vein,right],IRON);
    if(j%2===0) m.drum(lime,...point(a,.733,.12),.032,.038,.025,5,PLAIN);
  }
  if(r<=1.1) {
    m.drum(juniper,x,y+.144,z,r*.214,r*.238,.072,8,IRON);
    m.drum("#ffa54a",x,y+.196,z,r*.164,r*.21,.059,8,IRON);
    m.drum(gold,x,y+.229,z,r*.088,r*.159,.049,8,PLAIN);
  }
}

function turret(k,x,z,h,r,cap=lime) {
  const at=tower(k,[[x,.18,z,r*1.12,r*1.12],[x,h*.54,z,r*.856,r*.856],[x,h,z,r,r]],11);
  for(let j=-1;j<=1;j++) slit(k,at,1.228,j*.877,.102,.614,j===0?gold:mint);
  battlement(k,x,z,h,r,cap);
  const m=k.stone;
  seat(m,k.p,x,z,.516,r*1.152,9);
  if(r>.6) m.group(x,0,z,0,()=>{
    radial(m,7,r*.965,i=>{
      if(i===3 || i===4) return;
      opening(m,k.p,0,h*.369,0,.193,.55,i%2?"lit":"slit");
    });
  });
}

// Width follows the local tangent, so the steps wind continuously around
// corners. The outside edge reads as a single lime line at small scales.
function walk(k,points,width,n,colors,depth) {
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const left=[],right=[];
  for(let i=0;i<=n;i++) {
    const t=i/n,p=path.getPointAt(t),a=path.getTangentAt(t);
    const r=width*.5/Math.hypot(a.x,a.z);
    left.push([p.x-a.z*r,p.y,p.z+a.x*r]);
    right.push([p.x+a.z*r,p.y,p.z-a.x*r]);
    if(!i) continue;
    const l=left[i-1],q=right[i-1],u=left[i],v=right[i];
    const hi=add(l,0,u[1]-l[1],0),lo=add(q,0,u[1]-q[1],0);
    tile(k,colors[i%colors.length],hi,lo,v,u,true);
    tile(k,rose,l,q,lo,hi);
    for(const [a,b] of [[l,u],[q,v]]) {
      tile(k,indigo(i),a,b,add(b,0,-depth,0),add(a,0,-depth,0));
    }
  }
  const m=k.stone;
  for(const row of [left,right]) {
    let last=null;
    for(let i=0;i<row.length;i+=3) {
      const q=row[i],top=add(q,0,.292,0);
      m.rod(juniper,q,top,.037,.026,5);
      if(last) m.beam(lime,last,top,.031,.036,IRON);
      if(i%6===0 && q[1]>.77) {
        const foot=[q[0],.17,q[2]];
        m.rod("#304475",foot,q,.132,.079,7,STONE);
        m.drum(mint,q[0],q[1]-.32,q[2],.128,.124,.052,7,IRON);
      }
      last=top;
    }
  }
  rail(k,lime,left,.066);
  rail(k,lemon,right,.045);
  function indigo(i) {return i%2?"#196d82":"#274278"}
}

function stonework(k) {
  // Asymmetric terraces, enclosed by courses of vertically cut slate.
  k.pen=.075;
  const {stone:m,p}=k;
  footing(k,[[0,3.286],[-1.35,3.539],[-2.111,3.145],[-3.032,2.733],[-3.464,1.694],
    [-3.97,.844],[-4.139,-.408],[-3.859,-1.624],[-2.736,-2.104],[-1.533,-2.935],
    [0,-3.158],[1.617,-2.607],[2.72,-2.342],[3.357,-1.507],[3.94,-.477],
    [4.043,.883],[3.824,1.832],[3.123,2.478],[2.103,3.067],[1.181,3.544]],.438);
  for(const sign of pair) {
    for(const [r,z,h,a] of [[1.741,2.922,.942,.48],[2.533,2.665,1.111,.78],[3.27,1.861,1.263,1.073],
      [3.66,.853,1.381,1.37],[3.69,-.13,1.121,1.566]]) {
      m.cut();
      m.group(sign*r,0,z,sign*a,()=>{
        m.slab(p.ashlar,0,-.16,0,1.154,h+.16,.782,.844,.594);
        m.box(juniper,0,h,0,.96,.131,.637,IRON);
        m.box(mint,0,h+.088,0,.971,.061,.66,IRON);
        m.box(p.foot,0,h+.131,0,.749,.049,.487,COURT);
        for(const s of pair) {
          m.beam(p.foot,[s*.506,.071,.387],[s*.397,h+.057,.281],.147,.17,STONE);
          m.beam("#517670",[s*.49,.137,.5],[s*.386,h+.067,.392],.046,.073,IRON);
        }
        opening(m,p,0,.425,.39,.217,h*.403,"lit");
        if(r!==2.533) ivy(m,.333,h+.178,.428,.332,h*.65);
        if(r>2.8) beacon(m,p,0,h+.181,0,.126);
      });
    }
    // Exposed root vaults leave patches of ground between the buttresses.
    for(let j=0;j<5;j++) {
      const x=sign*(1.223+j*.61),z=3.083-.146*j*j;
      k.stem(juniper,[[x,1.163,z-.216],[x+.147*sign,.359,z+.3],[x+.346*sign,.048,z+.862]],.157,.027,6,6);
      k.stem(leaf,[[x,1.166,z-.116],[x+.194*sign,.389,z+.395],[x+.355*sign,.079,z+.852]],.042,.016,5,6);
    }
  }
  const base=tower(k,[[0,.36,.139,3.76,3.436],[.136,1.198,.013,3.27,2.846],
    [-.04,2.26,-.258,2.786,2.306],[.13,3.167,-.53,1.837,1.594]],22);
  for(let j=-9;j<=9;j++) {
    slit(k,base,1.18,j*.243,.101,.588,j%3?gold:mint);
  }
  // The high portal opens onto an empty round court. The lookout unfurls
  // through its middle only when the final tower is built.
  const hall=tower(k,[
    [.19,1.842,-.544,1.626,1.413],[.387,3.26,-.622,1.41,1.344],
    [.368,4.472,-.729,1.126,1.118],[.21,5.027,-.83,.987,.923]
  ]);
  for(let j=-1;j<2;j++) slit(k,hall,2.328,j*1.054+.23,.118,.725);
  spiral(k,hall,.688,2.948,-2.276,.863,.487,.071);
  portal(k,.497,3.602,.921,.431,1.507);
  battlement(k,.21,-.83,5.03,1.008);

  const left=tower(k,[
    [-2.06,.329,.23,1.416,1.394],[-2.227,1.7,.179,1.082,1.124],
    [-2.348,2.869,.039,.885,.83],[-2.143,3.818,-.083,.784,.694],
    [-2.534,4.905,-.26,.532,.491],[-2.361,5.893,-.36,.392,.386]
  ]);
  const right=tower(k,[
    [2.261,.3,.001,1.412,1.24],[2.44,1.764,-.133,1.101,1.128],
    [2.515,2.924,-.221,.87,.832],[2.492,3.83,-.32,.627,.611],
    [2.734,4.97,-.399,.476,.428],[2.474,5.449,-.456,.261,.279]
  ]);
  for(const s of [-1,1]) {
    const side=s===1?right:left;
    slit(k,side,3.365,s*.84,.089,.75);
    slit(k,side,3.981,-s*.23,.091,.63);
    slit(k,side,1.366,.373,.117,.938);
  }
  spiral(k,left,.979,3.188,2.693,.877,.948,.091);
  spiral(k,left,2.836,4.816,1.961,.527,.442,.042,false);
  spiral(k,right,1.275,4.872,-1.854,1.12,.439,.058,false);
  frond(k,-2.211,5.987,-.353,.776);
  frond(k,2.681,5.454,-.311,.623,true);
  battlement(k,2.516,-.221,3.162,.918);
  turret(k,-1.404,.773,3.253,.547);
  turret(k,1.487,.352,3.793,.522);
  turret(k,3.261,1.272,1.923,.556);
  turret(k,-3.322,-.776,2.336,.592);
  turret(k,-.626,-1.807,4.01,.773);
  portal(k,-1.387,1.873,1.887,.396,1.247);
  portal(k,1.533,2.439,1.333,.386,1.184);

  // Stepped promenade and checker-tiled switchbacks up to the high portal.
  walk(k,[[-3.328,.252,1.959],[-2.683,.795,2.669],[-1.898,1.166,2.755],
    [-1.366,1.644,2.358],[-1.387,1.938,1.868]],.536,19,[pink,gold],.641);
  walk(k,[[-.586,1.836,2.657],[-.999,2.615,2.209],[-.883,3.081,1.821],
    [-.424,3.196,1.772],[.564,3.392,1.493],[.517,3.669,1.003]],
    .58,21,["#56ddce","#38659c","#2a968f","#364689"],.689);
  walk(k,[[2.943,1.112,2.114],[2.407,1.862,2.296],[1.96,2.241,2.108],
    [1.53,2.514,1.454]],.598,14,[mint,"#266b86"],.578);

  // Gatehouse and the little steps leading out to the road.
  tower(k,[[.051,.199,2.371,1.211,1.294],[.113,1.54,2.016,1.038,1.024],
    [.046,2.687,1.625,.614,.681],[.034,3.076,1.558,.324,.393]]);
  for(const s of [-1,1]) {
    turret(k,s*1.058,2.837,s===1?1.984:1.631,.427);
    slit(k,base,1.197,s*.596,.122,.727);
  }
  portal(k,.041,.599,3.671,.939,2.527,true);
  for(let i=0;i<6;i++) {
    const z=3.709+.142*i,y=.546-.093*i,w=1.206+.058*i;
    k.pen=.019;
    m.box("#703464",.046,y-.065,z,w,.254,.181,STONE);
    k.box(rose,.046,y,z,w,.136,.165);
    m.box(i%2?lemon:"#ff9c70",.046,y+.066,z,w,.051,.154,COURT);
    for(const s of pair) {
      m.box(juniper,.046+s*w*.5,y,z,.131,.243,.186,IRON);
      if(i===0 || i===5) beacon(m,p,.046+s*w*.5,y+.183,z,.111);
    }
  }
}

// The first upgrade adds an enceinte: paired bastions, an outer gallery and
// machicolations. Keep its front low to preserve the luminous central gate.
function curtain(k,s) {
  const pts=[[1.271,3.226,.861],[1.67,3.36,1.301],[2.39,3.25,2.086],
    [3.29,2.71,2.035],[3.89,1.587,2.007],[4.036,.319,2.711],[3.79,-.48,3.18]];
  let prev;
  for(let i=0;i<pts.length;i++) {
    const [r,z,h]=pts[i], x=s*r;
    const a=[x,h,z], b=[x,.05,z];
    const q=[x*.845,h,z*.837];
    if(prev) {
      const [c,d,e]=prev;
      tile(k,basalt[i%7],c,a,b,d);
      tile(k,enamel[i%4],c,a,q,e);
      const p=mix(a,c,.48);
      k.box(juniper,...add(p,0,-.38,0),.17,.9,.17);
      k.box(gold,...add(p,.061*s,-.33,.052),.11,.585,.113);
      k.box(mint,...p,.3,.48,.327);
    }
    k.box(mint,...a,.34,.51,.336);
    prev=[a,b,q];
  }
  const edge=pts.map(([r,z,h])=>[s*r,h,z]);
  rail(k,leaf,edge,.092);
  rail(k,mint,edge.map(([x,y,z])=>[x,y-.27,z]),.072);
  // The first upgrade adds paired archer galleries on these decks.
  turret(k,s*3.65,2.25,2.405,1.159,mint);
  k.ring(juniper,s*3.65,1.825,2.25,1.087,.062,Math.PI/2);
  turret(k,s*2.028,3.31,2.123,.497,lemon);
  turret(k,s*4.012,-.308,3.8,.891,lime);
  // Shift the pennants behind the machines so the front deck stays clear.
  const pennant=[s*4.012,3.842,-.308];
  k.stem(lemon,[pennant,add(pennant,0,1.53,0)],.048,.048,5,2);
  k.orb(gold,...add(pennant,0,1.54,0),.127);
  const point=(u,v)=>add(pennant,u*s,.735+v,-v*.377);
  tile(k,mint,point(0,.741),point(1.22,.474),point(.734,.297),point(0,.011),true);
  tile(k,leaf,point(0,.38),point(.73,.304),point(.991,.009),point(0,0),true);
  // A gilded gate surrounds the little hall, leaving its steps visible.
  const arch=[[1.269,.21,3.539],[1.217,1.585,3.107],[.904,2.685,2.617],[0,3.487,2.372]]
    .map(([x,y,z])=>[x*s,y,z]);
  const rim=([x,y,z])=>[x*.731,y*.824,z+.136];
  for(let j=0;j<arch.length-1;j++) {
    const a=arch[j],b=arch[j+1];
    tile(k,deep,a,b,rim(b),rim(a));
  }
  rail(k,deep,arch,.225);
  rail(k,gold,arch.map(([x,y,z])=>[x,y+.071,z+.097]),.129);
  rail(k,mint,arch.map(([x,y,z])=>[x*.86,y*.905,z+.202]),.065);
}

function watchTree(k) {
  const trunk=tower(k,[
    [.18,4.085,-.73,.807,.802],[.294,5.249,-.717,.841,.78],
    [.103,6.474,-.816,.646,.571],[-.354,7.536,-.884,.606,.547],
    [-.397,8.483,-.772,.581,.539],[-.047,9.299,-.725,.766,.697],
    [.182,9.821,-.706,.926,.781]
  ],14);
  for(const s of [-1,0,1]) {
    slit(k,trunk,1.385,s*.993,.134,.843,mint);
    slit(k,trunk,4.321,s*.962,.113,.678,gold);
  }
  spiral(k,trunk,.805,5.947,-2.829,1.478,.741,.09);
  // A separate, unfurling shoot curls around the open slits of the belfry.
  const shoot=[[.71,4.365,-.092],[1.521,5.181,-.419],[1.331,6.243,-.865],
    [-.325,7.413,-1.489],[-1.586,8.375,-.857],[-1.32,9.626,-.469],[-.734,10.064,-.294]];
  k.stem(mint,shoot,.207,.046,7,24);
  k.stem(lime,shoot.map(([x,y,z])=>[x,y+.054,z+.124]),.131,.029,6,24);

  const x=.182,z=-.706;
  battlement(k,x,z,9.835,1.076,gold);
  k.drum(juniper,x,10.525,z,.626,.743,1.188,12);
  k.drum("#adffef",x,10.518,z,.688,.781,1.066,12);
  for(let j=0;j<8;j++) {
    const a=j*TAU/8;
    k.drum(deep,x+.827*sin(a),10.494,z+.827*cos(a),.091,.119,1.156,7);
  }
  k.drum(mint,x,11.053,z,1.047,.914,.177,16);
  k.drum(juniper,x,11.251,z,.489,1.041,.306,16);
  frond(k,x+.069,11.863,z+.143,1.104);
}

export function thornsong(parent) {
  const core=new KeepWork(0,0),outer=new KeepWork(0,1),crown=new KeepWork(0,2);
  stonework(core);
  for(const s of [-1,1]) curtain(outer,s);
  watchTree(crown);
  return growKeep(core.finish(parent),outer.finish(parent),crown.finish(parent));
}
