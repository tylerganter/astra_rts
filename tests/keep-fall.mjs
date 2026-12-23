import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";

// Exercise real guest snapshots and castle models without a WebGL render loop.
const {outputFiles}=await build({bundle:true,write:false,format:"iife",globalName:"fixture",
  stdin:{resolveDir:process.cwd(),contents:`
    export {Scene} from "three";
    export {Battle} from "./src/battle.js";
    export {CommanderView,frame,startView,applyFrame} from "./src/network.js";
    export {strongholds} from "./src/structures.js";
    export {drawKeepFall,KEEP_FALL} from "./src/keep-fall.js";
  `}});
const browser=await launchChrome([]);
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:outputFiles[0].text});
  await page.evaluate(()=>{
    const {Scene,Battle,CommanderView,frame,startView,applyFrame,strongholds,drawKeepFall,KEEP_FALL}=fixture;
    const options={map:7,layout:0,teams:true,factions:[1,3,2,3]};
    const host=new Battle(0,1,true,options),view=new CommanderView(0);
    const packet=()=>JSON.parse(JSON.stringify(frame(host,0,view)));
    const seen=host.keeps[1],hidden=host.keeps[3];
    host.units.length=0;
    host.spawn(2,"sword",seen.x-5,seen.z); // Only our partner sees the first enemy.
    const before=packet(),guest=startView(0,before);
    if(!before.keeps[1] || before.keeps[3]) throw Error("Expected one visible enemy keep");
    const castles=strongholds(new Scene(),guest.map,guest.factions);
    function check(b,time,expected) {
      for(const castle of castles) castle.animate(time,b,false);
      const active=castles.filter(c=>c.fall).map(c=>c.fall.side);
      if(active.join()!==expected.join()) throw Error("Expected falls ["+expected+"] at "+time+", got ["+active+"]");
    }
    check(guest,9,[]);
    // Both gates disappear in one snapshot. The visible gate still gets
    // its finale on the render clock, even though the match clock stopped.
    for(const k of [seen,hidden]) host.hurt(k,k.max);
    host.resolveDefeats();
    const after=packet();
    if(after.keeps[1] || after.keeps[3] || after.winner===null) throw Error("Expected a double elimination");
    applyFrame(guest,after);
    check(guest,10,[1]);
    const fall=castles[1].fall;
    check(guest,10+KEEP_FALL-.01,[1]);
    check(guest,10+KEEP_FALL+.01,[]);
    check(guest,15,[]);
    check(startView(0,after),16,[]); // Reconnecting must not replay a loss.
    const rematch=new Battle(0,1,true,options);
    check(rematch,17,[]);
    rematch.hurt(rematch.keeps[0],rematch.keeps[0].max);
    rematch.resolveDefeats();
    check(rematch,18,[0]);
    check(new Battle(0,1,true,options),18.1,[]);

    const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
    const w={width:300,height:150,ppu:8,sine:.735,cosine:.678,reduceMotion:{matches:false},
      screen:(x,z)=>[150+(x-seen.x)*8,96+(z-seen.z)*6]};
    const empty=canvas.toDataURL(),styles=new Set();
    function paint(id,f,still=false,x=fall.x) {
      c.clearRect(0,0,w.width,w.height);
      w.reduceMotion.matches=still;
      drawKeepFall(c,w,{factions:[1,id,2,3]},{...fall,x},f);
      if(!c.getTransform().isIdentity || c.globalAlpha!==1) throw Error("Leaked canvas state");
      return canvas.toDataURL();
    }
    for(let id=0;id<4;id++) {
      const peak=paint(id,.42),still=paint(id,.2,true);
      styles.add(peak);
      if(peak===empty || peak===paint(id,.66) || paint(id,1)!==empty) throw Error("Motion or expiry for faction "+id);
      if(still===empty || still!==paint(id,.7,true)) throw Error("Reduced motion for faction "+id);
    }
    if(paint(3,.42,false,fall.x+50)!==empty) throw Error("Offscreen castle painted on the field");
    if(styles.size!==4) throw Error("Castle finale must follow faction independently of seat");
  });
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>{
    const {Scene,Battle,strongholds,KEEP_FALL}=fixture;
    const scene=new Scene(),options={layout:0,map:0,factions:[1,3]};
    const battle=new Battle(0,1,true,options);
    const home=strongholds(scene,battle.map,battle.factions)[0];
    const root=scene.children[0].children[0];
    const lit=()=>root.getObjectByName("stage-lights")?.visible;
    const ruin=()=>root.getObjectByName("fallen-keep");
    home.animate(0,battle,false);
    if(!lit() || ruin()) throw Error("Missing live light rig");
    battle.hurt(battle.keeps[0],battle.keeps[0].max);
    battle.resolveDefeats();
    home.animate(1,battle,false);
    const pile=ruin();
    if(lit() || !pile?.visible || !pile.children.length || !home.fall) throw Error("Ruin must replace the lights immediately");
    const alpha=scene.children[0].children[1].material.opacity;
    for(const t of [1.05,1.58,1+KEEP_FALL+.1]) {
      home.animate(t,battle,true);
      if(lit() || ruin()!==pile || scene.children[0].children[1].material.opacity!==alpha)
        throw Error("Illuminated or moving ruin in reduced motion");
    }
    if(home.fall) throw Error("Static overlay did not expire");
    home.animate(5,new Battle(0,1,true,options),false);
    if(!lit() || ruin()) throw Error("Rematch did not restore light rig");
  });
  console.log("Keep falls passed team sight, clock, reconnect, rematch, faction, 3D rubble and reduced motion checks.");
} finally {await browser.close()}
