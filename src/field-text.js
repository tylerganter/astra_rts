import {BASE_INCOME,ROSTER,SITE_INCOME} from "./battle.js";
import {decimal,t} from "./i18n.js";
import {magicName,seconds,unitHint,unitName} from "./terms.js";

const $=id=>document.getElementById(id);
const label=(id,text,tip)=>{
  $(id).setAttribute("aria-label",text);
  if(tip) $(id).dataset.tip=tip;
};

export const economyTip=()=>t(
  "Your castle earns "+BASE_INCOME+" gold/s. Each bridge flag or grove you hold uncontested adds "+decimal(SITE_INCOME)+" gold/s.",
  "Il castello rende "+BASE_INCOME+" oro/s. Ogni bandiera o bosco d’oro che controlli senza nemici vicini aggiunge "+decimal(SITE_INCOME)+" oro/s."
);
export const startHint=()=>t("Move a squad or recruit to start","Muovi una squadra o recluta per iniziare");
export function goldBreakdown(b) {
  const income=b.income(b.player);
  const bonus=income-BASE_INCOME;
  const blocked=b.towers.filter(s=>s.side===b.player && s.contested).length*SITE_INCOME;
  const base=t(`Castle +${BASE_INCOME}/s · Groves and flags +${decimal(bonus)}/s`,
    `Castello +${BASE_INCOME}/s · Boschi e bandiere +${decimal(bonus)}/s`);
  if(blocked) return base+t(`. Drive off raiders to recover ${decimal(blocked)} gold/s.`,
    `. Respingi gli assalitori per recuperare ${decimal(blocked)} oro/s.`);
  return base+t(`. Each new site adds ${decimal(SITE_INCOME)} gold/s.`,`. Ogni nuovo sito rende ${decimal(SITE_INCOME)} oro/s in più.`);
}
export function cardTip(type,locked,build) {
  const s=ROSTER[type],rank=s.castle===2?"II":"I";
  const requirement=locked?t("Requires Castle ","Richiede Castello ")+rank+" · ":"";
  return unitName(type)+" · "+requirement+s.cost+t(" gold · "," oro · ")+seconds(build)+t(" to train · "," di addestramento · ")+unitHint(type);
}
export function aimLabel(aim) {
  const rally=aim==="rally";
  $("aim").querySelector("button").setAttribute("aria-label",rally
    ? t("Cancel rally placement","Annulla il punto di raduno") : t("Cancel spell","Annulla incantesimo"));
  const allies=["heal","ward","siege","current","tidepool","kindle"].includes(aim);
  $("aim").querySelector("span").textContent=!aim ? "" : rally
    ? t("Tap where new squads should gather","Tocca il punto di raduno")
    : aim==="watch"?t("Place your Watch Jelly","Posiziona la Medusa vedetta")
    : magicName(aim)+" · "+(allies ? t("Tap near allies","Tocca vicino agli alleati")
      : t("Tap a spot","Tocca un punto"));
}

// Relabel the existing controls in place. No battle, camera or selection changes.
export function fieldText(game) {
  document.title=document.querySelector("h1").textContent=t("AI is getting ridiculous!","L’IA sta esagerando!");
  label("world",t("Battlefield","Campo di battaglia"));
  label("field",t("Select squads and issue orders here","Seleziona le squadre e impartisci ordini"));
  const home=t("Center on your castle","Centra sul tuo castello");
  label("homeView",home,home+" • Home");
  $("treasure").dataset.tip=t("Gold • ","Oro • ")+economyTip();
  const timer=$("clock").parentElement;
  timer.dataset.tip=economyTip();
  timer.setAttribute("aria-label",t("Battle time and gold income","Tempo di battaglia ed entrate in oro"));
  timer.setAttribute("aria-description",timer.dataset.tip);
  label("pause",t("Settings","Impostazioni"),game.session?t("Settings • Space","Impostazioni • Spazio"):
    t("Settings & pause • Space","Impostazioni e pausa • Spazio"));
  label("mini",t("Minimap, tap or drag to move the camera","Minimappa, tocca o trascina per spostare la visuale"));
  for(const [id,text] of [["in",t("Zoom in","Ingrandisci")],["out",t("Zoom out","Riduci")]]) label(id,text,text);
  const recruit=t("Recruit troops","Recluta truppe");
  label("barracks",recruit);
  label("actions",t("Orders and powers","Ordini e poteri"));
  $("all").dataset.short=t("All","Tutte");
  label("attack",t("Attack keep","Attacca il castello"),t("March on the enemy keep • F","Marcia sul castello nemico • F"));
  $("attack").querySelector("b").textContent=t("Attack","Attacca");
  $("attack").querySelector("span").textContent=t(" keep"," il castello");
  label("hold",t("Hold position","Mantieni la posizione"),t("Stop and guard this position • H","Fermati e difendi la posizione • H"));
  $("hold").querySelector("span").textContent=t("Hold","Difendi");
  label("clear",t("Clear selection","Annulla selezione"),
    t("Clear selection • Backspace or Delete","Deseleziona • Backspace o Canc"));
  label("sitePanel",t("Site","Postazione"));
  label("closeSite",t("Dismiss site","Chiudi il pannello della postazione"));
  $("buildTower").firstChild.textContent=t("Build tower ","Costruisci torre ");
  aimLabel(game.aim);
  $("tip").hidden=true;
  $("toast").classList.remove("show");
}
