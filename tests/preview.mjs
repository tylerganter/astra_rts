import {startSolo} from "./start-solo.mjs";
import {launchChrome} from "./peer-browser.mjs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {mkdir} from "node:fs/promises";
const b=await launchChrome(["--enable-unsafe-swiftshader"]);
try {
  const dir="test-output";
  await mkdir(dir,{recursive:true});
  const url=pathToFileURL(resolve(process.env.FILE || "index.html")).href;
  const shots=process.argv.slice(2);
  for (const size of shots.length?shots:["1440x900"]) {
    const [width,height]=size.split("x").map(Number);
    const touch=width<1000;
    const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
    p.on("console",m=>console.log(m.text().slice(0,1000)));
    p.on("pageerror",e=>console.error(e.stack));
    await p.goto(url);
    await startSolo(p);
    await p.evaluate(()=>document.fonts.ready);
    await p.locator("#toast.show").waitFor({state:"hidden"});
    await p.screenshot({path:dir+"/"+size+".png"});
    await p.close();
  }
} finally {await b.close()}
