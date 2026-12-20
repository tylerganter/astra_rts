// Full armies in both orientations, on flags, in groves, in the field and at the keep.
// Also try ZOOM=1.7 for the same layouts up close. Test badges and bridge
// controls with touchscreen events. Probe the surrounding pixels and
// soldiers with the same hit detector without tapping over 20,000 times.
import {startSolo} from "./start-solo.mjs";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {launchChrome} from "./peer-browser.mjs";
import {gameFixture} from "./game-fixture.mjs";

const zoom=Number(process.env.ZOOM||1), taps=!process.env.PROJECTIONS_ONLY;
const out="test-output/crowd-"+zoom;
await mkdir(out,{recursive:true});
const html=await gameFixture();
const scenarios=[
  {id:"center",lane:0,n:3},{id:"center-low",lane:0,n:5,weak:true},
  {id:"center-cap",lane:0,n:10},{id:"center-wing",lane:0,n:7,wing:true},
  {id:"left-duel",lane:-1,n:2,weak:true},{id:"right-duel",lane:1,n:2},
  {id:"left-built",lane:-1,n:5,tower:"built"},{id:"right-progress",lane:1,n:6,tower:"building",weak:true},
  {id:"left-magic",lane:-1,n:8,wing:true},{id:"right-cap",lane:1,n:10},
  {id:"left-plus",lane:-1,n:6,tower:"plus",solo:true,weak:true},{id:"right-plus",lane:1,n:6,tower:"plus",solo:true},
  {id:"meadow",field:true,n:6},{id:"meadow-low",field:true,n:6,weak:true},
  {id:"north-grove",grove:2,n:4},{id:"south-grove",grove:3,n:5,wing:true},
  {id:"siege",field:true,keep:true,n:5},{id:"siege-wing",field:true,keep:true,n:9,wing:true}
];
const browser=await launchChrome(["--enable-unsafe-swiftshader"]),issues=[],results=[];
try {
  const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:html}));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  page.on("pageerror",e=>issues.push(e.stack));
  await page.goto("https://touch.invalid/");
  await startSolo(page);
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height] of [[320,568],[390,844],[844,390]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(x=>game.w.width===x,width,{polling:20});
    for(const scene of scenarios) for(const player of [0,1]){
      const row=await page.evaluate(({scene,player,zoom})=>{
        const {lane,n,field,keep,weak,solo,wing,tower,grove}=scene;
        const b=new game.b.constructor(player,1,true),{w,overlay:o}=game;
        const site=b.towers[grove],z=site?.z??(lane||0)*11.6;
        b.units.length=0;
        for(let i=0;i<n;i++) for(const side of [0,1]){
          if(solo && side!==player)continue;
          const dir=side===0?-1:1;
          const special=wing && i===n-1;
          const type=special?(side?"moth":"dragon"):["pike","sword","bow","horse",side?"spore":"sage"][i%5];
          let x=0,y=0;
          if(site) {
            const k=special?0:i;
            x=site.x+dir*(1.14+3.14*Math.floor(k/3));
            y=site.z+((k+1)%3-1)*3.15;
          } else if(field) {
            const k=special?0:i,depth=1.14+3.14*Math.floor(k/3);
            x=keep?-12.65+dir*depth:-11+(k%3-1)*3.15;
            y=keep?(k%3-1)*3.15:dir*depth;
          } else {
            const k=special?0:i,depth=[1.13,3.37,5.99,9.14,12.29][Math.floor(k/2)];
            x=solo?dir*(depth-1.1):dir*depth;
            y=z+(k%2?1:-1)*(depth<=4.55?(lane?.812:1.01):1.57);
          }
          const u=b.spawn(side,type,x,y);
          if(field&&!keep)u.angle=side?Math.PI:0;
          if(weak) u.hp=u.max*.08;
        }
        for(let i=0;i<9;i++) b.separate(1/30);
        if(lane){
          const t=b.towers[lane>0?1:0];
          if(tower)Object.assign(t,{side:player,progress:player?-1:1,built:tower==="built",remaining:tower==="building"?3.3:0});
        }
        b.capture(1/30);
        game.reset(b);
        if(zoom>1){
          w.zoom=zoom;w.cx=site?.x??(field?(keep?-12.65:-11):0);w.cz=z;
          w.cameraUpdate();
        }
        game.draw(.1);
        const stats={},errors=[],badges=[],points=[],sites=[];
        const inc=key=>{stats[key]=(stats[key]||0)+1};
        const records=o.markers.filter(m=>m.u.type!=="keep");
        for(const m of records)for(const p of m.people || []) {
          const [x,y]=w.screen(p.x,p.renderZ,p.height);
          points.push({m,x,y});
        }
        function classify(x,y,own){
          if(x<0||x>=w.width||y<0||y>=w.height)return "off";
          if(document.elementFromPoint(x,y)!==o.canvas)return "hud";
          const {hit,site}=o.pick(x,y,true);
          if(hit===own) return "ok";
          if(!hit) return site?"site":"empty";
          return hit.type==="keep"?"castle":hit.side===own.side?"ally":"foe";
        }
        function obstructed(x,y) {
          if(o.siteMarks.some(s=>Math.hypot(s.x-x,s.y-y)<=s.r+1))return "control";
          for(const v of o.markers) {
            if(v.u.type!=="keep" && Math.hypot(x-v.x,y-v.by)<=v.r+1.6) return "badge";
            if(Math.abs(x-v.bar.x)<=v.bar.w/2+1 && Math.abs(y-v.bar.y-v.bar.h*.5)<=v.bar.h*.5+1) return "hp";
          }
          return "";
        }
        for(const m of records){
          const x=Math.round(m.x),y=Math.round(m.by);
          const cause=classify(x,y,m.u);
          inc("badges");inc("badge_"+cause);
          if(cause!=="ok") errors.push({id:m.u.id,x,y,cause});
          else badges.push({x,y,id:m.u.id,friend:m.u.side===b.player});
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4;
            const key=classify(Math.round(x+7*Math.cos(angle)),Math.round(y+7*Math.sin(angle)),m.u);
            inc("ring");inc("ring_"+key);
          }
          if(!points.some(p=>p.m===m && classify(Math.round(p.x),Math.round(p.y),m.u)==="ok"))inc("lostBody");
        }
        for(const s of o.siteMarks){
          const x=Math.round(s.x),y=Math.round(s.y);
          const accessible=(x,y)=>document.elementFromPoint(x,y)===o.canvas && o.pick(x,y,true).site===s.site;
          inc("controls");
          if(accessible(x,y)) inc("control_ok");
          sites.push({x,y,index:b.towers.indexOf(s.site)});
          for(let dx=-6;dx<=6;dx++) for(let dy=-6;dy<=6;dy++) {
            if(dx*dx+dy*dy>36) continue;
            inc("sitePixels");
            if(accessible(x+dx,y+dy)) inc("sitePixel_ok");
          }
        }
        for(const p of points) {
          const {m}=p,x=Math.round(p.x),y=Math.round(p.y);
          const type=m.u.side===player?"friend":"enemy";
          const cause=classify(x,y,m.u), obstruction=obstructed(x,y);
          inc("bodies");inc("body_"+cause);
          inc(type);inc(type+"_"+cause);
          if(cause!=="ok")inc("miss_"+(obstruction||"clear"));
          if(obstruction||cause==="hud"||cause==="off")continue;
          inc("clear");inc("clear_"+cause);
          if(cause!=="ok"&&errors.length<10)errors.push({body:m.u.id,x,y,cause,hit:o.pick(x,y,true)?.hit?.id});
          for(let i=0;i<4;i++) {
            const px=x+Math.round(3*Math.cos(i*Math.PI/2)),py=y+Math.round(3*Math.sin(i*Math.PI/2));
            if(obstructed(px,py))continue;
            inc("jitter");inc("jitter_"+classify(px,py,m.u));
          }
        }
        return {stats,badges,sites,errors};
      },{scene,player,zoom});
      const {stats,errors,badges}=row;
      if(!player && (process.env.ALLSHOTS || ["center-cap","left-built","right-progress","right-cap","right-plus","siege-wing"].includes(scene.id)))
        await page.screenshot({path:out+"/"+width+"-"+scene.id+".png"});
      if(taps){
        for(const {x,y,index} of row.sites) {
          await page.evaluate(()=>{
            game.select([game.b.army(game.b.player)[0]]);
            game.hold();
          });
          await page.touchscreen.tap(x,y);
          const ok=await page.evaluate(index=>{
            const s=game.b.towers[index],u=[...game.selected][0];
            if(s.side===game.b.player) return game.site.index===index && u?.hold;
            return u?.order?.x===s.x && u?.order?.z===s.z;
          },index);
          assert.ok(ok,width+" "+scene.id+" site control "+index);
        }
        for(const {friend,id,x,y} of badges) {
          await page.evaluate(friend=>{
            game.lastTap=null;game.site.close();
            const team=game.b.army(game.b.player);
            const unit=team.find(u=>u.type==="bow")||team.find(u=>u.type==="pike");
            for(const u of team)u.order=null;
            game.select(friend?[]:[unit]);
          },friend);
          await page.touchscreen.tap(x,y);
          const selected=await page.evaluate(friend=>{
            const u=[...game.selected][0];
            return friend?u?.id:u?.order?.target?.id;
          },friend);
          stats.taps=(stats.taps||0)+1;
          if(selected===id)stats.tap_ok=(stats.tap_ok||0)+1;
          else errors.push({touch:id,selected,x,y});
        }
      }
      results.push({width,id:scene.id,player,stats,errors});
    }
  }
  assert.deepEqual(issues,[]);
} finally{await browser.close()}
await writeFile(out+"/results.json",JSON.stringify(results,null,2));
function aggregate(rows) {
  const totals={};
  for(const row of rows) for(const [key,n] of Object.entries(row.stats)) totals[key]=(totals[key]||0)+n;
  return totals;
}
for(const w of [320,390,844]) {
  const rows=results.filter(r=>r.width===w);
  const s=aggregate(rows);
  console.log(w,"px",s.badge_ok+"/"+s.badges,"badges,",s.ring_ok+"/"+s.ring,"edge samples,",
    s.clear_ok+"/"+s.clear,"unobstructed soldier centers,",s.control_ok+"/"+s.controls,"site controls");
  for(const r of rows) {
    const tag=w+" "+r.id+" seat "+r.player;
    assert.equal(r.stats.badge_ok,r.stats.badges,tag+" badge");
    assert.equal(r.stats.ring_ok,r.stats.ring,tag+" badge edge");
    assert.equal(r.stats.control_ok,r.stats.controls,tag+" flag");
    assert.equal(r.stats.sitePixel_ok,r.stats.sitePixels,tag+" flag touch area");
    if(taps) assert.equal(r.stats.tap_ok,r.stats.badges,tag+" touch");
  }
  // Some visible soldiers occupy the same few pixels. A badge stays an
  // unambiguous target even at the tightest point of a bridge.
  assert.ok(s.clear_ok/s.clear>.98,"Soldier hit accuracy regressed at "+w);
}
