// Exercise the real renderer and controls. All test handles live exclusively
// in this in-memory bundle. The public game has neither handle.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {build} from "esbuild";

const read=path=>readFile(path,"utf8");
export async function gameFixture({duels=false}={}) {
  const entry=await read("src/main.js"), shell=await read("src/shell.html");
  const file=duels?"blog/assets/bloom-vs-gloam.html":"index.html";
  const production=await read(file);
  assert.doesNotMatch(production,/window\.(game|authority)=new /);
  const styles=production.match(/<style>[\s\S]+?<\/style>/)?.[0];
  assert.ok(styles?.includes("#commandDeck"),"Build the game before running the browser checks");
  assert.equal(entry.split("new Game();").length,2,"Expected a single game startup");
  const {outputFiles}=await build({
    stdin:{contents:entry.replace("new Game();","window.game=new Game();"),resolveDir:resolve("src")},
    define:{__STATIC__:String(duels),__DUELS__:"true"},bundle:true,write:false,minify:true,target:"es2020",
    plugins:duels?[{name:"duel-fixture",setup(plugin) {
      plugin.onLoad({filter:/\/src\/peer\.js$/},async({path})=>{
        const peer=await read(path),start="const game=new Battle(0,1,true,setup);";
        assert.ok(peer.includes(start));
        return {contents:peer.replace(start,start.replace("=new","=window.authority=new"))};
      });
    }}]:[]
  });
  return shell.replace("<!--styles-->",()=>styles)
    .replace("<!--script-->",()=>"<script>"+outputFiles[0].text+"</script>");
}
