import {icon} from "./icons.js";
import {t} from "./i18n.js";

function label() {
  return document.fullscreenElement
    ? t("Exit fullscreen","Esci da schermo intero")
    : t("Enter fullscreen","Attiva schermo intero");
}

function contents(compact) {
  const glyph=icon(document.fullscreenElement?"contract":"expand");
  return compact?glyph:glyph+t("Fullscreen","Schermo intero");
}

export function fullscreenButton(compact=false) {
  if(!document.fullscreenEnabled || !document.documentElement.requestFullscreen || !document.exitFullscreen) return "";
  return `<button type="button" id="fullscreen" title="${label()}" ${compact
    ? `class="round setupCorner" aria-label="${label()}"`
    : `class="switch" aria-pressed="${!!document.fullscreenElement}"`}>${contents(compact)}</button>`;
}

// Menus are rebuilt on every visit and language change. Listen once and
// always update the current button, including when the browser exits on Esc.
export function installFullscreen(menu) {
  let changing=false;
  function refresh() {
    const button=menu.querySelector("#fullscreen");
    if(!button) return;
    const compact=button.classList.contains("round");
    button.title=label();
    if(compact) button.setAttribute("aria-label",label());
    else button.setAttribute("aria-pressed",!!document.fullscreenElement);
    button.innerHTML=contents(compact);
  }
  document.addEventListener("fullscreenchange",()=>{
    // WebKit can put the fullscreen page above an already-open dialog.
    // Raise the same dialog in one task so play stays paused and the
    // current setup, scroll position and controls survive the switch.
    if(document.fullscreenElement===document.documentElement && menu.open) {
      const focus=document.activeElement, scroll=menu.scrollTop;
      menu.close();
      menu.showModal();
      if(menu.contains(focus)) focus.focus({preventScroll:true});
      menu.scrollTop=scroll;
    }
    refresh();
  });
  menu.addEventListener("click",async event=>{
    const button=event.target.closest("#fullscreen");
    if(!button || changing) return;
    menu.querySelector(".fullscreenError")?.remove();
    changing=true;
    try {
      // The native dialog and the battlefield are siblings. Request the
      // whole page directly from the click, while user activation is valid.
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({navigationUI:"hide"});
    } catch {
      if(!button.isConnected || !menu.open) return;
      const message=document.createElement("div");
      message.className="fullscreenError";
      message.setAttribute("role","status");
      message.textContent=document.fullscreenElement
        ? t("Use your browser to exit fullscreen.","Usa il browser per uscire da schermo intero.")
        : t("Fullscreen blocked. Try again with the game in focus or check site permissions.","Schermo intero bloccato. Riprova con il gioco in primo piano o controlla i permessi del sito.");
      menu.append(message);
      setTimeout(()=>message.remove(),4200);
    } finally {
      changing=false;
      refresh();
    }
  });
}
