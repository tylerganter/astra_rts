import {MAPS,mapFor} from "./maps.js";
import {REALMS,rosterFor} from "./battle.js";
import {unitName,stageName} from "./terms.js";
import {t} from "./i18n.js";

export const mapName=id=>{const map=mapFor(id);return t(map.name,map.it)};
export const factionName=id=>REALMS[id];
export const trait=id=>[
  t("Recover 4 HP/s away from home after 5s without taking damage.","Recuperi 4 PV/s lontano dal castello dopo 5 s senza subire danni."),
  t("See 2 tiles farther and uncover hidden groves from farther away.","Vedi 2 caselle più lontano e scopri i boschi nascosti da più lontano."),
  t("Ground squads move 12% faster. Strike first or slip away.","Le truppe di terra si muovono il 12% più in fretta. Colpisci per primo o fuggi."),
  t("Melee squads hit 20% harder below half health and deal 10% more to castles.","Sotto metà vita infliggi il 20% di danni in più in mischia. +10% ai castelli in mischia.")
][id];
export const crestClass=id=>"magic faction"+id+(id===0?" lion":id===1?" wolf":"");
const portrait=(id,type)=>'<i class="portrait '+type+'Art" data-faction="'+id+'" aria-hidden="true"></i>';

// Paint a tactical miniature from the same crossing data that drives movement.
// The shapes show the paths, bridges and neutral sites without spoiling discoveries.
function thumbnail(m) {
  const colors=[["#59318e","#231849","#8affcc"],["#3c4675","#1f153f","#c5f584"],["#67407d","#341654","#ffabe9"]][m.id];
  let svg='<svg viewBox="0 0 60 36" aria-hidden="true"><rect width="60" height="36" fill="'+colors[0]+'"/><g transform="translate(30 18)">';
  const add=(path,fill,stroke="none",width=.45)=>{svg+='<path d="'+path+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>'};
  for (const d of [1,-1]) {
    for(let i=-30;i<=30;i+=2.1) {
      const y=d*(16.4+1.4*Math.cos(i*.57+d));
      add("M"+(i-2)+" "+(d*20)+"Q"+i+" "+(y-d*5)+" "+(i+3)+" "+(d*20),colors[1]);
    }
    for(const lane of m.channels[d===1?0:m.channels.length-1].lanes)
      add("M"+(-21*d)+" 0Q"+(-18*d)+" "+lane.z+" 0 "+lane.z,"none","#ffd2af",.55);
  }
  for(const c of m.channels) {
    const x=c.x,w=c.width*.8;
    const river="M"+x+" -19c-4 8 3 11 0 18s3 11 0 21";
    add(river,"none",colors[1],w+1.6);add(river,"none","#49eedc",w+.5);
    add(river,"none","#216bbd",w-.7);add(river,"none","#3ebdda",w*.4);
    for(const l of c.lanes) add("M"+(x-c.edge-.9)+" "+(l.z-1.3)+"h"+(c.width+1.8)+"v2.6h-"+(c.width+1.8)+"z",l.main?"#ffe572":"#e7b6f8","#341650",.65);
  }
  for (const site of m.sites) if (!site.hidden) {
    const x=site.x,z=site.z;
    add("M"+x+" "+(z-2)+"l1.6 2 -1.6 2 -1.6 -2z","#ffed65","#321541",.55);
  }
  for(const sign of [-1,1]) add("M"+(sign*22-3)+" 3v-6h1.7v2h.65v-3h1.4v3h.65v-2H"+(sign*22+3)+"v6z",sign===1?"#ff84ba":"#5bffd4","#24123b",.85);
  return svg+"</g></svg>";
}

export function choicePanel({faction=0,map=0,onFaction,onMap}) {
  const panel=document.createElement("div");
  panel.className="choicePanel";
  panel.innerHTML='<h3>'+t("Your faction","La tua fazione")+'</h3><div class="choices" id="realms">'+REALMS.map((name,id)=>
    '<button type="button" data-faction="'+id+'"><span><i class="'+crestClass(id)+'"></i></span><strong>'+name+'</strong></button>').join("")+
    '</div><div id="stageInfo" aria-live="polite"></div>'+
    (onMap?'<h3>'+t("Battlefield","Campo di battaglia")+'</h3><div class="choices" id="mapChoices">'+MAPS.map(m=>
      '<button type="button" data-map="'+m.id+'">'+thumbnail(m)+'<strong>'+mapName(m.id)+'</strong></button>').join("")+
      '</div><p id="mapInfo" class="dim" aria-live="polite"></p>':'<p class="mapReadout">'+mapName(map)+'</p>');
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
  if (onMap) wire("#mapChoices button",map,id=>{
    const m=mapFor(id);
    panel.querySelector("#mapInfo").textContent=t(m.description,m.descriptionIt);
  },onMap);
  return panel;
}
