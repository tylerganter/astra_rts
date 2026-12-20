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
const spells={
  heal:["Bosco curativo",`Allies in the grove recover ${MAGIC.heal.healing} HP per second.`,`Nel bosco gli alleati recuperano ${MAGIC.heal.healing} PV al secondo.`],
  scout:["Lanterna magica","See through the shroud, even deep behind enemy lines.","Svela la zona anche oltre le linee nemiche."],
  mirage:["Allucinazioni","Enemies in the mist waste every other attack on decoys.","Nella nebbia, i nemici sprecano un attacco su due contro illusioni."],
  roots:["Radici avvolgenti","Trap enemy ground troops and damage them over time.","Immobilizza e ferisce le truppe nemiche a terra."],
  rain:["Pioggia acida","Slow enemies and burn them with every drop.","Rallenta i nemici e li brucia a ogni goccia."],
  meteor:["Meteora","Smash enemy squads after a short delay. Aim ahead of them.","Colpisce i nemici dopo un breve ritardo. Anticipa le loro mosse."],
  stampede:["Carica di lumache","Hurl ground troops back and hurt them on impact.","Respinge e ferisce le truppe nemiche a terra."],
  swarm:["Falene spettrali","Damage enemies, slow them and weaken their attacks.","Ferisce e rallenta i nemici, indebolendo i loro attacchi."],
  ward:["Scudo stellare","Allies in the starlight take half damage.","Gli alleati sotto le stelle subiscono metà dei danni."],
  solar:["Soffio solare","Burn enemies and make their castle more vulnerable to attack.","Brucia i nemici e rende il castello più vulnerabile agli attacchi."],
  eclipse:["Eclissi totale","Silence enemy towers and castles. Weaken troops in the dark.","Ferma il fuoco di torri e castelli nemici. Indebolisce le truppe nel buio."],
  siege:["Coro d’assedio","Allies in the chorus deal extra damage to the enemy castle.","Gli alleati nel coro infliggono più danni al castello nemico."]
};
const upgrades={weapon:"Corpo a corpo",arrow:"Frecce",armor:"Armatura",castle:"Castello"};

export const unitName=type=>t(ROSTER[type].name,units[type][0]);
export const unitHint=type=>t(ROSTER[type].hint,units[type][1]);
export const stageName=side=>t(STAGES[side],stages[side]);
export const magicName=id=>t(MAGIC[id].name,spells[id][0]);
export const magicHint=id=>t(spells[id][1],spells[id][2]);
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
