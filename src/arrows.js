// Faction order follows REALMS. Bonuses are totals for the rank at launch.
export const BURN_DPS=10;
const plain={bonus:0};
const ranks=[
  [plain,{bonus:15,poison:3,venomTime:3},{bonus:40,poison:6,venomTime:3}],
  [plain,{bonus:25,weakness:12,hexTime:2.5},{bonus:50,weakness:24,hexTime:2.5}],
  [plain,{bonus:15,arc:5,reach:4.25},{bonus:40,arc:10,reach:4.25}],
  [plain,{bonus:15,burn:BURN_DPS,burnTime:.5,structure:15},{bonus:40,burn:BURN_DPS,burnTime:1.2,structure:20}]
];

export const arrowStats=(faction,level)=>ranks[faction][level];
