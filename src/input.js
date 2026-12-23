import {recruitKeys,groupKeys} from "./shortcuts.js";
import {powerKey,powerKeys,openPowers} from "./power-ui.js";
import {t} from "./i18n.js";
import {clamp} from "./battle.js";
import {projection} from "./atlas.js";

export function controls(game) {
  const {w,overlay}=game;
  const canvas=overlay.canvas;
  const pointers=new Map(),keys=new Set();
  // Readers can scroll the containing blog normally until they engage the game.
  const embedded=window.self!==window.top;
  if(embedded) {
    canvas.style.touchAction="pan-y";
    document.addEventListener("pointerup",()=>{canvas.style.touchAction="none"},{once:true});
  }
  let start=null,pinch=0,drag=null,longPress;
  const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  function cancelGesture() {
    clearTimeout(longPress);
    if(game.tutorial) game.tutorial.hold=null;
    start=drag=game.box=game.gesture=game.cursor=null;
    overlay.pointer=null;
  }
  function blocked() { return game.menu.open || game.b.winner!==null || game.blocked; }
  const gameRoot=document.getElementById("game");
  // Inert controls are also protected against a pending click from the last
  // step. Update immediately so a fast second tap can't repeat an action.
  gameRoot.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(game.tutorial && button && !game.tutorial.allows(button.id)) {
      e.preventDefault();
      e.stopPropagation();
    }
  },true);
  gameRoot.addEventListener("click",e=>{
    if(game.tutorial && !blocked() && e.target.closest("button")) game.tutorial.update(game);
  });
  function cameraMoved() {
    game.lastTap=null;
    const p=overlay.pointer;
    if(game.aim) game.cursor=p?overlay.aimPoint(game.aim,p.x,p.y):null;
  }
  function zoom(factor,x=w.width/2,y=w.centerY) {
    const before=w.at(x,y);
    w.zoom=clamp(w.zoom*factor,1,3.35);
    w.cameraUpdate();
    const after=w.at(x,y);
    w.cx+=before.x-after.x;w.cz+=before.z-after.z;
    w.cameraUpdate();
    cameraMoved();
  }
  function pan(x,y,dx,dy) {
    const a=w.at(x-dx,y-dy), b=w.at(x,y);
    w.focus(w.cx+a.x-b.x,w.cz+a.z-b.z);
    cameraMoved();
  }
  function home() {
    if(blocked()) return;
    game.lastTap=null;
    game.cursor=overlay.pointer=null;
    w.home(game.b);
  }
  document.querySelector("#homeView").onclick=home;
  document.querySelector("#in").onclick=()=>zoom(1.32);
  document.querySelector("#out").onclick=()=>zoom(1/1.32);
  const mini=overlay.map;
  function focusMap(e) {
    if(blocked()) return;
    const r=mini.getBoundingClientRect();
    const [x,z]=projection(w).ground((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    game.lastTap=null;
    game.cursor=overlay.pointer=null;
    w.focus(x,z,w.terrain.scale>1?w.zoom:Math.max(1.62,w.zoom));
  }
  mini.oncontextmenu=e=>e.preventDefault();
  mini.onpointerdown=e=>{
    if(blocked() || pointers.size) return;
    mini.setPointerCapture(e.pointerId);focusMap(e);
  };
  mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId)) focusMap(e)};
  mini.ondblclick=()=>{if(!blocked() && w.terrain.scale===1) zoom(.2)};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerleave=()=>{overlay.pointer=null;game.cursor=null};
  canvas.onwheel=e=>{
    if(embedded && !document.hasFocus()) return;
    e.preventDefault();
    if(!blocked() && !game.tutorial) zoom(Math.exp(-e.deltaY*.00175),e.clientX,e.clientY);
  };
  canvas.onpointerdown=e=>{
    if(blocked()) return;
    const {clientX:x,clientY:y,pointerId:id,button}=e;
    overlay.pointer=null;
    e.preventDefault();
    if(game.tutorial && (pointers.size || button!==0 || e.altKey)) {
      cancelGesture();
      return;
    }
    canvas.setPointerCapture(id);
    pointers.set(id,{x,y});
    if(pointers.size===1) {
      const touch=e.pointerType!=="mouse";
      start={x,y,button,touch,shift:e.shiftKey,pan:button===1 || e.altKey || touch,
        battle:game.b,aim:game.aim,rallyPan:touch && game.aim==="rally",id};
      if(game.aim) game.cursor=overlay.aimPoint(game.aim,x,y,touch);
      else {
        // Lock the intended target at press time for mice and fingers alike.
        // A squad may move, die or leave sight before the button is released.
        const lesson=game.tutorial;
        start.pick=lesson?lesson.pick(game,x,y,touch):overlay.pick(x,y,touch);
        if(!start.pick) {cancelGesture();return}
        const {hit,site}=start.pick;
        if(lesson) {
          lesson.touch=touch;
          start.lessonStep=lesson.number;
          // Only the join-forces prompt adds to a selection. A held Shift
          // must not send the entire group on the cavalry's practice run.
          start.shift=lesson.addToSelection && e.shiftKey;
        }
        start.siteOwner=site?.side;
        start.canSend=touch && game.selected.has(hit);
        if(hit && hit.type!=="keep" && hit.side===game.b.player && (lesson?lesson.addToSelection:touch)) {
          const duration=440;
          if(lesson) lesson.hold={start:performance.now(),duration};
          longPress=setTimeout(()=>{
            if(!start || drag || blocked() || game.aim!==start.aim || !game.b.units.includes(hit) || !hit.hp) return;
            const group=new Set(game.selected);
            if(group.has(hit)) group.delete(hit); else group.add(hit);
            game.select([...group]);
            lesson?.update(game);
            game.notify(group.size===1?t("1 squad selected","1 squadra selezionata"):group.size+t(" squads selected"," squadre selezionate"),900);
            cancelGesture();
          },duration);
        }
      }
    } else {
      cancelGesture();game.lastTap=null;
      pinch=pointers.size===2?gap():0;
    }
  };
  canvas.onpointermove=e=>{
    if(blocked()) return;
    const {clientX:x,clientY:y,pointerId:id}=e;
    if(game.tutorial) {
      if(start && start.id===id && Math.hypot(x-start.x,y-start.y)>12) cancelGesture();
      if(e.pointerType==="mouse") canvas.style.cursor=game.tutorial.pick(game,x,y,false)?"pointer":"default";
      return;
    }
    if(game.aim && (e.pointerType==="mouse" || (start?.id===id && drag!=="pan"))) {
      game.cursor=overlay.aimPoint(game.aim,x,y,e.pointerType!=="mouse");
    }
    if(!pointers.has(id)) {
      if(e.pointerType==="mouse") {
        overlay.pointer={x,y};
        if(game.aim) canvas.style.cursor="crosshair";
        else overlay.updateHover(game.selected,game.now);
      }
      return;
    }
    const last=pointers.get(id);
    pointers.set(id,{x,y});
    if(pointers.size===2){
      const [a,b]=pointers.values();
      const d=gap();
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(w.terrain.scale>1) pan(mx,my,(x-last.x)/2,(y-last.y)/2);
      if(pinch>0) zoom(d/pinch,mx,my);
      pinch=d;
      return;
    }
    // Keep finger swipes available for camera movement while placing a
    // rally point. Spells and mouse placement still use drag-to-aim.
    if(!start || start.id!==id || game.aim!==start.aim || (game.aim && !start.rallyPan)) return;
    if(!drag && Math.hypot(x-start.x,y-start.y)>(start.touch?10:5)) {
      clearTimeout(longPress);
      game.lastTap=null;
      drag=start.canSend?"send":start.pan || (start.button===2 && w.terrain.scale>1)?"pan":"box";
    }
    if(drag==="send") game.gesture=game.previewOrder(x,y,start);
    else if(drag==="pan") {
      pan(x,y,x-last.x,y-last.y);
    } else if(drag==="box") game.box=[start.x,start.y,x-start.x,y-start.y];
  };
  canvas.onpointerup=e=>{
    const lastPoint=pointers.get(e.pointerId);
    if(!pointers.delete(e.pointerId) || !start || e.pointerId!==start.id) return;
    if(!blocked() && game.b===start.battle && game.aim===start.aim) {
      if(game.tutorial) {
        const lesson=game.tutorial;
        const steady=Math.hypot(e.clientX-start.x,e.clientY-start.y)<=(start.touch?12:6);
        if(steady && lesson.number===start.lessonStep && !lesson.waiting) {
          if(start.pick.ground) game.command(start.pick.ground);
          else if(!lesson.addToSelection || start.shift) game.tap(start.x,start.y,start);
          lesson.update(game);
        }
      } else if(game.box) {
        const [x,y,dx,dy]=game.box;
        const selected=game.b.army(game.b.player).filter(u=>{
          const [px,py]=w.screen(u.x,u.z,.85);
          return (x-px)*(x+dx-px)<=0 && (y-py)*(y+dy-py)<=0;
        });
        game.select(start.shift?[...game.selected,...selected]:selected);
      } else if(drag==="send") {
        // Browsers can coalesce the last pointermove. Honor a last-moment
        // return to the source, even when no preview frame ran in between.
        const last=game.gesture;
        const drift=last?Math.hypot(e.clientX-last.x,e.clientY-last.y):Infinity;
        const g=drift>3 || Math.hypot(e.clientX-start.x,e.clientY-start.y)<18
          ? game.previewOrder(e.clientX,e.clientY,start):last;
        if(g && g.kind!=="cancel" && game.selected.has(start.pick.hit) &&
          (!g.target || game.activeTarget(g.target))) game.command(g.point,g.target);
      } else if(!drag && (start.touch || !start.pan)) {
        // Some devices coalesce all movement into the final event. A lost
        // target or an interrupted click must never become a ground order.
        const drift=Math.hypot(e.clientX-start.x,e.clientY-start.y);
        if(start.aim) {
          // Pointer capture delivers releases over the cancel button and
          // other controls here too. Only open terrain accepts the cast.
          // A mouse dragged beyond the window still aims at the map edge.
          const over=document.elementFromPoint(e.clientX,e.clientY);
          if(over!==canvas && (over || start.touch)) game.setAim(null);
          else if(!start.rallyPan || drift<=12) {
            // A badge can run underneath a stationary finger. Honor the
            // displayed position, except for a coalesced final drag.
            const steady=Math.hypot(lastPoint.x-e.clientX,lastPoint.y-e.clientY)<=3;
            if(steady && start.aim!=="rally") start.aimPoint=game.cursor;
            game.tap(e.clientX,e.clientY,start);
          }
        } else if(drift<=(start.touch?12:6)) game.tap(start.x,start.y,start);
      }
    }
    cancelGesture();
  };
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);cancelGesture();game.lastTap=null};
  canvas.onlostpointercapture=e=>{
    if(pointers.has(e.pointerId)) canvas.onpointercancel(e);
  };
  // Solo play stops calling updateInput while a dialog is open. Release
  // held keys as soon as focus changes, even if no frame runs until resume.
  const editable=el=>el?.isContentEditable || el?.closest?.("input,textarea,select,[role=textbox]");
  const stopKeys=()=>keys.clear();
  const interrupt=()=>{stopKeys();pointers.clear();cancelGesture();game.lastTap=null};
  for(const event of ["blur","pagehide","resize"]) window.addEventListener(event,interrupt);
  document.addEventListener("visibilitychange",interrupt);
  document.addEventListener("focusin",e=>{if(game.menu.open || editable(e.target)) stopKeys()});
  mini.addEventListener("pointerdown",stopKeys);
  document.querySelector("#homeView").addEventListener("click",stopKeys);
  window.addEventListener("keyup",e=>keys.delete(e.code));
  window.addEventListener("keydown",e=>{
    if(e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
      blocked() || document.hidden || game.offscreen || editable(e.target)) return;
    // macOS labels Backspace “delete”. Both keys clear the current selection
    // without invoking Escape's zoom, pause or browser fullscreen behavior.
    if(e.key==="Backspace" || e.key==="Delete") {
      e.preventDefault();
      if(e.repeat || (game.tutorial && !game.tutorial.allows("clear"))) return;
      // Releasing a drag after clearing must not select or order troops again.
      pointers.clear();
      cancelGesture();
      document.getElementById("clear").click();
      return;
    }
    if(game.tutorial) return game.tutorial.key(game,e);
    if(/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
      e.preventDefault(); // Include repeats so the page never scrolls behind the game.
      if(!e.repeat && !mini.matches(":active")) keys.add(e.code);
      return;
    }
    if(e.repeat) return;
    if(e.code==="Space") {e.preventDefault();game.pause();return}
    if(e.code==="Home") {e.preventDefault();stopKeys();home();return}
    if(e.code==="Escape") {
      if(game.site.index!==null) game.site.close();
      else if(game.aim) game.setAim(null);
      else if(game.selected.size) game.select([]);
      else if(w.zoom>1) zoom(.2);
      else game.pause();
      return;
    }
    if (game.b.spectating && !["Equal","Minus"].includes(e.code)) return;
    const letter=e.code.startsWith("Key")?e.code.slice(3):"";
    const recruit=recruitKeys.indexOf(letter),spell=powerKeys.indexOf(letter);
    if(recruit>=0) game.recruit(game.deck[recruit]);
    else if(e.code.startsWith("Digit") && groupKeys.includes(e.code.slice(5))) game.groups.key(e);
    else if(e.code==="KeyP") openPowers(game);
    else if(spell>=0) powerKey(game,spell);
    else if(e.code==="KeyR") game.setAim("rally");
    else if(e.code==="KeyU") document.getElementById("upgrades").click();
    else if(e.code==="KeyG") game.all();
    else if(e.code==="KeyF") game.attack();
    else if(e.code==="KeyH") game.hold();
    else if(e.code==="Equal") zoom(1.3);
    else if(e.code==="Minus") zoom(1/1.3);
  });
  return dt=>{
    if(blocked() || document.hidden || game.offscreen) {if(keys.size || start || overlay.pointer) interrupt();return}
    // Freeze the ground for precise clicks and box selection. A held
    // camera key resumes on release, including after a mouse command.
    if(!keys.size || pointers.size) return;
    const dx=(keys.has("ArrowRight")||keys.has("KeyD"))-(keys.has("ArrowLeft")||keys.has("KeyA"));
    const dy=(keys.has("ArrowDown")||keys.has("KeyS"))-(keys.has("ArrowUp")||keys.has("KeyW"));
    if(dx||dy) {
      // Pan by screen pixels, just like dragging. Projection accounts for
      // portrait rotation, camera pitch and zoom. Diagonals move equally fast.
      const step=dt*w.scale*(w.terrain.scale>1?32:14)/Math.hypot(dx,dy);
      pan(w.width/2,w.centerY,-dx*step,-dy*step);
    }
  };
}
