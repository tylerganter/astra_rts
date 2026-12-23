// Run independently of the main build. Exercises the troop renderer during
// faction changes and exports lineups for checking silhouettes at phone scale.
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";

const dir="test-output/factions";
await mkdir(dir,{recursive:true});
const bundle=await build({
  stdin:{contents:`
    import * as T from "three";
    import {Battle, ROSTER, MAX_SQUADS} from "./src/battle.js";
    import {troops} from "./src/troops.js";
    import {projectile,impact,ailments} from "./src/missiles.js";
    window.models={T,Battle,ROSTER,MAX_SQUADS,troops,projectile,impact,ailments};
  `,loader:"js",resolveDir:process.cwd()},
  bundle:true,write:false,target:"es2020",format:"iife"
});
const browser=await launchChrome(["--enable-unsafe-swiftshader"]);
const issues=[];
try {
  const page=await browser.newPage({viewport:{width:1000,height:760}});
  page.on("pageerror",e=>issues.push(e.message));
  page.on("console",m=>{if(m.type()==="error") issues.push(m.text())});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const sheets=await page.evaluate(()=>{
    const {T,Battle,ROSTER,MAX_SQUADS,troops,projectile,impact,ailments}=window.models;
    const scene=new T.Scene(),draw=troops(scene),selection=new Set();
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    // Supersample the close-ups. In the old sheet a foot soldier occupied
    // under 100 source pixels before the crop was enlarged.
    const cell=224,size=cell*4;
    renderer.setSize(size,size,false);
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,150);
    function surface(w,h) {
      const el=document.createElement("canvas");
      el.width=w;el.height=h;
      const c=el.getContext("2d",{willReadFrequently:true});
      c.fillStyle="#331451";c.fillRect(0,0,w,h);
      return c;
    }
    function assert(ok,message) {if(!ok) throw Error(message)}
    function validate() {
      let joints=0;
      for(const mesh of scene.children) {
        if(!mesh.count) continue;
        const {count,instanceMatrix,instanceColor,geometry}=mesh;
        assert(instanceMatrix.count>=count,"Joint count exceeded the batch size");
        assert(instanceMatrix.array.subarray(0,16*count).every(Number.isFinite),"Invalid pose");
        if(instanceColor) {
          assert(instanceColor.array.subarray(0,3*count).every(Number.isFinite),"Invalid rank");
          assert(geometry.attributes.position.array.every(Number.isFinite),"Invalid geometry");
          assert(geometry.attributes.position.count<65536,"Mesh overshot Uint16 index range");
          assert(geometry.index.count,"Missing geometry");
          joints++;
        }
      }
      assert(joints,"Missing unit");
    }
    const sample=surface(size,size);
    function frame(sheet,b,u,col,row,rank,full,front) {
      const spec=ROSTER[u.type];
      u.hp=full?u.max:1;
      u.angle=full?Math.PI*.5:front?.048:1.062;
      u.id=5;u.moving=full;u.walk=.613;
      Object.assign(b.upgrades[u.side],{armor:rank,weapon:rank,arrow:rank});
      const people=draw(b,1.261,.1,selection);
      assert(people.get(u)?.points.length===(full?spec.count:1),"Incorrect member count");
      validate();
      if(u.type==="bow") {
        for(const mesh of scene.children) if(mesh.count && mesh.instanceColor) {
          assert(mesh.instanceColor.array[2]===0,"Archer equipped armor");
          assert(!mesh.geometry.userData.parts.some(([id])=>id>2),"Archer contains hidden armor");
        }
      }
      for(const m of scene.children) if(!m.instanceColor) m.visible=false;
      const span=spec.flying?5.23:4.4,focus=spec.flying?2.77:1.21;
      const sine=full?.735:.58;
      camera.left=camera.bottom=-span;camera.right=camera.top=span;
      camera.position.set(0,focus+sine*32,32*Math.sqrt(1-sine*sine));
      camera.lookAt(0,focus,0);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      sample.clearRect(0,0,size,size);sample.drawImage(renderer.domElement,0,0);
      const p=sample.getImageData(0,0,size,size).data;
      let l=size,r=0,t=size,bottom=0;
      for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
        if(p[4*(x+y*size)+3]<8) continue;
        l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);bottom=Math.max(bottom,y+1);
      }
      assert(r>l && bottom>t && l && t && r<size && bottom<size,"Bad framing for "+u.type);
      const w=r-l,h=bottom-t,k=full?.2585:(cell-18)/Math.max(w,h);
      const x=cell*col+(cell-w*k)/2,y=cell*row+(cell-h*k)/2;
      if((row+col)%2) {sheet.fillStyle="#47235c";sheet.fillRect(col*cell,row*cell,cell,cell)}
      sheet.drawImage(sample.canvas,l,t,w,h,x,y,w*k,h*k);
    }
    const sheets={};
    for(const [label,rank,full,side] of [["base",0,false,0],["front",0,false,1],["armored",2,false,1],["armies",0,true,1]]) {
      const sheet=surface(cell*6,cell*4);
      for(let faction=0;faction<4;faction++) {
        const b=new Battle(side,1,false,{factions:[faction,faction],map:faction%3});
        for(const [col,type] of b.roster(side).entries()) {
          b.units.length=0;
          const u=b.spawn(side,type,0,0);
          frame(sheet,b,u,col,faction,rank,full,label==="front");
        }
      }
      sheets[label]=sheet.canvas.toDataURL();
    }
    // Largest possible single-class attack, then refresh a partially
    // upgraded mirror match to catch stale geometry or stale joints.
    for(let faction=0;faction<4;faction++) {
      const b=new Battle(0,1,true,{factions:[faction,faction],map:faction%3});
      for(const type of b.roster(0)) {
        b.units.length=0;
        for(let j=0;j<MAX_SQUADS;j++) for(const side of [0,1]) {
          const u=b.spawn(side,type,0,0);
          u.attack=.16;u.walk=j*.127;u.moving=true;
          u.weapon=u.arrow=u.armor=j%3;
        }
        const p=draw(b,1.546,.1,new Set(b.army(0)),true);
        assert(p.size===2*MAX_SQUADS,"Lost a member of a mirror match");
        validate();
      }
      assert(scene.children.length<90,"Leaked a previous faction's meshes");
    }
    renderer.dispose();
    const shots=surface(630,220);
    const w={ppu:27,cosine:.728,portrait:false,screen:(x,z,h)=>[x*27,z*27-h*16]};
    for(const [i,kind] of ["sting","surge","flare"].entries()) {
      const x=i*7.77,z=3.97;
      projectile(shots,w,{side:0,kind,from:{x,z},to:{x:x+6,z},start:1},.46,2);
      impact(shots,w,{source:kind,x,z},x*27+110,137,.491,0);
    }
    sheets.missiles=shots.canvas.toDataURL();
    return sheets;
  });
  for(const [name,data] of Object.entries(sheets)) {
    await writeFile(`${dir}/${name}.png`,Buffer.from(data.split(",")[1],"base64"));
  }
  // A guide entry can show a different army from the player's own cards.
  // Check all 24 portraits under both selectors and all four crests.
  const sprites=await readFile("src/game.css","utf8");
  const original=sprites.slice(sprites.indexOf(".magic,.portrait"),sprites.indexOf("header {"));
  const art=original+await readFile("src/portraits.css","utf8");
  const css=art.replaceAll("@bestiary","data:image/jpeg;base64,"+(await readFile("assets/bestiary.jpg")).toString("base64"))
    .replaceAll("@bloom","data:image/webp;base64,"+(await readFile("assets/bloom.webp")).toString("base64"))
    .replaceAll("@elements","data:image/webp;base64,"+(await readFile("assets/tide-cinder.webp")).toString("base64"))
    .replaceAll("@factions","data:image/webp;base64,"+(await readFile("assets/gloam.webp")).toString("base64"));
  await page.setViewportSize({width:1064,height:608});
  await page.addStyleTag({content:css+`
    body {margin:0;background:#2b1442;display:grid;grid-template-columns:repeat(7,136px);gap:16px;padding:16px}
    .magic,.portrait {position:relative;width:136px;height:136px;border-radius:19px}
    .magic {border-radius:50%}
  `});
  await page.evaluate(async()=>{
    const {Battle}=window.models;
    const tiles=new Set();
    const key=el=>{
      const style=getComputedStyle(el);
      return style.backgroundImage.length+" "+style.backgroundPosition+" "+style.backgroundSize;
    };
    const images=new Set(),crests=new Set();
    for(let i=0;i<4;i++) {
      const b=new Battle(0,1,false,{factions:[i,i]});
      const crest=document.createElement("i");crest.className="magic faction"+i;
      document.body.append(crest);
      crests.add(key(crest));
      if(i===0) {
        const style=getComputedStyle(crest),image=new Image();
        image.src=style.backgroundImage.slice(5,-2);
        await image.decode();
        if(image.naturalWidth!==image.naturalHeight || image.naturalWidth<192 || style.backgroundSize!=="100% 100%")
          throw Error("Bloom should use the whole flower portrait");
      }
      for(const type of b.roster(0)) {
        const el=document.createElement("div");
        el.className="portrait "+type+"Art";
        document.body.append(el);
        document.body.dataset.faction=i;
        const inherited=key(el);
        el.dataset.faction=i;
        document.body.dataset.faction=(i+1)%4;
        if(inherited!==key(el)) throw Error("Wrong faction on guide portrait "+type);
        if(tiles.has(inherited)) throw Error("Duplicate unit portrait "+type);
        tiles.add(inherited);
        images.add(getComputedStyle(el).backgroundImage);
      }
    }
    if(crests.size!==4 || images.size!==3) throw Error("Expected four distinct crests and three portrait sheets");
    for(const picture of images) {
      const image=new Image();
      image.src=picture.slice(5,-2);
      await image.decode();
      const [cols,rows]=image.naturalWidth===4*image.naturalHeight?[4,1]:picture.includes("image/webp")?[7,2]:[3,3];
      const size=image.naturalWidth/cols;
      if(!Number.isInteger(size) || image.naturalHeight!==size*rows) throw Error("Misaligned portrait sheet");
      const c=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
      c.canvas.width=size;c.canvas.height=size;
      for(let i=0;i<cols*rows;i++) {
        c.clearRect(0,0,size,size);
        c.drawImage(image,-size*(i%cols),-size*Math.floor(i/cols));
        const pixels=c.getImageData(0,0,size,size).data,colors=new Set();
        for(let a=0;a<pixels.length;a+=4) {
          if(!pixels[a+3]) throw Error("Missing background on tile "+i);
          colors.add((pixels[a]<<16)+(pixels[a+1]<<8)+pixels[a+2]);
        }
        if(colors.size<100) throw Error("Empty tile "+i);
      }
    }
  });
  await page.screenshot({path:dir+"/portraits.png",fullPage:true});
  if(issues.length) throw Error(issues.join("\n"));
  console.log("24 troop designs passed posing, equipment and maximum-size mirror battle checks.");
} finally {
  await browser.close();
}
