import {MAGIC, ROSTER, ECLIPSE} from "./battle.js";
import {t} from "./i18n.js";
import {magicName,unitHint,unitName} from "./terms.js";

const $=id=>document.getElementById(id);
const label=(id,text,tip)=>{
  $(id).setAttribute("aria-label",text);
  if(tip) $(id).dataset.tip=tip;
};

export const eclipseTip=()=>t(
  "Eclipse at "+ECLIPSE.start/60+":00 · A damaged castle loses "+ECLIPSE.loss+" HP for each squad it loses.",
  "Eclissi al minuto "+ECLIPSE.start/60+":00 · Un castello danneggiato perde "+ECLIPSE.loss+" PV per ogni squadra caduta."
);
export function cardTip(type) {
  return unitName(type)+" · "+ROSTER[type].build+t("s to train · ","s di addestramento · ")+unitHint(type);
}
export function aimLabel(aim) {
  const rally=aim==="rally";
  $("aim").querySelector("button").setAttribute("aria-label",rally
    ? t("Cancel rally placement","Annulla il punto di raduno") : t("Cancel spell","Annulla incantesimo"));
  $("aim").querySelector("span").textContent=rally
    ? t("Tap where new squads should gather","Tocca il punto di raduno")
    : aim==="meteor" ? t("Tap where the meteor should land","Tocca il bersaglio della meteora")
    : t("Tap where to heal your squads","Tocca la zona da curare");
}

// Relabel the existing controls in place. No battle, camera or selection changes.
export function fieldText(game) {
  document.title=document.querySelector("h1").textContent=t("AI is getting ridiculous!","L’IA sta esagerando!");
  label("world",t("Battlefield","Campo di battaglia"));
  label("field",t("Select squads and issue orders here","Seleziona le squadre e impartisci ordini"));
  document.querySelector(".wealth").dataset.tip=t(
    "Gold • Train squads and buy upgrades. Each bridge flag adds one gold per second.",
    "Oro • Recluta squadre e acquista potenziamenti. Ogni bandiera conquistata rende 1 oro al secondo.");
  const timer=$("clock").parentElement;
  timer.dataset.tip=eclipseTip();
  timer.setAttribute("aria-description",timer.dataset.tip);
  label("pause",t("Settings","Impostazioni"),game.session?t("Settings • Space","Impostazioni • Spazio"):
    t("Settings & pause • Space","Impostazioni e pausa • Spazio"));
  label("mini",t("Minimap, tap to focus","Minimappa, tocca per centrare la visuale"));
  for(const [id,text] of [["in",t("Zoom in","Ingrandisci")],["out",t("Zoom out","Riduci")]]) label(id,text,text);
  const recruit=t("Recruit troops","Recluta truppe");
  label("barracks",recruit);
  $("caption").querySelector("span").textContent=recruit;
  label("actions",t("Orders and spells","Ordini e incantesimi"));
  for(const id of Object.keys(MAGIC)) {
    const name=magicName(id),duration=MAGIC[id].cd;
    const description=id==="meteor"?t(" [Q] • Strike enemy squads in an area."," [Q] • Colpisci le squadre nemiche in un’area."):
      t(" [E] • Restore health to nearby allied squads."," [E] • Cura le squadre alleate vicine.");
    label(id,t("Cast ","Lancia ")+name,name+description+t(" "+duration+"s recharge."," Ricarica in "+duration+"s."));
  }
  $("all").dataset.short=t("All","Tutte");
  label("attack",t("Attack keep","Attacca il castello"),t("March on the enemy keep • F","Marcia sul castello nemico • F"));
  $("attack").querySelector("b").textContent=t("Attack","Attacca");
  $("attack").querySelector("span").textContent=t(" keep"," il castello");
  label("hold",t("Hold position","Mantieni la posizione"),t("Stop and guard this position • H","Fermati e difendi la posizione • H"));
  $("hold").querySelector("span").textContent=t("Hold","Difendi");
  label("clear",t("Clear selection","Annulla selezione"));
  label("sitePanel",t("Bridge flag","Bandiera del ponte"));
  label("closeSite",t("Dismiss bridge flag","Chiudi il pannello del ponte"));
  $("buildTower").firstChild.textContent=t("Build tower ","Costruisci torre ");
  aimLabel(game.aim);
  $("tip").hidden=true;
  $("toast").classList.remove("show");
}
