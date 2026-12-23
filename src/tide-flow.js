// The breaker rolls over its own curved axis. Longitudinal ridges stretch
// around it while the lip throws off shorter, transverse ripples and foam.
import * as T from "three";

const {sin,cos,PI}=Math;
const tangent=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3();
const position=new T.Vector3(),direction=new T.Vector3();
const tint=new T.Color(),spindrift=new T.Color("#caffff");
const blue=new T.Color("#0591dc"),indigo=new T.Color("#0e167a");

function vertex(k,p,n,c) {
  position.copy(p).applyMatrix4(k.frame);
  direction.copy(n).transformDirection(k.frame);
  k.positions.push(position.x,position.y,position.z);
  k.normals.push(direction.x,direction.y,direction.z);
  k.colors.push(c.r,c.g,c.b);
  k.weights.push(0);
}

// Smooth the old fields of color into one water surface. Two frequencies
// of turbulence exchange darker water and foam along the rolled lip.
export function wave(k,path,bands,steps,white) {
  const start=k.positions.length/3;
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  const sections=white?16:28,n=Math.ceil(steps*(white?1.35:1.53));
  const phase=path[0][0]*4.664+path[0][1]*3.43;
  const tones=[];
  for(const [t,,c] of bands) {
    if(t===1) break;
    tones.push([t,new T.Color(c)]);
  }
  const frames=[];
  for(let i=0;i<=n;i++) {
    const u=i/n,v=curve.getTangent(u),{x,y,z}=curve.getPoint(u);
    const d=1/Math.hypot(v.x,v.y);
    frames.push({x,y,r:Math.max(.007,z),a:-v.y*d,b:v.x*d});
  }
  function point(i,theta,extra=0) {
    const {x,y,r,a,b}=frames[i],u=i/n;
    const curl=theta+.114*sin(7.51*u+phase+2*theta)+.057*sin(22.6*u-theta);
    const shell=-cos(curl),depth=sin(curl);
    const crest=T.MathUtils.smoothstep(shell,.38,.98);
    const drag=.029*sin(7.9*u+phase+theta*8)+.021*sin(13.4*u-6*theta);
    const chop=.022*sin(27.41*u+theta*4.34+phase)+.014*sin(51.2*u-theta*3.7);
    const l=r*(1+drag+chop*(.42+2.7*crest))+extra;
    const along=shell*l;
    return new T.Vector3(x+along*a,y+along*b,depth*l*(depth>=0?(white?.932:.804):.637));
  }
  const rows=frames.map((_,i)=>Array.from({length:sections},(_,j)=>point(i,2*PI*j/sections)));
  for(let i=0;i<=n;i++) for(let j=0;j<sections;j++) {
    const index=start+i*sections+j,next=start+i*sections+((j+1)%sections);
    const theta=2*PI*j/sections,u=i/n;
    tangent.subVectors(rows[Math.min(n,i+1)][j],rows[Math.max(0,i-1)][j]);
    across.subVectors(rows[i][(j+1)%sections],rows[i][(j+sections-1)%sections]);
    normal.crossVectors(tangent,across).normalize();
    const t=-cos(theta)+.093*sin(13.17*u+phase+theta*4)+.077*cos(7.21*u+theta*11);
    const curl=.5+.5*sin(6.23*u+4*theta+phase);
    const highlights=.5+.5*sin(26.31*u+theta*7+phase);
    let j0=0;
    while(j0<tones.length-2 && tones[j0+1][0]<t) j0++;
    const [lo,c]=tones[j0],[hi,d]=tones[j0+1];
    tint.copy(c).lerp(d,T.MathUtils.smoothstep(t,lo,hi));
    const undertow=white?.124:.57*(1-T.MathUtils.smoothstep(t,.11,.78));
    tint.lerp(blue,.058+.119*curl).lerp(indigo,undertow*(.92-.56*highlights));
    const strand=.5+.5*sin(theta*31+u*7+sin(13*u+phase));
    tint.multiplyScalar(1-.26*(1-strand)*(1-.5*highlights));
    tint.lerp(indigo,Math.max(0,-sin(theta))*.51);
    tint.lerp(spindrift,T.MathUtils.smoothstep(t,.28,.94)*highlights*.48);
    tint.multiplyScalar(.865+.174*curl+.067*highlights);
    vertex(k,rows[i][j],normal,tint);
    if(i<n) k.indices.push(index,index+sections,next+sections,index,next+sections,next);
  }
  // Broken ridges sweep in and out of the surface. Each is a real raised
  // curl with a taper and a lower edge that casts a shadow onto the wave.
  const runs=white?3:steps>30?19:steps>14?11:6;
  for(let j=0;j<runs;j++) {
    const t=phase+j*13.925;
    const side=(1.+sin(t*.652))*.5;
    const i0=Math.floor(n*(.08+.694*side));
    const i1=Math.min(n-1,i0+Math.ceil(n*(.127+.116*(.5+.5*sin(t*6.44)))));
    const crest=white || j%3===0;
    const angle=crest?2.04+.62*(.5+.5*sin(t*2.84)):.94+.83*(.5+.5*cos(t*4.04));
    const previous=[];
    for(let i=i0;i<=i1;i++) {
      const u=(i-i0)/(i1-i0),a=angle+.156*sin(4*u+t)+.067*sin(8*u+t);
      const envelope=sin(PI*u),r=frames[i].r;
      const w=(crest?.068:.039)*envelope+.001;
      const front=point(i,a,Math.min(r*.151,.082)*envelope);
      const left=point(i,a-w,-.013),right=point(i,a+w,-.013);
      const color=crest?"#e5ffff":j%3===1?"#43efff":"#173fc7";
      if(previous.length) {
        const [l,p,b]=previous;
        for(const quad of [[l,left,front,p],[p,front,right,b]]) {
          const index=k.positions.length/3;
          tangent.subVectors(quad[1],quad[0]);
          across.subVectors(quad[3],quad[0]);
          normal.crossVectors(tangent,across);
          if(normal.lengthSq()<1e-15) continue;
          normal.normalize();
          for(let q=0;q<4;q++) {
            const shade=tint.set(color).multiplyScalar(q===0||q===3?.86:1);
            vertex(k,quad[q],normal,shade);
          }
          k.indices.push(index,index+1,index+2,index,index+2,index+3);
        }
      }
      previous[0]=left;previous[1]=front;previous[2]=right;
    }
  }
}

// A narrower flow issues from the vortex and widens as it spills over
// the edge. Keep the water just below the bronze walls along each side.
export function waterfall(k,rows) {
  const curve=new T.CatmullRomCurve3(rows.map(p=>new T.Vector3(...p)));
  const bands=24,n=24,start=k.positions.length/3;
  const edge=new T.Color("#77fcff"),deep=new T.Color("#1238c9");
  const points=[],foam=[];
  for(let i=0;i<=n;i++) {
    const u=i/n,{x:y,y:z,z:r}=curve.getPoint(u);
    const dir=curve.getTangent(u),s=1/Math.hypot(dir.x,dir.y);
    for(let j=0;j<=bands;j++) {
      const v=2*j/bands-1;
      const curl=v*22.5+sin(u*3.1+v*8.364)*.817;
      const ripple=sin(curl)+.31*sin(curl*2+u*5.43)+.226*sin(u*24.7-v*4);
      const lift=.018+(.072+.024*ripple)*(1-v*v);
      const front=Math.min(.097,Math.max(-.05,lift*dir.y*s));
      const out=-lift*dir.x*s;
      points.push(new T.Vector3(v*r*.849,y+front,z+out));
      foam.push(.22+.25*ripple+.26*(1-v*v)+.134*cos(u*21+v*8));
    }
  }
  for(let i=0;i<=n;i++) for(let j=0;j<=bands;j++) {
    const index=i*(bands+1)+j;
    tangent.subVectors(points[i<n?index+bands+1:index],points[i?index-bands-1:index]);
    across.subVectors(points[j<bands?index+1:index],points[j?index-1:index]);
    normal.crossVectors(tangent,across).normalize();
    const shade=foam[index];
    tint.copy(deep).lerp(blue,T.MathUtils.smoothstep(shade,0,.45));
    tint.lerp(edge,T.MathUtils.smoothstep(shade,.28,.86));
    tint.lerp(spindrift,T.MathUtils.smoothstep(shade,.66,.99));
    vertex(k,points[index],normal,tint);
    if(i<n && j<bands) {
      const a=index+start,b=a+bands+1;
      k.indices.push(a,b,b+1,a,b+1,a+1);
    }
  }
}
