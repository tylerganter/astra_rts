// Create repeatable late-game poses without a debug object in either build.
// tests/play.mjs and tests/upgrade.mjs exercise the actual shipped economy.
import {startSolo} from "./start-solo.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {build} from "esbuild";
import {readFile,mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const dir="test-output",errors=[];
await mkdir(dir,{recursive:true});
const shell=await readFile("index.html","utf8");
const source=await readFile("src/main.js","utf8");
const bundle=await build({bundle:true,write:false,target:"es2020",minify:true,format:"iife",
  define:{__DUELS__:"true",__STATIC__:"false"},
  stdin:{resolveDir:resolve("src"),contents:source.replace("new Game();","window.testGame=new Game(); window.Battle=Battle;")}});
const html=shell.replace(/<script>[\s\S]*?<\/script>/,()=>"<script>"+bundle.outputFiles[0].text+"</script>");
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const sizes=(process.argv.slice(2).length?process.argv.slice(2):["1440x900","390x844","844x390","320x568"]);
  for(const size of sizes) {
    const [width,height]=size.split("x").map(Number);
    const p=await b.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});
    p.on("console",m=>{if(m.type()==="error") errors.push(m.text().slice(0,300))});
    p.on("pageerror",e=>errors.push(e.stack.slice(0,320)));
    await p.setContent(html);
    await startSolo(p);
    await p.evaluate(()=>document.fonts.ready);
    const shot=name=>p.screenshot({path:dir+"/"+name+"-"+size+".png"});
    if(errors.length) throw Error(errors[0]);
    for(const [side,name] of ["thornsong","roseglass"].entries()) {
      await p.evaluate(side=>{
        const g=window.testGame;
        g.reset(new window.Battle(side,0,true));
        // Visibility is deliberately forced solely for this six-stage comparison.
        const b=g.b;
        b.keepVisible=()=>true;
        b.gold.fill(4000);
        b.towers.forEach((s,i)=>Object.assign(s,{side:i,progress:i?-1:1}));
        b.buildTower(b.enemy,b.enemy);
        b.capture(8);
        b.events.length=0;
        g.site.open(b.towers[side]);g.updateUI();g.draw(0);
      },side);
      await shot(name+"-flag");
      await p.evaluate(()=>document.getElementById("buildTower").click());
      await p.evaluate(()=>{
        const g=window.testGame;
        g.b.capture(3.2);g.draw(0);
      });
      await shot(name+"-works");
      await p.evaluate(()=>document.getElementById("upgrades").click());
      await shot(name+"-forge");
      await p.evaluate(()=>{
        const g=window.testGame;
        document.getElementById("forgeBack").click();
        g.b.capture(8);
        g.b.events.length=0;
        for(const side of [0,1]) {
          for(const type of ["weapon","armor","arrow","castle"]) {
            if(!g.b.upgrade(side,type)) throw Error(type);
            g.b.advanceResearch(side,25);
          }
        }
        g.b.events.length=0;
        g.updateUI();g.draw(0);
      });
      await shot(name+"-first");
      await p.evaluate(()=>{
        const g=window.testGame;
        for(const side of [0,1]) {
          for(const type of ["weapon","armor","arrow","castle"]) {
            if(!g.b.upgrade(side,type)) throw Error(type);
            g.b.advanceResearch(side,25);
          }
        }
        g.b.events.length=0;g.updateUI();g.draw(0);
      });
      await shot(name+"-max");
      if(width>1000) {
        await p.mouse.move(side?width*.895:width*.104,height*.373);
        await p.mouse.wheel(0,-553);await p.waitForTimeout(210);
        await shot(name+"-close");
      }
    }
    await p.close();
    console.log("Rendered "+size+" forge, flag, tower build and castle ranks for both realms.");
  }
  assert.deepEqual(errors,[]);
} finally {await b.close()}
