import {paletteSlots} from "../src/team-colors.js";
import test from "node:test";
import assert from "node:assert/strict";
import {Battle,BUFF,CASTLE_SIGHT,POWER_TIERS,MAX_SQUADS,REALMS,ROSTER,TOWER,UPGRADES,TYPES,rosterFor,squadTrainingTime} from "../src/battle.js";
import {arrowStats} from "../src/arrows.js";
import {guideBody} from "../src/guide.js";
import {getLanguage,setLanguage} from "../src/i18n.js";
import {magicName,stageName,unitHint,unitName,upgradeName} from "../src/terms.js";
import {MAPS} from "../src/maps.js";
import {trait} from "../src/picker.js";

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
  test(`guide · ${language} · seat ${side} · ${touch?"touch":"desktop"} · every duel matchup and map`,ctx=>{
    setup(ctx,language,touch);
    for(const player of REALMS.keys()) for(const enemy of REALMS.keys()) for(const map of MAPS.filter(m=>m.players===2)) {
      const factions=side?[enemy,player]:[player,enemy];
      checkGuide(new Battle(side,1,false,{factions,map:map.id}),player,enemy,map,touch,language==="it");
    }
  });
}

test("training times follow your own castle but never reveal an enemy upgrade",ctx=>{
  setup(ctx,"en",false);
  const b=new Battle(1,1,false,{factions:[0,3]});
  const guide=()=>guideBody({b});
  assert.match(guide(),/6s<br>/);
  b.upgrades[1].castle=1;
  assert.match(guide(),/5\.4s<br>/);
  assert.match(guide(),/5\.85s<br>/);
  b.upgrades[1].castle=2;
  const max=guide();
  assert.match(max,/4\.8s<br>/);
  assert.match(max,/5\.2s<br>/);
  assert.match(max,/10%.*20% in total/);
  b.upgrades[0].castle=2;
  assert.equal(guide(),max);
  setLanguage("it");
  assert.match(guide(),/4,8 s<br>/);
  assert.match(guide(),/5,2 s<br>/);
});

function checkArrows(html,faction,it) {
  const names=it ? [["Frecce spinose","Frecce avvelenate"],["Frecce lunari","Frecce maledette"],
    ["Frecce elettriche","Frecce folgoranti"],["Frecce di brace","Frecce di fuoco"]] :
    [["Thorn arrows","Venom arrows"],["Moon arrows","Hex arrows"],
      ["Static arrows","Lightning arrows"],["Ember arrows","Fire arrows"]];
  const [first,second]=names[faction];
  const line=html.split("<p>").find(p=>p.includes("<strong>"+first+"</strong>"))?.split("</p>")[0];
  assert.ok(line,first);
  assert.ok(line.includes("<strong>"+second+"</strong>"),second);
  for(const [other,pair] of names.entries()) if(other!==faction)
    for(const name of pair) assert.ok(!html.includes(name),name);
  const a=arrowStats(faction,1),b=arrowStats(faction,2);
  const num=n=>it?String(n).replace(".",","):String(n);
  const time=n=>num(n)+(it?" s":"s");
  const effects=[
    [a.poison+(it?" o ":" or ")+b.poison+(it?" PV/s":" HP/s"),time(a.venomTime),it?"senza sommare":"one dose"],
    [a.weakness+"%",b.weakness+"%",time(a.hexTime),it?"più forte":"strongest"],
    [num(a.reach)+(it?" caselle":" tiles"),a.arc+(it?" o ":" or ")+b.arc,it?"senza rallentarlo":"speed unchanged"],
    [(a.bonus+a.structure)+"%",(b.bonus+b.structure)+"%",a.burn+(it?" PV/s":" HP/s"),time(a.burnTime),time(b.burnTime)]
  ];
  for(const term of [a.bonus+"%",b.bonus+"%",...effects[faction]]) assert.ok(line.includes(term),line+" missing "+term);
  assert.ok(line.indexOf(first)<line.indexOf(a.bonus+"%") && line.indexOf(a.bonus+"%")<line.indexOf(second) &&
    line.indexOf(second)<line.indexOf(b.bonus+"%"));
}

function checkGuide(b,player,enemy,map,touch,it) {
  const html=guideBody({b});
  assert.ok(html.startsWith(it?"<h2>Guida</h2>":"<h2>Field guide</h2>"));
  const colors=paletteSlots(b.factions).map(i=>(it?["verde","rosa","blu","giallo"]:["green","pink","blue","yellow"])[i]);
  const strong=text=>"<strong>"+text+"</strong>";
  const yours=strong(colors[b.player]),theirs=strong(colors[b.enemy]);
  const own=strong(stageName(player)),rival=strong(stageName(enemy));
  assert.ok(html.includes(strong(REALMS[player])) && html.includes(yours) && html.includes(own));
  assert.ok(html.includes(trait(player)));
  if(player===enemy) {
    assert.ok(html.includes(theirs) && html.indexOf(yours)<html.indexOf(theirs));
    assert.ok(html.includes(it?"Entrambi gli eserciti":"Both armies"));
    assert.equal(html.split(trait(player)).length,2,"Avoid duplicate traits in mirror duels");
    assert.ok(!html.includes(it?" · Avversario":" · Opponent"));
  } else {
    assert.ok(html.indexOf(own)<html.indexOf(rival));
    const label=REALMS[enemy]+(it?" · Avversario":" · Opponent");
    assert.ok(html.includes(label) && html.indexOf(label)<html.indexOf(trait(enemy)));
    assert.ok(html.indexOf(trait(enemy))<html.indexOf(strong(unitName(rosterFor(enemy)[4]))));
  }
  assert.ok(html.includes(it?map.it:map.name) && html.includes(it?map.descriptionIt:map.description));
  assert.match(html,it?/funghi color ambra/:/amber mushrooms/);
  assert.ok(html.includes(magicName(player===2?"watch":"scout")));
  assert.ok(html.includes(it?(touch?"Tocca il totale":"Fai clic sul totale"):(touch?"Tap your gold":"Click your gold")));
  assert.match(html,it?/primo ordine/:/first order/);
  assert.match(html,it?/spadaccini e senza oro/:/swordsmen and no gold/);
  assert.doesNotMatch(html,/order or recruit|ordine o reclutamento/);
  assert.match(html,it?/nebbia.*castello.*nascosto/:/castle.*fog.*hidden/);
  assert.match(html,it?/ingranaggio/:/gear/);
  assert.match(html,it?/Sfida un amico.*Crea stanza.*codice QR.*Entra in battaglia/:/Play a friend.*Create room.*QR code.*Join battle/);
  assert.match(html,it?/recuperare tutto l’oro.*punto di raduno/:/full refund.*rally point/);
  assert.ok(html.includes(it?"25% dei danni base":"25% of base damage"));
  checkArrows(html,player,it);
  const keyboard=it?"Scorciatoie da tastiera":"Keyboard shortcuts";
  assert.equal(html.includes(keyboard),!touch);
  for(const key of ["1–4",it?"Maiusc + 1–4":"Shift + 1–4","Z X C V B N","M","G","WASD","Q E T Y",it?"Backspace / Canc":"Backspace / Delete"])
    assert.equal(html.includes(strong(key)),!touch,key);
  if(touch) assert.match(html,it?/Tocca due volte.*Tieni premuto.*due dita/:/Double-tap.*Press and hold.*Pinch/);
  else assert.match(html,it?/doppio clic.*Maiusc.*Alt/:/Double-click.*Shift-click.*Alt/);
  assert.doesNotMatch(html,/(undefined|\[object Object\]|NaN)/);
  if(it) assert.doesNotMatch(html,/\b(Field guide|squads?|gold|seconds?|click|hover|archers|swordsmen|castle|settings|upgrades|training|tap|watchtower|friend|join)\b/i);
  const rows=[...html.matchAll(/<div class="row">.*?<span>(.*?)<\/span><\/div>/gs)];
  const order=[...rosterFor(player),...(player===enemy?[]:rosterFor(enemy).slice(TYPES.length))];
  assert.equal(rows.length,order.length);
  for(const [i,type] of order.entries()) {
    const {cost}=ROSTER[type],build=squadTrainingTime(type);
    assert.ok(rows[i][0].includes(type+'Art" data-faction="'+(i<6?player:enemy)+'"'));
    assert.ok(rows[i][1].includes(unitName(type)));
    assert.ok(rows[i][1].includes(unitHint(type)));
    assert.ok(rows[i][1].includes(cost+(it?" oro":" gold")+" · "+(it?String(build).replace(".",",")+" s":build+"s")));
  }
  for(const i of [4,5]) {
    const price=UPGRADES.castle.costs[i-4];
    const unlock=it?"sblocca ":"unlocks ";
    assert.ok(html.includes(unlock+strong(unitName(order[i]))));
    assert.ok(html.includes(price+(it?" oro":" gold")));
  }
  for(const term of [BUFF.weapon+"%",BUFF.armor+"%",CASTLE_SIGHT.join(" → "),
    UPGRADES.castle.costs[0],MAX_SQUADS+(it?" squadre":" squads"),TOWER.cost,TOWER.build+(it?" secondi":" seconds"),
    upgradeName("armor"),upgradeName("weapon"),POWER_TIERS.join(" / "),magicName("meteor"),it?"Poteri":"Powers",it?"bosco":"grove"]) {
    assert.ok(html.includes(term),String(term));
  }
}

test("the guide follows round state and language changes without restarting",ctx=>{
  setup(ctx,"en",false,false);
  const game={b:new Battle()};
  game.b.started=true;
  assert.match(guideBody(game),/solo battle is paused/);
  assert.match(guideBody(game),/same Wi-Fi.*Play a friend.*Create room.*QR code/);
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


for(const language of ["en","it"]) test("Free-for-all field guide · "+language,ctx=>{
  setup(ctx,language,true);
  for (const map of MAPS.filter(m=>m.players>2)) for (const side of map.starts.keys()) {
    const b=new Battle(side,1,false,{map}),html=guideBody({b});
    for(const f of b.factions) {
      assert.ok(html.includes(trait(f)));
      assert.ok(html.includes(unitName(rosterFor(f)[5])));
    }
    assert.ok(html.includes(stageName(b.factions[side])));
    checkArrows(html,b.factions[side],language==="it");
    assert.ok(html.includes(language==="it"?"Sfida gli amici":"Invite friends"));
    assert.ok(guideBody({b,session:{}}).includes(language==="it"?"La partita continua":"The battle continues"));
    assert.doesNotMatch(html,/undefined|NaN/);
  }
});
