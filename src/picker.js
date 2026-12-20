import {MAPS,mapFor} from "./maps.js";
import {routes} from "./trails.js";
import {REALMS,rosterFor,CINDER_FURY} from "./battle.js";
import {unitName,stageName} from "./terms.js";
import {t} from "./i18n.js";

export const mapName=id=>{const map=mapFor(id);return t(map.name,map.it)};
export const factionName=id=>REALMS[id];
export const trait=id=>[
  t("Regain 4 HP/s after 5s without damage. The dragon burns groups from above.","Dopo 5 s senza danni recuperi 4 PV/s. Il drago incendia i nemici dall’alto."),
  t("Spot enemies and groves 2 tiles farther away. The moth captures twice as fast.","Visuale estesa di 2 caselle. La falena conquista i siti in metà tempo."),
  t("Ground troops move 12% faster. The Leviathan swims past bridges and stops charges.","Truppe di terra più veloci del 12%. Il Leviatano nuota e ferma le cariche."),
  t(`Melee hits ${CINDER_FURY}% harder below half health and 10% harder vs. castles. The Titan crushes towers.`,`In mischia +${CINDER_FURY}% sotto metà vita e +10% contro i castelli. Il Titano abbatte le torri.`)
][id];
export const crestClass=id=>"magic faction"+id+(id===0?" lion":id===1?" wolf":"");
const portrait=(id,type)=>'<i class="portrait '+type+'Art" data-faction="'+id+'" aria-hidden="true"></i>';

const palettes={
  prism:["#59318e","#231849","#49eedc","#216bbd","#3ebdda"],
  fork:["#3c4675","#1f153f","#49eedc","#216bbd","#3ebdda"],
  isle:["#67407d","#341654","#49eedc","#216bbd","#3ebdda"],
  fen:["#23576b","#122f49","#89ffde","#136d9d","#56edfa"],
  crown:["#834567","#421d48","#ecc5fb","#414296","#9196ff"],
  rift:["#403992","#21184d","#dcacff","#4444c3","#669fff"]
};

// Paint a tactical miniature from the same crossing data that drives movement.
// The shapes show the paths, bridges and neutral sites without spoiling discoveries.
function thumbnail(m) {
  const [ground,forest,bank,deep,stream]=palettes[m.slug];
  const {scale,channels}=m, keep=m.keepX/scale;
  let svg='<svg viewBox="0 0 60 36" aria-hidden="true"><rect width="60" height="36" fill="'+ground+'"/><g transform="translate(30 18)">';
  const add=(path,fill,stroke="none",width=.45)=>{svg+='<path d="'+path+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>'};
  for (const d of [1,-1]) {
    let trees="";
    for(let i=-30;i<=30;i+=2.1) {
      const y=d*(16.4+1.4*Math.cos(i*.57+d));
      trees+="M"+(i-2)+" "+(d*20)+"Q"+i+" "+(y-d*5)+" "+(i+3)+" "+(d*20);
    }
    add(trees,forest);
  }
  if(scale>1) {
    for(const {start,end,paths} of routes(m)) {
      const a=start/scale,b=end/scale,bend=(b-a)/3;
      for(const {z,rise} of paths) {
        const u=z/scale,v=(z+rise)/scale;
        add("M"+a+" "+u+"C"+(a+bend)+" "+u+" "+(b-bend)+" "+v+" "+b+" "+v,"none","#ffd2af",.55);
      }
    }
  } else {
    for(const d of [1,-1]) for(const lane of channels[d===1?0:channels.length-1].lanes)
      add("M"+(-keep*d)+" 0Q"+(-18*d)+" "+lane.z+" 0 "+lane.z,"none","#ffd2af",.55);
  }
  for(const c of channels) {
    const x=c.x/scale,w=c.width*.8/scale;
    const river="M"+x+" -19c"+(-4/scale)+" 8 "+(3/scale)+" 11 0 18s"+(3/scale)+" 11 0 21";
    add(river,"none",forest,w+1.6);add(river,"none",bank,w+.5);
    add(river,"none",deep,w-.7);add(river,"none",stream,w*.4);
    for(const l of c.lanes) add("M"+(x-c.edge/scale-.9)+" "+(l.z/scale-1.3)+"h"+(c.width/scale+1.8)+"v2.6h-"+(c.width/scale+1.8)+"z",l.main?"#ffe572":"#e7b6f8","#341650",.65);
  }
  for (const site of m.sites) if (!site.hidden) {
    const x=site.x/scale,z=site.z/scale;
    add("M"+x+" "+(z-2)+"l1.6 2 -1.6 2 -1.6 -2z","#ffed65","#321541",.55);
  }
  for(const sign of [-1,1]) add("M"+(sign*keep-3)+" 3v-6h1.7v2h.65v-3h1.4v3h.65v-2H"+(sign*keep+3)+"v6z",sign===1?"#ff84ba":"#5bffd4","#24123b",.85);
  return svg+"</g></svg>";
}

const largeName=()=>t("Large · 4×","Grandi · 4×");
const advisory=()=>'<span class="mapHint">'+t("Best on desktop or tablet.","Meglio su computer o tablet.")+'</span>';
function mapMarkup(map,editable) {
  if(!editable) return '<p class="mapReadout">'+mapName(map)+
    (mapFor(map).scale>1?" · 4×"+advisory():"")+'</p>';
  return '<div class="mapHead"><h3 id="mapHeading">'+t("Battlefield","Mappa")+'</h3>'+
    '<div id="mapSizes" role="group" aria-label="'+t("Map size","Dimensioni della mappa")+'">'+
    '<button type="button" data-scale="1" aria-controls="mapChoices">'+t("Classic","Classiche")+'</button>'+
    '<button type="button" data-scale="2" aria-controls="mapChoices">'+largeName()+'</button></div></div>'+
    '<div class="choices" id="mapChoices" role="group" aria-labelledby="mapHeading"></div>'+
    '<p class="mapSummary dim" aria-live="polite"><span id="mapInfo"></span> '+advisory()+'</p>';
}

export function choicePanel({faction=0,map=0,onFaction,onMap}) {
  const panel=document.createElement("div");
  panel.className="choicePanel";
  panel.innerHTML='<h3>'+t("Your faction","La tua fazione")+'</h3><div class="choices" id="realms">'+REALMS.map((name,id)=>
    '<button type="button" data-faction="'+id+'"><span><i class="'+crestClass(id)+'"></i></span><strong>'+name+'</strong></button>').join("")+
    '</div><div id="stageInfo" aria-live="polite"></div>'+
    mapMarkup(map,onMap);
  function wire(selector,initial,render,callback) {
    const buttons=[...panel.querySelectorAll(selector)];
    function draw(index) {
      buttons.forEach((button,i)=>{
        button.classList.toggle("chosen",index===i);
        button.setAttribute("aria-pressed",String(i===index));
      });
      render(index);
    }
    buttons.forEach((button,i)=>button.onclick=()=>{draw(i);callback?.(i)});
    draw(initial);
  }
  wire("#realms button",faction,id=>{
    const units=rosterFor(id).slice(-2);
    panel.querySelector("#stageInfo").innerHTML='<div class="signature">'+units.map(type=>portrait(id,type)).join("")+
      '</div><div><strong>'+stageName(id)+'</strong> · '+units.map(unitName).join(" + ")+'<p>'+trait(id)+'</p></div>';
  },onFaction);
  if(onMap) {
    // Switch the three cards as a group, remembering each size's last
    // selection while browsing. Only the active group can receive focus.
    const chosen=new Map([[mapFor(map).scale,map]]);
    wire("#mapSizes button",mapFor(map).scale-1,index=>{
      const scale=index+1,maps=MAPS.filter(m=>m.scale===scale);
      panel.querySelector("#mapChoices").innerHTML=maps.map(m=>
        '<button type="button" data-map="'+m.id+'">'+thumbnail(m)+'<strong>'+mapName(m.id)+'</strong></button>').join("");
      panel.querySelector(".mapSummary").classList.toggle("large",scale>1);
      wire("#mapChoices button",Math.max(0,maps.findIndex(m=>m.id===chosen.get(scale))),i=>{
        const m=maps[i];
        chosen.set(scale,m.id);
        panel.querySelector("#mapInfo").textContent=t(m.description,m.descriptionIt);
      },i=>onMap(maps[i].id));
    },index=>onMap(chosen.get(index+1)));
  }
  return panel;
}
