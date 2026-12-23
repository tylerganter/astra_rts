import {HERO_TYPES,HEROES,REVIVAL_COST,REVIVAL_TIME} from "./heroes.js";
import {arrowStats} from "./arrows.js";
import {SIEGE_BONUS,POWER_TIERS,CAMP,SITE_INCOME,BASE_INCOME,REALMS,CASTLE_SIGHT,TYPES,ROSTER,rosterFor,squadTrainingTime,MAGIC,MAX_SQUADS,UPGRADES,TOWER,BUFF} from "./battle.js";
import {decimal,t} from "./i18n.js";
import {colorName,seconds,unitName,unitHint,stageName,magicName,upgradeName} from "./terms.js";
import {mapName,trait} from "./picker.js";
import {techName} from "./upgrade.js";
import {powerKeys,recruitKeys} from "./shortcuts.js";

const signature=faction=>rosterFor(faction).slice(TYPES.length);
const strong=text=>`<strong>${text}</strong>`;
const heading=(en,it=en)=>`<h3>${t(en,it)}</h3>`;
const paragraph=(en,it=en)=>`<p>${t(en,it)}</p>`;

function troopRow(type,faction,castle=0) {
  const {cost}=ROSTER[type],build=squadTrainingTime(type,castle);
  return `<div class="row"><div class="portrait ${type}Art" data-faction="${faction}" aria-hidden="true"></div>
    <span>${strong(unitName(type))} · ${cost} ${t("gold","oro")} · ${seconds(build)}<br>${unitHint(type)}</span></div>`;
}

function introduction({b,session}) {
  const {started,winner}=b,player=b.factions[b.player],enemy=b.factions[b.enemy];
  const realm=strong(REALMS[player]);
  const count=b.map.sites.length;
  const sites=count===6?t("six","sei"):count===8?t("eight","otto"):count;
  const castle=faction=>strong(stageName(faction));
  const color=side=>strong(colorName(b,side));
  const scouting=strong(magicName(player===2?"watch":"scout"));
  const hidden=b.map.sites.filter(g=>g.hidden).length;
  const yours=color(b.player),theirs=color(b.enemy);
  const status=winner!=null?t("Battle over.","Battaglia conclusa."):
    session && b.multi?t("The battle continues while you read.","La partita continua mentre leggi."):
    session?t("Your duel continues while you read.","Il duello continua mentre leggi."):
    started?t("Your solo battle is paused.","La partita in solitaria è in pausa."):
    t("Select your swordsmen and send them to a grove. Your first order starts the battle and your castle begins earning gold.",
      "Seleziona gli spadaccini e mandali in un bosco. Al primo ordine inizia la battaglia e il castello comincia a produrre oro.");
  return `<h2>${t("Field guide","Guida")}</h2>
    <p class="dim">${status}</p>`+
    (b.teams?paragraph(`You command ${realm} in ${yours}. Your ally, ${strong(REALMS[b.factions[b.partner]])} in ${color(b.partner)}, has a white diamond. Tap the ally crest to visit their castle.`,
      `Comandi ${realm} in ${yours}. Un rombo bianco indica il tuo alleato, ${strong(REALMS[b.factions[b.partner]])} in ${color(b.partner)}. Tocca il suo stemma per vedere il suo castello.`)+
    paragraph("You share vision and victory. Each player controls their own squads, gold and upgrades. A captured site pays its owner. Destroy both enemy castles to win, even if one of yours has fallen.",
      "Condividete visuale e vittoria. Ogni giocatore gestisce le proprie squadre, l’oro e i potenziamenti. Un sito paga chi lo conquista. Distruggete entrambi i castelli nemici per vincere, anche se uno dei vostri è caduto."):
    b.multi?paragraph(`You command ${realm} in ${yours}. Protect ${castle(player)}. The last castle standing wins.`,
      `Comandi la fazione ${realm}, in ${yours}. Proteggi ${castle(player)}. Vince l’ultimo castello rimasto in piedi.`)+
    paragraph("Select squads and use <strong>Attack keep</strong> to choose a rival by crest, color and starting position. If your keep falls, tap a surviving crest to watch the rest of the battle.",
      "Seleziona le squadre e usa <strong>Attacca il castello</strong> per scegliere un rivale in base allo stemma, al colore e alla posizione iniziale. Se il tuo castello cade, tocca uno stemma rimasto per seguire la partita."):
    player===enemy?paragraph(`Both armies belong to ${realm}. Defend your ${yours} castle (${castle(player)}) and destroy the ${theirs} one to win.`,
      `Entrambi comandate la fazione ${realm}. Difendi il tuo castello ${yours} (${castle(player)}) e distruggi quello ${theirs} per vincere.`):
    paragraph(`You command ${realm} in ${yours}. Defend your castle (${castle(player)}) and destroy the enemy castle (${castle(enemy)}) to win.`,
      `Comandi la fazione ${realm}, in ${yours}. Difendi il tuo castello (${castle(player)}) e distruggi quello avversario (${castle(enemy)}) per vincere.`))+
    paragraph(trait(player))+
    heading(mapName(b.mapId))+
    paragraph(b.map.description,b.map.descriptionIt)+
    (b.map.scale>1?paragraph(
      "Drag the minimap to look around without changing your orders. The yellow frame shows your view. Tap your faction crest to return home.",
      "Trascina sulla minimappa per esplorare senza cambiare gli ordini. Il riquadro giallo indica la tua visuale. Tocca lo stemma della tua fazione per tornare alla base."):"")+
    paragraph(`Each castle earns ${BASE_INCOME} gold per second. All ${sites} sites start neutral. ${hidden} gold groves are hidden. Look for rings of amber mushrooms. Send a squad or cast ${scouting} to see which clearings hold gold. Discovered groves stay on your map. Scout them again to check who holds them.`,
      `Ogni castello rende ${BASE_INCOME} monete d’oro al secondo. ${count===8?"Gli":"I"} ${sites} siti sono neutrali e ${hidden} boschi d’oro sono nascosti. Cerca i cerchi di funghi color ambra. Manda una squadra o usa la ${scouting} per scoprire quali radure nascondono oro. I boschi scoperti restano sulla mappa. Esplorali di nuovo per sapere chi li controlla.`);
}

function orders(touch,large) {
  const select=touch?t("tap","tocca"):t("click","fai clic su");
  return heading("Give an order","Dai un ordine")+
    paragraph(`Select a squad, then ${select} the ground to move or an enemy to attack. Use the shield to hold your position.`,
      `Seleziona una squadra. Poi ${select} un punto per spostarla o ${select} un nemico per attaccarlo. Usa lo scudo per difendere la posizione.`)+
    paragraph("Select another squad to switch directly. Open your castle, flag or watchtower at any time. Your squads keep their orders.",
      "Seleziona un’altra squadra per passare subito al suo comando. Puoi aprire il tuo castello, una tua bandiera o una tua torre senza cambiare gli ordini delle squadre.")+
    (touch?paragraph("Double-tap a squad to select all of its kind. <strong>Press and hold</strong> a squad to add it to your group, or hold again to remove it. Drag empty ground to pan.",
      "Tocca due volte una squadra per selezionare tutte quelle dello stesso tipo. <strong>Tieni premuto</strong> su una squadra per aggiungerla al gruppo. Ripeti per rimuoverla. Trascina il terreno libero per spostare la visuale."):"")+
    (touch?paragraph("With troops selected, tap an enemy’s badge to attack it. A red crosshair marks your target. Tap × to clear the selection, then tap an enemy to inspect it.",
      "Con le truppe selezionate, tocca il simbolo di un nemico per attaccarlo. Un mirino rosso indica il bersaglio. Tocca × per deselezionare le truppe, poi tocca un nemico per esaminarlo."):"")+
    paragraph("Idle squads help nearby allies under attack. They follow your orders first. Hold keeps them in place until your next order. Under fire, they fight back, charge hostile towers or evade fliers they can’t hit.",
      "Le squadre inattive aiutano gli alleati vicini sotto attacco. I tuoi ordini hanno la precedenza. Con Difendi restano ferme fino al prossimo ordine. Se colpite, contrattaccano, assaltano le torri o evitano le creature volanti che non possono colpire.")+
    paragraph("Enemy squads and their castle disappear in the fog. Send swordsmen to scout. <strong>Attack keep</strong> sends your selected squads to the castle even when it’s hidden.",
      "La nebbia nasconde le squadre e il castello del nemico. Manda gli spadaccini in avanscoperta. Con <strong>Attacca il castello</strong> le squadre selezionate marciano verso il castello anche se è nascosto.")+
    (large?(touch?paragraph("Drag open ground or use two fingers to move the camera, even at the widest zoom.",
      "Trascina il terreno libero o usa due dita per spostare la visuale anche con lo zoom al minimo."):
      paragraph("Hold the right mouse button and drag to pan, even at the widest zoom.",
      "Trascina con il tasto destro del mouse per spostare la visuale anche con lo zoom al minimo.")):"")+
    (touch?paragraph("Drag a selected squad to give an order, or drag it onto your castle to regroup. Slide back to cancel. Pinch to zoom.",
      "Trascina una squadra selezionata per dare un ordine o trascinala sul tuo castello per farla rientrare. Torna al punto di partenza per annullare. Allarga o avvicina due dita per regolare lo zoom."):
    paragraph("Double-click a squad to select all of its kind. Drag a box or Shift-click to select several squads. Right-click your castle to regroup or a friendly flag to guard it. Scroll to zoom. Pan with WASD, the arrow keys or Alt-drag.",
      "Fai doppio clic su una squadra per selezionare tutte quelle dello stesso tipo. Traccia un rettangolo o fai clic con Maiusc per selezionarne più di una. Fai clic destro sul tuo castello per far rientrare le squadre o su una tua bandiera per presidiarla. Usa la rotellina per ingrandire. Spostati con WASD, con le frecce o trascinando con Alt premuto."));
}

function groups(touch) {
  return heading("Save a group","Salva un gruppo")+
    paragraph("With squads selected, press <strong>+</strong> beside the group badges to save them. Press a number to select the survivors without changing their orders.",
      "Seleziona le squadre e premi <strong>+</strong> accanto ai gruppi per salvarle. Premi un numero per selezionare le squadre superstiti senza cambiare gli ordini.")+
    (touch?paragraph("Hold a number to replace its group with your selection. To remove the group, clear your selection first, then hold the number.",
      "Tieni premuto un numero per sostituire il gruppo con le squadre selezionate. Per eliminare il gruppo, deseleziona tutto e tieni premuto il numero."):
    paragraph("Use <strong>Shift + 1–4</strong> to save or replace a group. Press its number to recall it. To remove a group, clear your selection and right-click its number.",
      "Usa <strong>Maiusc + 1–4</strong> per salvare o sostituire un gruppo. Premi il numero per richiamarlo. Per eliminarlo, deseleziona tutto e fai clic destro sul numero."));
}

function training(touch) {
  return heading("Recruit troops","Recluta truppe")+
    paragraph("You start with one squad of swordsmen and no gold. All four factions can train all four basic troop types.",
      "Inizi con una squadra di spadaccini e senza oro. Tutte e quattro le fazioni possono reclutare tutti e quattro i tipi di truppe di base.")+
    (touch?paragraph("Tap a portrait to recruit a squad. Press and hold a portrait to see its strengths and training time.",
      "Tocca un ritratto per reclutare una squadra. Tieni premuto per leggere i punti di forza e il tempo di addestramento."):
    paragraph("Click a portrait to recruit a squad. Hover over it to see its strengths and training time.",
      "Fai clic su un ritratto per reclutare una squadra. Passa il mouse sul ritratto per leggere i punti di forza e il tempo di addestramento."))+
    paragraph(`Squads train one at a time. Heroes have a separate timer, so you can train both at once. The # numbers show the queue order. You can have ${MAX_SQUADS} squads in total, including recruits in training.`,
      `Le squadre si addestrano una alla volta. L’eroe ha un timer separato e può arrivare mentre addestri le truppe. Il numero dopo # indica la posizione in coda. Il limite di ${MAX_SQUADS} squadre include quelle in addestramento.`)+
    paragraph("Open the <strong>squad count</strong> at the top to cancel training for a full refund or set a <strong>rally point</strong>. Tap the destination in your current view, even far from home. Only new recruits march there.",
      "Apri il <strong>contatore delle squadre</strong> in alto per annullare un addestramento e recuperare tutto l’oro o per fissare un <strong>punto di raduno</strong>. Tocca la destinazione nella visuale attuale, anche lontano dal castello. Solo le nuove reclute la raggiungeranno.");
}

function charge(touch) {
  return heading("Cavalry charges","Cariche di cavalleria")+
    paragraph(touch?"Give riders room to build speed, then tap <strong>the ground beyond</strong> a line of swords or archers to ride through it. Tap an enemy badge to circle back and finish the fight.":
      "Give riders room to build speed, then click <strong>the ground beyond</strong> a line of swords or archers to ride through it. Click an enemy badge to circle back and finish the fight.",
      touch?"Lascia spazio per la rincorsa, poi tocca <strong>il terreno oltre</strong> la fila di spadaccini o arcieri per travolgerla. Tocca lo stemma nemico per tornare all’attacco dopo la carica.":
      "Lascia spazio per la rincorsa, poi fai clic <strong>sul terreno oltre</strong> la fila di spadaccini o arcieri per travolgerla. Fai clic sullo stemma nemico per tornare all’attacco dopo la carica.")+
    paragraph("Wounded riders can knock a squad down. Healthy riders with upgraded weapons can wipe out unarmored swordsmen. Braced pikes stop the charge.",
      "Anche i cavalieri feriti possono atterrare una squadra. A piena salute e con armi potenziate possono eliminare gli spadaccini senza armatura. Le picche schierate fermano la carica.");
}

function heroes(player,opponents) {
  const hero=HEROES[HERO_TYPES[player]];
  return heading("Heroes","Eroi")+
    paragraph(`Claim any flag or grove, or earn ${POWER_TIERS[0]} combat points, to unlock your hero on the last card. Pay ${hero.cost} gold to recruit in ${hero.build} seconds. Your hero takes one squad slot. Tap the portrait again to select and center the hero.`,
      `Conquista una bandiera o un bosco, oppure ottieni ${POWER_TIERS[0]} punti battaglia per sbloccare l’eroe sull’ultima carta. Il reclutamento costa ${hero.cost} oro e dura ${hero.build} secondi. L’eroe occupa un posto. Tocca di nuovo il ritratto per selezionarlo e centrare la visuale.`)+
    paragraph(`A broken heart warns you below one third health. Fight near your hero and capture new sites to earn experience. Heroes use their abilities automatically and grow stronger through level 5. After a fall, revive for ${REVIVAL_COST} gold in ${REVIVAL_TIME} seconds with all experience intact. Each battle starts fresh.`,
      `Un cuore spezzato indica che resta meno di un terzo della salute. Combatti vicino all’eroe e conquista nuovi siti per ottenere esperienza. Gli eroi usano le abilità in automatico e crescono fino al livello 5. Richiama un eroe caduto in ${REVIVAL_TIME} secondi per ${REVIVAL_COST} oro mantenendo tutta l’esperienza. Ogni partita riparte da zero.`)+
    [player,...opponents].map(f=>{
      const type=HERO_TYPES[f];
      return `<div class="heroEntry"><div class="portrait ${type}Art" aria-hidden="true"></div>
        <span>${strong(unitName(type))} · ${REALMS[f]}<br>${unitHint(type)}</span></div>`;
    }).join("");
}

function arrowGuide(faction) {
  const first=strong(techName("arrow",1,faction)),second=strong(techName("arrow",2,faction));
  const a=arrowStats(faction,1),b=arrowStats(faction,2);
  const damage=t(`${first} give archers +${a.bonus}% direct damage. ${second} raise the bonus to +${b.bonus}%.`,
    `Le ${first} aumentano del ${a.bonus}% i danni diretti degli arcieri. Le ${second} portano il bonus al ${b.bonus}%.`);
  let effect;
  switch(faction) {
    case 0:
      effect=t(`Poison drains ${a.poison} or ${b.poison} HP/s from troops and heroes for ${seconds(a.venomTime)}. Only one dose applies. Hits of equal strength refresh it.`,
        `Il veleno toglie ${a.poison} o ${b.poison} PV/s a truppe ed eroi per ${seconds(a.venomTime)}. I colpi di pari forza rinnovano l’effetto senza sommare i danni.`);
      break;
    case 1:
      effect=t(`The curse cuts the attack damage of troops and heroes by ${a.weakness}% or ${b.weakness}% for ${seconds(a.hexTime)}. Only the strongest reduction applies.`,
        `Per ${seconds(a.hexTime)} gli attacchi di truppe ed eroi colpiti infliggono il ${a.weakness}% o il ${b.weakness}% di danni in meno. Vale solo la riduzione più forte.`);
      break;
    case 2:
      effect=t(`A bolt jumps from a squad or hero to one more within ${decimal(a.reach)} tiles for ${a.arc} or ${b.arc} damage. The bolt leaves movement speed unchanged.`,
        `Una scarica passa da una squadra o da un eroe a un altro nemico entro ${decimal(a.reach)} caselle, infliggendogli ${a.arc} o ${b.arc} danni senza rallentarlo.`);
      break;
    case 3:
      effect=t(`Against buildings the total bonus is +${a.bonus+a.structure}% or +${b.bonus+b.structure}%. Troops and heroes burn for ${a.burn} HP/s over ${seconds(a.burnTime)} or ${seconds(b.burnTime)}.`,
        `Contro gli edifici il bonus totale è del ${a.bonus+a.structure}% o del ${b.bonus+b.structure}%. Il fuoco toglie ${a.burn} PV/s a truppe ed eroi per ${seconds(a.burnTime)} o ${seconds(b.burnTime)}.`);
      break;
  }
  const rate=ROSTER.bow.structureRate*100;
  return paragraph(`Arrows deal ${rate}% of base damage to castles, watchtowers and other sites before bonuses.`,
    `Contro castelli, torri e altri siti le frecce infliggono il ${rate}% dei danni base prima dei bonus.`)+
    paragraph(damage+" "+effect);
}

function upgrades(player) {
  const [special,champion]=signature(player),beast=strong(unitName(champion)),expert=strong(unitName(special));
  const [cost,finalCost]=UPGRADES.castle.costs,price=ROSTER[champion].cost;
  const second=strong(techName("castle",2));
  const weapon=strong(upgradeName("weapon")),armor=strong(upgradeName("armor"));
  const castle=strong(upgradeName("castle")),first=strong(techName("castle",1)),sight=CASTLE_SIGHT.join(" → ");
  return heading("Upgrades","Potenziamenti")+
    paragraph("Research runs alongside recruitment. Prepay one more upgrade, even the next level of the same branch. Cancel it before it starts for a full refund. Equipment applies to current and future squads. Heroes improve by leveling up.",
      "La ricerca continua mentre recluti. Puoi pagare in anticipo un altro potenziamento, anche il livello successivo dello stesso ramo. Annullalo prima che inizi per riavere tutto l’oro. L’equipaggiamento vale per le squadre attuali e future. Gli eroi migliorano salendo di livello.")+
    paragraph(`${weapon} adds ${BUFF.weapon}% damage per level to melee squads except heroes. ${armor} adds ${BUFF.armor}% health per level to all squads except archers and heroes.`,
      `Ogni livello di ${weapon} aumenta del ${BUFF.weapon}% i danni in mischia delle squadre, esclusi gli eroi. Ogni livello di ${armor} aumenta del ${BUFF.armor}% i punti vita di tutte le squadre tranne arcieri ed eroi.`)+
    arrowGuide(player)+
    paragraph(`${castle} adds ${BUFF.castle} health, ${BUFF.bolt} damage and ${BUFF.reach} range per level. At level one, twin arrow towers fire volleys that also hit nearby ground troops. Level two adds a lookout. Sight increases at both levels (${sight}).`,
      `Ogni livello di ${castle} aggiunge ${BUFF.castle} punti vita, ${BUFF.bolt} danni per colpo e ${BUFF.reach} di gittata. Al primo livello, due torri gemelle scagliano raffiche di frecce che colpiscono anche le truppe di terra vicine al bersaglio. Al secondo si aggiunge una torre di vedetta. La visuale aumenta a ogni livello (${sight}).`)+
    paragraph(`${first} cuts squad training time by ${BUFF.training}%. ${second} cuts it by ${2*BUFF.training}% in total. Queued squads get the bonus immediately and keep their progress. Hero summons and revivals take the same time as before.`,
      `${first} riduce del ${BUFF.training}% i tempi di addestramento delle squadre. Con ${second} la riduzione totale è del ${2*BUFF.training}%. Le squadre in coda mantengono i progressi e ricevono subito il bonus. I tempi di reclutamento e richiamo degli eroi restano invariati.`)+
    paragraph(`${first} (${cost} gold) unlocks ${expert} for ${ROSTER[special].cost} gold. ${second} (${finalCost} gold) unlocks ${beast} for ${price} gold. You can field one champion at a time.`,
      `${first} (${cost} oro) sblocca ${expert} per ${ROSTER[special].cost} oro. ${second} (altri ${finalCost} oro) sblocca ${beast} per ${price} oro. Puoi schierare un solo campione alla volta.`);
}

function towersAndSpells(touch,tide) {
  return heading("Groves, flags &amp; watchtowers","Boschi, bandiere e torri")+
    paragraph(`Hold a gold grove or bridge flag alone for ${TOWER.capture} seconds to claim it. Each claim reveals ${decimal(TOWER.siteSight)} tiles around it and earns ${decimal(SITE_INCOME)} extra gold per second. An enemy in the ring stops the income immediately. Every claimed site gains a ${TOWER.wardHP} HP guard. Order a squad to attack the site. Once the guard falls, the squad moves in to claim it.`,
      `Presidia un bosco d’oro o la bandiera di un ponte per ${TOWER.capture} secondi senza nemici. Ogni sito rivela il terreno entro ${decimal(TOWER.siteSight)} caselle e rende ${decimal(SITE_INCOME)} monete d’oro in più al secondo. Un nemico nel cerchio blocca le entrate. Ogni sito conquistato ottiene una difesa da ${TOWER.wardHP} PV. Ordina a una squadra di attaccarlo. Abbattute le difese, la squadra avanza per conquistarlo.`)+
    paragraph(`Build one <strong>forward camp</strong> at a grove for ${CAMP.cost} gold. After ${CAMP.build}s your next ${CAMP.charges} basic squads arrive there and follow your rally flag. Train and pay for them as usual. Specialists, champions and heroes always arrive at the castle.`,
      `Costruisci un <strong>campo avanzato</strong> in un bosco per ${CAMP.cost} oro. Dopo ${CAMP.build} s le prossime ${CAMP.charges} squadre base arriveranno lì e seguiranno la bandiera di raduno. Addestrale e pagale come sempre. Specialisti, campioni ed eroi arrivano sempre al castello.`)+
    paragraph("Choose <strong>Use castle</strong> at the camp to save its remaining uses. A raid pauses construction and sends new squads home. Losing the grove destroys the camp.",
      "Scegli <strong>Usa il castello</strong> al campo per conservare gli utilizzi rimasti. Le incursioni fermano i lavori e deviano i rinforzi al castello. Se perdi il bosco, perdi il campo.")+
    paragraph(`${touch?"Tap":"Click"} your gold total to check income. To stop a raid, select squads, open your grove, flag or tower and choose <strong>Defend here</strong>.`,
      `${touch?"Tocca il":"Fai clic sul"} totale dell’oro per controllare le entrate. Per respingere un’incursione, seleziona le squadre, apri il tuo bosco, la bandiera o la torre e scegli <strong>Difendi qui</strong>.`)+
    paragraph(`Select your flag to build a <strong>watchtower</strong> for ${TOWER.cost} gold. Construction takes ${TOWER.build} seconds and pauses while enemies contest the flag. Towers see ${TOWER.sight} tiles away and shoot nearby enemies. The tower has ${TOWER.hp} HP. Bring several squads or a Mesa Titan. Defenses start repairing after ${TOWER.repairDelay} seconds without taking damage.`,
      `Seleziona la tua bandiera e spendi ${TOWER.cost} monete d’oro per costruire una <strong>torre di guardia</strong>. I lavori durano ${TOWER.build} secondi e si fermano se arrivano nemici. Le torri vedono fino a ${TOWER.sight} caselle e colpiscono i nemici vicini. La torre ha ${TOWER.hp} PV. Porta più squadre o un Titano della rupe. Le difese iniziano a ripararsi dopo ${TOWER.repairDelay} secondi senza subire danni.`)+
    paragraph(`Fall back to a tower to recover. After ${TOWER.quiet} seconds without taking damage, squads resting within ${TOWER.healRadius} tiles regain ${TOWER.heal} HP per second. Fighting, contesting the tower or hitting it interrupts recovery. Archers can attack from beyond its range.`,
      `Ripiega su una torre per recuperare. Dopo ${TOWER.quiet} secondi senza subire danni, le squadre a riposo entro ${TOWER.healRadius} caselle recuperano ${TOWER.heal} PV al secondo. Il recupero si interrompe in combattimento o se la torre è contesa o sotto attacco. Gli arcieri possono colpirla da fuori portata.`)+
    heading("Powers &amp; recovery","Poteri e recupero")+
    paragraph("Squads earn points for damaging and defeating enemy troops. Healing never increases a squad’s point value. The other side gets a quarter of those points. Spells, defensive fire, burns and poison earn none.",
      "Le squadre guadagnano punti quando feriscono o eliminano truppe nemiche. Le cure non aumentano il valore di una squadra. L’avversario riceve un quarto dei punti. Gli incantesimi, il fuoco difensivo, le ustioni e il veleno non danno punti.")+
    paragraph(`At ${POWER_TIERS.join(" / ")} points, open <strong>Powers</strong> and pick one of two spells. Your choice lasts for the battle. You can cast again after a cooldown. Each tier adds ${SIEGE_BONUS}% damage against castles.`,
      `A ${POWER_TIERS.join(" / ")} punti, apri <strong>Poteri</strong> e scegli uno dei due incantesimi. La scelta dura tutta la battaglia. Puoi riutilizzarlo dopo la ricarica. Ogni livello aggiunge il ${SIEGE_BONUS}% di danni ai castelli.`)+
    paragraph(`Choose a spell, then its target area. When the orange ring appears, you have ${seconds(MAGIC.meteor.duration)} to escape ${strong(magicName("meteor"))}. It takes troops to destroy a castle.`,
      `Scegli un incantesimo e indica il bersaglio. Quando appare il cerchio arancione, hai ${seconds(MAGIC.meteor.duration)} per sfuggire alla ${strong(magicName("meteor"))}. Per distruggere un castello servono le truppe.`)+
    paragraph("Aim at a squad or its badge. Bloom Burst heals the wounded once. Sun Forge, Slipstream, Starlight Ward and Siege Chorus travel with marked allies. Hallucinations follow visible enemies caught in the cast. Late arrivals miss out.",
      "Mira alla squadra o alla sua icona. Fioritura cura i feriti una volta sola. Forgia solare, Corrente, Scudo stellare e Coro d’assedio seguono gli alleati colpiti. Le Allucinazioni seguono i nemici visibili al momento del lancio. Chi entra dopo non riceve l’effetto.")+
    (tide?paragraph(`Tide can summon a <strong>Watch Jelly</strong> instead of Slipstream. It reveals ${MAGIC.watch.radius} tiles, including hidden groves. One per player. Attack it to cut off sight, or cast again to replace yours.`,
      `Tide può evocare una <strong>Medusa vedetta</strong> al posto di Corrente. Rivela ${MAGIC.watch.radius} caselle, inclusi i boschi nascosti. Una per giocatore. Attaccala per togliere la visuale o rievocala per sostituire la tua.`):"")+
    paragraph("Wounded squads recover near your castle after four seconds without taking damage.",
      "Vicino al tuo castello le squadre ferite recuperano punti vita dopo quattro secondi senza subire danni.");
}

function settings(session,multi) {
  const invite=!session && (typeof __DUELS__==="undefined" || __DUELS__);
  const lan=typeof __STATIC__!=="undefined" && !__STATIC__;
  return heading("Settings","Impostazioni")+
    paragraph("Use the gear in the top right to change language, sound or music. Menus pause solo battles. Multiplayer battles keep going.",
      "Usa l’ingranaggio in alto a destra per cambiare lingua, audio o musica. I menu mettono in pausa la partita in solitaria. Le partite multigiocatore continuano.")+
    paragraph("To hide browser tabs and toolbars, choose <strong>Fullscreen</strong> in Settings or use the top-left button on the setup screen. Available on supported browsers.",
      "Per nascondere le schede e le barre del browser, attiva <strong>Schermo intero</strong> nelle impostazioni o usa il pulsante in alto a sinistra prima della partita. Disponibile nei browser compatibili.")+
    (invite && lan?paragraph("For a local duel, use the game server on the same Wi-Fi network.",
      "Per un duello in rete locale, usate il server di gioco sulla stessa rete Wi-Fi."):"")+
    (invite && multi?paragraph("For 2v2, pick Echo Basin and choose 2v2. Guests can join the host’s team or the opposing team. Auto tries the host’s team first.",
      "Per giocare 2v2, scegli Conca dell’eco e poi 2v2. Gli ospiti possono giocare con l’host o contro di lui. Auto prova prima la squadra dell’host.")+
    paragraph(
      "Choose <strong>Invite friends</strong> and <strong>Create room</strong>. Friends can scan the same QR code, pick a faction and choose <strong>Join battle</strong>. A full room starts automatically. The host can fill empty places with bots.",
      "Scegli <strong>Sfida gli amici</strong> e <strong>Crea stanza</strong>. Gli amici possono inquadrare lo stesso codice QR, scegliere la fazione e premere <strong>Entra in battaglia</strong>. Quando la stanza è piena si parte. Chi crea la stanza può riempire i posti liberi con i bot."):
    invite?paragraph(
      "In Settings, choose <strong>Play a friend</strong>. Pick your faction, map and starting side, then <strong>Create room</strong>. Keep this tab open. Your friend can scan the QR code or open the link, pick a faction and select <strong>Join battle</strong>.",
      "In Impostazioni scegli <strong>Sfida un amico</strong>. Scegli fazione, mappa e lato di partenza, poi premi <strong>Crea stanza</strong>. Tieni aperta la scheda. Il tuo amico può inquadrare il codice QR o aprire il link, scegliere una fazione e premere <strong>Entra in battaglia</strong>."):"");
}

function shortcuts() {
  return heading("Keyboard shortcuts","Scorciatoie da tastiera")+`<p>
    <strong>1–4</strong> ${t("Select group","Seleziona gruppo")} · <strong>${t("Shift","Maiusc")} + 1–4</strong> ${t("Save group","Salva gruppo")}<br>
    <strong>${recruitKeys.slice(0,-1).join(" ")}</strong> ${t("Recruit","Recluta")} · <strong>${recruitKeys.at(-1)}</strong> ${t("Hero","Eroe")} · <strong>U</strong> ${t("Upgrades","Potenziamenti")} · <strong>G</strong> ${t("Select all","Seleziona tutto")}<br>
    <strong>F</strong> ${t("Attack keep","Attacca il castello")} · <strong>H</strong> ${t("Hold","Difendi")}<br>
    <strong>P</strong> ${t("Powers","Poteri")} · <strong>${powerKeys.join(" ")}</strong> ${t("Cast","Lancia")} · <strong>R</strong> ${t("Rally point","Punto di raduno")}<br>
    <strong>WASD</strong> ${t("or arrow keys to pan","o frecce per spostare la visuale")}<br>
    <strong>Backspace / ${t("Delete","Canc")}</strong> ${t("Clear selection without leaving fullscreen","Deseleziona senza uscire dallo schermo intero")}<br>
    <strong>Home</strong> ${t("Return to your castle","Torna al castello")} · <strong>Esc</strong> ${t("Cancel","Annulla")} · <strong>${t("Space","Spazio")}</strong> ${t("Settings","Impostazioni")}</p>`;
}

export function guideBody(game) {
  const b=game.b,player=b.factions[b.player],enemy=b.factions[b.enemy];
  const touch=matchMedia("(pointer:coarse)").matches;
  const castle=b.upgrades[b.player].castle;
  const specialists=id=>signature(id).map(type=>troopRow(type,id,id===player?castle:0)).join("");
  const opponents=[...new Set(b.factions)].filter(id=>id!==player);
  const label=!b.multi && player===enemy?t("Both armies","Entrambi gli eserciti"):t("Your army","Il tuo esercito");
  const troops=heading("All factions","Tutte le fazioni")+
    paragraph("Times reflect your castle level. Locked troops and rival specialists show their time at unlock.",
      "I tempi dipendono dal livello del tuo castello. Per le truppe bloccate e gli specialisti avversari vedi il tempo al momento dello sblocco.")+
    TYPES.map(type=>troopRow(type,player,castle)).join("")+
    heading(REALMS[player]+" · "+label)+specialists(player)+
    opponents.map(id=>{
      const ally=b.teams && id===b.factions[b.partner];
      const rival=!ally || b.factions.some((f,i)=>f===id && !b.allied(i,b.player));
      const role=ally?(rival?t("Ally and opponent","Alleato e avversario"):t("Ally","Alleato")):t("Opponent","Avversario");
      return heading(REALMS[id]+" · "+role)+paragraph(trait(id))+specialists(id);
    }).join("");
  return introduction(game)+orders(touch,b.map.scale>1)+groups(touch)+training(touch)+charge(touch)+heroes(player,opponents)+troops+upgrades(player)+towersAndSpells(touch,b.factions.includes(2))+
    settings(game.session,b.multi)+(touch?"":shortcuts());
}
