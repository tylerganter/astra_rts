// Pixel-for-pixel check that removing off-camera troops does not affect the
// image or tap targets, including when WebGL resolution changes mid-battle.
import {mkdir} from "node:fs/promises";
import assert from "node:assert/strict";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture(),folder="test-output/density";
await mkdir(folder,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
try {
  for(const [width,height,density] of [[390,844,3],[844,390,3],[1440,900,2]]) {
    const mobile=density===3;
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
      deviceScaleFactor:density,reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
    await page.goto("https://density.invalid/");
    await page.evaluate(()=>document.fonts.ready);
    const result=await page.evaluate(()=>{
      const {w,overlay}=game;
      const b=new game.b.constructor(0,1,true,{map:7});
      b.units.length=0;
      // Isolate camera culling from shroud culling. Force all 40 squads
      // into the unobscured render list, ten at each corner.
      b.vision=()=>[{x:0,z:0,r:120}];
      for(const side of b.seats) {
        const {x,z}=b.keeps[side];
        const types=b.roster(side);
        for(let i=0;i<10;i++) {
          const u=b.spawn(side,types[i%6],x+(side%2?-1:1)*(5+3.5*(i%3)),
            z+(side<2?-1:1)*(5+3.5*Math.floor(i/3)));
          u.angle=side%2?-1.27:.78;
        }
      }
      game.reset(b);
      w.focus(-14,13,1.48);
      const gl=w.renderer.getContext();
      const draw=()=>{
        game.draw(.1);
        const {drawingBufferWidth:x,drawingBufferHeight:y}=gl;
        const pixels=new Uint8Array(x*y*4);
        gl.readPixels(0,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const {triangles,calls}=w.renderer.info.render;
        return {pixels,triangles,calls};
      };
      const before=w.inFrame;
      w.inFrame=()=>true;
      const full=draw();
      w.inFrame=before;
      const trimmed=draw();
      let mismatch=0;
      for(let i=0;i<full.pixels.length;i++) if(full.pixels[i]!==trimmed.pixels[i]) mismatch++;
      const marker=overlay.markers.find(m=>m.u.type==="sword" && m.u.side===0 && m.by>0);
      const pick=()=>overlay.pick(marker.x,marker.by,true).hit?.id===marker.u.id;
      const initial=[gl.drawingBufferWidth,gl.drawingBufferHeight],first=pick();
      for(let i=0;i<83;i++) w.sample(.05);
      game.draw(.1);
      const second=pick(),economy=[gl.drawingBufferWidth,gl.drawingBufferHeight];
      const hud=[overlay.canvas.width,overlay.canvas.height];
      w.focus(14,-13,1.48);
      game.draw(.1);
      const remote=overlay.markers.find(m=>m.u.side===3 && m.u.type==="sword");
      const back=remote?.people?.length>0;
      w.focus(-14,13,1.48);
      for(let i=0;i<60*44;i++) w.sample(1/60);
      game.draw(.1);
      return {mismatch,full:full.triangles,trimmed:trimmed.triangles,calls:[full.calls,trimmed.calls],
        first,second,initial,hud,economy,back,recovered:gl.drawingBufferWidth};
    });
    console.log(width+"px",JSON.stringify(result));
    assert.equal(result.mismatch,0);
    assert.ok(result.trimmed<result.full && result.calls[1]<result.calls[0]);
    assert.deepEqual(result.initial,[width*density,height*density]);
    assert.deepEqual(result.hud,result.initial);
    assert.ok(result.first && result.second && result.back);
    assert.ok(result.economy[0]<result.initial[0]);
    assert.equal(result.recovered,result.initial[0]);
    if(mobile) await page.screenshot({path:folder+"/"+width+".png"});
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
