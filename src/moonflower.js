import * as T from "three";
import {eye} from "./forest-eye.js";
import {TAU} from "./geometry.js";

const {sin,cos,pow,PI}=Math;

// The leaves and corolla are curved in two directions. Carry a dark fold,
// a midrib and backlit veins in the mesh itself so this works in the
// existing foliage batch, even when the flower is only 20 pixels across.
function blade(k,phase,tip,hue,green=false,small=false) {
  const n=small?6:8,w=small?4:6,vertices=[],colors=[],indices=[];
  const rose=hue==="#ff5893";
  const base=new T.Color(green?0x13395e:rose?0x73143b:0xab1c36);
  const body=new T.Color(hue);
  const hot=new T.Color(green?0xa5ff9b:rose?0xffae72:0xfffba5);
  const edge=new T.Color(green?0x0a8066:rose?0x9b0f62:0xf34b2f);
  const tint=new T.Color();
  for(let i=0;i<=n;i++) {
    const u=i/n,s=sin(u*PI),wid=green?.102:small?.059:.086;
    const width=wid*(.045+pow(Math.max(0,s),green?.73:.53)*(green?1.1:.59+.84*u));
    const y=tip*u;
    const center=.019*sin(phase+u*4.3)*u;
    for(let j=0;j<=w;j++) {
      const v=2*j/w-1,a=Math.abs(v);
      const root=green?.02:.023;
      const neck=(green?.043:.019)*sin(u*PI*1.6);
      const fold=(green?-.045:.037)*a*a*s+.013*(j===w/2?1:0)*s;
      const curl=.036*sin(phase+v*1.72)*u*u+.014*sin(phase+u*5.3)*v;
      const notch=(green?.002:.013)*a*a*u*u*u;
      vertices.push(center+v*width,y-notch,root+neck+curl+fold+(green?-.067:.064)*u*u);
      tint.copy(base).lerp(body,Math.min(1,u*1.4+.07)).lerp(hot,.32*u*u);
      tint.lerp(edge,(j===0||j===w?.83:.036)+.047*sin(16.3*u+4*v+phase));
      if(j===w/2) tint.lerp(hot,.21+.13*s);
      const grain=.068*sin(22*u-6.5*a+phase)+.057*cos(14*v+phase);
      tint.multiplyScalar((.66+grain+.29*s)*(v<0?1:.71)+(i===n?.15:0));
      colors.push(tint.r,tint.g,tint.b);
      const m=i*(w+1)+j;
      if(i && j) indices.push(m-w-2,m-w-1,m,m-w-2,m,m-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  const start=k.colors.length;
  k.add(g,0xffffff,0,0,0,1,1,1);
  for(let i=0;i<colors.length;i++) k.colors[start+i]=colors[i];
  g.dispose();
}

export function moonflower(k,sign,stem,petals) {
  const pen=k.pen;
  k.pen=.013;
  k.stem("#073c64",[[0,-.09,0],[-sign*.14,.32,0],[sign*.126,.713,0],[0,1,0]],.096,.071,9,11);
  for(const side of [-1,1]) {
    k.stem(side<0?stem:"#238d8e",[[0,-.09,.068],[-sign*.14+side*.045,.31,.068],[sign*.11+side*.036,.71,.062],[side*.03,1,.037]],.031,.015,5,9);
    k.group(side*.058,.33+.22*(side*sign>0),0,side*.26,()=>{
      blade(k,side*2.51,.42,side===1?"#30cf98":"#16d997",true);
    },1,-.58,-side*1.244);
  }
  k.group(0,1.023,.047,0,()=>{
    k.pen=0;
    k.orb("#452455",0,0,-.034,.249,.251,.164,0,0,0,16);
    // A short second row fills the gaps between the eight original petals.
    for(let i=0;i<8;i++) {
      const a=i*TAU/8,phase=7.61*i+sign;
      k.group(.137*sin(a+.39),.137*cos(a+.39),-.047,0,()=>{
        blade(k,phase,.245,i%2?"#ff5893":"#ffaf39",false,true);
      },1,-.48,-a-.39);
      k.group(.15*sin(a),.15*cos(a),-.013,0,()=>{
        blade(k,phase,.329+.034*sin(phase),petals[i]);
      },1,.015+.16*sin(phase),-a);
    }
    // A double ring of pollen cups seats the eye within the petals.
    k.ring("#711446",0,0,.047,.213,.032,0,0,0,32);
    for(let i=0;i<24;i++) {
      const a=i*TAU/24;
      const r=.225+.007*sin(i*3.29);
      k.orb(i%3?"#ffad33":"#fff070",r*sin(a),r*cos(a),.067,.016,.026,.021,.11,0,-a,6);
    }
    eye(k,0,0,.083,.201,stem);
  },1,-.713,.087*sign);
  k.pen=pen;
}


// Portrait changes the side of the map viewed by the camera. Turn the
// blooms once with it, keeping them in their original shared draw call.
export function turnFlowers(flowers) {
  let turned=false;
  return portrait=>{
    if(turned===portrait)return;
    turned=portrait;
    const d=portrait?1:-1;
    const updates=new Set();
    for(const {geometry,x,z,start,end} of flowers) {
      const {position,normal}=geometry.attributes;
      const p=position.array,n=normal.array;
      for(let i=start;i<end;i+=3) {
        const px=p[i]-x,nx=n[i];
        p[i]=x-(p[i+2]-z)*d;p[i+2]=z+px*d;
        n[i]=-d*n[i+2];n[i+2]=d*nx;
      }
      updates.add(geometry);
    }
    for(const g of updates) {
      g.attributes.position.needsUpdate=true;
      g.attributes.normal.needsUpdate=true;
      g.boundingSphere=null;
    }
  };
}
