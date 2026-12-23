import {build} from "esbuild";
import {mkdir, readFile, writeFile, rename} from "node:fs/promises";
import {dirname} from "node:path";

// Both games are single-file pages. The local edition pairs through the
// included LAN server. The static edition can optionally connect peers.
const read = path => readFile(path,"utf8");
const asset = async (path,type) => "data:"+type+";base64,"+(await readFile(path)).toString("base64");
const fonts=[["shrikhand",400],["lilita-one",400],["fredoka",500],["fredoka",700]];
let css="";
for (const [face, weight] of fonts) {
  const data=await asset(`node_modules/@fontsource/${face}/files/${face}-latin-${weight}-normal.woff2`,"font/woff2");
  css+=`@font-face{font-family:${face};font-weight:${weight};src:url(${data}) format('woff2');font-display:swap}`;
}
css+=await read("src/game.css");
css+=await read("src/responsive.css");
css+=await read("src/portraits.css");
css+=await read("src/picker.css");
css+=await read("src/hero.css");
css+=await read("src/control-groups.css");
css+=await read("src/tutorial.css");
css=css.replaceAll("@bloom",await asset("assets/bloom.webp","image/webp"));
css=css.replaceAll("@humanPortraits",await asset("assets/human-heroes.webp","image/webp"));
css=css.replaceAll("@heroes",await asset("assets/heroes.webp","image/webp"));
css=css.replaceAll("@factions",await asset("assets/gloam.webp","image/webp"));
css=css.replaceAll("@elements",await asset("assets/tide-cinder.webp","image/webp"));
for (const name of ["bestiary","courts"]) {
  css=css.replaceAll("@"+name, await asset("assets/"+name+".jpg","image/jpeg"));
}
css=css.replaceAll("@blogIcon",await asset("assets/blog-favicon.png","image/png"));
css=css.replaceAll("@equipment",await asset("assets/equipment.webp","image/webp"));
const licenses=await Promise.all(["three","@fontsource/shrikhand","@fontsource/lilita-one","@fontsource/fredoka"]
  .map(name=>read("node_modules/"+name+"/LICENSE")));
const peerLicenses=await Promise.all(["qrcode/license","dijkstrajs/LICENSE.md","peerjs/LICENSE","@msgpack/msgpack/LICENSE",
  "eventemitter3/LICENSE","peerjs-js-binarypack/LICENSE","webrtc-adapter/LICENSE.md","sdp/LICENSE"]
  .map(async file=>file+"\n"+await read("node_modules/"+file)));
const sun=await asset("assets/sun.png","image/png");
const shell=(await read("src/shell.html")).replace("<!--icon-->",`<link rel="icon" type="image/png" sizes="32x32" href="${sun}">`);
const lobbyStyles=await read("src/lobby.css");
async function compile(out,duels) {
  const code=await build({
    entryPoints:["src/main.js"],bundle:true,minify:true,write:false,target:"es2020",
    define:{__DUELS__:String(duels),__STATIC__:String(out!=="index.html")},legalComments:"none",format:"iife"
  });
  const notices=duels&&out!=="index.html"?licenses.concat(peerLicenses):licenses;
  const html=shell
    .replace("<!--styles-->",()=>"<style>"+css+(duels?lobbyStyles:"")+"</style>")
    .replace("<!--script-->",()=>"<script>"+code.outputFiles[0].text+"</script>")
    .replace("<!--licenses-->",()=>'<script type="text/plain" id="licenses">'+notices.join("\n")+"</script>");
  if(!duels && /Play a friend|new WebSocket\(/.test(html)) throw new Error("Static build includes multiplayer code");
  await mkdir(dirname(out),{recursive:true});
  const temp=out+"."+process.pid+".tmp";
  await writeFile(temp,html);
  await rename(temp,out);
  console.log("Built "+out+" ("+Math.round(Buffer.byteLength(html)/1024)+" KiB)");
}
if(!process.argv.includes("--blog")) await compile("index.html",true);
if(!process.argv.includes("--local")) await compile("blog/assets/bloom-vs-gloam.html",true);
