// Keep language local to this player, even in a shared match.
const key = "bloom-language";
let language = "en";
try {
  if (globalThis.localStorage?.getItem(key) === "it") language = "it";
} catch { /* Private browsing or blocked storage. */ }

function syncDocument() {
  if (globalThis.document?.documentElement) document.documentElement.lang = language;
}
syncDocument();

export const getLanguage = () => language;
export const isItalian = () => language === "it";
export const t = (english, italian) => isItalian() ? italian : english;
export const decimal = value => isItalian() ? String(value).replace(".",",") : String(value);
export function setLanguage(next) {
  if (next !== "it" && next !== "en") return;
  language = next;
  syncDocument();
  try { globalThis.localStorage?.setItem(key, language); } catch { /* Session only. */ }
}
