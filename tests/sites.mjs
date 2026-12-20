// Exercise the handoff between bridge controls without clearing the army
// or closing a site in between. Use the same dimensions as the blog embeds.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture(),out="test-output/site-controls";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
const sizes=[[290,454],[320,568],[360,675],[375,667],[390,844],[412,915],
  [600,800],[768,1024],[523,296],[568,320],[672,366],[672,448],[844,390],
  [915,412],[1024,768],[1366,768],[1439,832]];
try {
  for(const [lang,mobile] of [["it",true],["en",false]]) {
    const p=await browser.newPage({isMobile:mobile,hasTouch:mobile});
    p.on("pageerror",e=>errors.push(e.stack));
    await p.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://bridge.invalid/");
    await p.evaluate(()=>document.fonts.ready);
    const tap=xy=>mobile?p.touchscreen.tap(...xy):p.mouse.click(...xy);
    for(const [width,height] of sizes) {
      await p.setViewportSize({width,height});
      await p.waitForFunction(([w,h])=>game.w.width===w&&game.w.height===h,[width,height],{polling:20});
      const name=lang+"-"+width+"x"+height;
      const points=await p.evaluate(()=>{
        const b=new game.b.constructor(0,1,true);
        Object.assign(b.towers[0],{side:0,progress:1});
        Object.assign(b.towers[1],{side:0,progress:1});
        game.reset(b);
        game.all();
        game.hold();
        game.draw(0);
        return b.towers.slice(0,3).map((s,i)=>{
          const m=s.grove?game.overlay.postMarks[i]:game.overlay.siteMarks.find(m=>m.site===s);
          return [m.x,m.y].map(Math.round);
        });
      });
      const frames=async()=>{
        await p.evaluate(()=>{game.draw(0);game.now+=.3;game.draw(0)});
      };
      const shot=async suffix=>{
        await frames();
        await p.screenshot({path:out+"/"+name+suffix+".png"});
      };
      for(const i of [1,2,0,1]) {
        const el=await p.evaluate(xy=>document.elementFromPoint(...xy)?.id,points[i]);
        if(el!=="field") {
          errors.push([name,"covered site",i,points[i],el]);
          await shot("-blocked");
          break;
        }
        await tap(points[i]);
        await frames();
        const state=await p.evaluate(()=>{
          const panel=document.querySelector("#sitePanel"),r=panel.getBoundingClientRect();
          return {index:game.site.index,holding:game.selected.size===1&&[...game.selected][0].hold,
            spent:game.b.gold[0]<180,canBuild:!document.querySelector("#buildTower").hidden,
            fits:r.left>=0 && r.right<=innerWidth && panel.scrollWidth<=panel.clientWidth+1};
        });
        if(state.index!==i || !state.holding || state.spent || !state.fits || state.canBuild!==(i<2)) errors.push([name,i,state]);
        if(i===0) await shot("-open");
      }
      // Switch from a friendly bridge to home with one press. Both centers
      // must stay clear, including the far keep when the camera is rotated.
      const bases=await p.evaluate(()=>game.b.keeps.map(k=>{
        const pt=game.w.screen(k.x,0,.5).map(Math.round);
        return {pt,covered:document.elementFromPoint(...pt)?.id!=="field"};
      }));
      if(bases.some(k=>k.covered)) errors.push([name,"covered keep",bases]);
      if(!bases[0].covered) {
        await tap(bases[0].pt);
        assert.ok(await p.isVisible('[data-forge] .attention[data-row="castle"]'),name);
        await p.locator("#forgeBack")[mobile?"tap":"click"]();
        assert.ok(await p.evaluate(()=>game.selected.size===1&&[...game.selected][0].hold));
      } else await p.evaluate(()=>game.site.close());
      if(!mobile && width===1439) {
        await p.mouse.move(158,385);
        await shot("-hover");
        assert.equal(await p.evaluate(()=>game.overlay.hovered===game.b.keeps[0]),true);
        await p.mouse.move(...points[0]);
        await shot("-build");
        assert.equal(await p.evaluate(()=>game.overlay.hovered===game.b.towers[0]),true);
        // A squad can run out from under a stationary mouse.
        const point=await p.evaluate(()=>{
          const scout=game.b.spawn(0,"horse",9,5);
          game.draw(.1);
          const m=game.overlay.markers.find(m=>m.u===scout);
          return [m.x,m.by];
        });
        await p.mouse.move(...point);
        await frames();
        assert.equal(await p.evaluate(()=>game.overlay.hovered?.type),"horse");
        await p.evaluate(()=>{
          const u=game.overlay.hovered;
          Object.assign(u,{x:-12,z:0});
          game.draw(.1);
        });
        assert.equal(await p.evaluate(()=>game.overlay.hovered?.type),undefined);
      }
      if(width===844 || width===390) {
        // A pole can extend past the top (landscape) or side (portrait)
        // of the viewport while the deck and its garrison are still here.
        for(const zoom of [1.7,2.4,3.35]) for(const stage of ["claim","work","tower"]) {
          const mark=await p.evaluate(({zoom,stage})=>{
            const {w,b,overlay:o}=game,s=b.towers[0];
            game.site.close();
            Object.assign(s,{built:stage==="tower",remaining:stage==="work"?3:0});
            Object.assign([...game.selected][0],{x:s.x,z:s.z});
            w.zoom=zoom;w.cx=0;
            w.cz=s.z+(w.portrait?(w.width/2-30)/(w.scale*zoom):0);
            w.cameraUpdate();game.draw(0);
            const {x,y,r}=o.siteMarks.find(m=>m.site===s);
            return {x,y,fits:Math.min(x,y,w.width-x,w.height-y)>=r+2,
              free:document.elementFromPoint(x,y)===o.canvas && o.pick(x,y,true).site===s};
          },{zoom,stage});
          const tag=name+" "+zoom+"× "+stage;
          assert.ok(mark.fits && mark.free,tag+" "+JSON.stringify(mark));
          await tap([mark.x,mark.y].map(Math.round));
          assert.ok(await p.evaluate(()=>game.site.index===0 && [...game.selected][0]?.hold),tag);
        }
        await p.evaluate(()=>game.site.close());
      }
    }
    await p.close();
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);
console.log("Flag and grove switching preserved the army and gold across",sizes.length,"screen sizes in both languages.");
