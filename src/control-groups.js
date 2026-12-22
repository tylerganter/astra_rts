import {icon} from "./icons.js";
import {getLanguage,t} from "./i18n.js";
import {groupKeys} from "./shortcuts.js";

export {groupKeys};
const same=(a,b)=>a.length===b.length && a.every(id=>b.includes(id));
const saveLabel=i=>t("Save group ","Salva gruppo ")+groupKeys[i];

// Groups belong to this commander and this battle. Resolve IDs against the
// live army on every recall, including after a fresh multiplayer snapshot.
export class ControlGroups {
  constructor(game) {
    this.game=game;
    this.bar=document.getElementById("controlGroups");
    this.bar.setAttribute("role","group");
    // Clearing a slot can move another badge or the save button under the
    // finger. Suppress the follow-up click across the entire row until a
    // new press. Keyboard activation has no pointer click count.
    this.bar.onpointerdown=e=>{if(e.isPrimary) this.held=false};
    this.bar.addEventListener("click",e=>{
      if(this.held && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },true);
    this.buttons=groupKeys.map((digit,i)=>{
      const button=this.button("group"+digit);
      button.setAttribute("aria-keyshortcuts",digit+" Shift+"+digit);
      button.innerHTML="<b>"+digit+"</b><span></span>";
      this.bindSlot(button,i);
      return button;
    });
    this.add=this.button("saveGroup");
    this.add.innerHTML=icon("plus")+"<span>"+icon("people")+"</span>";
    this.add.onclick=()=>{
      const free=this.slots.findIndex(ids=>!ids.length);
      if(free!==-1 && !this.add.hidden) this.save(free);
    };
    this.reset();
  }
  button(id) {
    const button=document.createElement("button");
    button.type="button";
    button.id=id;
    this.bar.append(button);
    this.game.hint(button);
    return button;
  }
  reset() {
    clearTimeout(this.timer);
    this.slots=groupKeys.map(()=>[]);
    this.bar.hidden=true;
    this.stamp=null;
  }
  blocked() {
    const {b,blocked,opening,menu}=this.game;
    return blocked || opening || menu.open || b.spectating || b.winner!==null;
  }
  bindSlot(button,i) {
    let origin;
    const cancel=()=>{clearTimeout(this.timer);origin=null};
    button.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0 || this.game.tutorial) return;
      origin=e;
      this.timer=setTimeout(()=>{
        this.held=true;
        if(!button.hidden) this.save(i,true);
      },500);
    };
    button.onpointermove=e=>{
      if(origin && Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>10) {
        this.held=true;
        cancel();
      }
    };
    button.onpointerup=button.onpointerleave=button.onpointercancel=cancel;
    button.oncontextmenu=e=>{
      e.preventDefault();
      if(this.held || e.pointerType==="touch" || origin?.pointerType==="touch") return;
      cancel();
      this.held=true;
      this.save(i,true);
    };
    button.onclick=()=>this.recall(i);
  }
  key(e) {
    const i=groupKeys.indexOf(e.code.slice(5));
    if(i<0 || e.repeat || this.blocked()) return;
    e.preventDefault();
    if(e.shiftKey) this.save(i);
    else this.recall(i);
  }
  recall(i) {
    if(this.blocked()) return;
    const {b}=this.game;
    const units=b.army(b.player).filter(u=>this.slots[i].includes(u.id));
    if(units.length) {
      this.game.select(units);
      this.game.tutorial?.recall(units);
    } else {
      this.update();
      this.game.notify(t("Select squads and press Shift+","Seleziona le squadre e premi Maiusc+")+groupKeys[i],1800);
    }
  }
  selection(army) {
    return army.filter(u=>this.game.selected.has(u)).map(u=>u.id);
  }
  save(i,hold=false) {
    if(this.blocked() || (this.game.tutorial && (i!==0 || hold || !this.game.tutorial.allows("saveGroup")))) return;
    const {b}=this.game, ids=this.selection(b.army(b.player));
    const clear=!ids.length || (hold && same(ids,this.slots[i]));
    if(clear && !this.slots[i].length) return;
    this.slots[i]=clear?[]:ids;
    this.update();
    if(this.game.tutorial && !clear && ids.length>1) return;
    const key=groupKeys[i];
    this.game.notify(clear?t("Group "+key+" cleared","Gruppo "+key+" rimosso"):
      t("Group "+key+" saved · Hold to replace or clear",
        "Gruppo "+key+" salvato · Tieni premuto per sostituirlo o rimuoverlo"),2400);
  }
  update() {
    const {b,opening,blocked}=this.game;
    if(opening || blocked || b.spectating || b.winner!==null) {
      this.bar.hidden=true;
      this.stamp=null;
      return;
    }
    const army=b.army(b.player), chosen=this.selection(army);
    const groups=this.slots.map(ids=>army.filter(u=>ids.includes(u.id)));
    groups.forEach((units,i)=>{
      if(units.length!==this.slots[i].length) this.slots[i]=units.map(u=>u.id);
    });
    const stamp=[getLanguage(),chosen.join(),...this.slots.map(ids=>ids.join())].join("/");
    if(this.stamp===stamp) return;
    this.stamp=stamp;
    this.bar.setAttribute("aria-label",t("Squad groups","Gruppi di squadre"));
    groups.forEach((units,i)=>{
      const button=this.buttons[i],n=units.length;
      button.hidden=!n;
      if(!n) return;
      const active=same(this.slots[i],chosen);
      const type=units.every(u=>u.type===units[0].type)?units[0].type:"people";
      const count=n===1?t("1 squad","1 squadra"):n+t(" squads"," squadre");
      const label=t("Select group ","Seleziona gruppo ")+groupKeys[i]+" · "+count;
      const edit=active || !chosen.length
        ? t("Hold or right-click to clear","Tieni premuto o fai clic destro per rimuoverlo")
        : t("Hold or right-click to replace with selected squads","Tieni premuto o fai clic destro per sostituirlo con le squadre selezionate");
      button.setAttribute("aria-label",label);
      button.setAttribute("aria-description",edit);
      button.setAttribute("aria-pressed",active);
      button.dataset.tip=label+" · "+edit;
      button.querySelector("span").innerHTML=icon(type)+n;
    });
    const free=this.slots.findIndex(ids=>!ids.length);
    this.add.hidden=!chosen.length || free===-1 || this.slots.some(ids=>same(ids,chosen));
    if(!this.add.hidden) {
      this.add.setAttribute("aria-label",saveLabel(free));
      this.add.setAttribute("aria-keyshortcuts","Shift+"+groupKeys[free]);
      this.add.dataset.tip=saveLabel(free)+t(" · Shift+"," · Maiusc+")+groupKeys[free];
    }
    this.bar.hidden=this.add.hidden && groups.every(group=>!group.length);
  }
}
