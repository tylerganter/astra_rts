// Run after npm run build. Both browser contexts use an ephemeral loopback server.
import assert from "node:assert/strict";
import {once} from "node:events";
import {launchChrome,research,setRallyAndRefund,clearRally,verifyLiveSettings,verifyLockedPowers,verifyCombatPowers} from "./peer-browser.mjs";
import QRCode from "qrcode";
import {createGameServer} from "../server.mjs";
import {LANES} from "../src/battle.js";

const server=createGameServer({countdown:1,tickMs:15});
server.listen(0,"127.0.0.1");
await once(server,"listening");
const base="http://127.0.0.1:"+server.address().port+"/";
const errors=[];
let browser;

async function phone(width,height) {
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  p.on("pageerror",e=>errors.push(e.message));
  const seen=p.observations={};
  p.on("websocket",ws=>ws.on("framereceived",({payload})=>{
    const message=JSON.parse(payload);
    const state=message.kind==="start"?message.state:message;
    if(state.kind!=="frame")return;
    seen.initial??=state;
    seen.latest=state;
    if (state.research) (seen.projects??=new Set()).add(state.research[0]);
    for (const event of state.events) if (event.side===1) (seen.events??=new Set()).add(event.kind);
    seen.bow??=state.units.find(row=>row[1]===0 && row[2]==="bow");
    seen.shot??=state.shots.find(row=>row[0]==="arrows");
    seen.acid??=state.units.find(row=>row[1]===1 && row[17]>0);
    seen.ownZone??=state.zones.find(row=>state.powers.includes(row[0]));
  }));
  p.setDefaultTimeout(14000);
  return p;
}

async function inviteFrom(host) {
  const qr=host.locator("#inviteQR");
  await qr.waitFor();
  const link=await host.inputValue("#inviteURL");
  assert.equal(new URL(link).origin,new URL(base).origin);
  assert.match(new URL(link).searchParams.get("join"),/^[A-Z2-9]{8}$/);
  const modules=QRCode.create(link,{errorCorrectionLevel:"M"}).modules;
  const result=await qr.evaluate(async (img,n)=>{
    await img.decode();
    if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")) {
      const [code]=await new BarcodeDetector({formats:["qr_code"]}).detect(img);
      return code?.rawValue;
    }
    // Without native detection, compare every visible module to the invite's QR.
    const canvas=document.createElement("canvas");
    const size=canvas.width=canvas.height=(n+8)*5;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(img,0,0,size,size);
    const data=ctx.getImageData(0,0,size,size).data;
    return Array.from({length:n*n},(_,i)=>{
      const x=22+(i%n)*5,y=22+Math.floor(i/n)*5;
      return +(data[(y*size+x)*4]<128);
    });
  },modules.size);
  if (Array.isArray(result)) assert.deepEqual(result,Array.from(modules.data));
  else assert.equal(result,link);
  return link;
}

async function waitForFrame(page,condition,description) {
  const limit=Date.now()+18000;
  while(!condition(page.observations)) {
    assert.ok(Date.now()<limit,"Timed out waiting for "+description);
    await page.waitForTimeout(50);
  }
}

// Use the same field geometry as the short landscape layout. Only the
// opening swordsmen take this route. The second squad defends the center.
async function sendScout(guest) {
  await guest.tap("#all");
  const [x,y]=await guest.evaluate(z=>{
    const top=document.querySelector("nav").getBoundingClientRect().bottom;
    const foot=document.querySelector("#cards").getBoundingClientRect().top;
    const scale=Math.max(5,Math.min(innerWidth/62,innerHeight/33,(foot-top-37)/21.4));
    return [innerWidth/2,(top+foot-35)/2+scale*.735*z];
  },LANES[0]);
  await guest.touchscreen.tap(x,y);
  await guest.tap("#clear");
}

try {
  browser=await launchChrome(["--enable-unsafe-swiftshader"]);
  const host=await phone(390,844),guest=await phone(844,390);
  await host.goto(base);
  assert.equal(await host.locator("#invite").isVisible(),false);
  assert.equal(await host.getAttribute("html","lang"),"en");
  await host.tap("#pause");
  await host.tap('#language [data-lang="it"]');
  assert.equal(await host.getAttribute("html","lang"),"it");
  await host.tap("#resume");
  // A complete but impossible LAN code exercises the real server's error
  // response. The browser should translate it and retain the saved locale.
  await host.goto(base+"?join=00000000");
  assert.match(await host.textContent("#lobbyGo"),/Entra in battaglia/);
  await host.tap("#lobbyGo");
  assert.match(await host.textContent('#lobby [role="alert"]'),/invito è scaduto/);
  assert.equal(await host.textContent("#lobbyGo"),"Riprova");
  await host.tap("#lobbyExit");
  await host.tap("#pause");
  assert.match(await host.textContent("#friend"),/Sfida un amico/);
  await host.tap("#friend");
  await guest.goto(await inviteFrom(host));
  assert.match(await host.getAttribute("#inviteQR","alt"),/Codice QR/);
  assert.equal(await host.textContent("#copyInvite"),"Copia link");
  assert.equal(await guest.getAttribute("html","lang"),"en");
  assert.match(await guest.textContent("#lobbyGo"),/Join battle/);
  await guest.tap("#lobbyGo");
  for(const p of [host,guest]) {
    await p.waitForFunction(()=>!document.querySelector("#menu").open && document.querySelector("#clock").textContent!=="00:00");
  }
  assert.equal(guest.url(),base);
  await verifyLiveSettings(guest,host);
  assert.equal(await host.locator(".crest .lion").count(),1);
  assert.equal(await guest.locator(".crest .wolf").count(),1);
  for(const p of [host,guest])assert.equal(await p.textContent("#squadCount"),"1");
  await setRallyAndRefund(guest,host);
  assert.ok(guest.observations.latest.rally);
  assert.equal(host.observations.latest.rally,null);
  await clearRally(guest);
  assert.equal(guest.observations.latest.rally,null);
  await verifyLockedPowers(host,guest);
  assert.deepEqual(guest.observations.initial.shrines.map(s=>s[0]),[null,null,0,1]);
  await sendScout(guest);
  await host.tap("#bow");
  await guest.tap("#pike");
  await Promise.all([[host,"bow"],[guest,"pike"]].map(async([p,id])=>{
    await p.waitForSelector("#"+id+".training[data-queued='1']");
    assert.equal(await p.textContent("#squadCount"),"1");
    assert.equal(await p.textContent("#reserved"),"+1");
    await p.waitForFunction(()=>document.querySelector("#squadCount").textContent==="2");
    assert.equal(await p.textContent("#reserved"),"");
  }));
  await guest.waitForSelector("#sitePanel #buildTower");
  await guest.tap("#buildTower");
  await waitForFrame(guest,s=>s.latest.shrines[0][3]>0,"tower construction");
  assert.equal(host.observations.latest.shrines[0][0],1);
  for(const level of [1,2]) await research(host,"arrow",level);
  for(const p of [host,guest]) {
    assert.deepEqual(p.observations.latest.shrines[0],[1,-1,true,0,false]);
    for(const kind of ["capture","build","built"])assert.ok(p.observations.events.has(kind));
  }
  assert.deepEqual([...host.observations.projects],["arrow"]);
  assert.equal(guest.observations.projects,undefined);
  await guest.tap("#upgrades");
  assert.equal(await guest.locator('[data-row="arrow"] .full').count(),0);
  await guest.tap("#forgeBack");
  const view=guest.observations;
  assert.equal(view.initial.keeps[0],null);
  assert.equal(view.initial.units.length,1);
  assert.equal(view.bow,undefined,"unscouted equipment stays out of the guest view");
  assert.deepEqual(view.latest.upgrades,[0,0,0,0]);
  await host.tap("#all");
  await host.tap("#attack");
  await waitForFrame(guest,s=>s.acid,"acid arrows");
  assert.equal(view.bow?.[20],2,"acid arrows visible on first contact");
  assert.equal(view.shot?.[8],2,"the launched arrow retains the correct rank");
  assert.ok(view.acid?.[17]>0,"the target receives a corrosion timer");
  assert.deepEqual(view.latest.upgrades,[0,0,0,0]);
  await verifyCombatPowers(host,guest,{edge:true});
  assert.deepEqual(host.observations.latest.powers,["heal"]);
  assert.deepEqual(guest.observations.latest.powers,["mirage"]);
  assert.equal(host.observations.ownZone[3],-15,"portrait left edge clamps to the northern bank");
  assert.equal(guest.observations.ownZone[2],26,"landscape right edge clamps to the eastern bank");
  await guest.tap("#pause");
  assert.equal(await guest.locator("#friend").count(),0);
  await guest.tap("#leave");
  await guest.tap("#leave");
  assert.match(await host.textContent("#reason"),/ha lasciato la stanza/);
  await host.tap("#return");
  await Promise.all([host,guest].map(async p=>{
    assert.equal(await p.locator("dialog[open]").count(),0);
    assert.equal(await p.textContent("#squadCount"),"1");
    assert.equal(await p.textContent("#clock"),"00:00");
    await p.tap("#bow");
    await p.waitForFunction(()=>document.querySelector("#squadCount").textContent==="2");
  }));
  assert.deepEqual(errors,[]);
  console.log("Italian LAN host and English guest passed Settings QR invite, translated errors, rally and refund, recruitment, tower capture and build, private research, spells, exit and return to solo.");
} finally {
  server.close();
  await browser?.close();
}
