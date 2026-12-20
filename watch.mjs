import {readdirSync, statSync} from "node:fs";
import {spawn} from "node:child_process";
let busy=false,pending=false,last="";
function rebuild(){
  if(busy){pending=true;return}
  busy=true;
  const child=spawn(process.execPath,["build.mjs"],{stdio:"inherit"});
  child.once("exit",()=>{
    busy=false;
    if(pending){pending=false;rebuild()}
  });
}
function scan(){
  const files=["build.mjs",...["src","assets"].flatMap(base=>readdirSync(base).map(name=>base+"/"+name))];
  const stamp=files.map(name=>statSync(name,{throwIfNoEntry:false})?.mtimeMs).join();
  if(stamp!==last){last=stamp;rebuild()}
}
scan();setInterval(scan,400);
