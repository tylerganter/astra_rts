export const weapons={
  briar:"M2 4Q1 9 7 10L4 5L7 2Q7 8 11 9V13L3 12Q0 10 2 4ZM22 4Q23 9 17 10L20 5L17 2Q17 8 13 9V13L21 12Q24 10 22 4ZM5 13Q12 14 12 19Q12 14 19 13Q19 19 14 19V23H10V19Q5 19 5 13ZM12 0L14 4L12 7L10 4Z",
  vesper:"M12 1A11 11 0 1 0 23 13A9 9 0 0 1 12 1ZM18 0L19.6 4.9L24 6L19.6 7.5L18 12L16.3 7.5L12 6L16.3 4.9Z",
  marina:"M12 0L16 7H14V12Q19 11 19 7L16 6L23 2V10L21.6 9Q20 15 14 16V23H10V16Q4 15 2.4 9L1 10V2L8 6L5 7Q5 11 10 12V7H8Z",
  khepri:"M4 1Q11 2 14 7Q17 13 10 15L12 18Q23 14 18 6Q14 0 4 1ZM6 13L13 20L11 22L8.5 19.5L4 24L1 21L5.5 16.5L4 15Z",
  sage:"M11 0l1 5 4-4-1 6 6-1-5 5 4 3-6 1-2 8-2-8-7-1 5-3-5-5 6 1-1-6z",
  dragon:"M1 11l6-2L3 3l7 3 5-5 1 6 7 6-3 4-5-2-4-1 7 6-15 3 6-8-8 1 5-4z M13 10l3 1-2-3z",
  spore:"M2 12C2 2 18-6 22 12L20 15H4z M9 15h6l2 7H7z",
  moth:"M12 11C5-2-5 3 5 14c-6 9 3 10 6 1l1 8 1-8c4 10 13 8 6-1C30 2 17-2 12 11z",
  jelly:"M2 11a10 10 0 0 1 20 0v1H2z M5 12h3c-2 3 3 5-.5 10H4c4-5-1-6 1-10 M11 12h3c-2 4 3 6-.5 11H10c4-5-1-7 1-11 M17 12h3c-2 3 3 5-.5 10H16c4-5-1-6 1-10",
  leviathan:"M1 18C6 17 5 8 11 5c5-3 11-1 12 5-2-2-5-2-6 0-2 3 1 7 6 6-5 7-14 8-22 2M8 18c3 1 6 0 7-1-3-1-4-5-2-8-4 2-2 7-5 9",
  phoenix:"M2 3l8 7 1-5 3-1 3 3h-3v3l8-7v5l-4 3 4-1-4 5-4 1 1 6-3-2-3 2 1-6-4-1-4-5 4 1-4-3z",
  smith:"M6 7l4-5h2l10 10v2l-5 4-2-1-9-9z M10 11l3 3-7.5 7.5H4L2.5 20v-1.5z",
  sword:"M3 2l4.4 1.5 9.2 10-2.5 2.5-9.7-9.5z M21 2l-1.4 4.5-5.5 5.6-2.5-2.6 5.4-6z M8.2 12.4l2.4 2.4-1.5 1.6L6.7 14z M5.3 12.3l6.2 6.2-1.5 1.4-2.3-2.2L4 21.6 2.4 20l3.9-3.7L4 14z M18.7 12.3l1.3 1.6-2.3 2.4 3.9 3.7-1.6 1.6-3.7-3.9-2.3 2.2-1.5-1.4z",
  pike:"M22 2l-2.9 7.1-3.4.8-1.1 2.5-3-3L14 8.3l.9-3.4z M11.2 10.3l2.4 2.4-9.1 9.1-2.4-2.4z M15.1 12.5l2.4-2.3.9 4.1 3.7 2.4-4.4-.3-1.7 1.1z",
  horse:"M3.1 20.9l1-5.4 2.4-4.1-3.4 1.3 3-4.6-2.6.6c1.8-3.2 5-5 9.4-4.4l2.7-3 .7 4.3 2.6 2 .4 2.1 3.1 3.8-.3 2.5-2.2 1.4-3.1-2.3-4.1-.5-1.5-1.8c-.3 3.1 1.2 5.8 3.8 8.1z M15.4 8.7l2 .1-.9 1.7z",
  bow:"M2 3Q18 5.7 18.9 21l-2 .4C15 11.2 10 6.6 2 5z M2 4l1-.9 16 17.4-1 .9z M21.7 2.3l-1.5 6.5L18.4 7 4.6 20.8 3.2 19.4 17 5.6l-1.8-1.8z M2 22v-4.2l3.5-3.5v4.2h4.2L6.2 22z",
  keep:"M2 4h3v3h2V4h3v7h4V4h3v3h2V4h3v7l-1 1v9h-7v-5a2 2 0 00-4 0v5H3v-9l-1-1z"
};
const paths={
  expand:'<path d="M2 2h8v3H5v5H2zm12 0h8v8h-3V5h-5zM2 14h3v5h5v3H2zm17 0h3v8h-8v-3h5z"/>',
  contract:'<path d="M7 2h3v8H2V7h5zm7 0h3v5h5v3h-8zM2 14h8v8H7v-5H2zm12 0h8v3h-5v5h-3z"/>',
  gear:'<path fill-rule="evenodd" d="M10 1h4l.68 2.96 1.85.78 2.6-1.61 2.76 2.78-1.61 2.61.77 1.82L24 11v3.6l-3.01.61-.82 1.73 1.39 2.26-2.73 2.69-2.54-1.7-1.73.68L14 23.6h-4l-.63-2.79-1.76-.73-2.48 1.6-2.75-2.75 1.57-2.46-.77-1.79L.4 14v-3.94l2.8-.65.77-1.83-1.59-2.46 2.75-2.69 2.5 1.61L9.36 3.4z M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0"/>',
  stargaze:'<path d="M8.6 12q3.4-1.7 6.8 0" fill="none" stroke="currentColor" stroke-width="1.65"/><path stroke="currentColor" stroke-width="1.05" stroke-linejoin="round" d="m5.6 6.6 1.63 3.49 3.82.49-2.81 2.64.72 3.77-3.36-1.85-3.36 1.85.72-3.77L.15 10.58l3.82-.49Zm12.8 0 1.63 3.49 3.82.49-2.81 2.64.72 3.77-3.36-1.85-3.36 1.85.72-3.77-2.81-2.64 3.82-.49Z"/><path fill="#fff" fill-opacity=".8" d="m4.9 9.8.43 1.36 1.36.43-1.36.43-.43 1.36-.43-1.36-1.36-.43 1.36-.43Zm12.8 0 .43 1.36 1.36.43-1.36.43-.43 1.36-.43-1.36-1.36-.43 1.36-.43Z"/>',
  paw:'<g transform="rotate(-18 12 12)"><ellipse cx="4" cy="9.3" rx="2.1" ry="3"/><ellipse cx="9.3" cy="5" rx="2.3" ry="3.3"/><ellipse cx="15.3" cy="5.1" rx="2.3" ry="3.3"/><ellipse cx="20.3" cy="9.8" rx="2.1" ry="3"/><path d="M5 15Q12 3 19 15C23 21 17 23 14 21Q12 20 10 21C7 23 1 21 5 15Z"/></g>', 
  music:'<path d="M8 4l13-3v15a4 4 0 1 1-3-3.87V7l-7 1.62V19a4 4 0 1 1-3-3.87z"/>',
  lock:'<path d="M6 10V8a6 6 0 0112 0v2h2v12H4V10zm3 0h6V8a3 3 0 00-6 0z" fill-rule="evenodd"/>',
  upgrade:'<path d="M3 7l9-6 9 6v4l-9-6-9 6zm0 8l9-6 9 6v5l-9-6-9 6z"/>',
  qr:'<path fill-rule="evenodd" d="M2 2h8v8H2zM4 4v4h4V4zM14 2h8v8h-8zM16 4v4h4V4zM2 14h8v8H2zM4 16v4h4v-4z"/><path d="M5 5h2v2H5zm12 0h2v2h-2zM5 17h2v2H5zm8-4h4v4h-4zm6 0h3v3h-3zm0 5h3v4h-6v-2h3zm-6 1h2v3h-2z"/>',
  ...Object.fromEntries(Object.entries(weapons).map(([k,d])=>[k,'<path d="'+d+'"/>'])),
  coin:'<circle cx="12" cy="13" r="10.7" fill="#9b4d14"/><circle cx="12" cy="11.5" r="10.6" fill="url(#gold)"/><circle cx="12" cy="11.5" r="7.4" stroke="#b36518" stroke-width="1.2" fill="#f3aa24"/><path d="M12 4.6l4.5 6.7-4.5 6.6-4.5-6.6z" fill="#ffe980"/><path d="M12 4.6l4.5 6.7L12 18v-6.7z" fill="#fff3ba"/>',
  people:'<circle cx="12" cy="7" r="4"/><circle cx="4" cy="10" r="2.8"/><circle cx="20" cy="10" r="2.8"/><path d="M5.5 20v-2a6.5 6.5 0 0113 0v2zM.4 19v-2.1c0-2.5 2.5-4.2 5.2-3.6A8.6 8.6 0 004 19zm23.2 0H20a8.5 8.5 0 00-1.6-5.7c2.7-.6 5.2 1.1 5.2 3.6z"/>',
  flag:'<path d="M3 2h2v20H3zM6 3c5-4.2 10 4.8 16 0l-3.9 5.9L22 14c-6 4.1-11-4.3-16 0z"/>',
  pause:'<rect x="5" y="3.5" width="5" height="17" rx=".9"/><rect x="14" y="3.5" width="5" height="17" rx=".9"/>',
  play:'<path d="M6 3l15 9-15 9z"/>',
  speaker:'<path d="M2 9h4l6-5v16l-6-5H2z"/><path d="M15 8c2.8 1.4 2.8 6.6 0 8m3-11c4.8 3.1 4.8 10.9 0 14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  mute:'<path d="M2 9h4l6-5v16l-6-5H2z"/><path d="M16 9l6 6m0-6l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  book:'<path d="M1.5 4c3-1.1 6-1 9.6 1.1v15c-3-2.4-6.7-2.5-9.6-1.4zm21 0c-3-1.1-6-1-9.6 1.1v15c3-2.4 6.7-2.5 9.6-1.4z"/>',
  plus:'<path d="M10.5 4h3v6.5H20v3h-6.5V20h-3v-6.5H4v-3h6.5z"/>',
  minus:'<path d="M4 10.5h16v3H4z"/>',
  close:'<path d="M5.6 4l14.5 14.5-1.6 1.6L4 5.6zM4 18.5L18.5 4l1.6 1.6L5.6 20z"/>',
  shield:'<path d="M12 1L3 5v5c0 7 5 11.3 9 13 4-1.7 9-6 9-13V5zm0 3l6.5 2.6c0 7-2.4 10.4-6.5 13.3z"/>',
  target:'<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M11 0h2v8h-2zM0 11h8v2H0zm11 5h2v8h-2zm5-5h8v2h-8z"/>',
  hourglass:'<path d="M5 2h14v2h-1v2c0 3-2 4.5-4 6 2 1.5 4 3 4 6v2h1v2H5v-2h1v-2c0-3 2-4.5 4-6-2-1.5-4-3-4-6V4H5zm3 2v2l.4 1.3h7.2L16 6V4zm0 16h8v-1.3l-4-4-4 4z" fill-rule="evenodd"/>'
};
export function icon(type) {
  return '<svg class="icon '+type+'" aria-hidden="true" viewBox="0 0 24 24">'+paths[type]+'</svg>';
}
