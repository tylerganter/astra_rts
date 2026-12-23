// Standalone browser check for split-screen orientations and four full armies.
// No production debug entry points or network connections are needed.
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";
import assert from "node:assert/strict";
const bundle=await build({
  stdin:{contents:`
    import * as T from "three";
    import {MAPS,navigation} from "./src/maps.js";
    import {ROSTER,KEEP_HP,MAX_SQUADS,rosterFor} from "./src/battle.js";
    import {SEAT_COLORS,teamColors,teamShades,paletteSlots} from "./src/team-colors.js";
    import {Overlay} from "./src/overlay.js";
    import {projection} from "./src/atlas.js";
    import {troops} from "./src/troops.js";
    import {outpost} from "./src/outposts.js";
    import {grove} from "./src/groves.js";
    import {lanterns} from "./src/lanterns.js";
    window.check={T,MAPS,navigation,ROSTER,KEEP_HP,MAX_SQUADS,rosterFor,SEAT_COLORS,teamColors,teamShades,paletteSlots,
      Overlay,projection,troops,outpost,grove,lanterns};
  `,loader:"js",resolveDir:process.cwd()},
  bundle:true,write:false,target:"es2020",format:"iife"
});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const page=await browser.newPage({viewport:{width:1160,height:900}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  await page.setContent('<div id="cards" style="position:absolute;top:912px"></div><div id="commandDeck" style="position:absolute;top:896px"></div>');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(()=>{
    const {T,MAPS,navigation,ROSTER,KEEP_HP,MAX_SQUADS,rosterFor,SEAT_COLORS,teamColors,teamShades,paletteSlots,Overlay,
      projection,troops,outpost,grove,lanterns}=window.check;
    function check(ok,message){if(!ok)throw Error(message)}
    function pixel(c,x,y) {
      const rgb=c.getImageData(x,y,1,1).data;
      return "#"+[...rgb.slice(0,3)].map(v=>v.toString(16).padStart(2,"0")).join("");
    }
    function canvas(width,height) {
      const el=document.createElement("canvas");
      el.width=width;el.height=height;
      return el;
    }
    function hasTint(attr,tint) {
      for(let j=0;j<attr.count;j++)
        if(Math.abs(attr.getX(j)-tint.r)+Math.abs(attr.getY(j)-tint.g)+Math.abs(attr.getZ(j)-tint.b)<.0001) return true;
      return false;
    }
    function visibleTint(root,tint,exclude) {
      if(!root.visible || root===exclude) return false;
      const attr=root.geometry?.attributes.color;
      return (attr && hasTint(attr,tint)) || root.children.some(o=>visibleTint(o,tint,exclude));
    }
    function checkWatches(b,seats,unit) {
      // A Tide mirror exercises all possible jelly tints on the same map.
      const woods=new T.Scene(),lantern=lanterns(woods,b.map);
      const match={...b,factions:seats.map(()=>2),jellies:[]};
      const rigs=()=>woods.children.filter(o=>o.name==="watch-jelly");
      const active=()=>rigs().filter(o=>o.visible);
      lantern(0,false,match);
      check(!rigs().length,"Jelly appeared before anyone cast Watch");
      const watches=seats.map(i=>unit("watch",i,-15+10*i,0));
      match.jellies=watches;
      watches[0].hidden=true;
      lantern(1,false,match);
      check(rigs().length===seats.length-1,"A shrouded jelly was created");
      watches[0].hidden=false;
      const colors=teamColors(match);
      for(const portrait of [false,true]) {
        if(portrait) for(const j of watches) {j.x+=2;j.z-=5}
        lantern(portrait?3:2,portrait,match);
        check(active().length===seats.length,"Missing or duplicated jelly");
        for(const j of watches) {
          const rig=active().find(o=>o.position.x===j.x && o.position.z===j.z);
          check(rig && rig.rotation.y===(portrait?-Math.PI/2:0),"Jelly did not follow its watch or camera");
          check(visibleTint(rig,new T.Color(colors[j.side])),"Wrong jelly ring color for seat "+j.side);
        }
      }
      watches[0].hidden=true;
      lantern(4,true,match);
      check(active().length===seats.length-1 && !active().some(o=>o.position.x===watches[0].x),"Jelly leaked through shroud");
      match.jellies=[];
      lantern(5,false,match);
      check(!active().length,"Destroyed jellies remained visible");
      // Rematch on the same map with Tide in a different seat or mirror slot.
      const side=b.factions.lastIndexOf(2);
      lantern(6,false,{...b,jellies:[unit("watch",side,4,1)]});
      check(active().length===1 && visibleTint(active()[0],new T.Color(teamColors(b)[side])),
        "Jelly kept its previous match color");
    }
    const scene=new T.Scene(),draw=troops(scene),none=new Set();
    for(const [id,factions] of [[6,[2,2,0]],[7,[1,3,0,2]],[3,[3,2]]]) {
      const map=MAPS[id],multi=map.players>2,seats=map.starts.map((_,i)=>i);
      const visible=(p,u)=>!u.hidden;
      const b={map,player:seats.at(-1),keeps:[],units:[],jellies:[],towers:[],rallies:[],zones:[],
        shots:[],time:3,nav:navigation(map,ROSTER),factions,upgrades:seats.map(()=>({})),
        allied:(a,b)=>a===b,knownSite:s=>!s.hidden,siteVisible:visible,keepVisible:visible,visible,eliminated:[],
        vision:p=>[{...b.keeps[p],r:13},...b.units.filter(u=>u.side===p).map(u=>({...u,r:10}))]};
      const unit=(type,side,x,z,id=side)=>({type,side,x,z,id,hp:80,max:80,hit:0,angle:0,walk:0,attack:0});
      const slots=paletteSlots(factions),colors=teamColors(b),shades=teamShades(b);
      for(const side of seats) {
        const {x,z,dx,dz}=map.starts[side];
        b.keeps.push({...unit("keep",side,x,z),hp:KEEP_HP,max:KEEP_HP});
        b.units.push(unit("sword",side,x+dx*7,z+dz*7));
        b.shots.push({kind:"bolt",side,from:{x,z},to:b.units[side],start:2,end:4});
        check(colors[side]===SEAT_COLORS[slots[side]],"Unexpected palette");
      }
      for(const portrait of [false,true]) {
        const w={terrain:map,factions,map:canvas(160,160),width:1100,height:870,playTop:10,playBottom:790,
          portrait,sine:.8,cosine:.6,ppu:12,reduceMotion:{matches:false},
          screen:(x,z,h=0)=>[550+(portrait?z:x)*12,435+(portrait?-x:z)*9.6-7.2*h],
          at:(x,y)=>({x:(x-550)/12,z:(y-435)/9.6})};
        w.map.worldSize=160;
        const atlas=canvas(408,270);
        document.body.append(atlas);
        const overlay=new Overlay(w,canvas(1100,870),atlas);
        const mini=projection(w);
        overlay.draw(b,2,none);
        for(const u of b.units) {
          const [x,y]=mini.point(u.x,u.z),pixelColor=pixel(atlas.getContext("2d"),x,y);
          check(pixelColor===colors[u.side],"Missing map marker for seat "+u.side+" on "+id+" ("+pixelColor+")");
          const k=b.keeps[u.side],m=overlay.markers.find(m=>m.u===k);
          const [sx,sy]=w.screen(k.x,k.z,2);
          check(m && m.x===sx && m.y===sy,"Keep badge does not follow start");
          check(pixel(overlay.c,m.bar.x,m.bar.y+2)===colors[u.side],"Wrong keep color, seat "+u.side);
        }
        b.keeps[0].hidden=b.units[0].hidden=true;
        b.eliminated[1]=multi;
        overlay.draw(b,2,none);
        check(!overlay.markers.some(m=>m.u.side===0 || multi && m.u===b.keeps[1]),"Hidden or eliminated marker leaked");
        check(pixel(atlas.getContext("2d"),...mini.point(b.units[0].x,b.units[0].z))!==colors[0],"Hidden unit on atlas");
        b.keeps[0].hidden=b.units[0].hidden=b.eliminated[1]=false;
        b.towers=map.sites.map((p,i)=>({...p,side:null,claimant:i%map.players,progress:.4}));
        b.jellies=seats.map(i=>unit("watch",i,-15+10*i,0));
        b.zones=seats.map(side=>({side,x:4*side,z:0,name:"tidepool",start:2,end:9}));
        overlay.draw(b,2,none);
        b.towers=[];b.jellies=[];b.zones=[];
        atlas.remove();
      }
      checkWatches(b,seats,unit);
      const land=new T.Scene(),clearing=new T.Scene(),point={x:4,z:-2};
      const post=outpost(land,point,map.players),tree=grove(clearing,point,()=>{},map.players);
      const tower=land.getObjectByName("watchtower"),wall=land.getObjectByName("rampart");
      const groveWall=clearing.getObjectByName("rampart");
      for(const side of [null,...seats]) {
        const slot=side===null?null:slots[side];
        const tint=side===null?null:new T.Color(colors[side]);
        post.animate(2,{side,built:false},true,true,true,slot);
        check(!tower.visible && wall.visible===(side!==null),"Unexpected guard on flag");
        if(tint) check(visibleTint(land,tint,wall),"Wrong outpost flag color for seat "+side);
        post.animate(2,{side,built:true},false,true,true,slot);
        tree.animate(2,{...point,side},false,true,true,slot);
        check(tower.visible===(side!==null),"Missing tower");
        if(side!==null) {
          check(visibleTint(wall,tint),"Wrong outpost rampart color for seat "+side);
          check(visibleTint(groveWall,tint),"Wrong grove rampart color for seat "+side);
          check(visibleTint(clearing,tint,groveWall),"Wrong canopy color for seat "+side);
          check(visibleTint(clearing,new T.Color(shades[side])),"Wrong canopy shade for seat "+side);
          const attr=tower.children[0].geometry.attributes.color;
          check(hasTint(attr,tint),"Tower enamel lost its seat color on "+id+" seat "+side+" slot "+slot);
        }
      }
      b.units.length=0;
      for(let faction=0;faction<4;faction++) {
        b.factions=seats.map(()=>faction);
        for(const type of rosterFor(faction)) {
          b.units=seats.flatMap(side=>Array.from({length:MAX_SQUADS},(_,j)=>unit(type,side,j+10,side*4,side*10+j)));
          const selected=new Set(b.units.filter(u=>u.side===b.player));
          const people=draw(b,1,.1,selected,true);
          check(people.size===map.players*MAX_SQUADS,"Missing formation");
          for(const m of scene.children) {
            check(m.count<=m.instanceMatrix.count,"Exceeded instance buffer");
            check(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite),"Invalid pose");
          }
        }
      }
    }
  });
  assert.deepEqual(errors,[]);
  console.log("Passed 2–4 player atlas colors, shroud, keep positions, watch lifecycle, site ownership, full armies and duel rematch.");
} finally {
  await browser.close();
}
