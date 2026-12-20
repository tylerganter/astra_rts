import {TOWER} from "./battle.js";
import {t} from "./i18n.js";
import {goldNeeded} from "./terms.js";

const $=id=>document.getElementById(id);
const put=(element,value)=>{if(element.textContent!==value) element.textContent=value};

// The site is a public landmark. Only its owner can turn it into a tower.
// Use the same point for the model, the screen target and the bolt emitter.
// In portrait the army crosses vertically. Leave enough room beside the
// deck to tap a tower past the cavalry without clipping the outer flag.
export const postZ=(z,portrait)=>z+(portrait?Math.sign(z)*2.25:-1.83);

export class SitePanel {
  constructor(game) {
    this.game=game;
    this.panel=$("sitePanel");
    this.button=$("buildTower");
    $("closeSite").onclick=()=>this.close();
    $("towerPrice").textContent=TOWER.cost;
    this.button.onclick=()=>{
      const {b,session,blocked}=game;
      if(blocked || b.winner!==null || this.index===null) return;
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
    this.until=now+10;
    this.game.overlay.rangeSite=site;
    this.panel.hidden=false;
    this.refresh();
  }
  refresh() {
    if(this.index===null) return;
    const {b,now,blocked}=this.game;
    const site=b.towers[this.index];
    if(!site || site.side!==b.player || b.winner!==null || now>this.until) return this.close();
    const need=Math.max(0,TOWER.cost-Math.floor(b.gold[b.player]));
    this.button.hidden=site.built || !!site.remaining;
    this.button.disabled=blocked || site.contested || need>0;
    put($("siteName"),site.built?t("Watchtower","Torre di guardia"):
      site.remaining?t("Building · ","Costruzione · ")+Math.ceil(site.remaining)+"s":
        t("Flag claimed · +1 gold/s","Bandiera presa · +1 oro/s"));
    put($("siteEffect"),site.contested ?
      (site.remaining?t("Contested · Build paused","Sotto attacco · Lavori fermi"):t("Drive away the attackers!","Respingi gli assalitori!")):
      need && !this.button.hidden ? goldNeeded(need):
        t("Extra sight and ranged fire","Più visuale e tiro a distanza")+(this.button.hidden?"":" · "+TOWER.build+"s"));
  }
}
