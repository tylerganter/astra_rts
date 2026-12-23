// Local wardrobe only. Opponents can choose their own appearance without
// changing the battle, orders, or network snapshots.
const key="astra-human-heroes";
export function humanHeroes(){
  return typeof document!=="undefined" && !!document.body?.classList.contains("humanHeroes");
}
export function loadHeroMode(){
  let enabled=false;
  try {enabled=localStorage.getItem(key)==="yes"} catch {}
  document.body.classList.toggle("humanHeroes",enabled);
}
export function setHeroMode(enabled){
  document.body.classList.toggle("humanHeroes",enabled);
  try {
    if(enabled) localStorage.setItem(key,"yes");
    else localStorage.removeItem(key);
  } catch {} // Private browsing can still use the switch until reload.
}
