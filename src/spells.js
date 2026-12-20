// Drawn at 96 units so even the smallest spell buttons keep a full pixel of ink.
export const spellIcons={
  meteor:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="100%" height="100%" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <radialGradient id="meteorSky" cx=".38" cy=".66" r=".7">
        <stop stop-color="#ff923b"/><stop offset=".55" stop-color="#ff476a"/><stop offset="1" stop-color="#9b2480"/>
      </radialGradient>
      <clipPath id="meteorDisk"><circle cx="48" cy="48" r="48"/></clipPath>
    </defs>
    <g clip-path="url(#meteorDisk)">
      <circle cx="48" cy="48" r="48" fill="url(#meteorSky)"/>
      <path fill="#631859" d="m-4 65 26-43L6 37 5 6l32 1-15 18L51-2l12 2-33 42zm60 34 26-33-3 12 18-24-3 32z"/>
      <path stroke="#ff9d71" stroke-width="3.2" d="m10 40 6-8m7-8 9-11m37 71 13-17m6-9 6-8"/>
      <path fill="#fff5ad" d="M22 17q1 8 7 9-6 1-7 8-2-7-8-8 6-1 8-9M75 58q1 7 7 8-6 1-7 8-2-7-7-8 6-1 7-8"/>
      <path d="M24 55C27 29 47 26 51 9c3 3 2 10 2 10C65 8 81 11 87-6c4 14 4 26-5 37 5-1 8-4 10-6 1 14-13 26-24 30l9-1C66 67 52 72 39 71Z" fill="#fe4764" stroke="#471039" stroke-width="4"/>
      <path d="M35 51c6-14 21-18 25-29l-1 8C68 18 80 19 86 6c2 16-15 26-14 36l12-6c-8 13-21 16-28 25Z" fill="#ff962c"/>
      <path d="M39 47c16-15 35-17 45-34C80 34 56 39 53 55Z" fill="#fff340"/>
      <path d="M44 53C54 35 73 35 81 24c-5 13-24 18-26 32Z" fill="#25efc3"/>
      <path d="M54 53c13-17 23-12 31-22-3 9-16 14-19 20Z" fill="#9535c3"/>
      <g transform="translate(39 57) rotate(-16)">
        <path d="M-3-29Q0-36 4-29l7 15q1 2 4 2l15 1q8 1 2 7L19 7l4 16q2 8-5 4L2 19q-2-1-5 1l-15 8q-7 3-5-5l4-16-12-10q-7-7 1-8l16-2q3 0 4-3Z" fill="#ffb02e" stroke="#431039" stroke-width="4.3"/>
        <path fill="#fff243" d="M-2-28q2-5 5 0l7 16q2 2 5 2l15 1q4 1 1 4L17 5l2 15q1 4-3 2L2 14q-2-1-5 1l-14 8q-4 1-3-3l4-15-14-9q-4-4 0-5l17-2q3 0 4-4Z"/>
        <path fill="none" stroke="#fffbd5" stroke-width="3" d="m-6-14 5-10m-24 18 4-.5"/>
        <path d="M-15 4l3 .6M13 3l3-.6" stroke="#ff7851" stroke-width="2.8"/>
        <g fill="#fff9d2" stroke="#471039" stroke-width="2.8">
          <ellipse cx="-9.3" cy="-4" rx="6.7" ry="7.7"/>
          <ellipse cx="9.5" cy="-5.1" rx="6.9" ry="7.8"/>
        </g>
        <path stroke="#f53e68" fill="#26dec0" stroke-width="2.3" d="M-14-4a4 4 0 1 0 8 0 4 4 0 0 0-8 0M4-5a4 4 0 1 0 8 0 4 4 0 0 0-8 0"/>
        <path d="M-12-5h.1M7-6h.1" stroke="#fff" stroke-width="2.3"/>
        <path d="M-7 6Q0 8 8 4C8 15-4 16-7 6Z" fill="#431039" stroke="#431039" stroke-width="2.6"/>
        <path d="M-2 11q3-4 7-2-3 4-7 2" fill="#ff7491"/>
        <path d="M-5 6.3l1.7 2.8L-1.7 7Z" fill="#fff"/>
      </g>
    </g>
  </svg>`,
  heal:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="100%" height="100%" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <radialGradient id="healSky" cx=".47" cy=".37" r=".66">
        <stop stop-color="#c9fc60"/><stop offset=".44" stop-color="#37f3bf"/><stop offset=".92" stop-color="#088a9f"/><stop offset="1" stop-color="#21679d"/>
      </radialGradient>
      <clipPath id="healDisk"><circle cx="48" cy="48" r="48"/></clipPath>
    </defs>
    <g clip-path="url(#healDisk)">
      <circle cx="48" cy="48" r="48" fill="url(#healSky)"/>
      <path d="M43 45 21 4 33 0zm20-46L53 38 76 7zM7 62l28 2-14 31L3 80zm81 0-27 1 17 32 18-30z" fill="#147495" opacity=".48"/>
      <g fill="#fff8d6" stroke="#441446" stroke-width="3.7">
        <path d="M35 46C20 46 13 36 6 29 2 41 5 47 13 51l-7-1q2 13 17 13l-5 2c8 8 15 4 22 1Z"/>
        <path d="M61 45c16-2 20-11 28-19 4 12 2 18-7 24l8-3q-1 13-16 15l5 2c-6 8-16 5-23 1Z"/>
      </g>
      <path fill="#ffbf56" d="M9 39q4 7 19 10l-1 6Q12 50 9 39m4 15 17 5v6Q17 59 13 54m74-18q-5 8-19 12v6q15-6 19-18m-5 17-17 6v6q13-6 17-12"/>
      <path d="M46 83C39 76 18 66 17 49 16 29 38 25 47 40 55 21 80 28 79 46 78 61 60 74 51 83Q49 85 46 83Z" fill="#e83067" stroke="#44123e" stroke-width="4.3"/>
      <path d="M47 76C38 66 20 62 20 46c0-13 18-18 27-3 8-15 26-17 29 1-3 13-19 22-29 32Z" fill="#ff6497"/>
      <path d="M25 43q2-6 8-6m26-2 3-.4" stroke="#ffc3cb" stroke-width="3.8" fill="none"/>
      <circle cx="36" cy="51" r="8.8" fill="#fffddb" stroke="#4a103f" stroke-width="2.8"/>
      <circle cx="36.5" cy="50" r="6.8" fill="#22dcb5"/>
      <path d="m36 44 2 4 4 .5-3 3 .6 4-3.6-2-4 2 .9-4-3-3 4-.5Z" fill="#fbff50"/>
      <path d="M53 51q6-10 13-1" stroke="#491039" stroke-width="4" fill="none"/>
      <path d="M32 62h3m29-6 4-1" stroke="#ffb1a4" stroke-width="3.1"/>
      <path d="M44 59q5 2 10-2c-2 10-9 8-10 2Z" stroke="#491039" stroke-width="3" fill="#491039"/>
      <path d="M47 63q3-3 5-2-2 3-5 2" fill="#ffbabc"/>
      <path d="M43 6h10v7h7v10h-7v7H43v-7h-7V13h7Z" fill="#fffc64" stroke="#441343" stroke-width="3.7"/>
      <path d="M46 10v6h-6" fill="none" stroke="#fff" stroke-width="2.5"/>
      <path fill="#fff97a" d="M21 14q1 9 8 10-7 1-8 9-1-8-8-9 7-1 8-10m53-1q1 8 8 9-7 1-8 8-1-7-8-8 7-1 8-9M29 73q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7m40-1q1 6 7 7-6 1-7 8-1-7-7-8 6-1 7-7"/>
    </g>
  </svg>`
};
