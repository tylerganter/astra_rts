// The WebRTC host and the Wi-Fi server share the authoritative clock,
// commander views and vote rules. Neither transport simulates a guest army.
import {Battle,REALMS} from "./battle.js";
import {MAPS} from "./maps.js";
import {CommanderView,frame,perform,nextLayout} from "./network.js";

export const tick=1/30;
export function createRound(host,round=1,setup={},countdown=3) {
  const layout=setup.layout??nextLayout(setup.map??0);
  const game=new Battle(host,1,true,{...setup,layout});
  const votes=game.factions.map((_,i)=>setup.bots?.includes(i)??false);
  const views=votes.map((bot,i)=>bot?null:new CommanderView(i));
  let steps=Math.round(countdown/tick);
  game.started=steps===0;
  return {
    round,layout:game.layout,
    get complete() {return game.winner!==null},
    get countdown() {return Math.ceil(steps*tick)},
    // No need to send an identical frame on every tick of the countdown.
    advance() {
      if (steps===0) {game.step(tick);return true;}
      game.started=--steps===0;
      return steps%30===0;
    },
    order(side,action) {
      if (views[side] && !steps && !this.complete) perform(game,side,action,views[side]);
    },
    vote(side) {
      if (this.complete && views[side]) votes[side]=true;
      return [...votes];
    },
    get ready() {return [...votes]},
    // Project before clearing effects. A slow connection must never block
    // another seat or receive its units, IDs, treasury or pending actions.
    frames(send=()=>true) {
      const states=views.map((view,i)=>view && send(i)?frame(game,this.countdown,view):null);
      game.events.length=0;
      return states;
    },
    // Existing duel callers expect the host's view first, even in seat 1.
    states() {
      const frames=this.frames();
      return [frames[host],...frames.filter((_,i)=>i!==host)];
    }
  };
}

export class HostRoom {
  constructor(host,map,countdown=3) {
    this.host=host;
    this.map=map;
    this.countdown=countdown;
    this.players=Array(MAPS[map].players).fill(null);
    this.match=null;
  }
  get multi() {return this.players.length>2}
  get openSeat() {return this.match?-1:this.players.indexOf(null)}
  get waiting() {return this.players.some(p=>p && !p.socket)}
  roster(side) {
    return {kind:"roster",side,host:this.host,factions:this.players.map(p=>p?.faction??null),
      connected:this.players.map(p=>!!p?.socket)};
  }
  // Only a deliberate host action can fill the open seats. A human who is
  // reconnecting still owns a seat and cannot be replaced with a bot.
  start(fill=false) {
    if (this.match || this.waiting || !this.players[this.host] ||
        (this.openSeat!==-1 && !(fill && this.multi))) return false;
    const factions=this.players.map(p=>p?.faction??null),bots=[];
    for (const [i,faction] of factions.entries()) if (faction===null) {
      bots.push(i);
      factions[i]=REALMS.findIndex((_,id)=>!factions.includes(id));
    }
    this.setup={map:this.map,factions,bots};
    this.restart();
    return true;
  }
  restart() {
    const layout=nextLayout(this.map,this.match?.layout),round=(this.match?.round??0)+1;
    this.match=createRound(this.host,round,{...this.setup,layout},this.countdown);
  }
  vote(side) {
    if (!this.match?.complete || this.waiting || !this.players[side]) return false;
    if (!this.match.vote(side).every(Boolean)) return false;
    this.restart();
    return true;
  }
}
