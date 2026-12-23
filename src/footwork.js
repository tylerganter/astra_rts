import * as T from "three";
import {MAX_SQUADS,ROSTER,clamp} from "./battle.js";
import {floorAt} from "./land.js";
import {SEAT_COLORS} from "./team-colors.js";

// Paint the little ground effects once. A single transparent batch puts
// them behind boots, shields and bridge rails with the normal depth test.
function fieldAtlas() {
  const page=document.createElement("canvas");
  page.width=512;page.height=128;
  const c=page.getContext("2d");
  c.lineJoin="round";c.lineCap="round";
  function cell(i) {
    c.setTransform(1.16,0,0,1.16,128*i+6,6);
  }
  function shape(path,fill,stroke,width=3) {
    const p=new Path2D(path);
    if(fill) {c.fillStyle=fill;c.fill(p)}
    if(stroke) {c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
  }
  function dot(x,y,r,color) {
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  // A daisy and two broad leaves with their own dark silhouette.
  cell(0);
  shape("M52 95Q18 94 10 63Q34 59 46 80L47 38H54L54 77Q67 57 94 59Q88 88 52 95","#3cff93","#123350",5);
  shape("M27 71L50 90L73 68",null,"#ceff60",3.6);
  for(const [color,r] of [["#4e1556",17],["#fff8c3",12]]) {
    for(let i=0;i<6;i++) dot(50+19*Math.cos(i*Math.PI/3),34+19*Math.sin(i*Math.PI/3),r,color);
  }
  dot(50,34,17,"#e94b8a");dot(50,34,11,"#ffef38");
  // Tapered surf, aligned to travel. Leave a gap down the middle
  // for the mount's tail and its contact shadow.
  cell(1);
  shape("M6 96Q13 62 14 33Q20 3 50 2Q82 3 87 37L96 98Q73 86 63 52Q51 24 35 57Q24 91 6 96","#2264eaaf");
  shape("M6 82Q18 53 12 35Q12 14 36 12Q49 3 64 14Q88 10 88 35Q83 59 95 78Q70 65 67 42Q53 21 36 40Q30 68 6 82","#31effce8");
  shape("M10 65Q19 41 10 35Q8 22 18 22Q30 20 23 32Q20 24 16 32Q26 45 10 65M92 75Q78 50 84 39Q92 34 79 31Q91 48 72 54Q78 41 72 34Q70 21 83 23Q99 27 89 46Z","#edffff");
  shape("M19 76Q28 60 27 51M79 72L83 81M21 20Q52 5 81 21",null,"#9effff",3.5);
  for(const [x,y,r] of [[6,69,3],[14,87,2],[18,92,3],[88,87,4],[80,92,2]]) dot(x,y,r,"#fffde6");
  // A breaking crest on the trailing hoof, mirrored with the turn.
  cell(2);
  shape("M4 88Q27 74 31 45Q35 20 57 25Q86 24 87 60Q89 78 99 82Q52 101 4 88","#0086d2","#224987",3);
  shape("M7 85Q32 77 38 48Q44 26 61 29Q79 28 86 58Q71 45 68 63Q66 84 7 85","#30e3ff");
  shape("M14 86Q44 78 44 50Q45 43 36 45Q30 27 50 24Q54 10 69 21Q89 18 87 38Q101 47 89 58Q76 64 76 51Q87 53 83 45Q70 37 67 53Q63 80 14 86","#d8ffff");
  shape("M18 77Q28 68 29 58M56 62Q62 39 47 34",null,"#a9ffff",4);
  dot(18,45,5,"#64f1ff");dot(28,23,4,"#edffff");dot(8,59,3,"white");
  // A low, scalloped puff of ochre dust. Sparse bright sandstone chips
  // keep its trailing edge legible against the purple forest floor.
  cell(3);
  shape("M3 75Q0 58 21 60Q20 39 39 41Q50 20 72 44Q86 42 85 62Q101 66 95 78Q85 97 17 89Z","#e68243cd");
  shape("M12 72Q13 59 28 65Q23 42 43 49Q57 25 73 51Q91 52 81 72Q67 63 51 75Q27 61 12 72","#ffca74");
  shape("M10 41L4 28L18 29L19 36ZM78 24L81 14L92 19L89 26ZM46 24L35 17L42 10Z","#ffec99");
  const map=new T.CanvasTexture(page);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function batch(scene) {
  // At most one puff per fighter, or two wave strips per pair of hooves.
  const capacity=6*MAX_SQUADS*SEAT_COLORS.length;
  const geometry=new T.BufferGeometry(),indices=[];
  const attribute=(name,size)=>{
    const a=new T.BufferAttribute(new Float32Array(4*capacity*size),size);
    geometry.setAttribute(name,a);
    return a.setUsage(T.DynamicDrawUsage);
  };
  const position=attribute("position",3),uv=attribute("uv",2),color=attribute("color",4);
  color.array.fill(1);
  for(let i=0;i<4*capacity;i+=4) indices.push(i,i+1,i+2,i+2,i+3,i);
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({map:fieldAtlas(),vertexColors:true,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const mesh=new T.Mesh(geometry,material);
  mesh.name="Footwork";
  mesh.frustumCulled=mesh.visible=false;
  // Keep the silhouettes above their own contact shadows.
  mesh.renderOrder=1;
  scene.add(mesh);
  let n=0;
  function mark(i,x,y,z,wx,wz,hx,hy,hz,alpha) {
    if(alpha<=.01 || n>=capacity*4) return;
    const a=(i+.02)/4,b=(i+.98)/4;
    position.setXYZ(n,x-wx/2,y,z-wz/2);
    position.setXYZ(n+1,x+wx/2,y,z+wz/2);
    position.setXYZ(n+2,x+wx/2+hx,y+hy,z+wz/2+hz);
    position.setXYZ(n+3,x-wx/2+hx,y+hy,z-wz/2+hz);
    uv.setXY(n,a,0);uv.setXY(n+1,b,0);uv.setXY(n+2,b,1);uv.setXY(n+3,a,1);
    for(let j=0;j<4;j++) color.setW(n++,alpha);
  }
  function finish() {
    mesh.visible=n>0;
    if(n) {
      geometry.setDrawRange(0,n*1.5);
      for(const a of [position,color,uv]) {
        a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;
      }
    }
    n=0;
  }
  return {mark,finish};
}

// Use the already culled formation records as keys. Losing sight deletes
// the pose, so neither a puff nor a health change can cross a gap in vision.
export function footwork(world) {
  const states=new WeakMap();
  let layers;
  return (b,people,time)=>{
    if(!people) {layers?.finish();return}
    const still=world.reduceMotion.matches,portrait=world.portrait;
    const rx=portrait?0:1,rz=portrait?1:0;
    function sprite(i,x,y,z,width,height,alpha) {
      layers.mark(i,x,y,z,rx*width,rz*width,rz*world.sine*height,world.cosine*height,-rx*world.sine*height,alpha);
    }
    for(const [u,pose] of people) {
      const id=b.factions[u.side],spec=ROSTER[u.type];
      if(!u.hp || id===1 || spec.flying || (id===2 && u.type!=="horse")) continue;
      let state=states.get(pose);
      if(!state) states.set(pose,state={hp:u.hp,max:u.max,steps:[],heal:-Infinity});
      const {points,angle,drive}=pose;
      if(id===0) {
        // Observe actual HP gains, including rounded guest snapshots.
        // Armor research and levelling up raise max HP and don't count.
        if(u.max!==state.max || u.hp<state.hp) state.heal=-Infinity;
        else if(u.hp>state.hp) {
          if(time-state.heal>.55) {state.start=time;state.steps.length=0}
          state.heal=time;
        }
        state.hp=u.hp;state.max=u.max;
        if(time-state.heal>.55) continue;
        layers??=batch(world.actors);
        const opacity=clamp((state.heal+.55-time)*3,0,1);
        // Frame the outside feet, never the weapons in the middle.
        let left=Infinity,right=-Infinity,front=-Infinity;
        for(const p of points) {
          const x=rx*p.renderX+rz*p.renderZ;
          left=Math.min(left,x-p.radius);right=Math.max(right,x+p.radius);
          front=Math.max(front,rx*p.renderZ-rz*p.renderX+p.radius);
        }
        for(let j=0;j<(points.length>1?3:2);j++) {
          // The roots stay put as a recovering formation marches past.
          const age=time-state.start-(still?0:j*.14);
          if(age<0) continue;
          const plant=state.steps[j]??={};
          const cycle=Math.floor(age/.92);
          if(still || plant.cycle!==cycle) {
            const x=j===0?left-.05:j===1?right+.04:(right+left)/2-.18;
            const z=front+(j===2?.07:j===0?-.51:-.86);
            plant.x=rx*x-rz*z;plant.z=rz*x+rx*z;
            plant.y=floorAt(plant.x,plant.z,b.map)+.07;
            plant.cycle=cycle;
          }
          const p=age/.92-cycle;
          const scale=still?1:clamp(Math.min(p*4,(1-p)*3),0,1);
          const size=scale*(j===1?.96:j===2?.78:.9);
          sprite(0,plant.x,plant.y,plant.z,j===0?-size:size,size,opacity);
        }
        continue;
      }
      const dx=Math.sin(angle),dz=Math.cos(angle);
      if(id===2) {
        if(drive<.06 || u.knockdown) continue;
        layers??=batch(world.actors);
        for(const p of points) {
          const roll=still?0:Math.cos(p.phase);
          const reach=3.67+.21*roll;
          layers.mark(1,p.renderX-dx*(reach-.78),p.floor+.095,p.renderZ-dz*(reach-.78),
            dz*2.12,-dx*2.12,dx*reach,0,dz*reach,drive*.82);
          const turn=dx*rx+dz*rz;
          const span=1.8+.18*roll;
          sprite(2,p.renderX-dx*1.46-rz*.52,p.floor+.09,p.renderZ-dz*1.46+rx*.52,(turn<0?-1:1)*span,span*.78,drive*.94);
        }
      } else if(!still) {
        for(let j=0;j<points.length;j++) {
          const p=points[j],beat=Math.floor(p.phase/Math.PI);
          const step=state.steps[j]??={beat,start:-Infinity};
          if(step.beat!==beat && drive>.46 && !p.fall && (points.length<4 || (beat+j)%2===0)) {
            step.x=p.footX;step.y=p.floor+.09;step.z=p.footZ;
            step.start=time;step.dx=dx;step.dz=dz;
          }
          step.beat=beat;
          const f=(time-step.start)/.54;
          if(f>=1) continue;
          layers??=batch(world.actors);
          const size=(.74+f*1.16)*(u.type==="smith"?1.63:u.type==="horse"?1.14:.91);
          sprite(3,step.x-step.dx*(.36+f*1.13),step.y+f*.26,step.z-step.dz*(.36+f*1.13),size,size*.81,(1-f*f)*.8);
        }
      }
    }
    layers?.finish();
  };
}
