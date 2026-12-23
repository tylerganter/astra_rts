import {paletteSlots} from "./team-colors.js";
import {MAGIC,MAX_SQUADS,ROSTER,STAGES,UPGRADES} from "./battle.js";
import {isItalian,t} from "./i18n.js";

export const seconds=value=>t(value+"s",String(value).replace(".",",")+" s");

// Keep the simulation and duel protocol language independent. Resolve labels
// when drawing the UI so a language change never requires restarting a match.
const units={
  briar:["Briar","Cura gli alleati vicini. Al livello 3 rimuove veleno, fuoco e maledizioni delle frecce. Al 5 intrappola i nemici tra i rovi."],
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
  heal:["Fioritura",`Restore up to ${MAGIC.heal.healing} HP to each wounded ally in range now.`,`Cura subito fino a ${MAGIC.heal.healing} PV a ogni alleato ferito nell’area.`],
  watch:["Medusa vedetta","Reveals an area until destroyed. Cast again to replace it.","Svela la zona finché non viene distrutta. Rievocala per sostituirla."],
  scout:["Lanterna magica","See through the shroud, even deep behind enemy lines.","Svela la zona anche oltre le linee nemiche."],
  mirage:["Allucinazioni","Marked foes miss their first attack, then every other one as they move.","Le illusioni seguono i nemici, che mancano un colpo su due dal primo."],
  roots:["Radici avvolgenti","Trap enemy ground troops and damage them over time.","Immobilizza e ferisce le truppe nemiche a terra."],
  rain:["Pioggia acida","Slow enemies and burn them with every drop.","Rallenta i nemici e li brucia a ogni goccia."],
  meteor:["Meteora","Smash enemy squads after a short delay. Aim ahead of them.","Colpisce i nemici dopo un breve ritardo. Anticipa le loro mosse."],
  stampede:["Carica di lumache","A wave of snails hits ground troops once and knocks them back.","Un’onda di lumache colpisce e respinge i nemici a terra."],
  swarm:["Falene spettrali","Damage enemies, slow them and weaken their attacks.","Ferisce e rallenta i nemici, indebolendo i loro attacchi."],
  ward:["Scudo stellare","Shield allies in range. They take half damage wherever they go.","Proteggi gli alleati nell’area. Subiscono metà danni ovunque vadano."],
  solar:["Soffio solare","Burn enemies and make their castle more vulnerable to attack.","Brucia i nemici e rende il castello più vulnerabile agli attacchi."],
  eclipse:["Eclissi totale","Silence enemy towers and castles. Weaken troops in the dark.","Ferma il fuoco di torri e castelli nemici. Indebolisce le truppe nel buio."],
  current:["Corrente","Marked allies move 60% faster and attack 20% faster anywhere.","Gli alleati si muovono il 60% più in fretta e attaccano il 20% più spesso."],
  undertow:["Risacca","Drag ground troops inward, slowing and damaging them.","Trascina le truppe di terra al centro, rallentandole e ferendole."],
  tidepool:["Fonte di perle","The spring heals 19 HP/s and clears poison, burns, arrow curses and slows.","La fonte cura 19 PV/s e rimuove veleno, ustioni, maledizioni delle frecce e rallentamenti."],
  tempest:["Maelstrom","Drown out enemy towers and castle bolts. Slow and hurt their troops.","Blocca il fuoco di torri e castelli. Rallenta e ferisce le truppe nemiche."],
  kindle:["Forgia solare","Allies you mark deal 35% more damage, even on the move.","Gli alleati potenziati infliggono il 35% di danni in più ovunque."],
  cinders:["Velo di sabbia","Scorch enemies with hot sand. The burn lingers as they flee.","La sabbia rovente brucia i nemici anche durante la fuga."],
  anvil:["Martello celeste","Smash the ground after 2 seconds, stunning troops for 2 seconds.","Dopo 2 secondi colpisce il suolo e stordisce le truppe per 2 secondi."],
  volcano:["Tempesta di sabbia","Three blasts of hot sand batter enemy troops and weaken their castle walls.","Tre raffiche di sabbia rovente feriscono i nemici e indeboliscono le mura del castello."],
  siege:["Coro d’assedio","Marked allies carry the chorus and deal 2.7× damage to castles.","Il coro segue gli alleati e moltiplica per 2,7 i danni ai castelli."]
};
const upgrades={weapon:"Corpo a corpo",arrow:"Frecce",armor:"Armatura",castle:"Castello"};
const arrows=[
  [["Thorn arrows","Frecce spinose"],["Venom arrows","Frecce avvelenate"]],
  [["Moon arrows","Frecce lunari"],["Hex arrows","Frecce maledette"]],
  [["Static arrows","Frecce elettriche"],["Lightning arrows","Frecce folgoranti"]],
  [["Ember arrows","Frecce di brace"],["Fire arrows","Frecce di fuoco"]]
];

export const colorName=(b,side)=>[t("green","verde"),t("pink","rosa"),t("blue","blu"),t("yellow","giallo")][paletteSlots(b.factions)[side]];
export const unitName=type=>t(ROSTER[type].name,units[type][0]);
export const unitHint=type=>t(ROSTER[type].hint,units[type][1]);
export const stageName=side=>t(STAGES[side],stages[side]);
// Short enough for a portrait phone while placing a spell.
export const magicCue=id=>({
  heal:t("+"+MAGIC.heal.healing+" HP now","+"+MAGIC.heal.healing+" PV subito"),
  mirage:t("Foes miss 1 in 2","Un colpo a vuoto su due"),
  current:t("Faster allies","Accelera alleati"),
  kindle:t("+35% damage","+35% danni"),
  ward:t("Allies take ½ damage","Danni subiti −50%"),
  siege:t("2.7× vs castles","2,7× ai castelli"),
  stampede:t("Knockback","Respinta"),
  roots:t("Pin troops","Immobilizza"),
  swarm:t("Slow and weaken","Rallenta e indebolisci"),
  tidepool:t("Cleanse and heal","Purifica e cura"),
  anvil:t("Stun in 2s","Stordisci tra 2 s"),
  undertow:t("Pull inward","Attira i nemici"),
  volcano:t("Three blasts","Tre raffiche"),
  eclipse:t("Silence defenses","Blocca le difese"),
  tempest:t("Silence and slow","Blocca e rallenta"),
  solar:t("Burn and breach","Brucia e sfonda"),
  cinders:t("Burn troops","Ustiona i nemici"),
  rain:t("Slow and burn","Rallenta e brucia"),
  scout:t("Reveal area","Svela la zona")
})[id]??t("Tap a spot","Tocca un punto");
export const magicName=id=>t(MAGIC[id].name,spells[id][0]);
export const magicHint=id=>t(spells[id][1],spells[id][2]);
export const upgradeName=id=>t(UPGRADES[id].name,upgrades[id]);
export const arrowName=(faction,level)=>t(...arrows[faction][level-1]);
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
