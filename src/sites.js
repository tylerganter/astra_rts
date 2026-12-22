import {SITE_INCOME,TOWER} from "./battle.js";
import {t} from "./i18n.js";
import {goldNeeded} from "./terms.js";

const $=id=>document.getElementById(id);
const put=(element,value)=>{if(element.textContent!==value) element.textContent=value};

// The bridge is a public landmark. Only its owner can build a tower.
// Use the same point for the model, the screen target and the bolt emitter.
// In portrait the army crosses vertically. Leave enough room beside the
// deck to tap a tower past the cavalry without clipping the outer flag.
export const postZ=(z,portrait)=>z+(portrait?(Math.sign(z)||1)*2.25:-1.83);
export const FRUIT_HEIGHT=2.56;
export const groveAnchor=({x,z,home},portrait)=>{
  if(portrait) return [x+1.73,z];
  // From a northern gate, move the coin past the front rank. The
  // underlying capture position and its radius stay fixed.
  if(home!==undefined && z<0) return [x+(x>0?-1:1)*2,z+1.36];
  return [x-.86,z-1.3];
};
export const siteAnchor=(site,portrait)=>site.grove?groveAnchor(site,portrait):[site.x,postZ(site.z,portrait)];
const rate=site=>site.contested?t("Income paused","Entrate sospese"):"+"+SITE_INCOME+t(" gold/s"," oro/s");
export const groveName=site=>t("Gold grove","Bosco d’oro")+" · "+rate(site);

export class SitePanel {
  constructor(game) {
    this.game=game;
    this.panel=$("sitePanel");
    this.button=$("buildTower");
    this.defend=$("defendSite");
    $("closeSite").onclick=()=>this.close();
    $("towerPrice").textContent=TOWER.cost;
    this.defend.onclick=()=>{
      // Recheck ownership and selection on release. The site can fall
      // between a finger pressing the shield and the resulting click.
      this.refresh();
      if(this.index===null || this.defend.hidden || this.defend.disabled) return;
      const {x,z}=game.b.towers[this.index];
      this.close();
      game.command({x,z});
    };
    this.button.onclick=()=>{
      const {b,session,blocked}=game;
      if(blocked || b.winner!==null || this.index===null || b.towers[this.index]?.grove) return;
      if(session) session.send({kind:"tower",index:this.index});
      else if(!b.buildTower(b.player,this.index)) return this.refresh();
      this.close();
      game.sound.play("order");
      game.updateUI();
    };
    this.close();
  }
  close() {
    this.index=null;
    this.panel.hidden=true;
    this.game.overlay.rangeSite=null;
  }
  open(site) {
    const {b,now}=this.game;
    if(!site || site.side!==b.player) return;
    this.index=b.towers.indexOf(site);
    this.until=this.game.tutorial?Infinity:now+10;
    this.game.overlay.rangeSite=site;
    this.panel.hidden=false;
    this.refresh();
  }
  refresh() {
    if(this.index===null) return;
    const {b,now,blocked}=this.game;
    const site=b.towers[this.index];
    if(!site || site.side!==b.player || b.winner!==null || now>this.until) return this.close();
    const title=site.grove?t("Gold grove","Bosco d’oro"):site.built?t("Watchtower","Torre di guardia"):t("Bridge flag","Bandiera del ponte");
    if(this.panel.getAttribute("aria-label")!==title) this.panel.setAttribute("aria-label",title);
    this.defend.hidden=!this.game.selected.size;
    this.defend.disabled=blocked;
    const label=t("Defend here","Difendi qui");
    const canRest=site.built && !site.contested;
    if(this.defend.getAttribute("aria-label")!==label || this.defend.dataset.healing!==String(canRest)) {
      this.defend.dataset.healing=String(canRest);
      const hint=canRest?t(`Send squads here to defend and recover ${TOWER.heal} HP/s out of combat`,
        `Invia le squadre a difendere la torre e recuperare ${TOWER.heal} PV/s fuori dal combattimento`):
        t("Send selected squads to defend this site","Invia le squadre selezionate a difendere questa postazione");
      this.defend.setAttribute("aria-label",label);
      this.defend.setAttribute("aria-description",hint);
      this.defend.dataset.tip=hint;
      put(this.defend.querySelector("span"),label);
    }
    const health=site.hp>0?Math.ceil(site.hp)+"/"+site.max+t(" HP"," PV"):"";
    if(site.grove) {
      this.button.hidden=this.button.disabled=true;
      put($("siteName"),groveName(site));
      put($("siteEffect"),site.contested?t("Drive out the raiders!","Respingi gli assalitori!"):
        health);
      return;
    }
    const need=Math.max(0,TOWER.cost-Math.floor(b.gold[b.player]));
    this.button.hidden=site.built || !!site.remaining || (site.contested && !this.defend.hidden);
    this.button.disabled=blocked || site.contested || need>0;
    put($("siteName"),site.built?title:
      site.remaining?t("Building · ","Costruzione · ")+Math.ceil(site.remaining)+"s":
        t("Flag claimed · ","Bandiera presa · ")+rate(site));
    // Short embeds put the build action just above the far keep.
    if(!this.button.hidden) {
      const short=site.contested?t("Contested","Contesa"):
        need?t("Need "+need,"−"+need+" oro"):t("Fire + healing · ","Tiro e cure · ")+TOWER.build+"s";
      if($("siteEffect").dataset.short!==short) $("siteEffect").dataset.short=short;
    }
    put($("siteEffect"),site.contested ?
      (site.remaining?t("Contested · Build paused","Sotto attacco · Lavori fermi"):t("Drive away the attackers!","Respingi gli assalitori!")):
      need && !this.button.hidden ? goldNeeded(need):
        site.built?health+" · "+t(`Heals ${TOWER.heal}/s`,`Cura ${TOWER.heal}/s`):
        t("Sight, fire, healing","Vista, tiro e cure")+" · "+TOWER.build+"s");
  }
}
