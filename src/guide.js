import {SIEGE_BONUS,POWER_TIERS,SITE_INCOME,BASE_INCOME,REALMS,CASTLE_SIGHT,TYPES,ROSTER,rosterFor,MAGIC,MAX_SQUADS,UPGRADES,TOWER,BUFF} from "./battle.js";
import {t} from "./i18n.js";
import {unitName,unitHint,stageName,magicName,upgradeName} from "./terms.js";
import {mapName,trait} from "./picker.js";
import {techName} from "./upgrade.js";

const signature=side=>rosterFor(side).slice(TYPES.length);
const strong=text=>`<strong>${text}</strong>`;
const heading=(en,it)=>`<h3>${t(en,it)}</h3>`;
const paragraph=(en,it)=>`<p>${t(en,it)}</p>`;

function troopRow(type,faction) {
  const {cost,build}=ROSTER[type];
  return `<div class="row"><div class="portrait ${type}Art" data-faction="${faction}" aria-hidden="true"></div>
    <span>${strong(unitName(type))} · ${cost} ${t("gold","oro")} · ${build}s<br>${unitHint(type)}</span></div>`;
}

function introduction({b,session}) {
  const {started,winner}=b,player=b.factions[b.player],enemy=b.factions[b.enemy];
  const realm=strong(REALMS[player]);
  const castle=side=>strong(stageName(side));
  const status=winner!=null?t("Battle over.","Battaglia conclusa."):
    session?t("Your duel continues while you read.","Il duello continua mentre leggi."):
    started?t("Your solo battle is paused.","La partita in solitaria è in pausa."):
    t("Your first order, recruit or spell starts the battle.","La battaglia inizia al primo ordine, reclutamento o incantesimo.");
  return `<h2>${t("Field guide","Guida")}</h2>
    <p class="dim">${status}</p>`+
    paragraph(`You command ${realm}. Defend ${castle(player)} and destroy ${castle(enemy)} to win.`,
      `Comandi la fazione ${realm}. Difendi ${castle(player)} e distruggi ${castle(enemy)} per vincere.`)+
    paragraph(trait(player),trait(player))+
    heading(mapName(b.mapId),mapName(b.mapId))+
    paragraph(b.map.description,b.map.descriptionIt)+
    paragraph(`Both sides start with ${BASE_INCOME} gold per second. All six sites start neutral. Two gold groves are hidden. Explore the flanks or cast Lantern Sight to find them. Your map remembers their positions, but you need scouts nearby to see who holds them.`,
      `Entrambi iniziate con ${BASE_INCOME} monete d’oro al secondo. I sei siti sono neutrali e due boschi d’oro sono nascosti. Esplora i fianchi o usa la Lanterna magica per scoprirli. Restano sulla mappa, ma serve un esploratore per sapere chi li controlla.`);
}

function orders(touch) {
  const select=touch?t("tap","tocca"):t("click","fai clic su");
  return heading("Give an order","Dai un ordine")+
    paragraph(`Select a squad, then ${select} the ground to move or an enemy to attack. Use the shield to hold your position.`,
      `Seleziona una squadra, poi ${select} un punto per muoverti o un nemico per attaccare. Usa lo scudo per difendere la posizione.`)+
    paragraph("Select another squad to switch directly. Open your castle, flag or watchtower at any time. Your squads keep their orders.",
      "Seleziona un’altra squadra per passare subito al suo comando. Puoi aprire il tuo castello, una tua bandiera o una tua torre senza cambiare gli ordini delle squadre.")+
    paragraph("Idle squads fight back when shot. They pursue nearby shooters, move onto hostile tower sites or evade fliers they can’t hit. Hold keeps them in place until you issue another order.",
      "Le squadre inattive reagiscono al fuoco. Inseguono i tiratori vicini, avanzano verso le torri nemiche o sfuggono alle creature volanti che non possono colpire. Con Difendi restano ferme fino al prossimo ordine.")+
    paragraph("Enemy squads and their castle disappear in the fog. Send swordsmen to scout. <strong>Attack keep</strong> sends your selected squads to the castle even when it’s hidden.",
      "La nebbia nasconde le squadre e il castello del nemico. Manda gli spadaccini in avanscoperta. Con <strong>Attacca il castello</strong> le squadre selezionate marciano verso il castello anche se è nascosto.")+
    (touch?paragraph("Double-tap a squad to select all of its kind. Press and hold to add or remove one squad. Drag a selected squad to give an order, or drag it onto your castle to regroup. Slide back to cancel. Pinch to zoom, then drag empty ground to pan.",
      "Tocca due volte una squadra per selezionare tutte quelle dello stesso tipo. Tieni premuto per aggiungerne o rimuoverne una. Trascina una squadra selezionata per dare un ordine o trascinala sul tuo castello per farla rientrare. Torna al punto di partenza per annullare. Allarga due dita per ingrandire e trascina il terreno libero per spostare la visuale."):
    paragraph("Double-click a squad to select all of its kind. Drag a box or Shift-click to select several squads. Right-click your castle to regroup or a friendly flag to guard it. Scroll to zoom, then use the arrow keys or Alt-drag to pan.",
      "Fai doppio clic su una squadra per selezionare tutte quelle dello stesso tipo. Traccia un rettangolo o fai clic con Maiusc per selezionarne più di una. Fai clic destro sul tuo castello per far rientrare le squadre o su una tua bandiera per presidiarla. Usa la rotellina per ingrandire. Spostati con le frecce o trascina tenendo premuto Alt."));
}

function training(touch) {
  return heading("Recruit troops","Recluta truppe")+
    paragraph("You start with one squad of swordsmen. All four factions can train all four basic troop types.",
      "Inizi con una squadra di spadaccini. Tutte e quattro le fazioni possono reclutare tutti e quattro i tipi di truppe di base.")+
    (touch?paragraph("Tap a portrait to recruit a squad. Press and hold a portrait to see its strengths and training time.",
      "Tocca un ritratto per reclutare una squadra. Tieni premuto per leggere i punti di forza e il tempo di addestramento."):
    paragraph("Click a portrait to recruit a squad. Hover over it to see its strengths and training time.",
      "Fai clic su un ritratto per reclutare una squadra. Passa il mouse sul ritratto per leggere i punti di forza e il tempo di addestramento."))+
    paragraph(`Squads train one at a time. The timer shows when the next one arrives. The # numbers show the queue order. You can have ${MAX_SQUADS} squads in total, including recruits in training.`,
      `Le squadre si addestrano una alla volta. Il conto alla rovescia indica quando arriverà la prossima. Il numero dopo # indica la posizione in coda. Il limite di ${MAX_SQUADS} squadre include quelle in addestramento.`)+
    paragraph("Open the <strong>squad count</strong> at the top to cancel training for a full refund or set a <strong>rally point</strong>. Only new squads march to that flag.",
      "Apri il <strong>contatore delle squadre</strong> in alto per annullare un addestramento e recuperare tutto l’oro o per fissare un <strong>punto di raduno</strong>. Solo le nuove squadre raggiungono la bandiera.");
}

function upgrades(player) {
  const flying=signature(player)[1],beast=strong(unitName(flying));
  const price=ROSTER[flying].cost,cost=UPGRADES.castle.costs[0];
  const weapon=strong(upgradeName("weapon")),armor=strong(upgradeName("armor"));
  const spark=strong(techName("arrow",1)),acid=strong(techName("arrow",2));
  const castle=strong(upgradeName("castle")),first=strong(techName("castle",1)),sight=CASTLE_SIGHT.join(" → ");
  return heading("Upgrades","Potenziamenti")+
    paragraph("Research one upgrade at a time while your troops train. New equipment applies to current and future squads.",
      "Puoi sviluppare un potenziamento alla volta mentre addestri le truppe. Il nuovo equipaggiamento vale per le squadre attuali e future.")+
    paragraph(`${weapon} adds ${BUFF.weapon}% damage per level to all melee squads. ${armor} adds ${BUFF.armor}% health per level to all squads except archers.`,
      `${weapon} aumenta del ${BUFF.weapon}% per livello i danni di tutte le truppe da mischia. ${armor} aumenta del ${BUFF.armor}% per livello i punti vita di tutte le squadre tranne gli arcieri.`)+
    paragraph(`${spark} boost archer damage by ${BUFF.arrow}%. ${acid} raise the bonus to ${2*BUFF.arrow}% and deal ${BUFF.acid} extra damage per second for ${BUFF.acidDuration} seconds to troops. Each hit restarts the timer.`,
      `Le ${spark} aumentano del ${BUFF.arrow}% i danni degli arcieri. Le ${acid} portano il bonus al ${2*BUFF.arrow}% e infliggono alle truppe ${BUFF.acid} danni extra al secondo per ${BUFF.acidDuration} secondi. Ogni colpo rinnova l’effetto.`)+
    paragraph(`${castle} adds ${BUFF.castle} health, ${BUFF.bolt} bolt damage and ${BUFF.reach} range per level. Sight grows with each level (${sight}).`,
      `Ogni livello di ${castle} aggiunge ${BUFF.castle} punti vita, ${BUFF.bolt} danni per dardo e ${BUFF.reach} di gittata. La visuale aumenta a ogni livello (${sight}).`)+
    paragraph(`Spend ${cost} gold on ${first}. Once it’s ready, recruit a ${beast} for ${price} gold. You can field one at a time.`,
      `Investi ${cost} monete d’oro in ${first}. A lavori finiti puoi reclutare ${player%2?"la":"il"} ${beast} per ${price} monete. Puoi schierare una sola creatura volante alla volta.`);
}

function towersAndSpells() {
  return heading("Groves, flags &amp; watchtowers","Boschi, bandiere e torri")+
    paragraph(`Hold a gold grove or outer bridge flag alone for ${TOWER.capture} seconds to claim it. Each site reveals nearby ground and earns ${SITE_INCOME} extra gold per second. An enemy in the ring stops the income immediately. Take a defended site by clearing the ring and staying to neutralize it, then claim it.`,
      `Presidia un bosco d’oro o la bandiera di un ponte laterale per ${TOWER.capture} secondi senza nemici. Ogni sito rivela la zona e rende ${SITE_INCOME} monete d’oro in più al secondo. Un nemico nel cerchio blocca le entrate. Scaccia i difensori e resta nel cerchio per neutralizzare il sito e poi conquistarlo.`)+
    paragraph("Tap your gold total to check income. To stop a raid, select squads, tap your grove, flag or tower and choose <strong>Defend here</strong>.",
      "Tocca il totale dell’oro per controllare le entrate. Per respingere un’incursione, seleziona le squadre, tocca il tuo bosco, la bandiera o la torre e scegli <strong>Difendi qui</strong>.")+
    paragraph(`Select your flag to build a <strong>watchtower</strong> for ${TOWER.cost} gold. Construction takes ${TOWER.build} seconds and pauses while enemies contest the flag. Towers see farther and shoot nearby enemies. An unopposed squad can tear one down in ${TOWER.dismantle} seconds, then claim the flag.`,
      `Seleziona la tua bandiera e spendi ${TOWER.cost} monete d’oro per costruire una <strong>torre di guardia</strong>. I lavori durano ${TOWER.build} secondi e si fermano se arrivano nemici. Le torri estendono la visuale e colpiscono i nemici vicini. Una squadra incontrastata può demolire una torre in ${TOWER.dismantle} secondi, poi conquistare la bandiera.`)+
    heading("Powers &amp; recovery","Poteri e recupero")+
    paragraph("Your troops earn points for direct hits and kills. The other side gets a quarter of those points. Spells, defensive fire and lingering burns or acid earn none.",
      "Le truppe guadagnano punti con colpi diretti e uccisioni. L’avversario ne riceve un quarto. Gli incantesimi, il fuoco difensivo e i danni prolungati di acido o fuoco non danno punti.")+
    paragraph(`At ${POWER_TIERS.join(" / ")} points, open <strong>Powers</strong> and pick one of two spells. Your choice lasts for the battle. You can cast again after a cooldown. Each tier adds ${SIEGE_BONUS}% damage against castles.`,
      `A ${POWER_TIERS.join(" / ")} punti, apri <strong>Poteri</strong> e scegli uno dei due incantesimi. La scelta dura tutta la battaglia. Puoi riutilizzarlo dopo la ricarica. Ogni livello aggiunge il ${SIEGE_BONUS}% di danni ai castelli.`)+
    paragraph(`Choose a spell, then its target area. Move out of the orange ring before ${strong(magicName("meteor"))} lands in ${MAGIC.meteor.duration}s. Powers can turn a siege, but it takes troops to destroy a castle.`,
      `Scegli un incantesimo e indica il bersaglio. Esci dal cerchio arancione prima che cada ${strong(magicName("meteor"))} dopo ${String(MAGIC.meteor.duration).replace(".",",")}s. I poteri aiutano durante un assedio, ma servono truppe per distruggere un castello.`)+
    paragraph("Wounded squads recover near your castle after four seconds without taking damage.",
      "Vicino al tuo castello le squadre ferite recuperano punti vita dopo quattro secondi senza subire danni.");
}

function settings(session) {
  const invite=!session && (typeof __DUELS__==="undefined" || __DUELS__);
  const create=typeof __STATIC__!=="undefined" && __STATIC__;
  return heading("Settings","Impostazioni")+
    paragraph("Use the gear in the top right to change language, sound or music. Menus pause solo battles. Live duels keep going.",
      "Usa l’ingranaggio in alto a destra per cambiare lingua, audio o musica. I menu mettono in pausa la partita in solitaria. I duelli continuano.")+
    (invite?paragraph(
      `In Settings, choose <strong>Play a friend</strong>${create?" and then <strong>Create room</strong>":""}. Keep the tab open. Have your friend scan the QR code or open the invite link, then choose <strong>Join battle</strong>.`,
      `In Impostazioni scegli <strong>Sfida un amico</strong>${create?" e poi <strong>Crea stanza</strong>":""}. Tieni aperta la scheda. Chiedi al tuo amico di inquadrare il codice QR o aprire il link di invito e scegliere <strong>Entra in battaglia</strong>.`):"");
}

function shortcuts() {
  return heading("Keyboard shortcuts","Scorciatoie da tastiera")+`<p>
    <strong>1–6</strong> ${t("Recruit","Recluta")} · <strong>U</strong> ${t("Upgrades","Potenziamenti")} · <strong>A</strong> ${t("Select all","Seleziona tutto")}<br>
    <strong>F</strong> ${t("Attack keep","Attacca il castello")} · <strong>H</strong> ${t("Hold","Difendi")}<br>
    <strong>P</strong> ${t("Powers","Poteri")} · <strong>Q E D C</strong> ${t("Cast","Lancia")} · <strong>R</strong> ${t("Rally point","Punto di raduno")}<br>
    <strong>Esc</strong> ${t("Cancel","Annulla")} · <strong>${t("Space","Spazio")}</strong> ${t("Settings","Impostazioni")}</p>`;
}

export function guideBody(game) {
  const b=game.b,player=b.factions[b.player],enemy=b.factions[b.enemy];
  const touch=matchMedia("(pointer:coarse)").matches;
  const troops=heading("All factions","Tutte le fazioni")+TYPES.map(type=>troopRow(type,player)).join("")+
    [...new Set([player,enemy])].map(id=>heading(REALMS[id]+" only","Solo "+REALMS[id])+
      (id===enemy && id!==player?paragraph(trait(id),trait(id)):"")+
      signature(id).map(type=>troopRow(type,id)).join("")).join("");
  return introduction(game)+orders(touch)+training(touch)+troops+upgrades(player)+towersAndSpells()+
    settings(game.session)+(touch?"":shortcuts());
}
