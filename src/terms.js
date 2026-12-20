import {MAGIC,MAX_SQUADS,ROSTER,STAGES,UPGRADES} from "./battle.js";
import {isItalian,t} from "./i18n.js";

// Keep the simulation and duel protocol language independent. Resolve labels
// when drawing the UI so a language change never requires restarting a match.
const units={
  sword:["Spadaccini","Esploratori economici e fragili. Falciano i picchieri ma temono le cariche della cavalleria."],
  pike:["Picchieri","Infilza la cavalleria in carica e colpisci chi vola basso. Tieni lontani gli spadaccini."],
  horse:["Cavalleria","Prendi la rincorsa per travolgere gli spadaccini. Evita le picche."],
  bow:["Arcieri","Abbatti le creature volanti da lontano. Proteggi gli arcieri dagli attacchi corpo a corpo."],
  sage:["Rospo saggio","Sputa magia e ogni quattro secondi cura gli alleati vicini, tranne gli altri saggi."],
  dragon:["Drago solare","Sorvola il fiume e sputa fuoco sui gruppi di nemici. Evita gli arcieri."],
  spore:["Sporino","Lancia spore esplosive sulle formazioni compatte. Tieni lontana la cavalleria."],
  moth:["Falena lunare","Sorvola il fiume e rallenta le prede con la luce della luna. Evita gli arcieri."]
};
const stages=["Forte di Wildwave","Sala di Roseglass"];
const spells={meteor:"Meteora",heal:"Cura"};
const upgrades={weapon:"Corpo a corpo",arrow:"Frecce",armor:"Armatura",castle:"Castello"};

export const unitName=type=>t(ROSTER[type].name,units[type][0]);
export const unitHint=type=>t(ROSTER[type].hint,units[type][1]);
export const stageName=side=>t(STAGES[side],stages[side]);
export const magicName=id=>t(MAGIC[id].name,spells[id]);
export const upgradeName=id=>t(UPGRADES[id].name,upgrades[id]);
export const goldNeeded=n=>t("Need "+n+" more gold",n===1?"Ti manca 1 moneta":"Ti mancano "+n+" monete");

export function recruitMessage(message) {
  if(!message || !isItalian()) return message;
  switch(message) {
    case "Battle ended": return "Battaglia conclusa";
    case "Unavailable to this faction": return "Unità non disponibile per questa fazione";
    case "Upgrade your castle to unlock this unit": return "Potenzia il castello per sbloccare questa unità";
    case "Only one flying beast at a time": return "Puoi schierare una sola creatura volante alla volta";
    case "All "+MAX_SQUADS+" squad slots are in use": return "Hai raggiunto il limite di "+MAX_SQUADS+" squadre";
  }
  const shortage=message.match(/^Need (\d+) more gold$/);
  if(shortage) return goldNeeded(Number(shortage[1]));
  const type=Object.keys(ROSTER).find(id=>message===ROSTER[id].name+" is already training");
  return type?unitName(type)+" già in addestramento":message;
}
