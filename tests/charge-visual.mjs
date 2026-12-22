// Single-step the normal game clock. Inspect the matrices actually submitted
// to WebGL as well as the per-member positions used for battlefield picking.
import assert from "node:assert/strict";
import {creature} from "../src/creatures.js";
import {floorAt} from "../src/land.js";
import {MAPS} from "../src/maps.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {startSolo} from "./start-solo.mjs";

// Identify the active batches from the real models, independent of scene order.
const sword=creature(0,"sword",0),horse=creature(1,"horse",1);
const vertices=geometry=>geometry.attributes.position.count;
const rig={head:vertices(sword.head),blade:vertices(sword.weapon),mount:vertices(horse.body)};

function stage({charge,rig,lethal=false}) {
  const b=new game.b.constructor(lethal?1:0,1,true,{map:3,layout:0,factions:[0,1]});
  const {w,overlay}=game,keep=b.keeps[1];
  b.units.length=0;
  if(lethal) b.upgrades[1].weapon=2;
  else if(charge) b.upgrades[0].armor=2;
  // The camera turns 90 degrees on phones. Approach the keep side-on in
  // both views and let the riders cross one flank so the fallen remain visible.
  const [x,z]=w.portrait?[keep.x-2.35,-3.94]:[keep.x-4.1,2.09];
  const squad=b.spawn(0,"sword",charge?-18:x,charge?0:z);
  const riders=charge?b.spawn(1,"horse",squad.x+8,-1.5):null;
  if(charge) {
    b.command([squad],null,null,true);
    b.command([riders],{x:squad.x-10,z:riders.z});
  } else {
    squad.angle=Math.atan2(keep.x-squad.x,keep.z-squad.z);
    b.command([squad],keep,keep);
  }
  game.reset(b);
  if(!lethal) game.select([squad]);
  if(w.portrait) w.focus(squad.x+(charge?.55:1),squad.z+(charge?-.45:.6),3.35);
  else w.focus(squad.x,squad.z-1.2,3.35);
  game.draw(0);
  const batches=w.actors.children.filter(m=>m.visible && m.isInstancedMesh);
  function batch(key) {
    const found=batches.filter(m=>m.instanceColor && m.geometry.attributes.position.count===rig[key]);
    if(found.length!==1) throw Error("Expected a single visible "+key+" batch");
    return found[0];
  }
  const head=batch("head"),blade=batch("blade"),mount=charge && batch("mount");
  const rings=w.actors.children.find(m=>m.isInstancedMesh && m.geometry.type==="RingGeometry");
  const at=(mesh,i,k)=>mesh.instanceMatrix.array[16*i+k];
  const people=u=>overlay.markers.find(m=>m.u===u).people;
  const point=p=>w.screen(p.renderX??p.x,p.renderZ,p.height);
  window.sample=ticks=>{
    // A tiny surplus avoids rounding down a complete 30 Hz simulation tick.
    while(ticks>0) {
      const n=Math.min(5,ticks);
      game.frame(game.last+n*1000/30+.00001);
      ticks-=n;
    }
    if(lethal) return {hp:squad.hp,heads:head.count,blades:blade.count,rings:rings.count,
      high:Math.max(0,...Array.from({length:head.count},(_,j)=>at(head,j,13))),
      targeted:overlay.markers.some(m=>m.u===squad) || b.units.includes(squad)};
    const line=people(squad);
    if(!line.length || [head,blade,rings].some(m=>!m.visible) || head.count!==blade.count ||
        head.count<line.length || rings.count!==line.length)
      throw Error("Missing live swordsman, blade or selection ring");
    const troops=line.map((p,j)=>{
      const [x,y]=point(p);
      if(document.elementFromPoint(x,y)!==overlay.canvas) throw Error("HUD covers sword at "+[x,y]);
      if(Math.abs(at(rings,j,1))+Math.abs(at(rings,j,9))>.001) throw Error("Tilted selection ring");
      return {strike:p.strike,fall:p.fall,head:at(head,j,13),blade:at(blade,j,5),
        ring:[at(rings,j,12),at(rings,j,14),at(rings,j,13)],
        picked:overlay.pick(x,y,w.portrait,true).hit===squad};
    });
    const cavalry=charge && people(riders);
    if(charge && (!mount.visible || mount.count!==3 || cavalry.length!==3)) throw Error("Missing a rider");
    const mounts=charge && cavalry.map((p,j)=>{
      if(document.elementFromPoint(...point(p))!==overlay.canvas) throw Error("HUD covers a rider");
      return at(mount,j,12)-squad.x;
    });
    return {troops,mounts,heads:head.count,down:squad.knockdown,hp:squad.hp,run:riders?.run,
      healthy:charge && riders.hp===riders.max,keepHit:keep.hp<keep.max};
  };
}

const html=await gameFixture(),errors=[];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  for(const [width,height,touch] of [[1440,840,false],[390,844,true]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.stack||e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://charge.invalid/");
    await startSolo(page);
    if(!touch) await page.mouse.move(40,200);
    await page.evaluate(()=>document.fonts.ready);
    const capture=name=>page.screenshot({path:"test-output/charge/"+width+"-"+name+".png"});
    async function sample(ticks) {
      const s=await page.evaluate(n=>window.sample(n),ticks);
      for(const {strike,fall,ring:[x,z,y]} of s.troops) {
        assert.ok(strike>=0 && strike<=1 && fall>=0 && fall<=1,"Invalid pose weights");
        const lift=y-Math.max(-.13,floorAt(x,z,MAPS[3]));
        assert.ok(lift>.04 && lift<.2,"Selection ring left the ground");
      }
      return s;
    }

    await page.evaluate(stage,{charge:true,rig});
    const before=await sample(24);
    assert.ok(before.run>3.3 && before.healthy && before.mounts.every(x=>x>2));
    assert.ok(before.troops.every(p=>!p.fall && !p.strike && p.head>1));
    await capture("approach");
    let hit=before;
    for(let i=0;i<20 && !hit.down;i++) hit=await sample(1);
    assert.ok(hit.down>0 && hit.hp>0 && hit.hp<before.hp,"Missing nonfatal trample");
    const dropping=(await sample(4)).troops.map(p=>p.fall);
    assert.ok(Math.max(...dropping)-Math.min(...dropping)>.2,"The rows should fall in sequence");
    const fallen=await sample(5);
    assert.ok(fallen.heads===6 && fallen.troops.length<fallen.heads,"Casualties should finish falling");
    assert.ok(fallen.troops.every((p,j)=>p.fall>.8 && p.head<before.troops[j].head-.45),
      "The surviving infantry must physically fall");
    await capture("fallen");
    const through=await sample(16);
    assert.ok(through.down>0 && through.mounts.every(x=>x<0),"All three mounts must cross before recovery");
    assert.ok(through.troops.some(p=>p.picked),"Downed infantry should remain selectable");
    await capture("through");
    const rising=await sample(4);
    assert.ok(rising.troops.some(p=>p.fall>0 && p.fall<.75),"Missing rise from the ground");
    await capture("rising");
    const recovered=await sample(15);
    assert.ok(!recovered.down && recovered.mounts.every(x=>x< -2));
    assert.equal(recovered.troops.length,fallen.troops.length);
    assert.equal(recovered.heads,recovered.troops.length);
    assert.ok(recovered.troops.every((p,j)=>p.fall===0 && p.head>fallen.troops[j].head+.45 && p.picked));
    await capture("recovered");

    await page.evaluate(stage,{charge:true,rig,lethal:true});
    const lethalStep=n=>page.evaluate(n=>window.sample(n),n);
    const standing=await lethalStep(26);
    assert.ok(standing.hp>0 && standing.heads===6 && standing.targeted);
    let impact=standing;
    for(let i=0;i<22 && impact.hp;i++) impact=await lethalStep(1);
    assert.ok(!impact.hp && !impact.targeted && !impact.rings && impact.heads===6);
    const down=await lethalStep(10);
    assert.ok(!down.targeted && down.heads===6 && down.blades===6 && down.high<standing.high-.45);
    await capture("lethal");
    const clear=await lethalStep(13);
    assert.ok(!clear.targeted && !clear.heads && !clear.blades && !clear.rings);

    await page.evaluate(stage,{charge:false,rig});
    const rest=await sample(0),frames=[];
    assert.equal(rest.troops.length,6);
    assert.ok(rest.troops.every(p=>!p.strike && !p.fall));
    await capture("ready");
    let split=false;
    for(let tick=1;tick<=22;tick++) {
      const {troops,keepHit}=await sample(1);
      assert.ok(keepHit && troops.length===6 && troops.every(p=>!p.fall));
      frames.push(troops);
      const sorted=[...troops].sort((a,b)=>a.strike-b.strike);
      const low=sorted[0],high=sorted.at(-1);
      // The blade's local Y axis tips forward during a slash. Detect a
      // shared pose accidentally applied to otherwise staggered records.
      if(!split && high.strike>.8 && high.strike-low.strike>.45 && low.blade-high.blade>.25) {
        split=true;
        await capture("swing");
      }
    }
    assert.ok(split,"Expected visibly different sword angles in a single frame");
    const peaks=rest.troops.map((idle,j)=>{
      const weights=frames.map(row=>row[j].strike),peak=Math.max(...weights),i=weights.indexOf(peak);
      assert.ok(peak>.8 && idle.blade-frames[i][j].blade>.35,"Incomplete sword swing "+j);
      assert.equal(weights.at(-1),0,"Missed return to guard");
      return i;
    });
    assert.ok(new Set(peaks).size>=3,"Swords must peak at different times");
    console.log(width+"×"+height+" • "+fallen.troops.length+" swords recovered. Strike peaks at ticks "+peaks.map(i=>i+1));
    await page.close();
    assert.deepEqual(errors,[]);
  }
} finally {await browser.close()}
