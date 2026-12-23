// Inspect actual WebGL pixels at the play camera in both orientations.
// Run independently with node tests/faction-motion.mjs.
import {mkdir,writeFile} from "node:fs/promises";
import {build} from "esbuild";
import {launchChrome} from "./peer-browser.mjs";
import assert from "node:assert/strict";

const out="test-output/identity/motion";
await mkdir(out,{recursive:true});
const {outputFiles}=await build({stdin:{contents:`
  import * as T from 'three';
  import {Battle,ROSTER,members} from './src/battle.js';
  import {troops} from './src/troops.js';
  window.art={T,Battle,ROSTER,members,troops};
`,resolveDir:process.cwd()},bundle:true,write:false,target:"es2020",format:"iife"});
const browser=await launchChrome(["--enable-unsafe-swiftshader","--mute-audio"]);
const errors=[];
try{
  const page=await browser.newPage();
  page.on("pageerror",e=>errors.push(e.message.slice(0,400)));
  page.on("console",e=>{if(e.type()==="error")errors.push(e.text().slice(0,1400))});
  await page.addScriptTag({content:outputFiles[0].text});
  const {sheets,samples}=await page.evaluate(()=>{
    const {T,Battle,ROSTER,members,troops}=window.art;
    const scene=new T.Scene(),draw=troops(scene),selection=new Set();
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    const camera=new T.OrthographicCamera(-4,4,4,-4,.1,120);
    const b=new Battle(0,1,true,{map:3,factions:[3,1]});
    b.visible=()=>true;
    const types=["sword","pike","horse","smith","khepri"];
    function canvas(width,height){
      const c=document.createElement("canvas");
      c.width=width;c.height=height;
      const g=c.getContext("2d",{willReadFrequently:true});
      g.fillStyle="#221034";g.fillRect(0,0,width,height);
      return g;
    }
    function sample(u,portrait=false){
      const sine=portrait?.81:.735;
      camera.position.set(portrait?-40*Math.sqrt(1-sine*sine):0,1.38+40*sine,portrait?0:40*Math.sqrt(1-sine*sine));
      camera.lookAt(0,1.38,0);camera.updateProjectionMatrix();
      draw(b,b.time,1,selection,portrait);
      renderer.render(scene,camera);
    }
    function unit(side,type,rank=0){
      b.units=[];b.time=1.26;
      const u=b.spawn(side,type,0,0);
      Object.assign(b.upgrades[side],{weapon:rank,armor:rank,arrow:rank});
      u.id=5;u.angle=1.08;u.level=ROSTER[type].hero?5:0;
      return u;
    }
    const sheets={},samples=[];
    for(const [name,ppu] of [["dune",38],["overview",16]]){
      const cell=ppu*8;
      const sheet=canvas(cell*types.length,cell*4);
      const frame=canvas(cell,cell),pixels=()=>{
        frame.clearRect(0,0,cell,cell);frame.drawImage(renderer.domElement,0,0);
        return frame.getImageData(0,0,cell,cell).data;
      };
      renderer.setSize(cell,cell,false);
      for(const [col,type] of types.entries())for(const portrait of [false,true])for(const rank of [0,2]){
        const u=unit(0,type,rank);
        u.angle=portrait?-.45:1.08;
        u.hp=u.max*.5;
        sample(u,portrait);
        const normal=pixels(),count=members(u),calls=renderer.info.render.calls;
        const row=rank;
        if(!portrait)sheet.drawImage(renderer.domElement,col*cell,row*cell);
        u.hp-=.1;
        sample(u,portrait);
        if(count!==members(u)||calls!==renderer.info.render.calls)throw Error("Seams changed geometry");
        const lit=pixels();
        if(!portrait)sheet.drawImage(renderer.domElement,col*cell,(row+1)*cell);
        let changed=0,solid=0;
        for(let j=0;j<lit.length;j+=4) {
          if(normal[j+3]!==lit[j+3])throw Error("Wounds expanded the silhouette");
          if(lit[j+3]>240)solid++;
          if(lit[j]+lit[j+1]>normal[j]+normal[j+1]+30)changed++;
        }
        samples.push({type,rank,portrait,ppu,changed,solid});
      }
      sheets[name]=sheet.canvas.toDataURL();
    }
    renderer.setSize(240,240,false);
    const all=canvas(240*4,240*4);
    for(let faction=0;faction<4;faction++){
      b.factions[0]=faction;
      for(const [j,type] of ["sword","pike","bow","horse"].entries()){
        const u=unit(0,type);
        u.target=b.keeps[1];u.attack=.194;
        if(type==="horse"){u.attack=0;u.walk=1.578;u.moving=true}
        sample(u);
        all.drawImage(renderer.domElement,j*240,faction*240);
      }
    }
    sheets.movement=all.canvas.toDataURL();
    renderer.dispose();
    return {sheets,samples};
  });
  assert.deepEqual(errors,[]);
  for(const [name,png] of Object.entries(sheets)){
    await writeFile(out+"/"+name+".png",Buffer.from(png.split(",")[1],"base64"));
  }
  for(const item of samples){
    const {solid,changed}=item;
    assert.ok(solid>70&&changed>=4&&changed<solid*.33,JSON.stringify(item));
  }
  console.log(samples.length,"Canta threshold comparisons. Bright pixels per pose",samples.map(s=>s.changed).join(", "));
}finally{await browser.close()}
