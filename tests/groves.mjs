// Run after building. Tap the visible fruit, even with a unit already
// selected. Check both directions, both cameras and private scouting.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {BASE_INCOME,SITE_INCOME,POWER_TIERS,MAGIC} from "../src/battle.js";
import {siteAnchor,FRUIT_HEIGHT} from "../src/sites.js";
import {gameFixture} from "./game-fixture.mjs";
import {launchChrome} from "./peer-browser.mjs";

const html=await gameFixture(),out="test-output/groves";
await mkdir(out,{recursive:true});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),errors=[];
try {
  for(const [width,height,lang] of [[390,844,"it"],[844,390,"en"],[1439,832,"en"],[290,454,"it"],[523,296,"it"]]) {
    const touch=width<1000;
    const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:"reduce"});
    p.on("pageerror",e=>errors.push(e.stack));
    await p.addInitScript(lang=>{
      window.requestAnimationFrame=()=>0;
      localStorage.setItem("bloom-language",lang);
    },lang);
    await p.route("**/*",r=>r.fulfill({contentType:"text/html",body:html}));
    await p.goto("https://groves.invalid/");
    await startSolo(p);
    await p.evaluate(()=>document.fonts.ready);
    const act=touch?"tap":"click";
    await p.locator("#treasure")[act]();
    assert.match(await p.textContent("#toast"),lang==="it"?/Muovi la squadra per guadagnare oro.*6 oro.*1,5 oro/:/Move your squad to earn gold.*6 gold.*1\.5 gold/);
    assert.equal(await p.evaluate(()=>game.b.started),false,"Reading gold should not start a match");
    assert.equal(await p.textContent("#income"),"+"+BASE_INCOME+"/s");
    const session=touch?await p.context().newCDPSession(p):null;
    const press=async ([x,y])=>{
      assert.equal(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,{x,y}),"field",width+" "+[x,y]);
      if(touch) return session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
      await p.mouse.move(x,y);
      await p.mouse.down();
    };
    const release=()=>touch?session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]}):p.mouse.up();
    const tap=async xy=>{await press(xy);await release()};
    for(const side of [0,1]) {
      const tag=width+"-"+side;
      const {portrait,sites}=await p.evaluate(({side,level})=>{
        const b=new game.b.constructor(side,1,true);
        // Put both public groves under control so one tap inspects ours
        // and the next orders a raid against the rival grove.
        for(const i of [0,1]) Object.assign(b.towers[2+i],{side:i,progress:i?-1:1});
        b.earn(side,level);b.learn(side,"scout");
        game.reset(b);game.all();game.hold();game.draw(0);
        return {portrait:game.w.portrait,sites:b.towers};
      },{side,level:POWER_TIERS[0]});
      const own=2+side,other=3-side;
      const anchors=sites.map(s=>[...siteAnchor(s,portrait),s.grove?FRUIT_HEIGHT:2.5]);
      const points=await p.evaluate(anchors=>anchors.map(xyz=>game.w.screen(...xyz).map(Math.round)),anchors);
      const model=await p.evaluate(({points,touch})=>points.map(pt=>game.w.pickPost(...pt,touch)),{points,touch});
      assert.deepEqual(model,[0,1,2,3,-1,-1],tag+" two unexplored groves must be untappable");
      await tap(points[own]);
      assert.equal(await p.evaluate(()=>game.site.index),own,tag);
      assert.equal(await p.isVisible("#buildTower"),false,tag);
      assert.equal(await p.textContent("#siteName"),(lang==="it"?"Bosco d’oro · +":"Gold grove · +")+(lang==="it"?"1,5":SITE_INCOME)+(lang==="it"?" oro/s":" gold/s"));
      assert.ok(await p.evaluate(()=>[...game.selected][0].hold),tag+" kept orders");
      await tap(points[other]);
      const dest=sites[other],goal={x:dest.x,z:dest.z};
      assert.ok(await p.evaluate(i=>{
        const {target,x,z}=[...game.selected][0].order;
        return target===game.b.towers[i] && x===target.x && z===target.z;
      },other),tag+" targets the guard before capture");
      await p.evaluate(()=>game.setAim("scout"));
      await press(points[other]);
      assert.deepEqual(await p.evaluate(()=>game.cursor),goal,tag+" preview");
      await release();
      assert.deepEqual(await p.evaluate(()=>game.b.zones.map(({x,z})=>({x,z}))),[goal],tag+" cast");
      const results=await p.evaluate(({side,points,touch,own,other,duration})=>{
        const {b,w,overlay:o}=game,guard=b.units[side],raider=b.units[1-side];
        const tree=b.towers[own],keep=b.keeps[side],flag=b.towers[1];
        const aim=pt=>o.aimPoint("scout",...pt,touch);
        const offset=w.portrait?[0,-.73]:[0,.73];
        const grass=w.screen(tree.x+offset[0],tree.z+offset[1]);
        const snaps={ground:aim(grass),raw:w.at(...grass),keep:aim(w.screen(keep.x,0,2)),
          home:{x:keep.x,z:0},flag:aim(points[1]),bridge:{x:flag.x,z:flag.z}};
        const sample=()=>{
          game.draw(0);
          const [x,y]=w.screen(raider.x,raider.z,.3),mask=o.fog;
          const alpha=mask.getContext("2d").getImageData(x*mask.width/w.width,y*mask.height/w.height,1,1).data[3];
          // Read empty ground inside the lantern radius, clear of the
          // opponent's marker, so we test the minimap wash independently.
          const center=b.towers[other];
          const mini=o.map.offsetWidth?[...o.map.getContext("2d").getImageData(
            204+center.x*408/56,135+center.z*.45*270/38,1,1).data]:null;
          return {visible:o.markers.some(m=>m.u===raider),alpha,mini};
        };
        const active=sample();
        b.zones[0].side=1-side;
        const opponent=sample();
        b.zones[0].side=side;
        b.time+=duration;b.advancePowers(duration);
        const expired=sample();
        Object.assign(guard,{x:tree.x-.65,z:tree.z});
        Object.assign(raider,{x:tree.x+.65,z:tree.z});
        b.capture(.1);
        game.site.open(tree);game.updateUI();game.draw(0);
        const mark=o.siteMarks.find(m=>m.site===tree);
        const accessible=mark && o.pick(mark.x,mark.y,touch).site===tree &&
          o.markers.filter(m=>m.u.type!=="keep").every(m=>o.pick(m.x,m.by,touch).hit===m.u);
        return {snaps,active,opponent,expired,accessible};
      },{side,points,touch,own,other,duration:MAGIC.scout.duration});
      const {snaps,active,opponent,expired,accessible}=results;
      assert.deepEqual(snaps.ground,snaps.raw,tag+" no attraction on grass");
      assert.deepEqual(snaps.keep,snaps.home,tag+" keep");
      assert.deepEqual(snaps.flag,snaps.bridge,tag+" bridge");
      assert.ok(active.visible && !expired.visible && active.alpha<expired.alpha,tag+" scout fog "+JSON.stringify(results));
      assert.deepEqual(opponent,expired,tag+" opponent scouting must stay private");
      if(active.mini) assert.notDeepEqual(active.mini,expired.mini,tag+" scout minimap");
      assert.ok(accessible,tag+" crowded grove");
      assert.match(await p.textContent("#siteName"),/Income paused|Entrate sospese/);
      if(!side) await p.screenshot({path:out+"/"+tag+".png"});
      assert.ok(await p.locator("#income").evaluate(el=>el.classList.contains("raided")));
      assert.equal(await p.textContent("#income"),"+"+BASE_INCOME+"/s");
      await p.locator("#treasure")[act]();
      assert.match(await p.textContent("#toast"),lang==="it"?/recuperare 1,5 oro/:/recover 1\.5 gold/);
      assert.equal(await p.evaluate(()=>game.site.index),own,tag+" keep the site open");
    }
    await p.close();
  }
} finally {await browser.close()}
assert.deepEqual(errors,[]);
console.log("Grove taps, contested gold, spell snapping and Lantern Sight passed for both armies on five screens.");
