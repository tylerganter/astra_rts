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
  jelly:["Medusa campana","Scarica un fulmine su due nemici e li rallenta. Perfetta per inseguire le truppe in fuga."],
  leviathan:["Leviatano","Sorvola i fiumi. Le onde rallentano interi gruppi e spezzano le cariche della cavalleria."],
  smith:["Fabbri di cenere","I martelli sfondano le porte e stordiscono per poco le truppe di terra. Sono lenti."],
  phoenix:["Fenice","Vola veloce e incendia anche le truppe vicine al bersaglio. Attenzione agli arcieri."],
  moth:["Falena lunare","Sorvola il fiume e rallenta le prede con la luce della luna. Evita gli arcieri."]
};
const stages=["Forte di Wildwave","Sala di Roseglass","Guglia di Perla","Fornace Nera"];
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
  current:["Corrente","Allies in the current move 60% faster and attack 20% faster.","Nella corrente gli alleati si muovono il 60% più in fretta e attaccano il 20% più spesso."],
  undertow:["Risacca","Drag ground troops inward, slowing and damaging them.","Trascina le truppe di terra al centro, rallentandole e ferendole."],
  tidepool:["Fonte di perle","Cleanse corrosion, fire and slows. Restore 19 HP per second.","Rimuove acido, fiamme e rallentamenti. Cura 19 PV al secondo."],
  tempest:["Maelstrom","Drown out enemy towers and castle bolts. Slow and hurt their troops.","Blocca il fuoco di torri e castelli. Rallenta e ferisce le truppe nemiche."],
  kindle:["Forgia di guerra","Empower nearby allies to deal 35% more damage.","Gli alleati vicini infliggono il 35% di danni in più."],
  cinders:["Velo di brace","Burn enemies and leave a lingering fire as they flee.","Incendia i nemici. Le fiamme continuano a bruciare anche durante la fuga."],
  anvil:["Martello celeste","Smash the ground after 2 seconds, stunning troops for 2 seconds.","Dopo 2 secondi colpisce il suolo e stordisce le truppe per 2 secondi."],
  volcano:["Caldera","Erupt three times. Enemies caught inside take damage and castle walls weaken.","Tre eruzioni feriscono i nemici e indeboliscono le mura del castello."],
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
