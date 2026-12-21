import {HERO_XP,heroLevel} from "./heroes.js";
import {POWER_TIERS} from "./battle.js";
import {icon} from "./icons.js";
import {unitName,unitHint} from "./terms.js";
import {t} from "./i18n.js";

const crown='<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M1 5 7.7 10 12 2 16.3 10 23 5 20 17H4ZM4 19H20V22H4Z"/></svg>';
const levelName=level=>t("Level ","Livello ")+level;
const health=u=>Math.ceil(u.hp)+"/"+u.max+t(" HP"," PV");

export const heroLock=()=>t(
  `Capture a flag or grove, or earn ${POWER_TIERS[0]} combat points.`,
  `Conquista una bandiera o un bosco, oppure ottieni ${POWER_TIERS[0]} punti battaglia.`
);
export function heroStatus(type,level) {
  const skills={
    briar:[t("Briarwood balm","Balsamo del bosco"),t("Cleansing flowers","Fiori purificatori"),t("Thorn cage","Gabbia di rovi")],
    vesper:[t("Crescent blades","Lame lunari"),t("Life drain","Risucchio vitale"),t("Nine lives","Nove vite")],
    marina:[t("Bubble snare","Trappola di bolle"),t("Triple tide","Tripla marea"),t("Whirlpool","Vortice")],
    khepri:[t("Sand veil","Velo di sabbia"),t("Stonebreaker","Spaccapietre"),t("Solar storm","Tempesta solare")]
  };
  return unitName(type)+" · "+levelName(level)+(level%2?" · "+skills[type][(level-1)/2]:"");
}

// Once deployed the very same button selects the hero. Keep the accessible
// label, inspection text, XP gauge, and actual cost in sync with the host.
export function refreshHero(game,card,unit,queued) {
  const {b}=game,side=b.player,h=b.heroes[side],type=card.id;
  const mode=unit?"active":h.fallen?"fallen":h.unlocked?"ready":"locked";
  const xp=Math.floor(h.xp),level=heroLevel(h.xp);
  const wounded=!!unit && unit.hp*3<unit.max;
  const key=[mode,xp,queued,wounded,unit?Math.ceil(unit.hp):0].join("-");
  card.classList.toggle("chosen",!!unit && game.selected.has(unit));
  if(card.dataset.hero===key) return;
  card.dataset.hero=key;
  card.classList.toggle("wounded",wounded);
  const changedLevel=card.dataset.mode!==mode || Number(card.dataset.level)!==level;
  card.dataset.mode=mode;
  card.dataset.level=level;
  const price=card.querySelector(".price");
  let status=unitName(type);
  if(unit) {
    const next=HERO_XP[level],prev=HERO_XP[level-1];
    const fraction=next?(h.xp-prev)/(next-prev):1;
    if(changedLevel) price.innerHTML=crown+level;
    card.style.setProperty("--experience",(fraction*100).toFixed(2)+"%");
    status=heroStatus(type,level)+" · "+health(unit)+(wounded?t(" · Low health"," · Salute bassa"):"")+
      " · "+(next?xp+"/"+next+" "+t("XP","PE"):t("Max","Max"))+
      t(" · Select and center"," · Seleziona e centra");
  } else {
    const cost=b.price(side,type);
    price.innerHTML=icon("coin")+cost;
    status=t("Hero","Eroe")+" · "+status+" · ";
    if(mode==="locked") status+=heroLock()+" ";
    if(h.fallen) status+=t("Revive at ","Richiama al ")+levelName(level)+" · ";
    if(queued) status+=t("Training alongside squads","In addestramento insieme alle squadre");
    else status+=cost+t(" gold"," oro")+" · "+b.buildTime(side,type)+"s"+t(" · Squads train separately"," · Addestramento separato dalle squadre");
  }
  card.dataset.tip=status+" · "+unitHint(type);
  card.setAttribute("aria-label",card.dataset.tip);
}

export function heroAction(game,type) {
  const {b}=game,side=b.player;
  const hero=b.army(side).find(u=>u.type===type);
  if(hero) {
    game.select([hero]);
    game.w.focus(hero.x,hero.z);
    game.notify(heroStatus(type,hero.level)+" · "+health(hero),2400);
    return true;
  }
  if(!b.heroes[side].unlocked) {
    game.notify(unitName(type)+" · "+heroLock(),3800);
    // Show an available objective without moving the camera, choosing a
    // squad or starting the match. Never identify an undiscovered site.
    game.overlay.groveHint=game.homeGrove()??null;
    return true;
  }
  return false;
}
