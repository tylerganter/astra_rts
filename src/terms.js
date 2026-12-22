import {paletteSlots} from "./team-colors.js";
import {MAGIC,MAX_SQUADS,ROSTER,STAGES,UPGRADES} from "./battle.js";
import {isItalian,t} from "./i18n.js";

export const seconds=value=>t(value+"s",String(value).replace(".",",")+" s");

// Keep the simulation and duel protocol language independent. Resolve labels
// when drawing the UI so a language change never requires restarting a match.
const units={
  briar:["Briar","Cura gli alleati vicini. Al livello 3 rimuove acido e fuoco. Al 5 intrappola i nemici tra i rovi."],
  vesper:["Vesper","Colpisce fino a tre nemici. Al livello 3 ruba vita ai feriti. Al 5 sfugge alla morte una volta per reclutamento."],
  marina:["Marina","Nuota e intrappola un nemico in una bolla. Al livello 3 ne cattura tre. Al 5 evoca un vortice."],
  khepri:["Khepri","Protegge gli alleati con la sabbia. Al livello 3 abbatte le mura. Al 5 evoca una tempesta solare."],
  sword:["Spadaccini","Esploratori economici e fragili. Falciano i picchieri ma temono le cariche della cavalleria."],
  pike:["Picchieri","Infilza la cavalleria in carica e colpisci chi vola basso. Tieni lontani gli spadaccini."],
  horse:["Cavalleria","Travolgi spadaccini e arcieri per atterrarli. Evita le picche."],
  bow:["Arcieri","Abbatti le creature volanti da lontano. Proteggi gli arcieri dagli attacchi corpo a corpo."],
  sage:["Rospo saggio","Sputa magia e ogni quattro secondi cura gli alleati vicini, tranne gli altri saggi."],
  dragon:["Drago solare","Sorvola il fiume e sputa fuoco sui gruppi di nemici. Evita gli arcieri."],
  spore:["Sporino","Lancia spore esplosive sulle formazioni compatte. Tieni lontana la cavalleria."],
  jelly:["Medusa campana","Scarica un fulmine su due nemici e li rallenta. Perfetta per inseguire le truppe in fuga."],
  leviathan:["Leviatano","Nuota veloce nei fiumi. Le onde rallentano i gruppi e fermano le cariche. A terra è vulnerabile in mischia."],
  smith:["Titano della rupe","Sfonda le porte, infligge danni doppi alle difese dei siti e stordisce gruppi di nemici. Teme chi vola."],
  phoenix:["Uccello del sole","Veloce e fragile. Incendia gruppi di nemici da vicino. Evita picchieri e arcieri."],
  moth:["Falena lunare","Conquista i siti indifesi in metà tempo. Sorvola i fiumi e rallenta chi la insegue."]
};
const stages=["Forte di Wildwave","Sala di Roseglass","Guglia di Perla","Rupe del Sole"];
const spells={
  heal:["Bosco curativo",`Allies in the grove recover ${MAGIC.heal.healing} HP per second.`,`Nel bosco gli alleati recuperano ${MAGIC.heal.healing} PV al secondo.`],
  watch:["Medusa vedetta","Reveals an area until destroyed. Cast again to replace it.","Svela la zona finché non viene distrutta. Rievocala per sostituirla."],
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
  current:["Corrente","Allies in the current move 60% faster and attack 20% faster.","Nella corrente, movimento +60% e attacchi +20%."],
  undertow:["Risacca","Drag ground troops inward, slowing and damaging them.","Trascina le truppe di terra al centro, rallentandole e ferendole."],
  tidepool:["Fonte di perle","Cleanse corrosion, fire and slows. Restore 19 HP per second.","Rimuove acido, fiamme e rallentamenti. Cura 19 PV al secondo."],
  tempest:["Maelstrom","Drown out enemy towers and castle bolts. Slow and hurt their troops.","Blocca il fuoco di torri e castelli. Rallenta e ferisce le truppe nemiche."],
  kindle:["Forgia solare","Empower nearby allies to deal 35% more damage.","Gli alleati vicini infliggono il 35% di danni in più."],
  cinders:["Velo di sabbia","Scorch enemies with hot sand. The burn lingers as they flee.","La sabbia rovente brucia i nemici anche durante la fuga."],
  anvil:["Martello celeste","Smash the ground after 2 seconds, stunning troops for 2 seconds.","Dopo 2 secondi colpisce il suolo e stordisce le truppe per 2 secondi."],
  volcano:["Tempesta di sabbia","Three blasts of hot sand batter enemy troops and weaken their castle walls.","Tre raffiche di sabbia rovente feriscono i nemici e indeboliscono le mura del castello."],
  siege:["Coro d’assedio","Allies in the chorus deal extra damage to the enemy castle.","Gli alleati nel coro infliggono più danni al castello nemico."]
};
const upgrades={weapon:"Corpo a corpo",arrow:"Frecce",armor:"Armatura",castle:"Castello"};

export const colorName=(b,side)=>[t("green","verde"),t("pink","rosa"),t("blue","blu"),t("yellow","giallo")][paletteSlots(b.factions)[side]];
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
    case "Capture a site or earn your first power": return "Conquista un sito o guadagna il primo potere";
    case "Hero already in battle": return "Eroe già in campo";
    case "Battle ended": return "Battaglia conclusa";
    case "Unavailable to this faction": return "Unità non disponibile per questa fazione";
    case "Upgrade your castle to unlock this unit": return "Potenzia il castello per sbloccare questa unità";
    case "Only one champion at a time": return "Puoi schierare un solo campione alla volta";
    case "All "+MAX_SQUADS+" squad slots are in use": return "Hai raggiunto il limite di "+MAX_SQUADS+" squadre";
  }
  const shortage=message.match(/^Need (\d+) more gold$/);
  if(shortage) return goldNeeded(Number(shortage[1]));
  const type=Object.keys(ROSTER).find(id=>message===ROSTER[id].name+" is already training");
  return type?unitName(type)+" già in addestramento":message;
}
