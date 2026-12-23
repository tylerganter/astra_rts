import {dress} from "./festival-wear.js";
import {armHero} from "./festival-instruments.js";
import {portrait} from "./festival-portraits.js";

export function festivalHero(type,model,pal,w){
  dress(type,model,pal,w);
  armHero(type,model.weapon,pal,w);
  portrait(type,model.head,model.lenses);
}
