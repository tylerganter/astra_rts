import {Ink} from "./ink.js";
import {assemble,line,pane} from "./palace-art.js";

const {sin,cos,PI}=Math,sides=[-1,1];
const soot="#160f2c",char="#241437",basalt="#472450",iron="#5f2a55",copper="#8a3553";
const crimson="#b3234b",red="#df1944",fire="#ff421b",orange="#ff8d1e";
const brass="#ffad29",gold="#ffe45b",sun="#fff9ab";

// A long ember, with a second, smaller tongue curling out of the main one.
function flame(k,x,y,z,size,s=1) {
  k.group(x,y,z,0,()=>{
    const curl=(c,points,r)=>line(k,c,points.map(([x,y,z])=>[s*x,y,z]),r,.01,size>.8?9:7,size>.8?7:5);
    curl(red,[[0,0,0],[-.127,.65,0],[.331,1.395,-.09],[.14,2.026,-.16],[-.387,2.685,-.37]],.804);
    curl(orange,[[.012,0,.28],[-.205,.753,.227],[.199,1.333,.035],[.164,1.76,.012],[-.143,2.144,-.17]],.622);
    curl(gold,[[0,-.066,.501],[-.269,.496,.474],[.083,1.126,.262],[.14,1.643,.083]],.416);
    curl(sun,[[0,-.03,.751],[-.113,.428,.727],[.086,.827,.538]],.223);
    curl(fire,[[-.254,.256,.031],[-.822,.668,.056],[-.923,1.137,-.063],[-.766,1.856,-.111]],.351);
    curl(brass,[[.367,.153,.13],[.803,.621,.036],[.798,.954,-.123],[1.084,1.432,-.251]],.275);
  },size);
}

// Basalt blocks rise above a glassy foundation. The channels cut between
// them are still hot. Spikes on the lips keep the flame inside each flue.
function flue(k,x,z,h,r,lit=true) {
  k.group(x,0,z,PI/8,()=>{
    k.drum(soot,0,h*.5,0,r*.934,r*1.174,h,8);
    for(const [i,c] of [crimson,iron,basalt].entries()) {
      const level=h*(.244+i*.259);
      k.drum(c,0,level,0,r*1.012,r*1.131,h*.208,8);
      k.drum(i===2?orange:fire,0,level+h*.12,0,r*.996,r*1.058,h*.047,8);
    }
    k.drum(soot,0,h-.142*r,0,r*1.291,r*1.05,.444*r,8);
    k.drum(brass,0,h+.068*r,0,r*1.264,r*1.264,.11*r,8);
    k.drum(fire,0,h+.128*r,0,r,r,.051*r,8);
    k.drum(gold,0,h+.166*r,0,.713*r,.844*r,.037*r,8);
    for(let i=0;i<8;i++) {
      const a=i*PI/4;
      k.box(char,1.086*r*sin(a),h+.189*r,1.086*r*cos(a),.522*r,.501*r,.369*r,0,a);
      k.drum(i%2?copper:iron,r*sin(a),h+.516*r,r*cos(a),.004,r*.262,r*.741,4,.334,a);
    }
  });
  if(lit) flame(k,x,h+.171*r,z,r*.898,Math.sign(x));
}

// Forged eaves. Each side bends from an upturned tip to the low middle
// seam. Inlaid brass follows the actual profile around all four corners.
function eaves(k,x,y,z,r,h,glow) {
  const ribs=[-1,-.853,-.455,0,.455,.853,1];
  const colors=glow?[crimson,red,copper,crimson,red,fire]:[copper,basalt,char,iron,basalt,copper];
  for(let side=0;side<4;side++) k.group(x,y,z,side*PI/2,()=>{
    const eave=t=>[r*t*(1+.081*t**4),r*(.443*t**4+.043*t**2),r*(1+.081*t**4)];
    const mid=t=>[r*t*.58,h*.317+r*.148*t**4,r*.58];
    const top=t=>[r*t*.212,h,r*.212];
    for(let i=0;i<ribs.length-1;i++) {
      const a=ribs[i],b=ribs[i+1],p=eave(a),q=eave(b),u=mid(a),v=mid(b);
      const drop=([x,y,z])=>[x,y-r*.157,z-.017];
      pane(k,p,q,v,u,colors[i],glow?crimson:basalt);
      pane(k,u,v,top(b),top(a),glow?crimson:basalt,soot);
      pane(k,drop(p),drop(q),q,p,red,orange,true);
    }
    line(k,glow?gold:brass,ribs.map(eave),r*.049,r*.05,13);
    line(k,fire,ribs.map(t=>{const [x,y,z]=eave(t);return [x,y-.206*r,z]}),r*.044,.034,12);
    line(k,glow?orange:red,[eave(1),mid(1),top(1)],.088,.05,6);
    const tip=eave(1);
    line(k,brass,[tip,[r*1.153,r*.711,r*1.174],[r*1.219,r*.991,r*1.243]],.111*r,.01,5);
  });
  k.drum(soot,x,y-.117*r,z,1.327*r,.883*r,.177*r,4,0,PI/4);
}

// The hollow halls have amber slit windows towards the gate, at both
// stories on the central lantern. Different roof pitches break the skyline.
function hall(k,x,z,h,w,top=false) {
  k.group(x,0,z,0,()=>{
    const layer=(y,r,high)=>{
      k.box(char,0,y-high/2,0,r*1.435,high,r*1.414);
      k.box(crimson,0,y-high,0,r*1.548,.122,r*1.554);
      for(const side of sides) {
        k.box(iron,r*.707*side,y-high*.5,.687*r,.201*r,high,.197*r);
        k.box(orange,r*.711*side,y-high*.51,.797*r,.066*r,high,.054*r);
      }
      for(let i=-2;i<=2;i++) {
        const a=i*.256*r,p=y-.47*high;
        k.box(i%2?fire:orange,a,p,.734*r,.131*r,.668*high,.06*r);
        k.box(i%2?brass:sun,a,p+.017,.768*r,.069*r,.572*high,.054*r);
      }
    };
    k.drum(soot,0,h*.369,0,.964*w,1.463*w,h*.731,8,0,PI/8);
    for(let j=0;j<3;j++) {
      const r=w*(1.238-j*.128);
      k.drum([crimson,copper,iron][j],0,h*(.219+j*.174),0,r,r+.145,h*.144,8,0,PI/8);
      k.drum(fire,0,h*(.296+j*.174),0,r,r+.033,h*.028,8,0,PI/8);
    }
    const rise=h*.327;
    layer(h,w,rise);
    eaves(k,0,h+.115,0,w*1.117,w*1.131,!top);
    if(top) {
      layer(h+w*1.126,w*.751,w*.731);
      eaves(k,0,h+w*1.272,0,w*.867,w*1.035,true);
      k.drum(soot,0,h+w*2.282,0,w*.495,w*.247,.413*w,8);
      k.drum(brass,0,h+w*2.467,0,w*.507,w*.451,.116*w,8);
    } else {
      const y=h+w*1.248;
      k.drum(soot,0,y,0,w*.165,w*.428,.595*w,6);
      k.drum(brass,0,y+.262*w,0,w*.292,w*.204,.166*w,6);
      k.drum(fire,0,y+.937*w,0,.006,w*.239,1.366*w,5);
    }
  });
}

function stairs(k,y,z,w,step,n) {
  for(let j=0;j<n;j++) {
    const x=.26*sin(j*.582);
    const width=w+.073*j;
    k.box(soot,x,y-.11,z,width,.198,.306,0,.071*cos(j*.51));
    k.box(j%2?orange:gold,x,y+.002,z,width,.036,.296,0,.071*cos(j*.51));
    for(const s of sides) k.box(crimson,x+s*width*.5,y,z,.156,.278,.33);
    z+=.23;
    y-=step;
  }
}

function gate(k) {
  const bands=[[1.181,3.031,soot],[1.057,2.878,red],[.927,2.656,orange],[.804,2.408,char],
    [.676,2.101,crimson],[.549,1.978,fire],[.411,1.674,gold],[.302,1.465,sun]];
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
    line(k,fire,[[s*1.327,.714,3.731],[s*1.093,2.391,3.197],[s*1.202,3.094,2.824],[0,4.026,2.501]],.078,.051,8);
    line(k,brass,[[s*1.112,.734,3.797],[s*.935,2.437,3.246],[s*.992,2.919,3.015],[0,3.833,2.866]],.046,.046,9);
    const bolt=[[.014,4.043,2.848],[.542,3.884,2.949],[1.213,3.412,3.135],[1.645,3.536,2.792],[1.761,3.86,2.583]]
      .map(([x,y,z])=>[s*x,y,z]);
    line(k,soot,bolt,.308,.045,12);
    line(k,red,bolt.map(([x,y,z])=>[x,y+.106,z+.108]),.266,.012,12);
    line(k,gold,bolt.map(([x,y,z])=>[x,y+.174,z+.248]),.109,.017,12);
    k.box(brass,s*1.226,1.252,3.793,.174,1.039,.244,-.374,0,s*.142);
  }
  for(const [j,c] of [soot,brass,red,gold].entries()) {
    const r=.516-.122*j;
    k.box(c,0,4.042+.022*j,3.03+.081*j,r,r,.163,-.774,0,PI/4);
  }
  stairs(k,.864,3.802,1.388,.153,6);
}

function rampart(k,s) {
  for(let i=0;i<8;i++) {
    const a=s*(.439+i*.321),x=sin(a)*4.323,z=cos(a)*4.323;
    const h=1.713+.234*(i%4);
    k.group(x,0,z,a,()=>{
      k.box(soot,0,h*.505,0,1.548,h,1.148);
      k.box(iron,0,h*.625,.531,1.397,h*.712,.337);
      k.box(fire,0,h*.85,.644,1.424,.099,.243);
      k.box(red,0,h+.098,0,1.41,.186,1.143);
      k.box(char,0,h+.352,0,1.178,.371,1.14);
      if(i<5) {
        k.box(copper,0,h+.563,.063,.758,.094,1.083);
        k.box(brass,0,h+.619,.063,.511,.03,.794,0,PI/4);
      }
      k.box(orange,0,h*.522,.746,.185,.456,.142);
    });
  }
}

// The high forge has two ranks of swept bronze fins. Their lower
// ends cradle the old roof and leave its flame exposed from both sides.
function wing(k,s) {
  for(let i=0;i<3;i++) {
    const blade=[[2.617,4.733,-.51],[3.697,5.785,-1.11],[4.021,7.718,-1.767],
      [3.409,9.214,-2.538],[2.439,10.129,-3.079]].map(([x,y,z],j)=>
        [s*(x+i*(.247+j*.181)),y-i*.488*j*.69,z+.516*i]);
    line(k,soot,blade,.561,.001,14,6);
    const inlay=blade.map(([x,y,z],j)=>[x+s*.069,y+.065,z+.336-j*.079]);
    line(k,i===1?crimson:red,inlay,.37,.007,14,6);
    line(k,i===1?orange:brass,inlay.map(([x,y,z],j)=>[x,y+.162-j*.034,z+.224-j*.056]),.127,.009,14);
  }
  const bridge=[[0,5.615,.234],[1.13,5.019,1.146],[2.381,4.979,1.084],
    [3.594,5.872,.142],[4.27,7.176,-.677]].map(([x,y,z])=>[x*s,y,z]);
  line(k,soot,bridge,.246,.136,17);
  line(k,fire,bridge.map(([x,y,z])=>[x,y+.091,z+.147]),.14,.129,17);
  line(k,gold,bridge.map(([x,y,z])=>[x,y+.068,z+.287]),.052,.067,17);
  for(const [x,y,z] of bridge.slice(1,4)) {
    line(k,brass,[[x,y,z],[x,y-.61,z+.096]],.05,.031,2);
    k.drum(gold,x,y-.601,z+.092,.11,.232,.286,5);
    k.orb(fire,x,y-.752,z+.096,.087,.19,.086,0,0,0,6);
  }

  // A second sloping barbican wraps the old furnace door.
  const arch=[[1.521,.446,4.296],[1.314,2.654,3.812],[1.527,3.692,3.419],
    [.683,4.402,3.12],[0,4.783,2.968]].map(([x,y,z])=>[x*s,y,z]);
  line(k,soot,arch,.357,.234,9,6);
  line(k,brass,arch.map(([x,y,z])=>[x,y+.107,z+.151]),.277,.181,9,6);
  line(k,red,arch.map(([x,y,z])=>[x,y+.129,z+.359]),.122,.125,9,6);
  const point=arch[2];
  k.box(soot,...point,.694,.679,.783,-.615,0,PI/4);
  k.box(gold,point[0],point[1]+.19,point[2]+.273,.519,.511,.557,-.615,0,PI/4);
}

export function kiln(parent) {
  const core=new Ink(),outer=new Ink(),crown=new Ink();
  core.drum(soot,0,.246,0,3.843,4.094,.622,12,0,PI/12);
  core.drum(fire,0,.535,0,3.83,3.992,.112,12,0,PI/12);
  core.drum(char,0,.731,0,3.632,3.818,.374,12,0,PI/12);
  core.drum(iron,0,1.22,.098,2.683,3.593,.94,10);
  core.drum(crimson,0,1.733,.098,2.535,2.684,.117,10);
  core.drum(soot,0,2.231,.13,1.889,2.554,.937,10);
  hall(core,.177,-1.368,4.414,1.314,true);
  for(const s of sides) {
    hall(core,s*2.349,s>0?.189:-.133,s>0?3.837:3.168,.913);
    flue(core,s*1.728,2.442,s>0?2.166:2.606,.669);
    flue(core,s*2.547,-1.887,s>0?3.873:4.566,.654);
    const chain=[[-.05,4.724,.118],[.831,3.826,.973],[1.763,3.131,1.467],[2.926,3.431,.946]]
      .map(([x,y,z])=>[s*x,y+(s>0?.305:0),z]);
    line(core,crimson,chain,.111,.079,14);
    line(core,brass,chain.map(([x,y,z])=>[x,y+.042,z+.081]),.057,.051,14);
    for(const [x,y,z] of chain.slice(1,3)) {
      core.box(red,x,y-.239,z+.098,.236,.31,.157,-.544,0,PI/4);
      core.box(gold,x,y-.246,z+.209,.136,.147,.117,-.544,0,PI/4);
    }
    for(let i=0;i<5;i++) {
      const a=s*(.553+i*.27),x=3.393*sin(a),z=3.393*cos(a);
      core.box(soot,x,.948,z,.438,.757,.477,0,a);
      core.box(red,x,1.411,z,.374,.199,.394,0,a);
    }
  }
  gate(core);
  const plume=new Ink();
  flame(plume,0,0,0,1.009);
  outer.drum(soot,0,.15,0,5.036,5.184,.374,12);
  outer.drum(red,0,.307,0,4.899,4.992,.074,12);
  for(const s of sides) {
    rampart(outer,s);
    flue(outer,s*2.754,3.34,3.132,.797,false);
    flue(outer,s*4.189,.037,3.623,.89);
    flue(outer,s*3.441,-2.443,4.171,.749,false);
    const ledge=[[1.108,1.837,4.085],[1.514,2.418,3.98],[2.556,2.547,3.746],
      [3.609,2.975,2.582],[4.177,3.279,.579]].map(([x,y,z])=>[x*s,y,z]);
    line(outer,soot,ledge,.226,.159,12);
    line(outer,red,ledge.map(([x,y,z])=>[x,y+.019,z+.162]),.181,.108,12);
    line(outer,brass,ledge.map(([x,y,z])=>[x,y+.124,z+.228]),.052,.051,12);
  }
  stairs(outer,.997,3.854,1.719,.156,7);
  for(const s of sides) {
    hall(crown,s*3.447,-1.934,6.291,1.084);
    flame(crown,s*2.754,3.6,3.34,.637,s);
    wing(crown,s);
  }
  const {body,grow}=assemble(parent,core,outer,crown);
  const blaze=plume.finish(body);
  blaze.position.set(.177,7.711,-1.368);
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  return (t,level,portrait,work=0)=>{
    grow(t,level,portrait,work);
    const phase=quiet.matches?0:t;
    blaze.rotation.z=.106*sin(phase*2.49)+.059*sin(phase*3.3);
    blaze.scale.y=1+.09*sin(phase*PI);
  };
}
