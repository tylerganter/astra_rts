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

// Shared inks, sparks and round backgrounds keep the new powers in the same
// little illustrated world as the original meteor and heart.
const spark=(x,y,r=8,color="#fff882")=>
  `<path transform="translate(${x} ${y}) scale(${r*.1})" fill="${color}" stroke="none" d="M0-11Q1-1 9 0 1 1 0 11-1 1-9 0-1-1 0-11Z"/>`;
const mirror=art=>art+`<g transform="translate(96) scale(-1 1)">${art}</g>`;
const disc=(sky,edge,art)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="100%" height="100%" aria-hidden="true">
  <defs><radialGradient id="sky" cx=".45" cy=".38" r=".65"><stop stop-color="${sky}"/><stop offset="1" stop-color="${edge}"/></radialGradient>
  <clipPath id="rim"><circle cx="48" cy="48" r="48"/></clipPath></defs>
  <g clip-path="url(#rim)" stroke="#420f45" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="48" cy="48" r="48" fill="url(#sky)" stroke="none"/>${art}
  </g></svg>`;

spellIcons.book=disc("#fe78b0","#692095",`
  <path fill="#b3369c" stroke="none" d="m46 42-2-48 13 4-5 42L82 4l9 13-32 25 40-15v15L52 58 0 35 9 21l26 18L12 9l17-5Z"/>
  ${spark(17,27,10)}${spark(80,23,11)}
  <path fill="#ff527b" stroke-width="5" d="M3 43Q23 33 48 52 72 33 93 43L87 79Q64 71 48 89 29 72 8 79Z"/>
  <path fill="#ffbc58" d="M7 40Q24 34 48 50 72 34 89 40L83 72Q64 68 48 81 31 68 13 72Z"/>
  ${mirror(`<path fill="#fff4a7" d="M11 33Q32 32 48 54V77Q31 64 17 66Z"/>
    <path d="M20 47q10 1 19 9M23 56q7 0 13 4" stroke="#fb8654" fill="none" stroke-width="4"/>`)}
  <path fill="#46ffda" stroke-width="4.5" d="M48 3Q52 23 69 25 51 30 48 51 45 31 27 25 45 22 48 3Z"/>
  <path fill="#fff77d" stroke="none" d="m48 16 6 10-6 11-6-11Z"/>
`);

spellIcons.watch=disc("#58f7e8","#303193",`
  <g transform="rotate(13 48 48)">
    ${mirror(`<path fill="#80f2ed" d="M22 44C11 63 35 62 19 82 45 70 17 64 36 47Z"/>
      <path fill="#ffc4fa" d="M33 42C19 66 49 65 36 88 60 70 30 58 49 44Z"/>`)}
    <path fill="#9360eb" d="M11 46C11 -7 85 -7 85 46Q77 62 67 52 57 64 48 53 38 64 29 52 17 63 11 46Z"/>
    <path fill="#ff87d8" stroke="none" d="M14 41C17 1 78 1 81 41Q44 30 14 41Z"/>
    <path d="M25 23Q36 11 49 15" fill="none" stroke="#fffccb" stroke-width="4"/>
    <path fill="#fff9d8" d="M23 37Q48 11 73 37 48 62 23 37Z"/>
    <circle cx="48" cy="37" r="12" fill="#4deee4"/>
    <circle cx="48" cy="37" r="6.5" fill="#661784" stroke="none"/>
    ${spark(51,33,6,"#fff")}
    <path d="M13 45Q17 41 23 44M73 44Q79 41 83 45" stroke="#fff450" stroke-width="4"/>
  </g>
  ${spark(18,21,7)}${spark(76,14,11)}${spark(75,72,8)}${spark(37,87,7)}
`);

spellIcons.scout=disc("#ffcf50","#f94a78",`
  <path fill="#f55870" stroke="none" d="M-3 5 49 44 30-6 1-2m49 53L60-5 87 5Zm4 2 53-30 1 28zm-5 6 53 14-22 24zM42 56 17 98l28 4zm-4-9-45 15 2-29Z"/>
  <g transform="rotate(9 48 48)">
    <path fill="none" stroke-width="5" d="M36 24V16a12 12 0 0 1 24 0v8"/>
    <path fill="#233d78" d="M19 34 48 24 77 34 70 72 48 86 26 72Z"/>
    <path fill="#36edca" d="M23 32 48 28 73 32 66 65 48 76 30 65Z"/>
    <path fill="#fff7af" d="M10 49Q46 5 86 49 52 86 10 49Z"/>
    <circle fill="#ff6d90" cx="49" cy="47" r="17"/>
    <circle fill="#fff852" cx="49" cy="47" r="13" stroke="none"/>
    <ellipse fill="#501b5e" cx="49" cy="47" rx="5" ry="10"/>
    ${spark(55,41,7,"white")}
    <path fill="#852b9f" d="M29 66Q49 73 67 66L73 76Q48 88 23 76Z"/>
    <path fill="#ff78ba" d="M15 33Q18 27 31 24L37 15Q48 12 59 15L65 24Q79 27 81 33 48 26 15 33Z"/>
    <path fill="#edff8b" d="m48 72 7 9-7 9-7-9Z"/>
  </g>
  ${spark(13,65)}${spark(79,23)}${spark(28,14,5)}
`);

spellIcons.mirage=disc("#c075ff","#3a1e89",`
  <path stroke="#ff89bd" stroke-width="4" fill="none" d="M-3 36Q21 6 45 23T105 19M-5 52Q21 22 45 39T105 35M-5 67Q21 37 45 54T105 50M-5 82Q21 52 45 69T105 65"/>
  <path d="M45 67Q25 46 39 29C58 6 81 20 84 37q3 16-6 19 1 9 16 13-11 9-23 2 5 8-6 12-2-8-18-8Z" fill="#fe71ab"/>
  <path d="M63 37q4-9 6 0m7-1q2-7 4 1" fill="none"/>
  <path fill="#48ffd3" d="M5 72Q17 63 16 50C12 19 57 13 62 45 66 70 55 64 74 79 62 85 53 78 51 96 33 84 37 76 21 86Q23 74 5 72Z"/>
  <path d="M14 70q8 2 13 10 6-7 11-5 9 3 12 14 2-11 15-11c-7-7-7-9-8-18Q40 81 19 64Z" fill="#2ab7bf" stroke="none"/>
  <path d="M23 50C22 33 55 31 56 49 56 65 23 68 23 50Z" fill="#54246f"/>
  <path d="M32 46v7m14-8v7" stroke-width="6" stroke="#fff578"/>
  <path d="m35 57 6-1" stroke="#ff64aa" stroke-width="3.5"/>
  <path d="M22 39q2-5 8-7" stroke="#fffed3" fill="none"/>
  ${spark(15,30,11)}${spark(46,13,7)}${spark(81,79,6)}
`);

spellIcons.roots=disc("#dcff60","#13adb6",`
  <path d="M0 61 17 45l9 11 19-8 16 6 27-11 12 22v31H0Z" fill="#86276c" stroke="none"/>
  <path fill="#fa7078" d="M5 85Q9 61 29 59 11 47 21 30l5 12 9-20 6 25Q55 28 46 8C71 18 56 44 61 54Q66 38 82 36 69 51 76 64L90 57Q90 79 68 81L75 97H18L25 77Z"/>
  <path d="M21 100C32 78 11 81 17 65Q30 53 34 63C26 42 50 32 52 24Q56 43 44 52 51 62 61 60Q75 59 77 46C100 66 68 85 60 81l7 18Z" fill="#80e752"/>
  <path d="M7 21Q28 16 31 35 12 42 7 21Zm71-6Q56 12 56 34 78 34 78 15Z" fill="#24cc84"/>
  <path d="M17 27 28 36m30-4 11-10" stroke-width="2.8"/>
  <path fill="#ffd564" d="M18 98Q48 74 31 55T48 18Q37 41 49 46T61 67Q52 77 51 97Z"/>
  <path fill="#ff6789" d="M49 94C46 74 11 79 11 47 26 62 32 51 48 56 66 61 71 74 60 96Z"/>
  <path fill="#fff97a" d="M23 97C24 73 71 70 66 37 94 62 43 82 41 99Z"/>
  <path d="M41 62h.1m11 4h.1" stroke-width="6"/>
  ${spark(14,50,6)}${spark(83,28,9)}${spark(32,15,7,"white")}
`);

spellIcons.rain=disc("#f49cff","#462088",`
  <path fill="#503398" stroke="none" d="M-6 56 47-2H27L-8 22zm20 41 89-83 2 25-69 67Zm41 6 44-40v24l-21 15Z"/>
  <path fill="#8d40bb" d="M18 54C0 40 11 24 27 28 30 5 63 1 68 24 91 16 98 47 80 51L70 58 31 58Z"/>
  <path fill="#ec7bcc" stroke="none" d="M15 36Q12 25 30 32 33 12 48 13 60 11 66 28 81 20 85 33 71 27 64 36 52 23 41 38 21 33 18 42Z"/>
  <path d="M29 40q4-8 9-1m16-3q5-9 11-1" fill="none" stroke-width="5"/>
  <path fill="#bdff44" d="M11 46C29 51 32 39 42 45 49 49 58 40 65 43 78 48 82 41 87 41c-2 11-9 14-18 13-9-1 3 22-11 21C48 74 61 52 45 54c-11 2 3 29-11 29-11-1 0-26-8-27Q14 57 11 46Z"/>
  <path fill="#34dfa9" d="M12 67q4-7 6-7 4 6 3 10a5 5 0 0 1-9-3Zm58 8q7-17 9-15c0 2 7 12 2 16q-6 6-11-1ZM43 87q4-7 6-7 4 6 3 10a5 5 0 0 1-9-3Z"/>
  <path stroke="#ecffa0" d="m34 61 1 7m24-10v4"/>
  ${spark(20,20,8)}${spark(72,16,6)}
`);

spellIcons.stampede=disc("#fef462","#fc613b",`
  <path d="m-5 21 35 6L14 12l34 6L24-4H-2Zm0 58 47-1-31 10 59 6-8 10H-1Z" fill="#f03183" stroke="none"/>
  <path d="m-4 47 23 1m-7 22h17m35-52 23 1" stroke="#fff8b9" stroke-width="5"/>
  <g transform="rotate(-10 48 48)">
    <path fill="#2edec7" d="M0 64Q54 62 54 51c6-20 19-14 22-4 23-3 19 20 4 23L62 80 8 75l14-5Z"/>
    <path fill="#fff67f" stroke="none" d="M12 66q38 4 47-8C54 71 41 70 12 66Z"/>
    <path fill="none" d="M69 48 65 25m9 24 9-19" stroke-width="7"/>
    <path fill="none" d="M69 48 65 25m9 24 9-19" stroke="#20fcb9" stroke-width="3"/>
    <path d="M73 59q3 5 10 1" fill="none"/>
    <circle fill="#fc3376" cx="33" cy="43" r="25"/>
    <path fill="none" stroke="#ffac72" stroke-width="7" d="M17 51C0 27 47 10 51 36 55 66 17 63 23 42 26 33 39 34 38 43"/>
    <path d="M26 22q8-3 14 0" stroke="#fff7bd" stroke-width="4" fill="none"/>
    ${[65,83].map((x,i)=>`<g transform="translate(${x} ${25+6*i})">
      <circle r="10.9" fill="#ff659a"/><circle r="7" fill="#fff490" stroke="none"/><circle cx="3" r="4" fill="#312052" stroke="none"/>
      <path d="M-10-9 8-5"/></g>`).join("")}
  </g>
  ${spark(13,29,8,"white")}${spark(55,85,7,"white")}
`);

spellIcons.swarm=disc("#ff5cb9","#401466",`
  <path fill="#6a1b94" stroke="none" d="M0-6 42 38 29-6h12l8 42L81-6h24L48 62 0 42Z"/>
  <g transform="rotate(17 48 48)">
    ${mirror(`<path d="M46 35Q33 13 24 18" fill="none"/>
    <path fill="#9755f8" d="M46 40C37 28 18 23 6 26Q8 56 25 54 7 64 23 79L30 69Q25 84 18 85C41 92 43 62 48 61Z"/>
    <path fill="#33e8ed" d="M8 23Q34 19 48 42L45 58Q6 60 8 23Z"/>
    <path d="M16 28Q37 26 42 48 31 50 16 28Z" fill="#ffec6c" stroke-width="2.6"/>
    <circle fill="#502788" cx="29" cy="37" r="5.5"/>
    <path fill="#ff80e2" stroke="none" d="M23 71Q24 56 39 59Z"/>
    <path stroke="#74f9da" stroke-width="2.8" d="M31 81q5-3 8-14"/>
    `)}
    <path fill="#ffc39c" d="M48 34C30 34 41 57 48 73 61 45 61 34 48 34Z"/>
    <path fill="#3a0b45" d="M38 36q10-14 20 0c5 11-17 18-20 0Z"/>
    <path stroke="#ffec75" d="m43 37 1 3m9-3-1 3"/>
  </g>
  ${spark(52,9,7)}${spark(64,18,6,"#6dffd9")}${spark(10,53)}${spark(80,72,10)}
`);

spellIcons.ward=disc("#2de7ff","#532898",`
  ${mirror(`<path d="M48 43 0 14v18l36 13L0 51v12l31-11L10 79l7 6Z" fill="#9559eb" stroke="none"/>
    <path fill="#fff3b8" d="M29 42 2 30Q0 45 11 48l-5 1Q8 60 18 59l-5 3q5 10 19 7Z"/>`)}
  <path fill="#ffb335" d="M48 9Q62 22 78 21 82 69 48 85 14 69 18 21 34 22 48 9Z"/>
  <path fill="#27e4cf" d="M48 19Q60 28 71 27 72 60 48 75 24 60 25 27 36 28 48 19Z"/>
  <path fill="#4288dc" stroke="none" d="M48 21Q60 31 69 29 69 58 48 72Z"/>
  <path fill="#fc76ac" d="m48 24 6 14 15 5-15 7-6 16-6-16-15-7 15-5Z"/>
  ${spark(48,43,11,"#fff5a5")}${spark(22,19,10,"white")}${spark(80,25,10)}${spark(25,77,8)}
`);

spellIcons.solar=disc("#fff75e","#ff5786",`
  <path fill="#fa425c" stroke="none" d="M44 48 3-3l39 19L52-1l7 34L81 6 68 54l38-14-3 29-56 2L3 99-2 35Z"/>
  <path fill="#ffb733" d="M36 85Q14 86 7 63l12 3Q4 55 7 35l13 14Q14 27 22 12 29 32 46 34l-8-21 22 17L73 8l1 28Z"/>
  <path fill="#fff977" stroke="none" d="M15 49Q23 59 32 56 18 38 24 26 28 38 48 42L34 73Z"/>
  <path fill="#4df0b6" d="M7 87Q18 68 46 63l-20-5 16-5Q24 49 25 33l21 7Q42 24 33 14L63 31 79 32l-6 8L92 50 78 62 61 59l-4 6 21 7-6 6Q52 70 40 95Z"/>
  <path d="M25 92Q35 74 51 72L40 94Z" fill="#fff575" stroke="none"/>
  <path d="M38 35q13 8 25 4M79 51l4-1M49 64l9-7" fill="none"/>
  <path d="M61 59 65 65 69 60zM73 62l3 5 2-5Z" fill="#fff7d4" stroke-width="1.7"/>
  <path fill="#fff7b2" d="M48 40Q53 56 66 47l1-5Z"/>
  <circle fill="#f84977" cx="59" cy="44" r="3.5" stroke="none"/>
  ${spark(12,28,9)}${spark(53,12,9)}${spark(84,68,8)}
`);

spellIcons.eclipse=disc("#fff164","#f63691",`
  <g transform="rotate(-15 48 48)">
    ${Array.from({length:8},(_,i)=>`<path transform="rotate(${45*i} 48 48)" fill="#ff984a" stroke-width="2.6" d="M32 26Q37 9 55 0L50 14 64 10 60 23Z"/>`).join("")}
    <circle fill="#fff87a" cx="48" cy="48" r="33"/>
    <circle fill="#251042" cx="51" cy="45" r="29"/>
    <path fill="#9843cf" stroke="none" d="M65 23C30 14 24 63 56 72Q24 74 25 43 28 5 65 23Z"/>
    <path d="M35 47Q51 66 70 43" stroke="#ff81c0" stroke-width="4" fill="none"/>
    <path d="m40 52-4 3m13 1v5m9-6 2 4m6-10 4 2" stroke="#ff81c0" stroke-width="3"/>
    ${spark(51,33,10,"#6affe8")}${spark(66,36,5)}${spark(20,31,11,"white")}
  </g>
`);

spellIcons.siege=disc("#87ffbd","#047dbe",`
  <path d="M-3 9 43 60 29 0H8Zm42 88 13-28-50 5v21Zm13-45L98 6v33l-28 16Z" fill="#168fb1" stroke="none"/>
  <path d="M-4 50Q8 68 27 60M-3 60Q5 73 23 69" stroke="#fff1ac" fill="none"/>
  <g transform="rotate(-15 48 48)">
    <path fill="#b87ade" d="M27 92 24 62l-5-4V44h10v6h7v-8h9v12h9V42h10v8h7v-7h9v15l-6 4-5 32Z"/>
    <path fill="#8645bf" stroke="none" d="M26 65 73 63 68 93H29Z"/>
    <path fill="#562267" d="M40 94V78Q48 63 56 78V95Z"/>
    <path d="m36 66-5 9 5 3-5 9m25-24 5 6 5-3-1 12" fill="none" stroke-width="2.8"/>
    <path fill="#ff5e95" d="M31 39Q20 2 34 9 52 16 62 5L67 37Q52 50 47 40 43 33 58 31L56 22Q46 26 36 23L39 44Q27 60 19 50 13 42 31 39Z"/>
    <path fill="none" d="m33 15 2 21M40 18q7 1 16-3" stroke="#fff674" stroke-width="4"/>
  </g>
  ${spark(20,26,9)}${spark(64,48,11,"#fffb9a")}${spark(83,37,6)}
`);

// A power can appear in the bar, selected tier and preview at once.
// Namespace paint servers so a hidden or replaced SVG can't break another.
export function spellIcon(id,location) {
  const prefix=id+"-"+location+"-";
  return spellIcons[id].replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix);
}

// The tidal school uses rippled shells and sea glass.
const spray=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#54f4ff" stroke-width="2.4"/><circle cx="${x-r*.28}" cy="${y-r*.32}" r="${r*.32}" fill="white" stroke="none"/>`;
spellIcons.current=disc("#74f0ff","#583aa7",`
  <path d="M-2 60Q22 70 30 39C36 17 68 3 84 37Q65 30 57 50T95 54V96H0Z" fill="#197de4"/>
  <path d="M-4 56C33 78 21 15 58 16Q83 14 87 42Q57 29 57 52Q68 41 80 49Q60 56 69 65C34 79 62 19 38 49Q20 80-4 67Z" fill="#42ffd6"/>
  <path d="M3 75Q40 84 39 55M41 31Q62 9 78 30M60 77Q81 77 94 60" stroke="#fff7ad" fill="none"/>
  ${spray(22,33,6)}${spray(34,15,3.6)}${spark(46,61,10)}${spark(79,49,8)}
`);
spellIcons.undertow=disc("#5ceae7","#2757a9",`
  <path d="M5 42C9 2 84 4 91 38Q88 59 61 66L52 80 42 87 43 73Q19 69 19 53Z" fill="#5765e5"/>
  <path d="M43 83Q51 59 29 56C-9 51 13 12 57 16C96 19 97 46 70 52C41 59 21 44 42 33Q57 27 66 36Q42 34 52 43C78 49 86 24 53 25C19 23 11 46 37 48Q73 55 43 83Z" fill="#61ffdf"/>
  <path d="M29 29Q37 22 52 22M58 66Q82 62 86 46" fill="none" stroke="#ffffa5"/>
  ${spray(18,60,4)}${spray(72,73,6)}${spark(67,17,9)}${spark(20,45,8)}
`);
spellIcons.tidepool=disc("#fff595","#168ec4",`
  ${mirror('<path d="M47 79Q15 81 9 43Q4 30 18 31Q18 16 30 20Q34 9 49 17V79Z" fill="#fd81b3"/><path d="M17 31 43 65 30 20M11 43 43 70" fill="none" stroke="#ffc499" stroke-width="4"/>')}
  <circle cx="48" cy="49" r="22" fill="#b6daff"/><circle cx="46" cy="46" r="17" fill="#ecffe8" stroke="none"/>
  <path d="M42 33H54V43H64V55H54V65H42V55H32V43H42Z" fill="#56f6b8" stroke-width="2.5"/>
  <path d="M13 65Q48 80 83 65Q48 109 13 65Z" fill="#34ffd6"/>
  ${spark(27,39,11)}${spark(73,57,10,"white")}
`);
spellIcons.tempest=disc("#a163ff","#20418a",`
  <path d="M17 49C-5 47 5 22 22 25C20 12 41 4 53 20C71 4 84 23 79 32C101 43 87 56 70 54Z" fill="#bd99ff"/>
  <path d="M9 62Q17 78 35 66T65 66Q79 77 90 61L84 86 41 98 16 88Z" fill="#2be9db"/>
  <path d="M51 22 25 56H43L33 86 74 42 54 44 68 22Z" fill="#fff273"/>
  <path d="M22 34 16 43M78 44 69 58M28 22 21 30" stroke="#eafff0" fill="none"/>
  ${spark(26,59,10)}${spark(73,24,10,"white")}
`);
// Canta's sun discs, copperwork and ribbons of sand share the colors of
// the Mesa Titan. Each spell keeps a distinct silhouette at button size.
spellIcons.kindle=disc("#ee8354","#781951",`
  <path fill="#ffa531" d="M48 3 54 17 70 9 68 26 87 27 75 40 89 52 66 56 48 70 28 55 7 52 20 39 9 26 28 26 26 10 42 17Z"/>
  <circle fill="#fff76b" cx="48" cy="37" r="19"/>
  <path d="M35 34Q38 24 49 24" stroke="#fffcdd" fill="none" stroke-width="5"/>
  <path d="M9 43H85V52Q56 51 56 67L73 73 77 82H22L26 73 39 67V61Q17 58 9 43Z" fill="#724071"/>
  <path d="M11 43H85V50H16Z" fill="#ffd76a" stroke-width="2.7"/>
  <path fill="#41edce" d="M48 42 61 56 48 71 35 56Z"/>
  <path fill="#fff895" d="m48 49 5 7-5 7-5-7Z" stroke="none"/>
  ${spark(25,62,8)}${spark(74,62,8)}
`);
spellIcons.cinders=disc("#fd999b","#65359a",`
  <circle cx="62" cy="30" r="16" fill="#ffe86a"/>
  <path fill="#f8873d" d="M-2 61Q20 59 44 37 71 67 97 64V97H-2Z"/>
  <path fill="#ffe671" d="M-8 53Q25 28 50 59 70 54 94 36L96 97H0Z"/>
  <path fill="#cb505e" d="M-8 76Q28 84 62 52L96 73 96 97H-5Z"/>
  <path d="M11 39Q29 25 49 35T88 35M8 57Q23 45 49 52T96 42M13 66Q30 59 44 67T84 66" fill="none" stroke="#56234e" stroke-width="9"/>
  <path d="M11 39Q29 25 49 35T88 35M8 57Q23 45 49 52T96 42M13 66Q30 59 44 67T84 66" fill="none" stroke="#fff2b4" stroke-width="4"/>
  ${spark(32,20,10)}${spark(58,79,10)}${spark(74,52,7,"white")}
`);
spellIcons.anvil=disc("#5beed3","#5260b5",`
  <path d="M9 76 24 77 8 62 39 74 58 67 83 56 72 72 91 73 46 94Z" fill="#fff989"/>
  <g transform="rotate(32 48 48)">
    <rect x="42" y="15" width="12" height="71" rx="5" fill="#ffbf46"/>
    <path fill="#7d3c67" d="M14 20H81L85 25V44L80 50H14L10 44V26Z"/>
    <path fill="#ffbf58" d="M18 18H27V52H18ZM70 18H79V52H70Z"/>
    <path fill="#45edcc" d="m48 19 13 16 -13 15 -13 -15Z"/>
    ${spark(48,35,9)}
  </g>${spark(20,51,10)}${spark(66,73,9)}
`);
spellIcons.volcano=disc("#fd9079","#542473",`
  <path d="M0 83Q15 70 38 81T94 71L95 98H0Z" fill="#ea8740"/>
  <path d="M17 23C0 47 70 43 79 18L72 38C60 44 74 61 51 67Q34 71 39 87L28 85Q29 76 37 68C55 54 14 59 17 23Z" fill="#df6a3d"/>
  <path d="M75 9C49 2 5 18 21 27 40 36 80 16 64 14Q56 13 43 18C41 12 75 2 81 16 90 38 6 54 9 26 11 8 56 0 75 9Z" fill="#ffd768" stroke-width="3"/>
  <path d="M14 44Q28 56 61 40 79 31 81 36 84 47 52 55 16 61 14 44ZM28 62Q42 67 65 53 69 70 39 73L34 80Z" fill="#fff28a"/>
  <path d="M20 28Q38 36 63 22M30 53Q49 54 72 42" fill="none" stroke="#fff9d6"/>
  ${spark(18,60,10)}${spark(62,73,9)}${spark(73,33,8,"white")}
`);
