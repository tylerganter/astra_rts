import test from "node:test";
import assert from "node:assert/strict";
import {Battle,BUFF,CASTLE_SIGHT,POWER_TIERS,MAX_SQUADS,REALMS,ROSTER,TOWER,UPGRADES,rosterFor} from "../src/battle.js";
import {guideBody} from "../src/guide.js";
import {getLanguage,setLanguage} from "../src/i18n.js";
import {magicName,stageName,unitHint,unitName,upgradeName} from "../src/terms.js";

// Restore the browser/build flags so testing one edition cannot affect another.
function setup(ctx,language,touch,web=true,duels=true) {
  const saved=getLanguage();
  ctx.after(()=>setLanguage(saved));
  setLanguage(language);
  const flags={matchMedia:query=>({matches:touch && query.includes("coarse")}),__STATIC__:web,__DUELS__:duels};
  for(const [key,value] of Object.entries(flags)) {
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    ctx.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
    globalThis[key]=value;
  }
}

for(const language of ["it","en"]) for(const side of [0,1]) for(const touch of [false,true]) {
  test(`guide · ${language} · ${REALMS[side]} · ${touch?"touch":"desktop"}`,ctx=>{
    setup(ctx,language,touch);
    const b=new Battle(side),it=language==="it";
    const html=guideBody({b});
    assert.ok(html.startsWith(it?"<h2>Guida</h2>":"<h2>Field guide</h2>"));
    assert.ok(html.indexOf(stageName(side))<html.indexOf(stageName(b.enemy)));
    assert.match(html,it?/primo ordine/:/first order/);
    assert.match(html,it?/nebbia.*castello.*nascosto/:/castle.*fog.*hidden/);
    assert.match(html,it?/ingranaggio/:/gear/);
    assert.match(html,it?/Sfida un amico.*Crea stanza.*codice QR.*Entra in battaglia/:/Play a friend.*Create room.*QR code.*Join battle/);
    assert.match(html,it?/recuperare tutto l’oro.*punto di raduno/:/full refund.*rally point/);
    assert.match(html,it?/Frecce scintillanti.*Frecce acide/:/Spark arrows.*Acid arrows/);
    const keyboard=it?"Scorciatoie da tastiera":"Keyboard shortcuts";
    assert.equal(html.includes(keyboard),!touch);
    if(touch) assert.match(html,it?/Tocca due volte.*Tieni premuto.*due dita/:/Double-tap.*Press and hold.*Pinch/);
    else assert.match(html,it?/doppio clic.*Maiusc.*Alt/:/Double-click.*Shift-click.*Alt/);
    assert.doesNotMatch(html,/(undefined|\[object Object\]|NaN)/);
    if(it) assert.doesNotMatch(html,/\b(Field guide|squads?|gold|seconds?|click|hover|archers|swordsmen|castle|settings|upgrades|training|tap|watchtower|friend|join)\b/i);
    const rows=[...html.matchAll(/<div class="row">.*?<span>(.*?)<\/span><\/div>/gs)];
    const order=[...rosterFor(side),...rosterFor(b.enemy).slice(4)];
    assert.equal(rows.length,order.length);
    for(const [i,type] of order.entries()) {
      const {cost,build}=ROSTER[type];
      assert.ok(rows[i][0].includes(type+"Art"));
      assert.ok(rows[i][1].includes(unitName(type)));
      assert.ok(rows[i][1].includes(unitHint(type)));
      assert.ok(rows[i][1].includes(cost+(it?" oro":" gold")+" · "+build+"s"));
    }
    assert.ok(html.includes((it?"reclutare "+(side?"la":"il"):"recruit a")+" <strong>"+unitName(order[5])+"</strong>"));
    for(const term of [BUFF.weapon+"%",BUFF.armor+"%",BUFF.arrow+"%",2*BUFF.arrow+"%",CASTLE_SIGHT.join(" → "),
      UPGRADES.castle.costs[0],MAX_SQUADS+(it?" squadre":" squads"),TOWER.cost,TOWER.build+(it?" secondi":" seconds"),
      upgradeName("armor"),upgradeName("weapon"),POWER_TIERS.join(" / "),magicName("meteor"),it?"Poteri":"Powers",it?"bosco":"grove"]) {
      assert.ok(html.includes(term),String(term));
    }
  });
}

test("the guide follows round state and language changes without restarting",ctx=>{
  setup(ctx,"en",false,false);
  const game={b:new Battle()};
  game.b.started=true;
  assert.match(guideBody(game),/solo battle is paused/);
  assert.match(guideBody(game),/Play a friend.*QR code/);
  assert.doesNotMatch(guideBody(game),/Create room/);
  game.session={};
  assert.match(guideBody(game),/duel continues while you read/);
  assert.doesNotMatch(guideBody(game),/Play a friend/);
  setLanguage("it");
  assert.match(guideBody(game),/duello continua mentre leggi/);
  assert.doesNotMatch(guideBody(game),/Sfida un amico/);
  game.b.winner=0;
  assert.match(guideBody(game),/Battaglia conclusa/);
  setLanguage("en");
  assert.match(guideBody(game),/Battle over/);
});

test("the guide omits invitations in solo-only builds",ctx=>{
  setup(ctx,"it",true,true,false);
  assert.doesNotMatch(guideBody({b:new Battle()}),/codice QR|Sfida un amico/);
});
