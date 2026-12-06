/* --------------------------------------------------------------------------
   State
   -------------------------------------------------------------------------- */
const gameState = {
  day: 1,
  timeOfDay: 'day',
  sanity: 20,
  food: 70,
  health: 100,
  money: 0,
  militaryTrust: 0, // Kept out of the player HUD.
  terroristTrust: 0, // Kept out of the player HUD.
  endingRoute: null,
  day8BackpackSorted: false,
  inventory: [],
  clues: [],
  currentMap: 'house',
  flowersCollected: 0,
  keySpawned: false,
  keyCollected: false,
  letterRead: false,
  tableSuppliesCollected: false,
  questState: {
    neighborsTalked: [],
    befriendedKid: false,
    day1Complete: false,
    witnessTalked: false,
    brokenGlassCollected: 0,
    day2Complete: false,
    day3Flowers: 0,
    day5FavorStarted: false,
    day5SacksCarried: 0,
    day5FavorComplete: false,
    day5Cooked: false,
    day5Complete: false,
    day5NightClueFound: false,
    day6IntroSeen: false,
    day6JobsCompleted: [],
    day6ActiveEmployer: null,
    day6Question: 0,
    day6MilitaryTrustStart: 0,
    day6TerroristTrustStart: 0,
    day7FarewellSaid: false,
    day7FlowersCollected: 0,
    day7TravelerDecision: null,
    day7RoadClueFound: false
  }
};
const curfewState = { active: false, sanityAtStart: 0, gunshotTimer: 3.5, alertTimer: 0 };
const busEscape = { active: false, elapsed: 0 };
const survivalRuntime = { hallucinations: [], invulnerability: 0, deathShown: false };
const audioRuntime = { footstepTimer: 0 };
const SAVE_KEY = 'pallanchacra-daily-save-v1';
let memoryAutosave = null;

/* --------------------------------------------------------------------------
   Map data and rendering
   -------------------------------------------------------------------------- */
const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const introState = { phase: 'title', slideIndex: 0, fade: 0 };
const cutsceneSlides = [
  'Cerro de Pasco, Peru, 1989. The night everything changed...',
  'Armed figures in blurry uniforms surround your parents. You try to run, but you can’t move.',
  'Their faces are unclear in the dark. Before you can scream, they are forced away.',
  'The next morning, the house is silent.'
];
// Palette: highland sky, puna grasses, adobe, and vivid woven-cloth accents.
const palette = {
  sky: '#8bb3c6', cloud: '#e5dfcc', mountain: '#5c6560', mountainLight: '#838778',
  grass: '#68784e', grassLight: '#84905a', ichu: '#b09a5d', dirt: '#b68b5c',
  adobe: '#9b6849', adobeLight: '#c09462', textileRed: '#a9463d',
  textilePink: '#bd5870', textileGold: '#dfbb55', textileBlue: '#4b8585',
  ink: '#302f2b', paper: '#e4d7b5'
};
const room = { x: 70, y: 54, width: 820, height: 430, wall: 18 };
const table = { x: 270, y: 183, width: 154, height: 84, label: 'Table with Papers' };
const bed = { x: 704, y: 320, width: 116, height: 142 };
const village = {
  bounds: { x: 28, y: 24, width: 904, height: 492 },
  path: { x: 0, y: 213, width: 960, height: 142 },
  houses: [
    { x: 108, y: 91, w: 142, h: 92, doorX: 163, doorY: 175 },
    { x: 348, y: 65, w: 132, h: 100, doorX: 398, doorY: 165 },
    { x: 658, y: 93, w: 166, h: 104, doorX: 734, doorY: 197 },
    { x: 423, y: 390, w: 148, h: 96, doorX: 484, doorY: 390 }
  ]
};
const outskirts = {
  bounds: { x: 26, y: 24, width: 908, height: 492 },
  road: { x: 0, y: 224, width: 960, height: 156 }
};
const neighbors = [
  { id: 'elena', name: 'Doña Elena', x: 300, y: 302, color: '#a9463d', accent: '#dfbb55', firstLine: 'Doña Elena lowers her voice. “Your parents left in a hurry. I only heard they were going to sell a few things. I do not know where they went.”' },
  { id: 'mateo', name: 'Don Mateo', x: 590, y: 304, color: '#4b8585', accent: '#bd5870', firstLine: 'Don Mateo glances toward the road. “People come and go these days. Your parents may have taken the mountain path, but I cannot say for certain.”' },
  { id: 'rosa', name: 'Doña Rosa', x: 742, y: 302, color: '#bd5870', accent: '#dfbb55', firstLine: 'Doña Rosa whispers, “I heard talk of Sendero meetings. Some say people were taken after them. I cannot tell you what happened to your parents.”' }
];
const neighborKid = { id: 'kid', name: 'Neighbor’s Kid', x: 354, y: 374, color: '#dfbb55', accent: '#4b8585' };
const day3Flowers = [
  { x: 322, y: 233, collected: false }, { x: 421, y: 361, collected: false },
  { x: 526, y: 350, collected: false }, { x: 848, y: 222, collected: false },
  { x: 881, y: 371, collected: false }
];
const safeDoor = { x: 747, y: 210, houseIndex: 2 };
const ruralBus = { x: 718, y: 318, width: 188, height: 76, interactX: 704, interactY: 357 };
const busMap = { bounds: { x: 56, y: 72, width: 848, height: 396 }, rearExit: { x: 870, y: 270 } };
const busSeats = [150, 245, 340, 435, 530, 625, 720, 815].flatMap(x => [
  { x, y: 137, w: 58, h: 60 }, { x, y: 343, w: 58, h: 60 }
]);
const militants = [
  { startX: 346, x: 346, y: 265, startY: 265, range: 27, speed: .72, phase: 0, detection: 68 },
  { startX: 545, x: 545, y: 275, startY: 275, range: 34, speed: .58, phase: 2.2, detection: 68 },
  { startX: 731, x: 731, y: 261, startY: 261, range: 26, speed: .82, phase: 4.1, detection: 68 }
];
const marcapomacocha = {
  bounds: { x: 26, y: 24, width: 908, height: 492 },
  houses: [
    { x: 88, y: 76, w: 142, h: 100 }, { x: 320, y: 63, w: 142, h: 106 },
    { x: 692, y: 72, w: 176, h: 132 }, { x: 118, y: 379, w: 160, h: 108 },
    { x: 686, y: 382, w: 174, h: 104 }
  ],
  neighborDoor: { x: 778, y: 224 },
  neighbor: { id: 'marcapomacocha-neighbor', name: 'Marcapomacocha Neighbor', x: 640, y: 260, color: '#4b8585', accent: '#dfbb55' },
  sacks: [ { x: 431, y: 268, collected: false }, { x: 481, y: 297, collected: false }, { x: 533, y: 267, collected: false } ],
  pastureExit: { x: 930, y: 303 }
};
const day7Flowers = [
  { x: 275, y: 197, collected: false }, { x: 604, y: 190, collected: false },
  { x: 598, y: 369, collected: false }, { x: 320, y: 366, collected: false }
];
const roadToLima = {
  bounds: { x: 26, y: 24, width: 908, height: 492 },
  traveler: { x: 466, y: 314, name: 'Stranded Traveler', color: '#887154', accent: '#b9a276' },
  clue: { x: 692, y: 222, collected: false },
  transport: { x: 866, y: 302, w: 94, h: 76 }
};
const finalRoom = {
  bounds: { x: 64, y: 48, width: 832, height: 444 },
  backpack: { x: 640, y: 350 }
};
const keepsakeBlueprints = [
  { id: 'top', name: 'Zumbayllu', symbol: 'Z', color: '#4b8585', cells: [[0, 0]] },
  { id: 'papers', name: 'Family Papers', symbol: 'P', color: '#b58b5d', cells: [[0, 0], [0, 1]] },
  { id: 'flowers', name: 'Yellow Flowers', symbol: 'F', color: '#c5a93e', cells: [[0, 0], [1, 0]] },
  { id: 'key', name: 'Burned Key', symbol: 'K', color: '#81765b', cells: [[0, 0], [0, 1]] },
  { id: 'map-photo', name: 'Map / Photo', symbol: 'M', color: '#a9463d', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'keepsake', name: 'L-shaped Keepsake', symbol: 'L', color: '#776345', cells: [[0, 0], [0, 1], [1, 1]] }
];
const backpackPuzzle = { selectedId: null, pieces: [], occupancy: Array(25).fill(null) };
const endingRuntime = { phase: 'idle', fade: 0, slideIndex: 0, slides: [] };
const neighborHome = {
  bounds: { x: 70, y: 54, width: 820, height: 430, wall: 18 },
  stove: { x: 676, y: 186, w: 82, h: 72 },
  bed: { x: 710, y: 330, w: 118, h: 126 },
  door: { x: 516, y: 472 }
};
const patrols = [
  { x: 362, y: 244, startX: 362, startY: 244, range: 82, phase: 0, speed: .65, facing: 1 },
  { x: 610, y: 332, startX: 610, startY: 332, range: 70, phase: 2.1, speed: .48, facing: -1 }
];
const pasture = {
  bounds: { x: 26, y: 24, width: 908, height: 492 },
  pen: { x: 652, y: 140, w: 230, h: 270, gateTop: 262, gateBottom: 326 },
  returnDoor: { x: 53, y: 302 }
};
// Faction identities are intentionally kept in data only and are never shown before the reflection.
const employers = [
  { id: 'A', name: 'Villager A', faction: 'Neutral', x: 134, y: 148, color: '#6e7956', accent: '#c5ab6c' },
  { id: 'B', name: 'Villager B', faction: 'Sendero', x: 134, y: 273, color: '#555b48', accent: '#a9463d' },
  { id: 'C', name: 'Villager C', faction: 'Military', x: 134, y: 414, color: '#5e6b64', accent: '#4b8585' }
];
const herdAnimals = [
  { x: 292, y: 218, startX: 292, startY: 218 },
  { x: 411, y: 302, startX: 411, startY: 302 },
  { x: 512, y: 220, startX: 512, startY: 220 }
];
const trustQuestions = [
  {
    title: 'The villager asks about your family',
    prompt: '“You are traveling alone. What happened to your family?”',
    answers: [
      '“I am still trying to understand. I would rather not say more.”',
      '“My parents disappeared. I think someone took them.”',
      '“They may be in danger. I hope people here will help me find them.”'
    ],
    deltas: [1, -5, 3]
  },
  {
    title: 'You ask a question in return',
    prompt: '“What would you like to ask me?”',
    answers: [
      '“Is the road safe for a child traveling alone?”',
      '“Who do you serve? Tell me now.”',
      '“Have you seen a family traveling with a child?”'
    ],
    deltas: [1, -5, 3]
  }
];
const witnessNeighbor = {
  id: 'witness', name: 'Witness Neighbor', x: 264, y: 257,
  color: '#6f6250', accent: '#bd5870',
  lines: [
    'I was hiding in a house near the road when your parents went to make a delivery.',
    'A truck stopped. They went to it for help. I could see it was carrying explosives.',
    'The men forced them into the truck and drove away. I saw it happen. Search the roadside for what they dropped.'
  ]
};
const flowers = [
  { x: 86, y: 263, collected: false }, { x: 286, y: 111, collected: false },
  { x: 572, y: 187, collected: false }, { x: 763, y: 420, collected: false },
  { x: 868, y: 280, collected: false }
];
const burnedKey = { x: 0, y: 0, collected: false };
const outskirtsFinds = [
  { id: 'day2-glass', x: 308, y: 292, kind: 'glass', day2Official: true, item: 'Broken Glass (Clue)', clue: { number: 6, title: 'Broken Glass', description: "From the truck's headlight—marking the exact spot where the encounter happened.", points: 1 }, collected: false },
  { id: 'day2-tracks', x: 526, y: 322, kind: 'tracks', day2Official: true, item: 'Heavy Tire Tracks (Clue)', clue: { number: 7, title: 'Heavy Tire Tracks', description: 'Deep tracks in the dirt showing which way the truck headed.', points: 1 }, collected: false },
  { id: 'day2-shawl', x: 756, y: 273, kind: 'shawl', day2Official: true, item: "Mom's Shawl (Clue)", clue: { number: 8, title: "Mom's Shawl", description: 'Proof that they were right here. Holding it brings a heavy wave of grief.', points: 1 }, collected: false },
  { id: 'top', x: 425, y: 181, kind: 'top', item: 'Zumbayllu (Spinning Top)', collected: false },
  { id: 'berries', x: 672, y: 422, kind: 'berries', item: 'Wild Berries', collected: false }
];

const maps = {
  house: { id: 'house', location: 'House - Pallanchacra', draw: drawHouse },
  village: { id: 'village', location: 'Village - Pallanchacra', draw: drawVillage },
  outskirts: { id: 'outskirts', location: 'Village Outskirts', draw: drawOutskirts },
  bus: { id: 'bus', location: 'Mountain Bus', draw: drawBus },
  marcapomacocha: { id: 'marcapomacocha', location: 'Marcapomacocha', draw: drawMarcapomacocha },
  neighborHome: { id: 'neighborHome', location: "Neighbor's House - Marcapomacocha", draw: drawNeighborHome },
  pasture: { id: 'pasture', location: 'Highland Pasture', draw: drawPasture },
  road_to_lima: { id: 'road_to_lima', location: 'Mountain Road', draw: drawRoadToLima },
  final_room: {
    id: 'final_room',
    get location() { return `New Room - ${gameState.endingRoute === 'lima' ? 'Lima' : 'Cusco'}`; },
    draw: drawFinalRoom
  }
};

function drawHouse() {
  ctx.fillStyle = palette.ink; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#514b3d'; ctx.fillRect(room.x - room.wall, room.y - room.wall, room.width + room.wall * 2, room.height + room.wall * 2);
  ctx.fillStyle = palette.adobeLight; ctx.fillRect(room.x - 7, room.y - 7, room.width + 14, room.height + 14);
  ctx.fillStyle = '#806848'; ctx.fillRect(room.x, room.y, room.width, room.height);
  for (let y = room.y + 12; y < room.y + room.height - 10; y += 28) {
    for (let x = room.x + 10 + ((y / 28) % 2) * 13; x < room.x + room.width - 8; x += 46) {
      ctx.fillStyle = ((x + y) % 3) ? '#8d7652' : '#745d42'; ctx.fillRect(x, y, 20, 2);
    }
  }
  // A woven border gives the simple room a local textile accent.
  ctx.fillStyle = palette.textileRed; ctx.fillRect(room.x + 7, room.y + 7, room.width - 14, 3);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(room.x + 7, room.y + 11, room.width - 14, 2);
  for (let x = room.x + 12; x < room.x + room.width - 14; x += 20) {
    ctx.fillStyle = palette.textileBlue; ctx.fillRect(x, room.y + 6, 5, 5);
  }
  // Door threshold at the south wall.
  ctx.fillStyle = '#27291f'; ctx.fillRect(470, room.y + room.height - 8, 92, 35);
  ctx.fillStyle = palette.adobe; ctx.fillRect(479, room.y + room.height - 5, 74, 26);
  ctx.fillStyle = '#c2a06d'; ctx.fillRect(487, room.y + room.height + 2, 58, 2);
  drawLabel('DOOR', 516, room.y + room.height - 29);
  if (distanceTo(516, 470) < 65) drawPrompt(516, 452, 'E  Go outside');
  ctx.fillStyle = '#322f28'; ctx.fillRect(652, room.y - 7, 122, 14);
  ctx.fillStyle = '#9e9b7d'; ctx.fillRect(660, room.y - 5, 106, 9);
  ctx.fillStyle = '#d1c79b'; ctx.fillRect(711, room.y - 5, 3, 9);
  drawTable();
  drawBed();
}

function drawBed() {
  ctx.fillStyle = '#453c31'; ctx.fillRect(bed.x + 7, bed.y + 10, bed.width, bed.height);
  ctx.fillStyle = '#6f5542'; ctx.fillRect(bed.x, bed.y, bed.width, bed.height);
  ctx.fillStyle = '#c7b99a'; ctx.fillRect(bed.x + 8, bed.y + 9, bed.width - 16, 40);
  ctx.fillStyle = '#a14c43'; ctx.fillRect(bed.x + 8, bed.y + 50, bed.width - 16, bed.height - 59);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(bed.x + 10, bed.y + 58, bed.width - 20, 3);
  ctx.fillStyle = '#3e372e'; ctx.fillRect(bed.x + 6, bed.y + bed.height - 8, 9, 14); ctx.fillRect(bed.x + bed.width - 15, bed.y + bed.height - 8, 9, 14);
  drawLabel('BED', bed.x + bed.width / 2, bed.y - 9);
  if (distanceTo(bed.x + bed.width / 2, bed.y + bed.height / 2) < 88) drawPrompt(bed.x + bed.width / 2, bed.y + bed.height + 22, 'E  Sleep');
}

function drawTable() {
  if (!gameState.tableSuppliesCollected) drawClueGlow(table.x + table.width / 2, table.y + table.height / 2, 42);
  ctx.fillStyle = '#453a2d'; ctx.fillRect(table.x + 9, table.y + 12, table.width, table.height);
  ctx.fillStyle = '#8b6a43'; ctx.fillRect(table.x, table.y, table.width, table.height);
  ctx.fillStyle = '#a27e50'; ctx.fillRect(table.x + 5, table.y + 5, table.width - 10, table.height - 10);
  ctx.fillStyle = palette.textileRed; ctx.fillRect(table.x + 7, table.y + 59, table.width - 14, 8);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(table.x + 12, table.y + 61, 5, 4); ctx.fillRect(table.x + 26, table.y + 61, 5, 4);
  ctx.fillStyle = '#d6cba9'; ctx.fillRect(table.x + 28, table.y + 17, 47, 31);
  ctx.fillStyle = '#a89a78'; ctx.fillRect(table.x + 34, table.y + 23, 31, 2); ctx.fillRect(table.x + 34, table.y + 29, 35, 2); ctx.fillRect(table.x + 34, table.y + 35, 24, 2);
  ctx.fillStyle = '#c4b48f'; ctx.fillRect(table.x + 83, table.y + 28, 42, 27);
  const near = distanceTo(table.x + table.width / 2, table.y + table.height / 2) < 78;
  drawLabel(table.label, table.x + table.width / 2, table.y - 11);
  if (near) drawPrompt(table.x + table.width / 2, table.y + table.height + 23, gameState.letterRead ? 'E  Collect items' : 'E  Read letter');
}

function drawVillage() {
  ctx.fillStyle = palette.sky; ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawPixelCloud(83, 56); drawPixelCloud(736, 46);
  // Layered, blocky ridgelines echo the steep highland slopes in the reference.
  ctx.fillStyle = palette.mountain; ctx.beginPath();
  ctx.moveTo(0, 178); ctx.lineTo(0, 108); ctx.lineTo(82, 73); ctx.lineTo(126, 92); ctx.lineTo(207, 37);
  ctx.lineTo(258, 69); ctx.lineTo(335, 24); ctx.lineTo(398, 83); ctx.lineTo(467, 54); ctx.lineTo(551, 111);
  ctx.lineTo(624, 62); ctx.lineTo(701, 94); ctx.lineTo(785, 31); ctx.lineTo(849, 70); ctx.lineTo(914, 47);
  ctx.lineTo(960, 79); ctx.lineTo(960, 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = palette.mountainLight; ctx.beginPath();
  ctx.moveTo(0, 144); ctx.lineTo(82, 73); ctx.lineTo(61, 121); ctx.lineTo(128, 96); ctx.lineTo(207, 37);
  ctx.lineTo(179, 102); ctx.lineTo(258, 69); ctx.lineTo(335, 24); ctx.lineTo(301, 104); ctx.lineTo(398, 83);
  ctx.lineTo(467, 54); ctx.lineTo(437, 113); ctx.lineTo(551, 111); ctx.lineTo(624, 62); ctx.lineTo(598, 126);
  ctx.lineTo(701, 94); ctx.lineTo(785, 31); ctx.lineTo(754, 108); ctx.lineTo(849, 70); ctx.lineTo(914, 47);
  ctx.lineTo(886, 108); ctx.lineTo(960, 79); ctx.lineTo(960, 175); ctx.closePath(); ctx.fill();
  ctx.fillStyle = palette.grass; ctx.fillRect(0, 152, canvas.width, canvas.height - 152);
  // Rocky outcrops at the foot of the slopes.
  for (let i = 0; i < 13; i++) {
    const x = (i * 83 + 15) % 950, y = 159 + (i % 3) * 12;
    ctx.fillStyle = i % 2 ? '#626451' : '#77745b'; ctx.fillRect(x, y, 22 + (i % 4) * 5, 8);
    ctx.fillStyle = '#938567'; ctx.fillRect(x + 4, y, 10, 3);
  }
  // Mountain-side grass patches and low scrub.
  for (let i = 0; i < 38; i++) {
    const x = (i * 173 + 37) % 940, y = (i * 97 + 29) % 520;
    ctx.fillStyle = i % 2 ? palette.grassLight : '#596b46'; ctx.fillRect(x, y, 15 + (i % 4) * 4, 3);
  }
  // Broad packed-earth path through the village.
  ctx.fillStyle = palette.dirt; ctx.fillRect(village.path.x, village.path.y, village.path.width, village.path.height);
  ctx.fillStyle = '#c29a69'; ctx.fillRect(0, village.path.y + 19, 960, 3);
  ctx.fillStyle = '#99764f'; ctx.fillRect(0, village.path.y + 112, 960, 3);
  village.houses.forEach((house, index) => drawNeighborHouse(house, index));
  // The home entrance is marked clearly at the north side of the path.
  ctx.fillStyle = '#eee0b5'; ctx.font = '11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('HOME', 269, 202);
  flowers.forEach((flower, index) => { if (!flower.collected) drawFlower(flower, index); });
  if (gameState.keySpawned && !burnedKey.collected) drawKey();
  neighbors.forEach(drawNeighbor);
  drawNeighborKid();
  if (gameState.day === 2) drawWitnessNeighbor();
  drawOutskirtsExit();
  if (gameState.day === 4) drawRuralBus();
  if (gameState.day === 3 && gameState.timeOfDay === 'day') day3Flowers.forEach(drawDay3Flower);
  if (gameState.day === 3 && gameState.timeOfDay === 'night') drawBurningHome();
  drawEntranceHint();
}

function drawMarcapomacocha() {
  ctx.fillStyle = '#76805a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 72; i++) {
    const x = (i * 137 + 23) % 950, y = (i * 83 + 31) % 520;
    ctx.fillStyle = i % 2 ? '#879064' : '#68764d'; ctx.fillRect(x, y, 12 + (i % 4) * 3, 2);
  }
  // Two packed-earth roads meet at a small stone plaza.
  ctx.fillStyle = '#b48b61'; ctx.fillRect(0, 224, 960, 118); ctx.fillRect(422, 0, 136, 540);
  ctx.fillStyle = '#c39c70'; ctx.fillRect(0, 236, 960, 3); ctx.fillRect(432, 0, 3, 540);
  ctx.fillStyle = '#9d7854'; ctx.fillRect(0, 333, 960, 4); ctx.fillRect(553, 0, 4, 540);
  // Plaza paving stones.
  ctx.fillStyle = '#817b68'; ctx.fillRect(377, 198, 207, 171);
  ctx.fillStyle = '#aaa28b';
  for (let y = 207; y < 360; y += 25) for (let x = 385 + ((y / 25) % 2) * 14; x < 575; x += 31) ctx.fillRect(x, y, 23, 15);
  marcapomacocha.houses.forEach((h, i) => {
    ctx.fillStyle = '#383a35'; ctx.fillRect(h.x + 7, h.y + 8, h.w, h.h);
    ctx.fillStyle = i === 2 ? '#777769' : '#777464'; ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = '#a29b84'; ctx.fillRect(h.x + 7, h.y + 8, h.w - 14, h.h - 15);
    ctx.fillStyle = '#3e403c'; ctx.fillRect(h.x - 5, h.y - 6, h.w + 10, 13);
    ctx.fillStyle = '#4d4b41'; ctx.fillRect(h.x + h.w / 2 - 15, h.y + h.h - 36, 30, 36);
    ctx.fillStyle = '#b58a5e'; ctx.fillRect(h.x + 18, h.y + 24, 27, 22); ctx.fillRect(h.x + h.w - 45, h.y + 24, 27, 22);
    ctx.fillStyle = '#83a0a0'; ctx.fillRect(h.x + 21, h.y + 27, 21, 16); ctx.fillRect(h.x + h.w - 42, h.y + 27, 21, 16);
  });
  ctx.fillStyle = '#d7cba9'; ctx.font = '10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('PLAZA', 480, 388); ctx.fillText(gameState.day === 7 ? 'ROAD →' : 'PASTURE →', 880, 292);
  const sacks = marcapomacocha.sacks;
  sacks.forEach(sack => { if (!sack.collected && !gameState.questState.day5FavorComplete) drawSack(sack.x, sack.y); });
  const neighborPrompt = gameState.day === 7
    ? (gameState.questState.day7FarewellSaid ? 'E  Talk' : 'E  Say goodbye')
    : gameState.questState.day5FavorStarted ? 'E  Check favor' : 'E  Talk';
  drawCharacterSprite(marcapomacocha.neighbor, neighborPrompt);
  if (gameState.day === 7) day7Flowers.forEach((flower, index) => { if (!flower.collected) drawFlower(flower, index); });
  drawTownDoor();
  if (gameState.timeOfDay === 'night' && gameState.day === 5) {
    drawNightTownOverlay();
    patrols.forEach(drawTownPatrol);
    if (!gameState.questState.day5NightClueFound) {
      const clue = { x: 484, y: 154 };
      drawClueGlow(clue.x, clue.y, 34);
      ctx.fillStyle = '#39543a'; ctx.fillRect(clue.x - 2, clue.y + 3, 4, 12);
      ctx.fillStyle = '#e1c75b'; ctx.fillRect(clue.x - 7, clue.y - 2, 5, 5); ctx.fillRect(clue.x + 2, clue.y - 2, 5, 5); ctx.fillRect(clue.x - 2, clue.y - 7, 5, 5);
      if (distanceTo(clue.x, clue.y) < 46) drawPrompt(clue.x, clue.y + 28, 'E  Take night flower');
    }
  }
  if (distanceTo(marcapomacocha.pastureExit.x, marcapomacocha.pastureExit.y) < 60) {
    const exitPrompt = gameState.day === 6 ? 'E  Highland pasture'
      : gameState.day === 7 && gameState.questState.day7FarewellSaid ? 'E  Road to Lima'
        : gameState.day === 7 ? 'Say goodbye first' : 'Pasture path · Day 6';
    drawPrompt(855, 330, exitPrompt);
  }
}

function drawSack(x, y) {
  ctx.fillStyle = '#4a4031'; ctx.fillRect(x - 12, y - 11, 24, 24);
  ctx.fillStyle = '#b99a67'; ctx.fillRect(x - 10, y - 10, 20, 19);
  ctx.fillStyle = '#776047'; ctx.fillRect(x - 4, y - 13, 8, 4); ctx.fillRect(x - 2, y - 7, 4, 12);
  if (distanceTo(x, y) < 48) drawPrompt(x, y + 26, 'E  Lift sack');
}

function drawTownDoor() {
  const { x, y } = marcapomacocha.neighborDoor;
  ctx.fillStyle = '#dfa75b'; ctx.fillRect(x - 8, y - 8, 16, 4);
  if (distanceTo(x, y + 12) < 60) drawPrompt(x, y + 38, 'E  Enter neighbor’s house');
}

function drawNeighborHome() {
  const b = neighborHome.bounds;
  ctx.fillStyle = '#39352c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#9d8963'; ctx.fillRect(b.x - b.wall, b.y - b.wall, b.width + b.wall * 2, b.height + b.wall * 2);
  ctx.fillStyle = '#8b7755'; ctx.fillRect(b.x, b.y, b.width, b.height);
  for (let y = b.y + 20; y < b.y + b.height - 12; y += 32) {
    ctx.fillStyle = '#a08b63'; ctx.fillRect(b.x + 12, y, b.width - 24, 2);
  }
  // Woven cloth, a cooking corner, and the guest bed.
  ctx.fillStyle = '#a9463d'; ctx.fillRect(126, 96, 128, 76); ctx.fillStyle = '#dfbb55'; ctx.fillRect(136, 105, 108, 5);
  ctx.fillStyle = '#48483e'; ctx.fillRect(625, 124, 148, 162);
  ctx.fillStyle = '#282c29'; ctx.fillRect(neighborHome.stove.x, neighborHome.stove.y, neighborHome.stove.w, neighborHome.stove.h);
  ctx.fillStyle = '#706958'; ctx.fillRect(neighborHome.stove.x + 8, neighborHome.stove.y + 8, 66, 54);
  ctx.fillStyle = '#b34e31'; ctx.fillRect(neighborHome.stove.x + 22, neighborHome.stove.y + 10, 38, 5);
  ctx.fillStyle = '#d18b45'; ctx.fillRect(neighborHome.stove.x + 34, neighborHome.stove.y + 17, 16, 28);
  drawLabel('KITCHEN', 701, 174);
  if (gameState.questState.day5FavorComplete && !gameState.questState.day5Cooked && distanceTo(717, 222) < 86) drawPrompt(717, 278, 'E  Cook');
  if (gameState.questState.day5Cooked) {
    ctx.fillStyle = '#3d352b'; ctx.fillRect(neighborHome.bed.x + 5, neighborHome.bed.y + 7, neighborHome.bed.w, neighborHome.bed.h);
    ctx.fillStyle = '#775c45'; ctx.fillRect(neighborHome.bed.x, neighborHome.bed.y, neighborHome.bed.w, neighborHome.bed.h);
    ctx.fillStyle = '#c7baa0'; ctx.fillRect(neighborHome.bed.x + 8, neighborHome.bed.y + 8, neighborHome.bed.w - 16, 38);
    ctx.fillStyle = '#4b8585'; ctx.fillRect(neighborHome.bed.x + 8, neighborHome.bed.y + 50, neighborHome.bed.w - 16, neighborHome.bed.h - 58);
    if (distanceTo(769, 391) < 88) drawPrompt(769, 469, 'E  Rest');
  }
  ctx.fillStyle = '#302b23'; ctx.fillRect(494, 456, 44, 28); ctx.fillStyle = '#d1b981'; ctx.fillRect(500, 456, 32, 5);
  if (distanceTo(neighborHome.door.x, neighborHome.door.y) < 70) drawPrompt(516, 444, 'E  Go outside');
}

function drawPasture() {
  ctx.fillStyle = '#748254'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Andean slopes and ichu grass.
  ctx.fillStyle = '#59634d'; ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(120, 93); ctx.lineTo(226, 151); ctx.lineTo(352, 65); ctx.lineTo(475, 167); ctx.lineTo(616, 72); ctx.lineTo(782, 150); ctx.lineTo(920, 62); ctx.lineTo(960, 90); ctx.lineTo(960, 218); ctx.lineTo(0, 218); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#92916b'; ctx.fillRect(0, 216, canvas.width, canvas.height - 216);
  for (let i = 0; i < 66; i++) {
    const x = (i * 149 + 23) % 950, y = (i * 91 + 231) % 520;
    ctx.fillStyle = i % 2 ? '#7d8958' : '#a19868'; ctx.fillRect(x, y, 9 + (i % 4) * 3, 2);
  }
  // Narrow footpath from town to the herders' fenced corral.
  ctx.fillStyle = '#b28d61'; ctx.fillRect(0, 284, 668, 50); ctx.fillStyle = '#c19c6d'; ctx.fillRect(0, 291, 660, 3);
  // Corral interior and timber fence, with a wide open gate for the animals.
  const p = pasture.pen;
  ctx.fillStyle = '#89916a'; ctx.fillRect(p.x + 12, p.y + 12, p.w - 24, p.h - 24);
  ctx.fillStyle = '#554b38';
  ctx.fillRect(p.x, p.y, p.w, 12); ctx.fillRect(p.x, p.y + p.h - 12, p.w, 12);
  ctx.fillRect(p.x, p.y, 12, p.gateTop - p.y); ctx.fillRect(p.x, p.gateBottom, 12, p.y + p.h - p.gateBottom);
  ctx.fillRect(p.x + p.w - 12, p.y, 12, p.h);
  ctx.fillStyle = '#9b8359';
  for (let y = p.y + 19; y < p.y + p.h - 12; y += 31) {
    if (y > p.gateTop && y < p.gateBottom) ctx.fillRect(p.x + 12, y, p.w - 16, 4);
    else ctx.fillRect(p.x - 4, y, p.w + 8, 4);
  }
  // Clear the gate slats visually and add simple hinged rails.
  ctx.fillStyle = '#89916a'; ctx.fillRect(p.x - 2, p.gateTop, 16, p.gateBottom - p.gateTop);
  ctx.fillStyle = '#6e573b'; ctx.fillRect(p.x - 1, p.gateTop + 8, 10, 4); ctx.fillRect(p.x - 1, p.gateBottom - 12, 10, 4);
  drawLabel('CORRAL', p.x + p.w / 2, p.y - 10);
  employers.forEach(employer => {
    if (gameState.questState.day6JobsCompleted.includes(employer.id)) {
      drawCharacterSprite({ ...employer, name: `${employer.name} · DONE` }, 'Job complete');
    } else drawCharacterSprite(employer, gameState.questState.day6ActiveEmployer === employer.id ? 'Herd in progress' : 'E  Ask for work');
  });
  if (gameState.questState.day6ActiveEmployer) herdAnimals.forEach(drawHerdAnimal);
  if (distanceTo(pasture.returnDoor.x, pasture.returnDoor.y) < 65) drawPrompt(112, 354, 'E  Return to town');
}

function drawHerdAnimal(animal) {
  ctx.fillStyle = '#4e5143'; ctx.fillRect(animal.x - 19, animal.y + 8, 38, 8);
  ctx.fillStyle = '#dbd4b9'; ctx.fillRect(animal.x - 18, animal.y - 8, 35, 23);
  ctx.fillStyle = '#eee6ce'; ctx.fillRect(animal.x - 12, animal.y - 13, 21, 9);
  ctx.fillStyle = '#c0b79d'; ctx.fillRect(animal.x + 13, animal.y - 8, 12, 13);
  ctx.fillStyle = '#252621'; ctx.fillRect(animal.x + 21, animal.y - 2, 2, 2);
  ctx.fillStyle = '#ddd4b8'; ctx.fillRect(animal.x - 12, animal.y + 12, 4, 10); ctx.fillRect(animal.x + 8, animal.y + 12, 4, 10);
}

function drawRoadToLima() {
  ctx.fillStyle = '#7f8b70'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Distant highland ridges under a pale overcast sky.
  ctx.fillStyle = '#a8b7b2'; ctx.fillRect(0, 0, canvas.width, 190);
  ctx.fillStyle = '#65716a'; ctx.beginPath(); ctx.moveTo(0, 204); ctx.lineTo(0, 116); ctx.lineTo(112, 55); ctx.lineTo(202, 134); ctx.lineTo(338, 36); ctx.lineTo(457, 130); ctx.lineTo(593, 48); ctx.lineTo(710, 139); ctx.lineTo(847, 58); ctx.lineTo(960, 122); ctx.lineTo(960, 226); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#879080'; ctx.beginPath(); ctx.moveTo(0, 195); ctx.lineTo(123, 112); ctx.lineTo(207, 171); ctx.lineTo(338, 92); ctx.lineTo(468, 181); ctx.lineTo(610, 97); ctx.lineTo(732, 171); ctx.lineTo(858, 104); ctx.lineTo(960, 170); ctx.lineTo(960, 250); ctx.lineTo(0, 250); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#78865c'; ctx.fillRect(0, 206, canvas.width, canvas.height - 206);
  for (let i = 0; i < 58; i++) {
    const x = (i * 163 + 29) % 950, y = 224 + (i * 73) % 295;
    ctx.fillStyle = i % 2 ? '#8e936c' : '#697650'; ctx.fillRect(x, y, 10 + (i % 5) * 3, 2);
  }
  // Winding road, shoulder stones, and faint wheel ruts.
  ctx.fillStyle = '#b18a60'; ctx.beginPath(); ctx.moveTo(0, 265); ctx.lineTo(265, 268); ctx.lineTo(430, 240); ctx.lineTo(620, 253); ctx.lineTo(960, 221); ctx.lineTo(960, 378); ctx.lineTo(622, 389); ctx.lineTo(430, 360); ctx.lineTo(260, 383); ctx.lineTo(0, 380); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8f714f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 293); ctx.lineTo(260, 298); ctx.lineTo(435, 270); ctx.lineTo(622, 285); ctx.lineTo(960, 252); ctx.moveTo(0, 352); ctx.lineTo(260, 355); ctx.lineTo(425, 331); ctx.lineTo(622, 357); ctx.lineTo(960, 341); ctx.stroke();
  for (let i = 0; i < 20; i++) {
    const x = (i * 109 + 54) % 950, y = i % 2 ? 236 + (i * 31) % 26 : 382 + (i * 19) % 74;
    ctx.fillStyle = i % 2 ? '#565b4d' : '#6a6857'; ctx.fillRect(x, y, 20 + (i % 3) * 7, 11);
    ctx.fillStyle = '#92876d'; ctx.fillRect(x + 4, y, 8, 3);
  }
  ctx.fillStyle = '#e1d5b9'; ctx.font = '10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('MARCAPOMACOCHA  ←', 112, 248);
  drawCharacterSprite(roadToLima.traveler, gameState.questState.day7TravelerDecision ? 'E  Speak' : 'E  Offer help');
  if (!roadToLima.clue.collected) {
    drawClueGlow(roadToLima.clue.x, roadToLima.clue.y, 31);
    ctx.fillStyle = '#c8b993'; ctx.fillRect(roadToLima.clue.x - 13, roadToLima.clue.y - 7, 27, 14);
    ctx.fillStyle = '#655b48'; ctx.fillRect(roadToLima.clue.x - 9, roadToLima.clue.y - 3, 18, 2); ctx.fillRect(roadToLima.clue.x - 5, roadToLima.clue.y + 1, 12, 2);
    if (distanceTo(roadToLima.clue.x, roadToLima.clue.y) < 48) drawPrompt(roadToLima.clue.x, roadToLima.clue.y + 28, 'E  Record roadside clue');
  }
  drawRoadTransport();
  if (distanceTo(48, 319) < 62) drawPrompt(115, 406, 'E  Return to town');
}

function drawRoadTransport() {
  const t = roadToLima.transport;
  ctx.fillStyle = '#282b28'; ctx.fillRect(t.x - 5, t.y + 6, t.w, t.h);
  ctx.fillStyle = '#7f7457'; ctx.fillRect(t.x, t.y, t.w, t.h - 7);
  ctx.fillStyle = '#404a47'; ctx.fillRect(t.x + 7, t.y + 7, t.w - 14, t.h - 22);
  ctx.fillStyle = '#a9c1bf';
  for (let i = 0; i < 3; i++) ctx.fillRect(t.x + 13 + i * 22, t.y + 12, 16, 19);
  ctx.fillStyle = '#201f1b'; ctx.fillRect(t.x + 11, t.y + t.h - 10, 21, 15); ctx.fillRect(t.x + 62, t.y + t.h - 10, 21, 15);
  ctx.fillStyle = '#d5c69e'; ctx.font = '9px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('TRANSPORT', t.x + t.w / 2, t.y + 57);
  if (distanceTo(t.x + t.w / 2, t.y + t.h / 2) < 78) drawPrompt(t.x + t.w / 2, t.y - 13, 'E  Board transport');
}

function drawFinalRoom() {
  ctx.fillStyle = '#191b19'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const r = finalRoom.bounds;
  ctx.fillStyle = '#655a46'; ctx.fillRect(r.x - 16, r.y - 16, r.width + 32, r.height + 32);
  ctx.fillStyle = '#8b7759'; ctx.fillRect(r.x, r.y, r.width, r.height);
  for (let y = r.y + 18; y < r.y + r.height - 12; y += 34) {
    ctx.fillStyle = '#9b8663'; ctx.fillRect(r.x + 10, y, r.width - 20, 2);
  }
  // A small window opens onto the city reached by the journey.
  ctx.fillStyle = '#342f2a'; ctx.fillRect(150, 92, 184, 119);
  ctx.fillStyle = gameState.endingRoute === 'lima' ? '#515d64' : '#343c4a'; ctx.fillRect(160, 102, 164, 99);
  if (gameState.endingRoute === 'lima') {
    ctx.fillStyle = '#6d7775';
    [[171,153,24,48],[201,133,34,68],[241,146,27,55],[274,123,39,78],[314,153,9,48]].forEach(([x,y,w,h]) => ctx.fillRect(x,y,w,h));
    ctx.fillStyle = '#cfb876'; [[210,151],[218,166],[286,137],[298,158],[180,165]].forEach(([x,y]) => ctx.fillRect(x,y,3,4));
  } else {
    ctx.fillStyle = '#5d6259'; ctx.beginPath(); ctx.moveTo(160,183); ctx.lineTo(211,129); ctx.lineTo(242,166); ctx.lineTo(278,114); ctx.lineTo(324,178); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a88a5c'; ctx.fillRect(169,173,45,28); ctx.fillRect(238,166,49,35); ctx.fillRect(292,179,31,22);
  }
  ctx.fillStyle = '#2d302c'; ctx.fillRect(445, 95, 285, 72);
  ctx.fillStyle = '#bd5870'; ctx.fillRect(455, 103, 264, 8); ctx.fillStyle = '#dfbb55'; ctx.fillRect(455, 114, 264, 3);
  ctx.fillStyle = '#5f4939'; ctx.fillRect(189, 343, 160, 118);
  ctx.fillStyle = '#bd5870'; ctx.fillRect(199, 352, 140, 99); ctx.fillStyle = '#dfbb55'; ctx.fillRect(204, 358, 130, 5);
  ctx.fillStyle = '#3c332a'; ctx.fillRect(552, 398, 237, 57);
  ctx.fillStyle = '#7b6850'; ctx.fillRect(544, 388, 253, 12);
  ctx.fillStyle = '#d0c29f'; ctx.font = '11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText(gameState.endingRoute === 'lima' ? 'LIMA · A NEW BEGINNING' : 'CUSCO · THE SOUTHERN ANDES', 670, 380);
  drawBackpack();
}

function drawBackpack() {
  const { x, y } = finalRoom.backpack;
  ctx.fillStyle = '#37322a'; ctx.fillRect(x - 24, y - 20, 48, 43);
  ctx.fillStyle = '#785341'; ctx.fillRect(x - 21, y - 23, 42, 40);
  ctx.fillStyle = '#a56b4d'; ctx.fillRect(x - 15, y - 17, 30, 27);
  ctx.fillStyle = '#dfbb55'; ctx.fillRect(x - 3, y - 15, 6, 20);
  ctx.fillStyle = '#473b30'; ctx.fillRect(x - 25, y - 11, 6, 26); ctx.fillRect(x + 19, y - 11, 6, 26);
  drawLabel('BACKPACK · MORRAL', x, y + 37);
  if (!gameState.day8BackpackSorted && distanceTo(x, y) < 72) drawPrompt(x, y + 58, 'E  Organize keepsakes');
}

function drawEndingVignette() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, gameState.endingRoute === 'lima' ? '#18212a' : '#1b2027');
  sky.addColorStop(1, '#463d33'); ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (gameState.endingRoute === 'lima') {
    ctx.fillStyle = '#343b3d';
    for (let x = 0; x < 960; x += 72) {
      const h = 70 + ((x * 7) % 95); ctx.fillRect(x, 318 - h, 58, h);
      ctx.fillStyle = '#c3a967'; for (let wy = 336 - h; wy < 312; wy += 26) ctx.fillRect(x + 12, wy, 4, 6);
      ctx.fillStyle = '#343b3d';
    }
  } else {
    ctx.fillStyle = '#34383a'; ctx.beginPath(); ctx.moveTo(0, 334); ctx.lineTo(0, 195); ctx.lineTo(131, 98); ctx.lineTo(274, 226); ctx.lineTo(411, 124); ctx.lineTo(589, 252); ctx.lineTo(748, 105); ctx.lineTo(960, 241); ctx.lineTo(960, 390); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#756348'; for (let x = 35; x < 950; x += 74) ctx.fillRect(x, 350 + (x % 4) * 11, 52, 50);
  }
  ctx.fillStyle = '#191a18'; ctx.fillRect(0, 384, 960, 156);
  // A grown traveler pauses with the old woven backpack at their side.
  ctx.fillStyle = '#2b2723'; ctx.fillRect(480, 329, 38, 88);
  ctx.fillStyle = '#a9463d'; ctx.fillRect(485, 336, 29, 65); ctx.fillStyle = '#dfbb55'; ctx.fillRect(491, 349, 7, 7); ctx.fillRect(503, 373, 7, 7);
  ctx.fillStyle = '#ad805d'; ctx.fillRect(489, 308, 22, 25); ctx.fillStyle = '#302922'; ctx.fillRect(486, 304, 28, 8);
  ctx.fillStyle = '#775341'; ctx.fillRect(522, 366, 33, 40);
}

function drawNightTownOverlay() {
  ctx.fillStyle = 'rgba(9,13,27,0.58)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawTownPatrol(patrol) {
  const length = 140, spread = .35, dir = patrol.facing;
  ctx.fillStyle = 'rgba(192,45,40,.18)'; ctx.beginPath(); ctx.moveTo(patrol.x, patrol.y);
  ctx.lineTo(patrol.x + dir * length, patrol.y - length * spread); ctx.lineTo(patrol.x + dir * length, patrol.y + length * spread); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#272525'; ctx.fillRect(patrol.x - 10, patrol.y - 7, 20, 24);
  ctx.fillStyle = '#76423b'; ctx.fillRect(patrol.x - 8, patrol.y - 5, 16, 17);
  ctx.fillStyle = '#262724'; ctx.fillRect(patrol.x - 9, patrol.y - 14, 18, 8);
}

function drawDay3Flower(flower) {
  if (flower.collected) return;
  drawFlower(flower, 0);
}

function drawBurningHome() {
  const home = { x: 66, y: 374, w: 176, h: 99 };
  ctx.fillStyle = '#332a22'; ctx.fillRect(home.x + 7, home.y + 10, home.w, home.h);
  ctx.fillStyle = '#704735'; ctx.fillRect(home.x, home.y, home.w, home.h);
  ctx.fillStyle = '#28251f'; ctx.fillRect(home.x - 7, home.y - 10, home.w + 14, 15);
  ctx.fillStyle = '#181916'; ctx.fillRect(home.x + 23, home.y + 29, 33, 26); ctx.fillRect(home.x + 112, home.y + 29, 33, 26);
  const flicker = Math.sin(performance.now() / 105);
  for (let i = 0; i < 9; i++) {
    const x = home.x + 8 + i * 19;
    const height = 26 + ((i * 13 + Math.floor((flicker + 1) * 7)) % 31);
    ctx.fillStyle = i % 2 ? '#d84b2d' : '#f08a32';
    ctx.beginPath(); ctx.moveTo(x, home.y + 7); ctx.lineTo(x + 7, home.y - height); ctx.lineTo(x + 14, home.y + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd06a'; ctx.fillRect(x + 5, home.y - height + 11, 4, Math.max(8, height - 21));
  }
}

function drawCurfewOverlay() {
  ctx.fillStyle = 'rgba(7,10,22,0.68)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const pulse = 0.28 + (Math.sin(performance.now() / 420) + 1) * 0.055;
  const glow = ctx.createRadialGradient(safeDoor.x, safeDoor.y, 5, safeDoor.x, safeDoor.y, 118);
  glow.addColorStop(0, `rgba(255,193,105,${pulse})`);
  glow.addColorStop(.38, 'rgba(226,143,74,0.15)');
  glow.addColorStop(1, 'rgba(210,125,61,0)');
  ctx.fillStyle = glow; ctx.fillRect(safeDoor.x - 120, safeDoor.y - 120, 240, 240);
  ctx.fillStyle = '#f4d6a0'; ctx.font = '10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('NEIGHBOR’S HOUSE', safeDoor.x, safeDoor.y - 40);
  if (distanceTo(safeDoor.x, safeDoor.y) < 58) drawPrompt(safeDoor.x, safeDoor.y + 42, 'E  Knock');
}

function drawWitnessNeighbor() {
  drawCharacterSprite(witnessNeighbor, 'E  Listen');
}

function drawOutskirtsExit() {
  ctx.fillStyle = '#4b493a'; ctx.fillRect(883, 265, 42, 34);
  ctx.fillStyle = '#c3a46e'; ctx.fillRect(888, 269, 33, 26);
  ctx.fillStyle = '#413b30'; ctx.font = '7px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('ROAD', 904, 280); ctx.fillText('→', 904, 290);
  if (distanceTo(912, 306) < 55) {
    const prompt = curfewState.active ? 'E  Road blocked by curfew' : gameState.day === 1 ? 'E  Stay in village' : 'E  Village outskirts';
    drawPrompt(850, 322, prompt);
  }
}

function drawOutskirts() {
  ctx.fillStyle = '#72774f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Sparse ichu grass and scattered highland stones.
  for (let i = 0; i < 54; i++) {
    const x = (i * 157 + 41) % 950, y = (i * 89 + 33) % 520;
    ctx.fillStyle = i % 2 ? '#8c895b' : '#596347'; ctx.fillRect(x, y, 8 + (i % 5) * 3, 2);
  }
  for (let i = 0; i < 24; i++) {
    const x = (i * 191 + 18) % 940, y = i % 2 ? 185 + (i * 23) % 30 : 385 + (i * 17) % 100;
    ctx.fillStyle = i % 2 ? '#55564c' : '#777260'; ctx.fillRect(x, y, 19 + (i % 3) * 6, 10);
    ctx.fillStyle = '#91866b'; ctx.fillRect(x + 3, y, 8, 3);
  }
  // The road leads away from Pallanchacra and keeps all three clues in view.
  ctx.fillStyle = '#aa8057'; ctx.fillRect(outskirts.road.x, outskirts.road.y, outskirts.road.width, outskirts.road.height);
  ctx.fillStyle = '#bb9469'; ctx.fillRect(0, outskirts.road.y + 11, canvas.width, 4);
  ctx.fillStyle = '#8d6e50'; ctx.fillRect(0, outskirts.road.y + outskirts.road.height - 12, canvas.width, 4);
  // Faint parallel tire marks, broken by stones and dust.
  ctx.fillStyle = '#886a4d';
  for (let x = 18; x < 950; x += 38) {
    ctx.fillRect(x, 268, 20, 3); ctx.fillRect(x + 13, 335, 22, 3);
  }
  ctx.fillStyle = '#ded0aa'; ctx.font = '11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('PALLANCHACRA  ←', 79, 207);
  outskirtsFinds.forEach(drawOutskirtsFind);
  if (distanceTo(55, 302) < 58) drawPrompt(123, 407, 'E  Return to village');
}

function drawRuralBus() {
  const x = ruralBus.x, y = ruralBus.y, w = ruralBus.width, h = ruralBus.height;
  ctx.fillStyle = '#202720'; ctx.fillRect(x + 7, y + 8, w, h);
  ctx.fillStyle = '#c0a261'; ctx.fillRect(x, y, w, h - 8);
  ctx.fillStyle = '#3a4139'; ctx.fillRect(x + 8, y + 8, w - 16, h - 22);
  ctx.fillStyle = '#8bb3c6';
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 20 + i * 37, y + 13, 29, 21);
  ctx.fillStyle = '#4b5146'; ctx.fillRect(x + w - 43, y + 8, 36, h - 22);
  ctx.fillStyle = '#d8c99c'; ctx.font = '10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  ctx.fillText('RURAL BUS', x + 82, y + 56);
  ctx.fillStyle = '#22241f'; ctx.fillRect(x + 29, y + h - 9, 39, 18); ctx.fillRect(x + w - 68, y + h - 9, 39, 18);
  ctx.fillStyle = '#797868'; ctx.fillRect(x + 37, y + h - 5, 23, 11); ctx.fillRect(x + w - 60, y + h - 5, 23, 11);
  if (distanceTo(ruralBus.interactX, ruralBus.interactY) < 104) drawPrompt(ruralBus.interactX + 51, y - 12, 'E  Board bus');
}

function drawBus() {
  ctx.fillStyle = '#101514'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Mountain silhouettes slide past the bus windows.
  ctx.fillStyle = '#333c3d'; ctx.beginPath(); ctx.moveTo(0, 166); ctx.lineTo(82, 98); ctx.lineTo(174, 142); ctx.lineTo(278, 83); ctx.lineTo(387, 146); ctx.lineTo(516, 93); ctx.lineTo(642, 153); ctx.lineTo(774, 99); ctx.lineTo(960, 148); ctx.lineTo(960, 208); ctx.lineTo(0, 208); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#65704e'; ctx.fillRect(0, 168, canvas.width, 40);
  // The bus frame, windows, floor, and aisle.
  ctx.fillStyle = '#272a25'; ctx.fillRect(busMap.bounds.x, busMap.bounds.y, busMap.bounds.width, busMap.bounds.height);
  ctx.fillStyle = '#a08b58'; ctx.fillRect(busMap.bounds.x + 8, busMap.bounds.y + 8, busMap.bounds.width - 16, busMap.bounds.height - 16);
  ctx.fillStyle = '#424039'; ctx.fillRect(busMap.bounds.x + 16, busMap.bounds.y + 48, busMap.bounds.width - 32, busMap.bounds.height - 96);
  ctx.fillStyle = '#625744'; ctx.fillRect(busMap.bounds.x + 16, 220, busMap.bounds.width - 32, 104);
  ctx.fillStyle = '#85775e'; ctx.fillRect(busMap.bounds.x + 16, 220, busMap.bounds.width - 32, 4);
  ctx.fillStyle = '#4b4b42'; ctx.fillRect(busMap.bounds.x + 16, 320, busMap.bounds.width - 32, 4);
  for (let x = 82; x < 862; x += 118) {
    ctx.fillStyle = '#91a1a0'; ctx.fillRect(x, 83, 92, 42); ctx.fillRect(x, 414, 92, 42);
    ctx.fillStyle = '#343a39'; ctx.fillRect(x + 42, 83, 3, 42); ctx.fillRect(x + 42, 414, 3, 42);
  }
  busSeats.forEach(drawBusSeat);
  // Warm rear window remains visible through the dim interior.
  const glow = ctx.createRadialGradient(busMap.rearExit.x, busMap.rearExit.y, 3, busMap.rearExit.x, busMap.rearExit.y, 72);
  glow.addColorStop(0, 'rgba(244,183,93,0.4)'); glow.addColorStop(1, 'rgba(244,183,93,0)');
  ctx.fillStyle = glow; ctx.fillRect(busMap.rearExit.x - 72, busMap.rearExit.y - 72, 144, 144);
  ctx.fillStyle = '#2d332e'; ctx.fillRect(852, 233, 29, 74);
  ctx.fillStyle = '#edb963'; ctx.fillRect(857, 239, 18, 61);
  ctx.fillStyle = '#fff0c3'; ctx.fillRect(861, 243, 3, 53);
  drawLabel('REAR EXIT WINDOW', 817, 222);
  if (busEscape.active && gameState.day === 4 && distanceTo(busMap.rearExit.x, busMap.rearExit.y) < 58) drawPrompt(busMap.rearExit.x - 42, busMap.rearExit.y + 54, 'E  Escape');
  if (busEscape.active) militants.forEach(drawMilitant);
}

function drawBusSeat(seat) {
  ctx.fillStyle = '#242622'; ctx.fillRect(seat.x + 4, seat.y + 5, seat.w, seat.h);
  ctx.fillStyle = '#6f423c'; ctx.fillRect(seat.x, seat.y, seat.w, seat.h);
  ctx.fillStyle = '#a15d4d'; ctx.fillRect(seat.x + 5, seat.y + 5, seat.w - 10, seat.h - 10);
  ctx.fillStyle = '#c18b5a'; ctx.fillRect(seat.x + 7, seat.y + 9, seat.w - 14, 4);
}

function drawMilitant(militant) {
  ctx.fillStyle = 'rgba(187,48,43,0.12)'; ctx.beginPath(); ctx.arc(militant.x, militant.y, militant.detection, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(216,92,76,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#101312'; ctx.fillRect(militant.x - 11, militant.y + 10, 23, 6);
  ctx.fillStyle = '#252a2b'; ctx.fillRect(militant.x - 12, militant.y - 7, 24, 20);
  ctx.fillStyle = '#713c38'; ctx.fillRect(militant.x - 10, militant.y - 5, 20, 15);
  ctx.fillStyle = '#292b2b'; ctx.fillRect(militant.x - 13, militant.y - 11, 26, 7);
  ctx.fillStyle = '#433e37'; ctx.fillRect(militant.x - 8, militant.y - 17, 16, 10);
}

function drawOutskirtsFind(find) {
  if (find.collected) return;
  if (find.kind === 'glass' || find.clue) drawClueGlow(find.x, find.y, 28);
  if (find.kind === 'glass') {
    ctx.fillStyle = '#c8d4c7'; ctx.beginPath();
    ctx.moveTo(find.x - 10, find.y + 5); ctx.lineTo(find.x - 3, find.y - 8); ctx.lineTo(find.x + 1, find.y + 2);
    ctx.lineTo(find.x + 9, find.y - 5); ctx.lineTo(find.x + 6, find.y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e6e8d9'; ctx.fillRect(find.x - 2, find.y - 5, 2, 5);
  } else if (find.kind === 'tracks') {
    ctx.fillStyle = '#665340';
    ctx.fillRect(find.x - 13, find.y - 8, 4, 16); ctx.fillRect(find.x + 8, find.y - 8, 4, 16);
    ctx.fillRect(find.x - 18, find.y - 8, 9, 4); ctx.fillRect(find.x + 3, find.y - 8, 9, 4);
    ctx.fillRect(find.x - 18, find.y + 4, 9, 4); ctx.fillRect(find.x + 3, find.y + 4, 9, 4);
    ctx.fillStyle = '#a28765'; ctx.fillRect(find.x - 8, find.y - 6, 2, 12); ctx.fillRect(find.x + 9, find.y - 6, 2, 12);
  } else if (find.kind === 'shawl') {
    ctx.fillStyle = '#402d2a'; ctx.fillRect(find.x - 13, find.y - 8, 27, 18);
    ctx.fillStyle = '#a74643'; ctx.fillRect(find.x - 11, find.y - 7, 23, 14);
    ctx.fillStyle = '#d2a64f'; ctx.fillRect(find.x - 9, find.y - 4, 19, 2); ctx.fillRect(find.x - 7, find.y + 1, 15, 2);
    ctx.fillStyle = '#4b8585'; ctx.fillRect(find.x - 5, find.y - 6, 3, 11); ctx.fillRect(find.x + 4, find.y - 6, 3, 11);
  } else if (find.kind === 'top') {
    ctx.fillStyle = palette.textileRed; ctx.fillRect(find.x - 9, find.y - 7, 18, 15);
    ctx.fillStyle = palette.textileGold; ctx.fillRect(find.x - 6, find.y - 4, 12, 4);
    ctx.fillStyle = palette.textileBlue; ctx.fillRect(find.x - 2, find.y + 8, 4, 7);
  } else {
    ctx.fillStyle = '#435b42'; ctx.fillRect(find.x - 8, find.y - 5, 16, 12);
    ctx.fillStyle = '#8d4d53'; ctx.fillRect(find.x - 6, find.y - 6, 5, 6); ctx.fillRect(find.x + 2, find.y - 7, 5, 6);
    ctx.fillStyle = '#d2a064'; ctx.fillRect(find.x - 1, find.y - 8, 3, 3);
  }
  if (distanceTo(find.x, find.y) < 48) drawPrompt(find.x, find.y + 25, find.clue ? 'E  Record clue' : 'E  Pick up');
}

function drawCharacterSprite(character, promptText) {
  ctx.fillStyle = '#363129'; ctx.fillRect(character.x - 9, character.y + 9, 18, 6);
  ctx.fillStyle = palette.ink; ctx.fillRect(character.x - 10, character.y - 7, 20, 20);
  ctx.fillStyle = character.color; ctx.fillRect(character.x - 9, character.y - 5, 18, 17);
  ctx.fillStyle = character.accent; ctx.fillRect(character.x - 8, character.y, 16, 4);
  ctx.fillStyle = '#bd8a68'; ctx.fillRect(character.x - 5, character.y - 16, 10, 10);
  ctx.fillStyle = '#332c25'; ctx.fillRect(character.x - 6, character.y - 18, 12, 4);
  drawLabel(character.name, character.x, character.y - 24);
  if (distanceTo(character.x, character.y) < 56) drawPrompt(character.x, character.y + 28, promptText);
}

function drawNeighbor(neighbor) {
  const talked = gameState.questState.neighborsTalked.includes(neighbor.id);
  drawCharacterSprite(neighbor, talked ? 'E  Talk again' : 'E  Talk');
}

function drawNeighborKid() {
  drawCharacterSprite(neighborKid, gameState.questState.befriendedKid ? 'E  Play again' : 'E  Play');
  // A colorful zumbayllu (spinning top) beside the child.
  ctx.fillStyle = palette.textileRed; ctx.fillRect(neighborKid.x + 16, neighborKid.y + 3, 8, 8);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(neighborKid.x + 18, neighborKid.y + 5, 4, 4);
  ctx.fillStyle = palette.textileBlue; ctx.fillRect(neighborKid.x + 19, neighborKid.y + 11, 2, 5);
}

function drawPixelCloud(x, y) {
  ctx.fillStyle = palette.cloud;
  ctx.fillRect(x + 9, y, 31, 9); ctx.fillRect(x, y + 8, 59, 11);
  ctx.fillRect(x + 17, y + 17, 34, 5);
}

function drawNeighborHouse(h, index) {
  ctx.fillStyle = '#413c31'; ctx.fillRect(h.x + 7, h.y + 9, h.w, h.h);
  ctx.fillStyle = index % 2 ? palette.adobe : '#8a5d43'; ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.fillStyle = index % 2 ? palette.adobeLight : '#b58255'; ctx.fillRect(h.x + 7, h.y + 7, h.w - 14, h.h - 14);
  // Clay roof tiles and irregular adobe marks add a little material texture.
  ctx.fillStyle = '#493a30'; ctx.fillRect(h.x - 7, h.y - 9, h.w + 14, 15);
  ctx.fillStyle = '#754a3d'; ctx.fillRect(h.x - 4, h.y - 8, h.w + 8, 10);
  for (let tileX = h.x - 2, row = 0; tileX < h.x + h.w + 2; tileX += 12, row++) {
    ctx.fillStyle = row % 2 ? '#875247' : '#69453a';
    ctx.fillRect(tileX, h.y - 7, 7, 3); ctx.fillRect(tileX + 4, h.y - 3, 7, 3);
  }
  for (let mark = 0; mark < 11; mark++) {
    const markX = h.x + 9 + ((mark * 31 + index * 17) % Math.max(16, h.w - 22));
    const markY = h.y + 25 + ((mark * 19 + index * 7) % Math.max(12, h.h - 55));
    ctx.fillStyle = mark % 2 ? '#a77953' : '#77513f'; ctx.fillRect(markX, markY, 3 + mark % 4, 2);
  }
  // Woven lintel and shaded doorway.
  ctx.fillStyle = palette.textileRed; ctx.fillRect(h.x + 5, h.y + 12, h.w - 10, 4);
  ctx.fillStyle = palette.textileGold;
  for (let stripeX = h.x + 12; stripeX < h.x + h.w - 12; stripeX += 18) ctx.fillRect(stripeX, h.y + 12, 5, 4);
  ctx.fillStyle = '#554735'; ctx.fillRect(h.doorX, h.doorY - 35, 27, 35);
  ctx.fillStyle = '#4a5144'; ctx.fillRect(h.x + 20, h.y + 23, 24, 20); ctx.fillRect(h.x + h.w - 47, h.y + 23, 24, 20);
  ctx.fillStyle = '#8b9472'; ctx.fillRect(h.x + 23, h.y + 26, 18, 14); ctx.fillRect(h.x + h.w - 44, h.y + 26, 18, 14);
}

function drawFlower(flower, index) {
  ctx.fillStyle = '#43583a'; ctx.fillRect(flower.x - 2, flower.y + 4, 4, 10);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(flower.x - 5, flower.y - 2, 5, 5); ctx.fillRect(flower.x + 1, flower.y - 2, 5, 5);
  ctx.fillRect(flower.x - 2, flower.y - 5, 5, 5); ctx.fillRect(flower.x - 2, flower.y + 1, 5, 5);
  ctx.fillStyle = '#8d7132'; ctx.fillRect(flower.x - 1, flower.y - 1, 3, 3);
  if (distanceTo(flower.x, flower.y) < 42) drawPrompt(flower.x, flower.y + 27, 'E  Pick flower');
}

function drawKey() {
  drawClueGlow(burnedKey.x, burnedKey.y, 25);
  ctx.fillStyle = '#77705a'; ctx.fillRect(burnedKey.x - 7, burnedKey.y - 3, 18, 7);
  ctx.fillStyle = '#c0aa62'; ctx.fillRect(burnedKey.x - 8, burnedKey.y - 2, 11, 5);
  ctx.fillRect(burnedKey.x + 2, burnedKey.y - 1, 10, 3); ctx.fillRect(burnedKey.x + 8, burnedKey.y + 1, 3, 5);
  if (distanceTo(burnedKey.x, burnedKey.y) < 46) drawPrompt(burnedKey.x, burnedKey.y + 23, 'E  Pick up key');
}

function drawEntranceHint() {
  const entrance = { x: 269, y: 192 };
  if (distanceTo(entrance.x, entrance.y) < 58) drawPrompt(entrance.x, entrance.y - 22, 'E  Enter house');
}

function drawLabel(text, x, y) {
  ctx.fillStyle = '#e3d1a4'; ctx.font = '11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(text, x, y);
}
function drawPrompt(x, y, text) {
  ctx.font = '10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
  const width = ctx.measureText(text).width + 16;
  ctx.fillStyle = '#1a1b16e8'; ctx.fillRect(x - width / 2, y - 13, width, 19);
  ctx.fillStyle = '#e7d6a8'; ctx.fillText(text, x, y);
}

function drawClueGlow(x, y, radius) {
  const pulse = 0.18 + (Math.sin(performance.now() / 360 + x * .01) + 1) * .07;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
  glow.addColorStop(0, `rgba(240,205,125,${pulse})`);
  glow.addColorStop(1, 'rgba(240,205,125,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  if (Math.sin(performance.now() / 240 + y) > .86) {
    ctx.fillStyle = '#f8e9b8'; ctx.fillRect(x + 9, y - 13, 2, 2); ctx.fillRect(x - 14, y + 7, 2, 2);
  }
}

function drawPlayer() {
  if (survivalRuntime.invulnerability > 0 && Math.floor(performance.now() / 110) % 2 === 0) return;
  // High-contrast pixel silhouette with a small woven poncho motif.
  ctx.fillStyle = '#342e25'; ctx.fillRect(player.x - 10, player.y + 9, 21, 7);
  ctx.fillStyle = palette.ink; ctx.fillRect(player.x - 9, player.y - 5, 18, 21);
  ctx.fillStyle = palette.textileRed; ctx.fillRect(player.x - 8, player.y - 3, 16, 16);
  ctx.fillStyle = palette.textileGold; ctx.fillRect(player.x - 6, player.y, 4, 4); ctx.fillRect(player.x + 2, player.y + 6, 4, 4);
  ctx.fillStyle = palette.textileBlue; ctx.fillRect(player.x + 2, player.y, 4, 4); ctx.fillRect(player.x - 6, player.y + 7, 4, 3);
  ctx.fillStyle = '#ad805d'; ctx.fillRect(player.x - 5, player.y - 13, 11, 11);
  ctx.fillStyle = '#302922'; ctx.fillRect(player.x - 6, player.y - 15, 13, 4);
  ctx.fillStyle = '#302922'; ctx.fillRect(player.x - 6, player.y - 13, 3, 5);
}

function drawOpeningCutscene() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#111722'); sky.addColorStop(.66, '#282722'); sky.addColorStop(1, '#171712');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Night ridgeline and a few cold stars.
  ctx.fillStyle = '#272c2d'; ctx.beginPath(); ctx.moveTo(0, 283); ctx.lineTo(0, 162); ctx.lineTo(146, 91); ctx.lineTo(222, 156); ctx.lineTo(367, 72); ctx.lineTo(483, 171); ctx.lineTo(615, 103); ctx.lineTo(763, 184); ctx.lineTo(879, 120); ctx.lineTo(960, 158); ctx.lineTo(960, 322); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8f937e';
  [[101,74],[243,109],[528,66],[699,98],[907,58]].forEach(([x,y],i) => ctx.fillRect(x,y,i%2?2:3,i%2?2:3));
  ctx.fillStyle = '#24241e'; ctx.fillRect(0, 340, canvas.width, 200);
  // Quiet adobe house, with one faint interior lamp.
  ctx.fillStyle = '#302c24'; ctx.fillRect(85, 245, 263, 190);
  ctx.fillStyle = '#514536'; ctx.fillRect(99, 257, 235, 164);
  ctx.fillStyle = '#342f26'; ctx.fillRect(69, 236, 296, 20);
  ctx.fillStyle = '#aa8350'; ctx.fillRect(142, 304, 49, 44);
  ctx.fillStyle = '#d0a45f55'; ctx.fillRect(147, 309, 39, 34);
  ctx.fillStyle = '#28241e'; ctx.fillRect(249, 328, 45, 93);
  // Parked truck in shadow, with a box bed and two blocky wheels.
  ctx.fillStyle = '#202421'; ctx.fillRect(622, 309, 240, 94);
  ctx.fillStyle = '#303631'; ctx.fillRect(779, 277, 91, 126);
  ctx.fillStyle = '#222824'; ctx.fillRect(791, 290, 53, 37);
  ctx.fillStyle = '#65716b'; ctx.fillRect(796, 295, 43, 27);
  ctx.fillStyle = '#111311'; ctx.fillRect(650, 387, 50, 34); ctx.fillRect(812, 387, 50, 34);
  ctx.fillStyle = '#69664f'; ctx.fillRect(658, 396, 33, 17); ctx.fillRect(820, 396, 33, 17);
  ctx.fillStyle = '#9a8157'; ctx.fillRect(864, 341, 7, 12);
  // Parents, framed by two distant uniformed silhouettes. No physical detail is shown.
  drawCutscenePerson(476, 372, '#5d5140', '#8c7155', false);
  drawCutscenePerson(526, 374, '#6a5145', '#a77f5d', true);
  drawCutscenePerson(440, 359, '#292d30', '#343a3c', false, true);
  drawCutscenePerson(576, 359, '#292d30', '#343a3c', true, true);
  drawCutscenePerson(345, 416, '#a9463d', '#bd8a68', false);
  ctx.fillStyle = '#161918'; ctx.fillRect(337, 399, 17, 8); // boy's dark hair
  // Darken the scene gradually on the final slide, then reveal the house.
  if (introState.phase === 'fadeout') {
    ctx.fillStyle = `rgba(0,0,0,${introState.fade})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawCutscenePerson(x, y, clothing, skin, hasHeadscarf = false, uniform = false) {
  ctx.fillStyle = '#141514'; ctx.fillRect(x - 13, y + 25, 28, 7);
  ctx.fillStyle = clothing; ctx.fillRect(x - 12, y - 8, 26, 35);
  if (uniform) {
    ctx.fillStyle = '#202426'; ctx.fillRect(x - 14, y - 12, 30, 8);
    ctx.fillStyle = '#4a4c45'; ctx.fillRect(x - 11, y + 4, 24, 4);
    ctx.fillStyle = '#202426'; ctx.fillRect(x + 13, y - 2, 4, 26);
  } else {
    ctx.fillStyle = palette.textileRed; ctx.fillRect(x - 10, y + 2, 22, 6);
    ctx.fillStyle = palette.textileGold; ctx.fillRect(x - 8, y + 3, 4, 4); ctx.fillRect(x + 3, y + 3, 4, 4);
  }
  ctx.fillStyle = skin; ctx.fillRect(x - 7, y - 22, 16, 15);
  ctx.fillStyle = hasHeadscarf ? '#493638' : '#302a25'; ctx.fillRect(x - 9, y - 25, 20, 6);
}

/* --------------------------------------------------------------------------
   Player movement, collisions, and map transitions
   -------------------------------------------------------------------------- */
const player = { x: 534, y: 388, width: 16, height: 22, speed: 160 };
const keysDown = new Set();

function distanceTo(x, y) { return Math.hypot(player.x - x, player.y - y); }
function rectsOverlap(x, y, width, height, obstacle) {
  return x + width / 2 > obstacle.x && x - width / 2 < obstacle.x + obstacle.w && y + height / 2 > obstacle.y && y - height / 2 < obstacle.y + obstacle.h;
}

function collidesHouse(x, y) {
  const halfW = player.width / 2, halfH = player.height / 2;
  const left = room.x + halfW, right = room.x + room.width - halfW;
  const top = room.y + halfH, bottom = room.y + room.height - halfH;
  if (x < left || x > right || y < top || y > bottom) return true;
  return rectsOverlap(x, y, player.width, player.height, { x: table.x, y: table.y, w: table.width, h: table.height }) ||
    rectsOverlap(x, y, player.width, player.height, { x: bed.x, y: bed.y, w: bed.width, h: bed.height });
}

function collidesVillage(x, y) {
  const b = village.bounds;
  if (x - player.width / 2 < b.x || x + player.width / 2 > b.x + b.width || y - player.height / 2 < b.y || y + player.height / 2 > b.y + b.height) return true;
  const houseCollision = village.houses.some(h => rectsOverlap(x, y, player.width, player.height, { x: h.x, y: h.y, w: h.w, h: h.h }));
  const adultCollision = neighbors.some(n => rectsOverlap(x, y, player.width, player.height, { x: n.x - 10, y: n.y - 11, w: 20, h: 25 }));
  const kidCollision = rectsOverlap(x, y, player.width, player.height, { x: neighborKid.x - 10, y: neighborKid.y - 11, w: 20, h: 25 });
  const witnessCollision = gameState.day === 2 && rectsOverlap(x, y, player.width, player.height, { x: witnessNeighbor.x - 10, y: witnessNeighbor.y - 11, w: 20, h: 25 });
  const busCollision = gameState.day === 4 && rectsOverlap(x, y, player.width, player.height, { x: ruralBus.x, y: ruralBus.y, w: ruralBus.width, h: ruralBus.height - 8 });
  return houseCollision || adultCollision || kidCollision || witnessCollision || busCollision;
}

function collidesOutskirts(x, y) {
  const b = outskirts.bounds;
  return x - player.width / 2 < b.x || x + player.width / 2 > b.x + b.width ||
    y - player.height / 2 < b.y || y + player.height / 2 > b.y + b.height;
}

function collidesBus(x, y) {
  const b = busMap.bounds;
  if (x - player.width / 2 < b.x + 10 || x + player.width / 2 > b.x + b.width - 10 ||
      y - player.height / 2 < b.y + 10 || y + player.height / 2 > b.y + b.height - 10) return true;
  return busSeats.some(seat => rectsOverlap(x, y, player.width, player.height, seat));
}

function collidesMarcapomacocha(x, y) {
  const b = marcapomacocha.bounds;
  if (x < b.x + 12 || x > b.x + b.width - 12 || y < b.y + 12 || y > b.y + b.height - 12) return true;
  return marcapomacocha.houses.some(h => rectsOverlap(x, y, player.width, player.height, h)) ||
    rectsOverlap(x, y, player.width, player.height, { x: marcapomacocha.neighbor.x - 10, y: marcapomacocha.neighbor.y - 12, w: 20, h: 24 });
}

function collidesNeighborHome(x, y) {
  const b = neighborHome.bounds, halfW = player.width / 2, halfH = player.height / 2;
  if (x < b.x + halfW || x > b.x + b.width - halfW || y < b.y + halfH || y > b.y + b.height - halfH) return true;
  return rectsOverlap(x, y, player.width, player.height, { x: 625, y: 124, w: 148, h: 54 }) ||
    (gameState.questState.day5Cooked && rectsOverlap(x, y, player.width, player.height, { x: neighborHome.bed.x, y: neighborHome.bed.y, w: neighborHome.bed.w, h: neighborHome.bed.h }));
}

function collidesPasture(x, y) {
  const b = pasture.bounds, p = pasture.pen;
  if (x < b.x + 12 || x > b.x + b.width - 12 || y < b.y + 12 || y > b.y + b.height - 12) return true;
  const fenceSegments = [
    { x: p.x, y: p.y, w: p.w, h: 12 }, { x: p.x, y: p.y + p.h - 12, w: p.w, h: 12 },
    { x: p.x, y: p.y, w: 12, h: p.gateTop - p.y }, { x: p.x, y: p.gateBottom, w: 12, h: p.y + p.h - p.gateBottom },
    { x: p.x + p.w - 12, y: p.y, w: 12, h: p.h }
  ];
  return fenceSegments.some(segment => rectsOverlap(x, y, player.width, player.height, segment)) ||
    employers.some(npc => rectsOverlap(x, y, player.width, player.height, { x: npc.x - 10, y: npc.y - 12, w: 20, h: 24 }));
}

function collidesRoadToLima(x, y) {
  const b = roadToLima.bounds;
  return x < b.x + 12 || x > b.x + b.width - 12 || y < b.y + 12 || y > b.y + b.height - 12;
}

function collidesFinalRoom(x, y) {
  const b = finalRoom.bounds, halfW = player.width / 2, halfH = player.height / 2;
  if (x < b.x + halfW || x > b.x + b.width - halfW || y < b.y + halfH || y > b.y + b.height - halfH) return true;
  return rectsOverlap(x, y, player.width, player.height, { x: 544, y: 388, w: 253, h: 67 });
}

function updatePlayer(dt) {
  if (introState.phase !== 'playing' || endingRuntime.phase !== 'idle' || !inventoryPanel.hidden || !dialogue.hidden || !nightTransition.hidden || !eventOverlay.hidden || !day3SleepChoice.hidden || !cookingOverlay.hidden || !day5Choice.hidden || !trustChoiceOverlay.hidden || !travelerChoiceOverlay.hidden || !backpackOverlay.hidden) return;
  let dx = 0, dy = 0;
  if (keysDown.has('ArrowLeft') || keysDown.has('a')) dx--;
  if (keysDown.has('ArrowRight') || keysDown.has('d')) dx++;
  if (keysDown.has('ArrowUp') || keysDown.has('w')) dy--;
  if (keysDown.has('ArrowDown') || keysDown.has('s')) dy++;
  if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  if (dx || dy) {
    audioRuntime.footstepTimer -= dt;
    if (audioRuntime.footstepTimer <= 0) {
      const woodenFloor = gameState.currentMap === 'house' || gameState.currentMap === 'neighborHome';
      AudioManager.playSfx(woodenFloor ? 'sfx_footstep_wood' : 'sfx_footstep_dirt', { volume: 0.36 });
      audioRuntime.footstepTimer = 0.42;
    }
  } else audioRuntime.footstepTimer = 0;
  const nx = player.x + dx * player.speed * dt, ny = player.y + dy * player.speed * dt;
  const collides = gameState.currentMap === 'house' ? collidesHouse
    : gameState.currentMap === 'village' ? collidesVillage
      : gameState.currentMap === 'outskirts' ? collidesOutskirts
        : gameState.currentMap === 'bus' ? collidesBus
        : gameState.currentMap === 'marcapomacocha' ? collidesMarcapomacocha
          : gameState.currentMap === 'neighborHome' ? collidesNeighborHome
          : gameState.currentMap === 'road_to_lima' ? collidesRoadToLima
            : gameState.currentMap === 'final_room' ? collidesFinalRoom : collidesPasture;
  if (!collides(nx, player.y)) player.x = nx;
  if (!collides(player.x, ny)) player.y = ny;

  // Walk through the visible house threshold; E also works when standing near it.
  if (gameState.currentMap === 'house' && player.y > room.y + room.height - 15 && player.x > 465 && player.x < 567) enterMap('village');
  if (gameState.currentMap === 'village' && player.x > 918 && player.y > 270 && player.y < 342) useVillageExit();
  if (gameState.currentMap === 'outskirts' && player.x < 42 && player.y > 255 && player.y < 350) enterMap('village', 'fromOutskirts');
  if (gameState.currentMap === 'marcapomacocha' && gameState.day === 5 && gameState.timeOfDay === 'night') updateDay5Night(dt);
}

function useVillageExit() {
  if (curfewState.active) {
    player.x = 900;
    showDialogue('The road disappears into darkness. Find the lit neighbor’s door.');
    return;
  }
  if (gameState.day === 1) {
    player.x = 900;
    showDialogue("I shouldn't wander outside the village today.");
    return;
  }
  enterMap('outskirts');
}

function enterMap(mapId, entrance = 'default') {
  if (audioRuntime.patrolDanger && mapId !== 'marcapomacocha') {
    AudioManager.endDanger(); audioRuntime.patrolDanger = false;
  }
  gameState.currentMap = mapId;
  if (mapId === 'village' && entrance === 'fromOutskirts') { player.x = 898; player.y = 305; }
  else if (mapId === 'village') { player.x = 206; player.y = 218; }
  else if (mapId === 'outskirts') { player.x = 60; player.y = 305; }
  else if (mapId === 'marcapomacocha' && entrance === 'fromPasture') { player.x = 900; player.y = 302; }
  else if (mapId === 'marcapomacocha' && entrance === 'fromRoad') { player.x = 900; player.y = 302; }
  else if (mapId === 'marcapomacocha') { player.x = 270; player.y = 300; }
  else if (mapId === 'neighborHome') { player.x = 516; player.y = 438; }
  else if (mapId === 'pasture') { player.x = 85; player.y = 309; }
  else if (mapId === 'road_to_lima' && entrance === 'fromTown') { player.x = 67; player.y = 318; }
  else if (mapId === 'road_to_lima') { player.x = 67; player.y = 318; }
  else if (mapId === 'final_room') { player.x = 365; player.y = 325; }
  else { player.x = 516; player.y = 438; }
  keysDown.clear();
  renderHud();
  AudioManager.syncScene(gameState.currentMap, gameState.day, gameState.timeOfDay, gameState.sanity, curfewState.active, gameState.endingRoute);
}

/* --------------------------------------------------------------------------
   Interaction and inventory UI
   -------------------------------------------------------------------------- */
const dialogue = document.querySelector('#dialogue');
const dialogueText = document.querySelector('#dialogue-text');
const dialogueAction = document.querySelector('#dialogue-close');
const inventoryPanel = document.querySelector('#inventory-panel');
const inventoryButton = document.querySelector('#inventory-button');
const audioDebugPanel = document.querySelector('#audio-debug-panel');
const nightTransition = document.querySelector('#night-transition');
const day3SleepChoice = document.querySelector('#day3-sleep-choice');
const titleScreen = document.querySelector('#title-screen');
const cutsceneCaption = document.querySelector('#cutscene-caption');
const cutsceneLine = document.querySelector('#cutscene-line');
const cutsceneNext = document.querySelector('#cutscene-next');
const gameShell = document.querySelector('.game-shell');
const eventOverlay = document.querySelector('#event-overlay');
const eventTitle = document.querySelector('#event-title');
const eventMessage = document.querySelector('#event-message');
const eventContinueButton = document.querySelector('#event-continue');
const gunshotAlert = document.querySelector('#gunshot-alert');
const gunshotFlash = document.querySelector('#gunshot-flash');
const cookingOverlay = document.querySelector('#cooking-overlay');
const timingMarker = document.querySelector('#timing-marker');
const cookingProgress = document.querySelector('#cooking-progress');
const day5Choice = document.querySelector('#day5-choice');
const trustChoiceOverlay = document.querySelector('#trust-choice-overlay');
const trustChoiceTitle = document.querySelector('#trust-choice-title');
const trustChoicePrompt = document.querySelector('#trust-choice-prompt');
const trustChoiceOptions = document.querySelector('#trust-choice-options');
const travelerChoiceOverlay = document.querySelector('#traveler-choice-overlay');
const backpackOverlay = document.querySelector('#backpack-puzzle-overlay');
const backpackGrid = document.querySelector('#backpack-grid');
const backpackPiecesElement = document.querySelector('#backpack-pieces');
const backpackStatus = document.querySelector('#backpack-status');
const rotateKeepsakeButton = document.querySelector('#rotate-keepsake');
const resetBackpackButton = document.querySelector('#reset-backpack');
const endingCutscene = document.querySelector('#ending-cutscene');
const endingTitle = document.querySelector('#ending-title');
const endingLine = document.querySelector('#ending-line');
const endingNextButton = document.querySelector('#ending-next');
const endingSummary = document.querySelector('#ending-summary');
const summaryRoute = document.querySelector('#summary-route');
const summaryClues = document.querySelector('#summary-clues');
const summarySanity = document.querySelector('#summary-sanity');
const cookingRuntime = { active: false, hits: 0, marker: 0, direction: 1, speed: 82 };
let dialogueSequence = null;
let eventOverlayKind = null;

function showDialogue(message) {
  dialogueSequence = null;
  dialogueText.textContent = message;
  dialogueAction.innerHTML = 'Close <kbd>Esc</kbd>';
  dialogue.hidden = false;
  AudioManager.playSfx('sfx_dialogue_blip', { volume: 0.35, pitchVariation: 0.08 });
}
function showDialogueSequence(lines) {
  dialogueSequence = { lines, index: 0 };
  dialogueText.textContent = lines[0];
  dialogueAction.innerHTML = 'Next <kbd>E</kbd>';
  dialogue.hidden = false;
  AudioManager.playSfx('sfx_dialogue_blip', { volume: 0.35, pitchVariation: 0.08 });
}
function closeDialogue() { dialogueSequence = null; dialogue.hidden = true; }
function advanceDialogue() {
  if (!dialogueSequence) { closeDialogue(); return; }
  if (dialogueSequence.index < dialogueSequence.lines.length - 1) {
    dialogueSequence.index++;
    dialogueText.textContent = dialogueSequence.lines[dialogueSequence.index];
    AudioManager.playSfx('sfx_dialogue_blip', { volume: 0.35, pitchVariation: 0.08 });
    dialogueAction.innerHTML = dialogueSequence.index === dialogueSequence.lines.length - 1 ? 'Close <kbd>E</kbd>' : 'Next <kbd>E</kbd>';
  } else closeDialogue();
}
function addItem(item, sound = 'sfx_item_pickup') { gameState.inventory.push(item); renderHud(); AudioManager.playSfx(sound, { volume: 0.65 }); }
function clueTitle(clue) { return typeof clue === 'string' ? clue : clue.title; }
function addClue(title, description = title, points = 0, number = null, quiet = false) {
  gameState.clues = (gameState.clues || []).map(clue => typeof clue === 'string'
    ? { title: clue, description: clue, points: 0, number: null } : clue);
  if (gameState.clues.some(clue => clueTitle(clue) === title)) return false;
  gameState.clues.push({ title, description, points, number });
  renderHud();
  if (!quiet) {
    AudioManager.playSfx('sfx_clue_pickup', { volume: 0.72 });
    AudioManager.playSfx('sfx_notebook_add', { volume: 0.65 });
  }
  return true;
}

function beginNightTransition() {
  if (gameState.day === 1) gameState.questState.day1Complete = true;
  if (gameState.day === 2) gameState.questState.day2Complete = true;
  gameState.day += 1;
  gameState.food = Math.max(0, gameState.food - 10);
  gameState.timeOfDay = 'night';
  document.querySelector('#night-title').textContent = 'Night falls over Pallanchacra...';
  document.querySelector('.night-card p').textContent = `Day ${gameState.day} · The long day is over.`;
  document.querySelector('#continue-day-button').textContent = `Continue to Day ${gameState.day} `;
  const continueHint = document.createElement('kbd'); continueHint.textContent = 'Enter';
  document.querySelector('#continue-day-button').append(continueHint);
  keysDown.clear();
  renderHud();
  nightTransition.hidden = false;
}

function finishNightTransition() {
  gameState.timeOfDay = 'day';
  nightTransition.hidden = true;
  renderHud();
  saveDayStart();
}

function showEventOverlay(kind, title, message, buttonLabel = 'Continue') {
  eventOverlayKind = kind;
  eventTitle.textContent = title;
  eventMessage.textContent = message;
  eventContinueButton.textContent = buttonLabel;
  eventOverlay.hidden = false;
  keysDown.clear();
}

function triggerDay3Fire() {
  showEventOverlay('fire', 'HOUSE FIRE', 'In the middle of the night, you wake up choking on smoke. The house is on fire! Curfew has begun—run to your neighbor’s house!', 'Continue');
}

function openDay3SleepChoice() {
  day3SleepChoice.hidden = false;
  keysDown.clear();
}

function chooseDay3SleepNow() {
  day3SleepChoice.hidden = true;
  showEventOverlay('fire', 'HOUSE FIRE', 'In the middle of the night, you wake up choking on smoke. The house is on fire! Curfew has begun—run to your neighbor’s house!', 'Continue');
}

function chooseDay3KeepExploring() {
  day3SleepChoice.hidden = true;
  keysDown.clear();
}

function openCookingMinigame() {
  cookingRuntime.active = true; cookingRuntime.hits = 0; cookingRuntime.marker = 0; cookingRuntime.direction = 1;
  cookingProgress.textContent = 'Good timings: 0 / 3';
  cookingOverlay.hidden = false; keysDown.clear();
}

function updateCooking(dt) {
  if (!cookingRuntime.active) return;
  cookingRuntime.marker += cookingRuntime.direction * cookingRuntime.speed * dt;
  if (cookingRuntime.marker >= 100) { cookingRuntime.marker = 100; cookingRuntime.direction = -1; }
  if (cookingRuntime.marker <= 0) { cookingRuntime.marker = 0; cookingRuntime.direction = 1; }
  timingMarker.style.left = `${cookingRuntime.marker}%`;
}

function registerCookingTiming() {
  if (!cookingRuntime.active) return;
  if (cookingRuntime.marker >= 62 && cookingRuntime.marker <= 78) {
    cookingRuntime.hits++;
    cookingProgress.textContent = `Good timings: ${cookingRuntime.hits} / 3`;
    if (cookingRuntime.hits >= 3) {
      cookingRuntime.active = false; cookingOverlay.hidden = true;
      gameState.questState.day5Cooked = true;
      gameState.questState.day5Complete = true;
      gameState.food = Math.min(100, gameState.food + 25);
      gameState.sanity = Math.min(100, gameState.sanity + 20);
      renderHud();
      showDialogue('The smell of the broth reminds you of your mother’s cooking. (+20 Sanity, +25 Food)');
    }
  } else cookingProgress.textContent = `Missed the green zone · ${cookingRuntime.hits} / 3`;
}

function showDay5SleepChoice() {
  day5Choice.hidden = false; keysDown.clear();
}

function exploreDay5AtNight() {
  day5Choice.hidden = true;
  gameState.timeOfDay = 'night'; gameState.currentMap = 'marcapomacocha';
  player.x = 288; player.y = 300;
  patrols.forEach(p => { p.x = p.startX; p.y = p.startY; });
  renderHud();
}

function sleepIntoDay6() {
  day5Choice.hidden = true;
  gameState.timeOfDay = 'night';
  showEventOverlay('day5-sleep', 'A RESTFUL NIGHT', 'You sleep safely in the neighbor’s guest room. Morning comes, and the road ahead waits.', 'Continue to Day 6');
}

function openTravelerChoice() {
  travelerChoiceOverlay.hidden = false;
  keysDown.clear();
}

function resolveTravelerChoice(shareFood) {
  if (travelerChoiceOverlay.hidden || gameState.questState.day7TravelerDecision) return;
  travelerChoiceOverlay.hidden = true;
  if (shareFood) {
    gameState.food = Math.max(0, gameState.food - 15);
    gameState.sanity = Math.min(100, gameState.sanity + 15);
    gameState.questState.day7TravelerDecision = 'shared';
    addClue('Map of Lima (Clue)');
    renderHud();
    showDialogue('The traveler thanks you warmly and presses a folded Map of Lima into your hands. (+15 Sanity, -15 Food)');
  } else {
    gameState.questState.day7TravelerDecision = 'kept';
    showDialogue('You keep walking. The traveler watches you go without another word.');
  }
}

function rotateShape(cells, turns = 0) {
  let rotated = cells.map(([x, y]) => [x, y]);
  for (let turn = 0; turn < turns % 4; turn++) {
    const height = Math.max(...rotated.map(([, y]) => y)) + 1;
    rotated = rotated.map(([x, y]) => [height - 1 - y, x]);
  }
  const minX = Math.min(...rotated.map(([x]) => x)), minY = Math.min(...rotated.map(([, y]) => y));
  return rotated.map(([x, y]) => [x - minX, y - minY]);
}

function openBackpackPuzzle() {
  backpackPuzzle.selectedId = null;
  backpackPuzzle.pieces = keepsakeBlueprints.map(piece => ({ ...piece, cells: piece.cells.map(cell => [...cell]), rotation: 0, placed: false }));
  backpackPuzzle.occupancy = Array(25).fill(null);
  backpackOverlay.hidden = false;
  backpackStatus.textContent = 'Choose a keepsake, then click a shelf cell to place it.';
  keysDown.clear();
  renderBackpackPuzzle();
}

function renderBackpackPuzzle() {
  backpackGrid.replaceChildren();
  for (let index = 0; index < 25; index++) {
    const cell = document.createElement('button');
    cell.type = 'button'; cell.className = 'backpack-cell'; cell.setAttribute('role', 'gridcell');
    const row = Math.floor(index / 5), col = index % 5, pieceId = backpackPuzzle.occupancy[index];
    cell.setAttribute('aria-label', `Shelf row ${row + 1}, column ${col + 1}${pieceId ? `, occupied by ${backpackPuzzle.pieces.find(piece => piece.id === pieceId).name}` : ', empty'}`);
    if (pieceId) {
      const piece = backpackPuzzle.pieces.find(item => item.id === pieceId);
      cell.classList.add('occupied'); cell.style.backgroundColor = piece.color;
      const firstCell = piece.placedAt;
      if (firstCell && firstCell.row === row && firstCell.col === col) cell.textContent = piece.symbol;
    }
    cell.addEventListener('click', () => placeSelectedKeepsake(row, col));
    backpackGrid.append(cell);
  }
  backpackPiecesElement.replaceChildren();
  backpackPuzzle.pieces.forEach(piece => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'keepsake-card';
    button.classList.toggle('selected', backpackPuzzle.selectedId === piece.id);
    button.disabled = piece.placed;
    button.style.setProperty('--piece-color', piece.color);
    const preview = document.createElement('span'); preview.className = 'keepsake-preview';
    const shape = rotateShape(piece.cells, piece.rotation);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const tile = document.createElement('i');
      if (shape.some(([sx, sy]) => sx === x && sy === y)) tile.style.gridArea = `${y + 1} / ${x + 1}`;
      else tile.classList.add('empty');
      preview.append(tile);
    }
    const label = document.createElement('span'); label.textContent = piece.placed ? `${piece.name} · placed` : piece.name;
    button.append(preview, label);
    button.addEventListener('click', () => {
      backpackPuzzle.selectedId = piece.id;
      backpackStatus.textContent = `${piece.name} selected. Click an empty shelf cell to place it.`;
      renderBackpackPuzzle();
    });
    backpackPiecesElement.append(button);
  });
  rotateKeepsakeButton.disabled = !backpackPuzzle.selectedId;
}

function rotateSelectedKeepsake() {
  const piece = backpackPuzzle.pieces.find(item => item.id === backpackPuzzle.selectedId);
  if (!piece || piece.placed) return;
  piece.rotation = (piece.rotation + 1) % 4;
  backpackStatus.textContent = `${piece.name} rotated. Place it on an empty part of the shelf.`;
  renderBackpackPuzzle();
}

function placeSelectedKeepsake(row, col) {
  const piece = backpackPuzzle.pieces.find(item => item.id === backpackPuzzle.selectedId);
  if (!piece || piece.placed) { backpackStatus.textContent = 'Select an unplaced keepsake first.'; return; }
  const cells = rotateShape(piece.cells, piece.rotation);
  const width = Math.max(...cells.map(([x]) => x)) + 1;
  const height = Math.max(...cells.map(([, y]) => y)) + 1;
  if (row + height > 5 || col + width > 5) { backpackStatus.textContent = 'That shape would hang over the shelf edge. Try another cell or rotate it.'; return; }
  const destinations = cells.map(([x, y]) => (row + y) * 5 + col + x);
  if (destinations.some(index => backpackPuzzle.occupancy[index])) { backpackStatus.textContent = 'Keepsakes cannot overlap. Choose a clear area.'; return; }
  destinations.forEach(index => { backpackPuzzle.occupancy[index] = piece.id; });
  piece.placed = true; piece.placedAt = { row, col };
  backpackPuzzle.selectedId = null;
  const placedCount = backpackPuzzle.pieces.filter(item => item.placed).length;
  backpackStatus.textContent = `${piece.name} placed. ${placedCount} / ${backpackPuzzle.pieces.length} keepsakes organized.`;
  renderBackpackPuzzle();
  if (placedCount === backpackPuzzle.pieces.length) finishBackpackPuzzle();
}

function finishBackpackPuzzle() {
  gameState.day8BackpackSorted = true;
  backpackOverlay.hidden = true;
  startEndingCutscene();
}

function startEndingCutscene() {
  endingRuntime.slides = gameState.endingRoute === 'lima'
    ? [
      '10 years later... Lima.',
      'You never found your parents. The mountains kept their silence.',
      'Yet the clues, the photo, and the kindness of strangers carried you here. You built a future from the memories they left behind.'
    ]
    : [
      '10 years later... Cusco.',
      'Without enough answers to follow the trail to Lima, you settled in the southern Andes, still wondering if distant family is out there.',
      'You never saw your parents again—only the memories of Pallanchacra, the yellow flowers, and the sound of a zumbayllu remain.'
    ];
  endingRuntime.slideIndex = 0; endingRuntime.fade = 0; endingRuntime.phase = 'fadeout';
  endingCutscene.hidden = true; endingSummary.hidden = true; keysDown.clear();
}

function updateEnding(dt) {
  if (endingRuntime.phase !== 'fadeout') return;
  endingRuntime.fade = Math.min(1, endingRuntime.fade + dt / 1.6);
  if (endingRuntime.fade >= 1) {
    endingRuntime.phase = 'slides';
    endingCutscene.hidden = false;
    renderEndingSlide();
  }
}

function renderEndingSlide() {
  endingTitle.textContent = endingRuntime.slides[0];
  endingLine.textContent = endingRuntime.slideIndex === 0 ? '' : endingRuntime.slides[endingRuntime.slideIndex];
  endingNextButton.innerHTML = endingRuntime.slideIndex === endingRuntime.slides.length - 1
    ? 'View Summary' : 'Next <kbd>Space</kbd>';
}

function advanceEnding() {
  if (endingRuntime.phase !== 'slides') return;
  if (endingRuntime.slideIndex < endingRuntime.slides.length - 1) {
    endingRuntime.slideIndex++;
    renderEndingSlide();
    return;
  }
  endingRuntime.phase = 'summary';
  endingCutscene.hidden = true;
  summaryRoute.textContent = gameState.endingRoute === 'lima' ? 'Your trail led to Lima.' : 'Your road carried you to Cusco.';
  summaryClues.textContent = String(gameState.clues.length);
  summarySanity.textContent = `${Math.ceil(gameState.sanity)}%`;
  endingSummary.hidden = false;
}

function playAgain() {
  clearDailySave();
  window.location.reload();
}

function boardRoadTransport() {
  gameState.endingRoute = gameState.clues.length >= 4 ? 'lima' : 'cusco';
  const message = gameState.endingRoute === 'lima'
    ? 'With the clues and the photo of your parents’ friend, you head toward Lima.'
    : 'With few leads left, you decide to head south toward Cusco, hoping to find distant family.';
  showEventOverlay('day7-transport', 'THE ROAD DIVIDES', message, 'Continue to Day 8');
}

function showDay6Intro() {
  gameState.questState.day6IntroSeen = true;
  showDialogue('You need at least S/ 45 to afford the trip to Lima. Help three locals herd their animals today.');
}

function startHerdingJob(employer) {
  gameState.questState.day6ActiveEmployer = employer.id;
  herdAnimals.forEach((animal, index) => { animal.x = animal.startX; animal.y = animal.startY + (index === 1 ? 12 : 0); });
  renderHud();
  showDialogue(`${employer.name}: “Could you help guide these three animals into the corral?”`);
}

function updateHerding(dt) {
  if (gameState.day !== 6 || gameState.currentMap !== 'pasture' || !gameState.questState.day6ActiveEmployer || !dialogue.hidden || !trustChoiceOverlay.hidden || !inventoryPanel.hidden) return;
  herdAnimals.forEach(animal => {
    const dx = animal.x - player.x, dy = animal.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < 82) {
      const nx = animal.x + dx / distance * 86 * dt;
      const ny = animal.y + dy / distance * 86 * dt;
      if (!animalHitsFence(nx, ny)) { animal.x = nx; animal.y = ny; }
      else {
        const sideX = animal.x + dx / distance * 86 * dt;
        if (!animalHitsFence(sideX, animal.y)) animal.x = sideX;
        else {
          const sideY = animal.y + dy / distance * 86 * dt;
          if (!animalHitsFence(animal.x, sideY)) animal.y = sideY;
        }
      }
      animal.x = Math.max(pasture.bounds.x + 22, Math.min(pasture.bounds.x + pasture.bounds.width - 22, animal.x));
      animal.y = Math.max(pasture.bounds.y + 22, Math.min(pasture.bounds.y + pasture.bounds.height - 22, animal.y));
    }
  });
  const p = pasture.pen;
  if (herdAnimals.every(a => a.x > p.x + 17 && a.x < p.x + p.w - 17 && a.y > p.y + 17 && a.y < p.y + p.h - 17)) finishHerdingJob();
}

function animalHitsFence(x, y) {
  const p = pasture.pen;
  if (x < p.x || x > p.x + p.w || y < p.y || y > p.y + p.h) return false;
  const inGate = y > p.gateTop && y < p.gateBottom;
  return (!inGate && x > p.x - 10 && x < p.x + 10) ||
    (y > p.y - 8 && y < p.y + 8) || (y > p.y + p.h - 8 && y < p.y + p.h + 8) ||
    (x > p.x + p.w - 8 && x < p.x + p.w + 8);
}

function finishHerdingJob() {
  const employerId = gameState.questState.day6ActiveEmployer;
  if (!employerId || gameState.questState.day6JobsCompleted.includes(employerId)) return;
  gameState.questState.day6JobsCompleted.push(employerId);
  gameState.questState.day6ActiveEmployer = null;
  gameState.money += 10;
  renderHud();
  beginTrustConversation(employerId);
}

function beginTrustConversation(employerId) {
  gameState.questState.day6ActiveEmployer = employerId;
  gameState.questState.day6Question = 0;
  renderTrustQuestion();
}

function renderTrustQuestion() {
  const question = trustQuestions[gameState.questState.day6Question];
  trustChoiceTitle.textContent = question.title;
  trustChoicePrompt.textContent = question.prompt;
  trustChoiceOptions.replaceChildren();
  question.answers.forEach((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = answer;
    button.addEventListener('click', () => chooseTrustAnswer(index));
    trustChoiceOptions.append(button);
  });
  trustChoiceOverlay.hidden = false;
  keysDown.clear();
}

function chooseTrustAnswer(choiceIndex) {
  const employer = employers.find(person => person.id === gameState.questState.day6ActiveEmployer);
  if (!employer) return;
  const delta = trustQuestions[gameState.questState.day6Question].deltas[choiceIndex];
  if (employer.faction === 'Military') gameState.militaryTrust = Math.max(-100, Math.min(100, gameState.militaryTrust + delta));
  if (employer.faction === 'Sendero') gameState.terroristTrust = Math.max(-100, Math.min(100, gameState.terroristTrust + delta));
  if (gameState.questState.day6Question === 0) {
    gameState.questState.day6Question = 1;
    renderTrustQuestion();
  } else {
    trustChoiceOverlay.hidden = true;
    gameState.questState.day6ActiveEmployer = null;
    showDialogue(`${employer.name} listens quietly. “Thank you for your help today.”`);
    renderHud();
  }
}

function trustChangeText(current, start) {
  const difference = current - start;
  if (difference > 0) return `Gained ${difference} trust`;
  if (difference < 0) return `Lost ${Math.abs(difference)} trust`;
  return 'Trust unchanged';
}

function showDay6Reflection() {
  const affiliations = employers.map(person => `${person.name}: ${person.faction}`).join('\n');
  const military = trustChangeText(gameState.militaryTrust, gameState.questState.day6MilitaryTrustStart);
  const sendero = trustChangeText(gameState.terroristTrust, gameState.questState.day6TerroristTrustStart);
  showEventOverlay('day6-reflection', 'WHAT THE DAY REVEALED', `${affiliations}\n\nMilitary trust: ${military}.\nTerrorist / Sendero trust: ${sendero}.`, 'Continue to Day 7');
}

function beginCurfewEscape() {
  gameState.timeOfDay = 'night';
  gameState.currentMap = 'village';
  // Place the boy just outside the burning home (drawn at the village's lower-left edge).
  player.x = 250; player.y = 350;
  curfewState.sanityAtStart = gameState.sanity;
  curfewState.gunshotTimer = 3.5;
  curfewState.alertTimer = 0;
  curfewState.active = true;
  AudioManager.startEscapeLayer();
  AudioManager.syncScene(gameState.currentMap, gameState.day, gameState.timeOfDay, gameState.sanity, true, gameState.endingRoute);
  eventOverlay.hidden = true;
  renderHud();
}

function resetBusEscape() {
  busEscape.elapsed = 0;
  keysDown.clear();
  militants.forEach(m => { m.x = m.startX; m.y = m.startY; });
  player.x = 112; player.y = 270;
}

function startBusEscape() {
  gameState.currentMap = 'bus';
  busEscape.active = true;
  AudioManager.startEscapeLayer();
  resetBusEscape();
  eventOverlay.hidden = true;
  renderHud();
}

function retryBusEscape() {
  gameState.currentMap = 'bus';
  busEscape.active = true;
  AudioManager.endDanger();
  AudioManager.startEscapeLayer();
  resetBusEscape();
  eventOverlay.hidden = true;
  renderHud();
}

function updateBusEscape(dt) {
  if (!busEscape.active || gameState.currentMap !== 'bus' || gameState.day !== 4) return;
  busEscape.elapsed += dt;
  militants.forEach(m => {
    const angle = busEscape.elapsed * m.speed + m.phase;
    m.x = m.startX + (Math.sin(angle) - Math.sin(m.phase)) * m.range;
    m.y = m.startY + (Math.sin(angle * .7 + m.phase) - Math.sin(m.phase)) * 14;
  });
  const spotted = militants.some(m => distanceTo(m.x, m.y) <= m.detection);
  if (spotted) {
    AudioManager.beginDanger();
    busEscape.active = false;
    showEventOverlay('bus-caught', 'A militant spots you in the aisle!', '', 'Try Escape Again');
  }
}

function updateDay5Night(dt) {
  if (cookingOverlay && !cookingOverlay.hidden) return;
  patrols.forEach(patrol => {
    patrol.x = patrol.startX + Math.sin(performance.now() / 1000 * patrol.speed + patrol.phase) * patrol.range;
    patrol.facing = Math.cos(performance.now() / 1000 * patrol.speed + patrol.phase) >= 0 ? 1 : -1;
    if (distanceTo(patrol.x, patrol.y) < 22 && survivalRuntime.invulnerability <= 0) {
      gameState.health = Math.max(0, gameState.health - 50);
      survivalRuntime.invulnerability = 1;
    }
  });
  const patrolNearby = patrols.some(patrol => distanceTo(patrol.x, patrol.y) < 142);
  if (patrolNearby && !audioRuntime.patrolDanger) AudioManager.beginDanger();
  else if (!patrolNearby && audioRuntime.patrolDanger) AudioManager.endDanger();
  audioRuntime.patrolDanger = patrolNearby;
}

function reachBusRearWindow() {
  busEscape.active = false;
  showEventOverlay(
    'bus-safe', 'THE REAR WINDOW',
    'You squeeze through the back window and vanish into the Andean fog. After hours of walking along the ridge, you finally reach the town of Marcapomacocha.',
    'Continue'
  );
}

function retryCurfewEscape() {
  gameState.sanity = curfewState.sanityAtStart;
  gameState.timeOfDay = 'night';
  gameState.currentMap = 'village';
  player.x = 250; player.y = 350;
  curfewState.gunshotTimer = 3.5;
  curfewState.alertTimer = 0;
  curfewState.active = true;
  AudioManager.endDanger();
  AudioManager.startEscapeLayer();
  gunshotAlert.hidden = true;
  eventOverlay.hidden = true;
  renderHud();
}

function continueEventOverlay() {
  if (eventOverlayKind === 'fire') {
    beginCurfewEscape();
  } else if (eventOverlayKind === 'panic') {
    retryCurfewEscape();
  } else if (eventOverlayKind === 'bus-ride') {
    AudioManager.playSfx('sfx_truck_engine_distant', { distance: 0.82, volume: 0.7 });
    startBusEscape();
  } else if (eventOverlayKind === 'bus-caught') {
    retryBusEscape();
  } else if (eventOverlayKind === 'bus-safe') {
    AudioManager.stopEscapeLayer();
    AudioManager.endDanger();
    gameState.day = 5;
    gameState.timeOfDay = 'day';
    gameState.currentMap = 'marcapomacocha';
    gameState.food = Math.max(0, gameState.food - 10);
    gameState.money = 0;
    busEscape.active = false;
    player.x = 286; player.y = 301;
    eventOverlay.hidden = true;
    renderHud();
    saveDayStart();
  } else if (eventOverlayKind === 'safe') {
    gameState.day = 4;
    gameState.timeOfDay = 'day';
    gameState.food = Math.max(0, gameState.food - 10);
    gameState.questState.day3Complete = true;
    curfewState.active = false;
    eventOverlay.hidden = true;
    renderHud();
    saveDayStart();
  } else if (eventOverlayKind === 'death') {
    if (!restoreDailySave()) {
      eventOverlayKind = 'death-no-save';
      eventTitle.textContent = 'You collapsed...';
      eventMessage.textContent = 'No daily checkpoint is available in this browser.';
      eventContinueButton.textContent = 'Try Again';
      return;
    }
  } else if (eventOverlayKind === 'day5-sleep') {
    gameState.day = 6;
    gameState.timeOfDay = 'day';
    gameState.food = Math.max(0, gameState.food - 10);
    gameState.currentMap = 'marcapomacocha';
    player.x = 274; player.y = 301;
    gameState.questState.day6IntroSeen = false;
    gameState.questState.day6JobsCompleted = [];
    gameState.questState.day6ActiveEmployer = null;
    gameState.questState.day6Question = 0;
    gameState.questState.day6MilitaryTrustStart = gameState.militaryTrust;
    gameState.questState.day6TerroristTrustStart = gameState.terroristTrust;
    herdAnimals.forEach(animal => { animal.x = animal.startX; animal.y = animal.startY; });
    eventOverlay.hidden = true;
    renderHud();
    saveDayStart();
    showDay6Intro();
  } else if (eventOverlayKind === 'day6-reflection') {
    gameState.day = 7;
    gameState.timeOfDay = 'day';
    gameState.currentMap = 'marcapomacocha';
    player.x = 274; player.y = 301;
    gameState.endingRoute = null;
    gameState.questState.day7FarewellSaid = false;
    gameState.questState.day7FlowersCollected = 0;
    gameState.questState.day7TravelerDecision = null;
    gameState.questState.day7RoadClueFound = false;
    day7Flowers.forEach(flower => { flower.collected = false; });
    roadToLima.clue.collected = false;
    eventOverlay.hidden = true;
    renderHud();
    saveDayStart();
  } else if (eventOverlayKind === 'day7-transport') {
    gameState.day = 8;
    gameState.timeOfDay = 'day';
    gameState.currentMap = 'final_room';
    gameState.day8BackpackSorted = false;
    player.x = 365; player.y = 325;
    eventOverlay.hidden = true;
    renderHud();
    saveDayStart();
  }
  eventOverlayKind = null;
}

function reachNeighborSafety() {
  curfewState.active = false;
  AudioManager.stopEscapeLayer();
  AudioManager.endDanger();
  showEventOverlay(
    'safe', 'SAFE FOR NOW',
    "Your neighbor pulls you inside and locks the door. ‘It's not safe here anymore,’ she whispers. ‘Tomorrow morning, you're taking the bus to your relatives in Marcapomacocha.’",
    'Continue'
  );
}

function updateCurfew(dt) {
  if (!curfewState.active || gameState.day !== 3 || gameState.timeOfDay !== 'night') return;
  if (gameState.currentMap !== 'village' && gameState.currentMap !== 'outskirts') return;
  gameState.sanity = Math.max(0, gameState.sanity - 3 * dt);
  curfewState.gunshotTimer -= dt;
  if (curfewState.gunshotTimer <= 0) {
    curfewState.gunshotTimer = 3.5;
    gameState.sanity = Math.max(0, gameState.sanity - 8);
    curfewState.alertTimer = 1.7;
    AudioManager.beginDanger();
    AudioManager.playSfx(`sfx_gunshot_distant_0${1 + Math.floor(Math.random() * 3)}`, { distance: 0.92, volume: 0.68 });
    gunshotAlert.hidden = false;
    gunshotFlash.classList.remove('active');
    void gunshotFlash.offsetWidth;
    gunshotFlash.classList.add('active');
  }
  if (curfewState.alertTimer > 0) {
    curfewState.alertTimer -= dt;
    if (curfewState.alertTimer <= 0) { gunshotAlert.hidden = true; AudioManager.endDanger(); }
  }
  document.querySelector('#sanity-value').textContent = `${Math.ceil(gameState.sanity)}%`;
  document.querySelector('#sanity-meter').style.width = `${gameState.sanity}%`;
  if (gameState.sanity <= 0) {
    gameState.sanity = 0;
    curfewState.active = false;
    gunshotAlert.hidden = true;
    AudioManager.stopEscapeLayer();
    AudioManager.beginDanger();
    showEventOverlay('panic', 'The fear overwhelms you in the dark.', '', 'Try Escape Again');
  }
}

function spawnHallucinations() {
  const offsets = [[-1, -.32], [1, .36]];
  survivalRuntime.hallucinations = offsets.map(([dx, dy], index) => ({
    x: Math.max(28, Math.min(canvas.width - 28, player.x + dx * (230 + index * 34))),
    y: Math.max(28, Math.min(canvas.height - 28, player.y + dy * 150)),
    speed: 23 + index * 4
  }));
}

function updateSurvival(dt) {
  if (introState.phase !== 'playing' || endingRuntime.phase !== 'idle' || !dialogue.hidden || !inventoryPanel.hidden || !nightTransition.hidden || !eventOverlay.hidden || !day3SleepChoice.hidden || !cookingOverlay.hidden || !day5Choice.hidden || !trustChoiceOverlay.hidden || !travelerChoiceOverlay.hidden || !backpackOverlay.hidden) return;
  if (survivalRuntime.invulnerability > 0) survivalRuntime.invulnerability = Math.max(0, survivalRuntime.invulnerability - dt);
  if (gameState.food <= 0) gameState.health = Math.max(0, gameState.health - 2 * dt);

  if (gameState.sanity <= 0) {
    if (survivalRuntime.hallucinations.length === 0) spawnHallucinations();
    for (const entity of survivalRuntime.hallucinations) {
      const dx = player.x - entity.x, dy = player.y - entity.y;
      const distance = Math.hypot(dx, dy) || 1;
      entity.x += dx / distance * entity.speed * dt;
      entity.y += dy / distance * entity.speed * dt;
      if (distance < 20 && survivalRuntime.invulnerability <= 0) {
        gameState.health = Math.max(0, gameState.health - 15);
        survivalRuntime.invulnerability = 1;
        break;
      }
    }
  } else survivalRuntime.hallucinations = [];

  document.querySelector('#health-value').textContent = `${Math.ceil(gameState.health)}%`;
  document.querySelector('#health-meter').style.width = `${gameState.health}%`;
  if (gameState.health <= 0 && !survivalRuntime.deathShown) {
    gameState.health = 0;
    survivalRuntime.deathShown = true;
    curfewState.active = false;
    busEscape.active = false;
    showEventOverlay('death', 'You collapsed...', '', 'Restart Day');
  }
}

function drawHallucinations() {
  if (gameState.sanity > 0) return;
  survivalRuntime.hallucinations.forEach(entity => {
    ctx.save(); ctx.globalAlpha = .42;
    ctx.fillStyle = '#15131d'; ctx.beginPath(); ctx.ellipse(entity.x, entity.y + 5, 19, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#211c2a'; ctx.fillRect(entity.x - 11, entity.y - 19, 22, 26);
    ctx.fillStyle = '#17151e'; ctx.fillRect(entity.x - 8, entity.y - 28, 16, 12);
    ctx.fillStyle = '#726478'; ctx.fillRect(entity.x - 4, entity.y - 21, 2, 2); ctx.fillRect(entity.x + 3, entity.y - 21, 2, 2);
    ctx.restore();
  });
}

function makeDailySnapshot() {
  return {
    version: 1,
    gameState: JSON.parse(JSON.stringify(gameState)),
    player: { x: player.x, y: player.y },
    world: {
      flowers: flowers.map(item => item.collected),
      day3Flowers: day3Flowers.map(item => item.collected),
      outskirtsFinds: outskirtsFinds.map(item => item.collected),
      burnedKey: { ...burnedKey },
      curfewState: { ...curfewState },
      busEscape: { ...busEscape },
      militants: militants.map(item => ({ x: item.x, y: item.y })),
      patrols: patrols.map(item => ({ x: item.x, y: item.y, facing: item.facing })),
      townSacks: marcapomacocha.sacks.map(item => item.collected),
      herdAnimals: herdAnimals.map(item => ({ x: item.x, y: item.y })),
      day7Flowers: day7Flowers.map(item => item.collected),
      roadClueCollected: roadToLima.clue.collected
    }
  };
}

function saveDayStart() {
  const snapshot = JSON.stringify(makeDailySnapshot());
  memoryAutosave = snapshot;
  try { localStorage.setItem(SAVE_KEY, snapshot); } catch (error) { /* Keep the in-memory daily checkpoint. */ }
  refreshContinueButton();
}

function readDailySnapshot() {
  let saved = memoryAutosave;
  try { saved = localStorage.getItem(SAVE_KEY) || saved; } catch (error) { /* Use the in-memory checkpoint if storage is blocked. */ }
  if (!saved) return null;
  try {
    const snapshot = JSON.parse(saved);
    return snapshot.version === 1 && snapshot.gameState && snapshot.world ? snapshot : null;
  } catch (error) { return null; }
}

function refreshContinueButton() {
  const button = document.querySelector('#continue-saved-game');
  if (button) button.hidden = !readDailySnapshot();
}

function clearDailySave() {
  memoryAutosave = null;
  try { localStorage.removeItem(SAVE_KEY); } catch (error) { /* Storage is optional. */ }
  refreshContinueButton();
}

function restoreDailySave() {
  const snapshot = readDailySnapshot();
  if (!snapshot) return false;
  Object.assign(gameState, snapshot.gameState);
  if (gameState.day === 8 && gameState.currentMap === 'road_to_lima') {
    // Migrate a Day 8 checkpoint created before the finale room was added.
    gameState.currentMap = 'final_room';
    gameState.day8BackpackSorted = false;
    snapshot.player = { x: 365, y: 325 };
  }
  player.x = snapshot.player.x; player.y = snapshot.player.y;
  flowers.forEach((item, index) => { item.collected = Boolean(snapshot.world.flowers[index]); });
  day3Flowers.forEach((item, index) => { item.collected = Boolean(snapshot.world.day3Flowers[index]); });
  outskirtsFinds.forEach((item, index) => { item.collected = Boolean(snapshot.world.outskirtsFinds[index]); });
  const obsoleteOutskirtsEntry = /^(?:Cristales|Llave|Foto|Molar|¿Vuela|No renegamos|Toda la historia)\b/i;
  gameState.clues = (gameState.clues || [])
    .map(clue => typeof clue === 'string' ? { title: clue, description: clue, points: 0, number: null } : clue)
    .map(clue => /^Si quieres confiar/i.test(clue.title || '')
      ? { ...clue, title: 'If you want to trust someone, trust yourself.', description: 'If you want to trust someone, trust yourself.' }
      : /^Foto de sus padres/i.test(clue.title || '')
        ? { ...clue, title: 'Photo of his parents with a friend (Lima).', description: 'Photo of his parents with a friend (Lima).' }
        : clue)
    .filter(clue => !obsoleteOutskirtsEntry.test(clue.title || ''));
  gameState.inventory = (gameState.inventory || []).filter(item => !/^(?:Llave torcida|Foto quemada|Molar)\b/i.test(item));
  if (gameState.day >= 2) {
    gameState.inventory = gameState.inventory.filter(item => item !== 'Broken Glass (Clue)');
    outskirtsFinds.filter(item => item.day2Official && item.collected).forEach(item => {
      if (!gameState.inventory.includes(item.item)) gameState.inventory.push(item.item);
      addClue(item.clue.title, item.clue.description, item.clue.points, item.clue.number, true);
    });
    gameState.questState.brokenGlassCollected = outskirtsFinds.filter(item => item.day2Official && item.collected).length;
    gameState.questState.day2Complete = gameState.questState.brokenGlassCollected === 3;
    if (gameState.questState.witnessTalked) {
      addClue(
        "Witness Neighbor's Testimony",
        'He tells you what he saw: the truck, the explosives, and how your parents were taken by force.',
        2,
        5,
        true
      );
    }
  }
  if (gameState.keyCollected) addClue('Burned Key', 'A blackened key found in the village dirt.', 0, null, true);
  Object.assign(burnedKey, snapshot.world.burnedKey);
  Object.assign(curfewState, snapshot.world.curfewState);
  Object.assign(busEscape, snapshot.world.busEscape);
  militants.forEach((item, index) => { if (snapshot.world.militants?.[index]) Object.assign(item, snapshot.world.militants[index]); });
  gameState.questState = {
    day5FavorStarted: false, day5SacksCarried: 0, day5FavorComplete: false, day5Cooked: false, day5Complete: false, day5NightClueFound: false,
    day6IntroSeen: false, day6JobsCompleted: [], day6ActiveEmployer: null, day6Question: 0,
    day6MilitaryTrustStart: 0, day6TerroristTrustStart: 0,
    day7FarewellSaid: false, day7FlowersCollected: 0, day7TravelerDecision: null, day7RoadClueFound: false,
    ...gameState.questState
  };
  (snapshot.world.patrols || []).forEach((item, index) => { if (patrols[index]) Object.assign(patrols[index], item); });
  marcapomacocha.sacks.forEach((item, index) => { item.collected = Boolean(snapshot.world.townSacks?.[index]); });
  (snapshot.world.herdAnimals || []).forEach((item, index) => { if (herdAnimals[index]) Object.assign(herdAnimals[index], item); });
  day7Flowers.forEach((item, index) => { item.collected = Boolean(snapshot.world.day7Flowers?.[index]); });
  roadToLima.clue.collected = Boolean(snapshot.world.roadClueCollected || gameState.questState.day7RoadClueFound);
  survivalRuntime.hallucinations = [];
  survivalRuntime.invulnerability = 0;
  survivalRuntime.deathShown = false;
  introState.phase = 'playing';
  gameShell.classList.remove('intro-cutscene');
  titleScreen.hidden = true;
  eventOverlay.hidden = true;
  nightTransition.hidden = true;
  day3SleepChoice.hidden = true;
  dialogue.hidden = true;
  inventoryPanel.hidden = true;
  cookingOverlay.hidden = true; day5Choice.hidden = true; travelerChoiceOverlay.hidden = true; cookingRuntime.active = false;
  trustChoiceOverlay.hidden = true;
  travelerChoiceOverlay.hidden = true;
  backpackOverlay.hidden = true;
  endingCutscene.hidden = true; endingSummary.hidden = true; endingRuntime.phase = 'idle';
  gunshotAlert.hidden = true;
  keysDown.clear();
  renderHud();
  if (gameState.day === 6 && !gameState.questState.day6IntroSeen) showDay6Intro();
  return true;
}

function beginOpeningCutscene() {
  AudioManager.unlock().then(() => AudioManager.playMusic('music_menu', { fadeIn: 0.8 }));
  AudioManager.syncScene(gameState.currentMap, gameState.day, gameState.timeOfDay, gameState.sanity, false, gameState.endingRoute);
  clearDailySave();
  titleScreen.hidden = true;
  introState.phase = 'cutscene';
  introState.slideIndex = 0;
  gameShell.classList.add('intro-cutscene');
  cutsceneCaption.hidden = false;
  showCutsceneSlide();
}

function showCutsceneSlide() {
  cutsceneLine.textContent = cutsceneSlides[introState.slideIndex];
  cutsceneNext.innerHTML = introState.slideIndex === cutsceneSlides.length - 1
    ? 'Enter Day 1 <kbd>Space</kbd>'
    : 'Next <kbd>Space</kbd>';
}

function advanceCutscene() {
  if (introState.phase !== 'cutscene') return;
  if (introState.slideIndex < cutsceneSlides.length - 1) {
    introState.slideIndex++;
    showCutsceneSlide();
    return;
  }
  introState.phase = 'fadeout';
  introState.fade = 0;
  cutsceneCaption.hidden = true;
}

function finishOpeningCutscene() {
  introState.phase = 'playing';
  cutsceneCaption.hidden = true;
  gameShell.classList.remove('intro-cutscene');
  keysDown.clear();
  AudioManager.playMusic('music_village_day', { fadeIn: 2 });
  if (gameState.day === 1) saveDayStart();
}

function interact() {
  if (gameState.currentMap === 'final_room' && gameState.day === 8 && distanceTo(finalRoom.backpack.x, finalRoom.backpack.y) < 72) {
    if (!gameState.day8BackpackSorted) openBackpackPuzzle();
    else showDialogue('The keepsakes are in order. The journey is ready to become a memory.');
    return;
  }
  if (gameState.currentMap === 'marcapomacocha' && gameState.day === 6) {
    if (distanceTo(marcapomacocha.neighborDoor.x, marcapomacocha.neighborDoor.y + 12) < 68) {
      enterMap('neighborHome'); return;
    }
    if (distanceTo(marcapomacocha.pastureExit.x, marcapomacocha.pastureExit.y) < 70) {
      enterMap('pasture'); return;
    }
  }
  if (gameState.currentMap === 'pasture' && gameState.day === 6) {
    if (distanceTo(pasture.returnDoor.x, pasture.returnDoor.y) < 65) { enterMap('marcapomacocha', 'fromPasture'); return; }
    const employer = employers.find(person => distanceTo(person.x, person.y) < 58);
    if (employer) {
      if (gameState.questState.day6JobsCompleted.includes(employer.id)) showDialogue(`${employer.name} thanks you again for the help.`);
      else if (gameState.questState.day6ActiveEmployer) showDialogue('Finish guiding the current group into the corral first.');
      else startHerdingJob(employer);
      return;
    }
    return;
  }
  if (gameState.currentMap === 'marcapomacocha' && gameState.day === 7) {
    const flower = day7Flowers.find(item => !item.collected && distanceTo(item.x, item.y) < 45);
    if (flower) {
      flower.collected = true;
      gameState.questState.day7FlowersCollected++;
      gameState.sanity = Math.min(100, gameState.sanity + 6);
      addItem('Yellow Flower', 'sfx_flower_pickup'); renderHud();
      showDialogue(`You pick a yellow flower and tuck it away. (+6 Sanity, ${gameState.questState.day7FlowersCollected}/4)`);
      return;
    }
    if (distanceTo(marcapomacocha.neighbor.x, marcapomacocha.neighbor.y) < 58) {
      if (!gameState.questState.day7FarewellSaid) {
        gameState.questState.day7FarewellSaid = true;
        gameState.food = Math.min(100, gameState.food + 15);
        renderHud();
        showDialogueSequence([
          'The neighbor takes your hands. “You have been brave to come this far alone.”',
          '“I wish I could tell you where your parents are. Keep their kindness with you, wherever the road leads.”',
          'She packs food for your journey and watches you go. (+15 Food)'
        ]);
      } else showDialogue('Your neighbor gives you a final, warm nod. “May the road be gentle with you.”');
      return;
    }
    if (distanceTo(marcapomacocha.neighborDoor.x, marcapomacocha.neighborDoor.y + 12) < 58) { enterMap('neighborHome'); return; }
    if (distanceTo(marcapomacocha.pastureExit.x, marcapomacocha.pastureExit.y) < 70) {
      if (!gameState.questState.day7FarewellSaid) showDialogue('I should say goodbye to my neighbor before I leave.');
      else enterMap('road_to_lima', 'fromTown');
      return;
    }
    return;
  }
  if (gameState.currentMap === 'road_to_lima' && gameState.day === 7) {
    if (distanceTo(48, 319) < 62) { enterMap('marcapomacocha', 'fromRoad'); return; }
    if (!roadToLima.clue.collected && distanceTo(roadToLima.clue.x, roadToLima.clue.y) < 48) {
      roadToLima.clue.collected = true;
      gameState.questState.day7RoadClueFound = true;
      addClue('A hand-drawn arrow toward the southern pass.');
      showDialogue('A faded mark on a milestone points south. You record it in the clue journal.');
      return;
    }
    if (distanceTo(roadToLima.traveler.x, roadToLima.traveler.y) < 58) {
      if (!gameState.questState.day7TravelerDecision) openTravelerChoice();
      else showDialogue(gameState.questState.day7TravelerDecision === 'shared'
        ? 'The traveler waves as you pass, still grateful for your kindness.'
        : 'The traveler remains beside the road, waiting for help.');
      return;
    }
    const t = roadToLima.transport;
    if (distanceTo(t.x + t.w / 2, t.y + t.h / 2) < 78) { boardRoadTransport(); return; }
    return;
  }
  if (gameState.currentMap === 'marcapomacocha' && gameState.day === 5) {
    const favor = gameState.questState;
    const nearDoor = distanceTo(marcapomacocha.neighborDoor.x, marcapomacocha.neighborDoor.y + 12) < 58;
    const sackIndex = marcapomacocha.sacks.findIndex(sack => !sack.collected && distanceTo(sack.x, sack.y) < 48);
    if (sackIndex >= 0 && favor.day5FavorStarted && !favor.day5FavorComplete) {
      marcapomacocha.sacks[sackIndex].collected = true;
      favor.day5SacksCarried++;
      showDialogue(`You lift one heavy sack and carry it toward the neighbor’s doorway. (${favor.day5SacksCarried}/3)`);
      renderHud(); return;
    }
    if (nearDoor && favor.day5FavorStarted && favor.day5SacksCarried >= 3 && !favor.day5FavorComplete) {
      favor.day5FavorComplete = true;
      gameState.money += 15;
      renderHud();
      showDialogue('The neighbor thanks you for bringing all three sacks inside. She gives you S/ 15, and offers the kitchen for a meal.');
      return;
    }
    if (nearDoor) { enterMap('neighborHome'); return; }
    if (distanceTo(marcapomacocha.neighbor.x, marcapomacocha.neighbor.y) < 58) {
      if (!favor.day5FavorStarted) {
        favor.day5FavorStarted = true;
        renderHud();
        showDialogue('Could you carry those three heavy sacks from the plaza to my doorway? I’ll give you S/ 15, and then you can use my kitchen.');
      } else if (favor.day5FavorComplete) showDialogue('The kitchen is ready whenever you are. Thank you again for the help.');
      else showDialogue(`The sacks are waiting in the plaza. Bring all three to my doorway. (${favor.day5SacksCarried}/3 carried)`);
      return;
    }
    if (gameState.timeOfDay === 'night' && !favor.day5NightClueFound && distanceTo(484, 154) < 46) {
      favor.day5NightClueFound = true;
      addItem('Night-blooming Flower'); addClue('A pale flower beneath the curfew lamps.');
      gameState.sanity = Math.min(100, gameState.sanity + 5);
      renderHud(); showDialogue('A small flower glows in the cold night air. You tuck it away. (+5 Sanity)'); return;
    }
    if (distanceTo(marcapomacocha.pastureExit.x, marcapomacocha.pastureExit.y) < 60) {
      showDialogue('The pasture path leads onward. You should rest before taking the road tomorrow.'); return;
    }
    return;
  }
  if (gameState.currentMap === 'neighborHome' && (gameState.day === 5 || gameState.day === 6 || gameState.day === 7)) {
    if (distanceTo(717, 222) < 86) {
      if (gameState.day >= 6) showDialogue('The neighbor’s stove is quiet after yesterday’s meal.');
      else if (!gameState.questState.day5FavorComplete) showDialogue('I should help the neighbor with the sacks before using the stove.');
      else if (gameState.questState.day5Cooked) showDialogue('The pot is empty now, but its warmth lingers.');
      else openCookingMinigame();
      return;
    }
    if (gameState.questState.day5Cooked && distanceTo(769, 391) < 88) {
      if (gameState.day === 5) showDay5SleepChoice();
      else if (gameState.day === 6 && (gameState.questState.day6JobsCompleted.length < employers.length || gameState.questState.day6ActiveEmployer)) showDialogue('I should finish helping the three villagers before I sleep.');
      else if (gameState.day === 6) showDay6Reflection();
      else showDialogue('I have said my goodbyes. The road is waiting outside.');
      return;
    }
    if (distanceTo(neighborHome.door.x, neighborHome.door.y) < 70) {
      gameState.currentMap = 'marcapomacocha';
      player.x = 777; player.y = 249;
      keysDown.clear(); renderHud(); return;
    }
    return;
  }
  if (gameState.currentMap === 'bus') {
    if (gameState.day === 4 && busEscape.active && distanceTo(busMap.rearExit.x, busMap.rearExit.y) < 58) reachBusRearWindow();
    return;
  }
  if (gameState.currentMap === 'house') {
    if (distanceTo(bed.x + bed.width / 2, bed.y + bed.height / 2) < 88) {
      if (gameState.day === 1 && gameState.questState.neighborsTalked.length < neighbors.length) {
        showDialogue("I can't sleep yet. I need to ask the neighbors where my parents went.");
      } else if (gameState.day === 1) beginNightTransition();
      else if (gameState.day === 2 && gameState.questState.brokenGlassCollected < 3) {
        showDialogue('I need to find clues in the village outskirts before I sleep.');
      } else if (gameState.day === 2) beginNightTransition();
      else if (gameState.day === 3 && gameState.timeOfDay === 'day' && gameState.sanity < 40) {
        openDay3SleepChoice();
      } else if (gameState.day === 3 && gameState.timeOfDay === 'day') {
        triggerDay3Fire();
      }
      else showDialogue('You have already slept through the night.');
      return;
    }
    if (distanceTo(table.x + table.width / 2, table.y + table.height / 2) < 78) {
      if (!gameState.letterRead) {
        gameState.letterRead = true;
        showDialogue('The letter says your parents went away to sell some things. They left you money and food, and will return when they can.');
      } else if (!gameState.tableSuppliesCollected) {
        gameState.tableSuppliesCollected = true;
        addItem('Family Papers (Clue)'); addItem('Money'); addItem('Food supplies');
        addClue('If you want to trust someone, trust yourself.');
        addClue('Photo of his parents with a friend (Lima).');
        gameState.food = Math.min(100, gameState.food + 30);
        renderHud();
        showDialogue('You gather the family papers, some money, and the food they left for you.');
      } else showDialogue('The table is empty now.');
      return;
    }
    if (distanceTo(516, 470) < 65) {
      if (curfewState.active) showDialogue('The house is burning. Keep running to the neighbor’s door.');
      else enterMap('village');
      return;
    }
    return;
  }

  if (gameState.currentMap === 'village' && gameState.day === 4 && distanceTo(ruralBus.interactX, ruralBus.interactY) < 104) {
    showEventOverlay(
      'bus-ride', 'THE MOUNTAIN ROAD',
      'You climb aboard the old bus heading toward Marcapomacocha. Miles into the mountain road, the brakes screech...\n\nArmed Sendero militants block the highway and board from the front! Slip past them and escape through the rear emergency window!',
      'Continue'
    );
    return;
  }

  if (gameState.currentMap === 'village' && gameState.day === 2 && distanceTo(witnessNeighbor.x, witnessNeighbor.y) < 56) {
    if (!gameState.questState.witnessTalked) {
      gameState.questState.witnessTalked = true;
      addClue(
        "Witness Neighbor's Testimony",
        'He tells you what he saw: the truck, the explosives, and how your parents were taken by force.',
        2,
        5
      );
      renderHud();
      showDialogueSequence(witnessNeighbor.lines);
    } else {
      showDialogue('The witness repeats that the truck carried explosives and that your parents were taken by force.');
    }
    return;
  }
  if (curfewState.active && distanceTo(safeDoor.x, safeDoor.y) < 58) { reachNeighborSafety(); return; }
  if (gameState.currentMap === 'village' && distanceTo(912, 306) < 55) { useVillageExit(); return; }
  if (gameState.currentMap === 'outskirts') {
    if (distanceTo(55, 302) < 58) { enterMap('village', 'fromOutskirts'); return; }
    const find = outskirtsFinds.find(item => !item.collected && distanceTo(item.x, item.y) < 48);
    if (find) {
      find.collected = true;
      if (find.clue) {
        if (find.day2Official) {
          gameState.questState.brokenGlassCollected++;
          addItem(find.item);
          addClue(find.clue.title, find.clue.description, find.clue.points, find.clue.number);
          const reveal = find.kind === 'glass'
            ? "A shard from the truck's headlight. This marks the exact spot where it happened."
            : find.kind === 'tracks'
              ? 'These deep tire tracks show which way the truck headed.'
              : "It's Mom's shawl. Your parents were here. Grief rises as you hold it.";
          if (gameState.questState.brokenGlassCollected >= 3) {
            gameState.questState.day2Complete = true;
            showDialogue(`${reveal} I found all three road clues. I should return home and sleep.`);
          } else {
            showDialogue(reveal);
          }
          renderHud();
        } else {
          addClue(find.clue.title, find.clue.description, find.clue.points, find.clue.number);
          showDialogue(`You record “${find.clue.title}” in the clue journal.`);
        }
        return;
      }
      if (find.kind === 'berries') {
        gameState.food = Math.min(100, gameState.food + 10);
        addItem(find.item);
        showDialogue('You find a handful of wild berries. (+10 Food)');
      } else {
        addItem(find.item);
        showDialogue('A familiar zumbayllu lies beside the road. You pick it up.');
      }
      renderHud();
      return;
    }
    return;
  }
  if (gameState.currentMap === 'village' && gameState.day === 3 && gameState.timeOfDay === 'day') {
    const dayFlower = day3Flowers.find(item => !item.collected && distanceTo(item.x, item.y) < 44);
    if (dayFlower) {
      dayFlower.collected = true;
      gameState.questState.day3Flowers++;
      gameState.sanity = Math.min(100, gameState.sanity + 8);
      addItem('Yellow Flower', 'sfx_flower_pickup');
      renderHud();
      showDialogue(`The yellow petals steady your breathing. (+8 Sanity, ${gameState.questState.day3Flowers}/5)`);
      return;
    }
  }
  if (gameState.currentMap === 'village' && curfewState.active && distanceTo(269, 192) < 58) {
    showDialogue('The house is burning. Keep running to the neighbor’s door.');
    return;
  }
  if (distanceTo(269, 192) < 58) { enterMap('house'); return; }
  const neighbor = neighbors.find(person => distanceTo(person.x, person.y) < 56);
  if (neighbor) {
    const talked = gameState.questState.neighborsTalked.includes(neighbor.id);
    if (talked) {
      showDialogue(`${neighbor.name} gives a quiet nod. “I wish I knew more.”`);
    } else {
      gameState.questState.neighborsTalked.push(neighbor.id);
      gameState.food = Math.min(100, gameState.food + 10);
      if (gameState.questState.neighborsTalked.length === neighbors.length) gameState.questState.day1Complete = true;
      renderHud();
      showDialogue(`${neighbor.firstLine} She hands you some warm potatoes. (+10 Food)`);
    }
    return;
  }
  if (distanceTo(neighborKid.x, neighborKid.y) < 56) {
    if (!gameState.questState.befriendedKid) {
      gameState.questState.befriendedKid = true;
      gameState.sanity = Math.min(100, gameState.sanity + 10);
      renderHud();
      showDialogue('The kid shows you how to spin the zumbayllu. For a little while, the two of you laugh together. (+10 Sanity)');
    } else showDialogue('The zumbayllu wobbles across the dirt. Your new friend grins.');
    return;
  }
  const flower = flowers.find(f => !f.collected && distanceTo(f.x, f.y) < 42);
  if (flower) {
    flower.collected = true; gameState.flowersCollected++;
    addItem('Yellow Flower', 'sfx_flower_pickup'); gameState.sanity = Math.min(100, gameState.sanity + 5); renderHud();
    if (gameState.flowersCollected === 4) {
      burnedKey.x = Math.max(village.bounds.x + 24, Math.min(village.bounds.x + village.bounds.width - 24, player.x + 26));
      burnedKey.y = Math.max(village.bounds.y + 24, Math.min(village.bounds.y + village.bounds.height - 24, player.y + 4));
      gameState.keySpawned = true;
      showDialogue('Something metallic glints in the dirt nearby.');
    } else showDialogue('A small yellow flower. You tuck it away carefully.');
    return;
  }
  if (gameState.keySpawned && !burnedKey.collected && distanceTo(burnedKey.x, burnedKey.y) < 46) {
    burnedKey.collected = true; gameState.keyCollected = true; addItem('Burned Key'); addClue('Burned Key', 'A blackened key found in the village dirt.');
    showDialogue('The blackened key is warm from the sun. You put it in your pocket.');
  }
}

function renderHud() {
  document.querySelector('#day-value').textContent = gameState.day;
  document.querySelector('#location-value').textContent = maps[gameState.currentMap].location;
  document.querySelector('#sanity-value').textContent = `${gameState.sanity}%`;
  document.querySelector('#food-value').textContent = `${gameState.food}%`;
  document.querySelector('#health-value').textContent = `${Math.ceil(gameState.health)}%`;
  document.querySelector('#sanity-meter').style.width = `${gameState.sanity}%`;
  document.querySelector('#food-meter').style.width = `${gameState.food}%`;
  document.querySelector('#health-meter').style.width = `${gameState.health}%`;
  document.querySelector('#quest-day-label').textContent = `DAY ${gameState.day}`;
  let objective;
  if (gameState.day === 1) {
    objective = gameState.questState.neighborsTalked.length === neighbors.length
      ? 'Task: Return home and go to sleep'
      : `Task: Ask the neighbors about your parents (${gameState.questState.neighborsTalked.length}/3)`;
  } else if (gameState.day === 2) {
    if (!gameState.questState.witnessTalked) objective = 'Day 2: Talk to the witness outside your house.';
    else if (gameState.questState.brokenGlassCollected < 3) objective = `Day 2: Search the Village Outskirts for clues (${gameState.questState.brokenGlassCollected}/3 road clues found).`;
    else objective = 'Day 2: Return home and go to sleep.';
  } else if (gameState.day === 3) {
    objective = gameState.timeOfDay === 'day'
      ? 'Day 3: (Optional) Collect yellow flowers to build sanity, then return home to sleep.'
      : 'Day 3: Run to your neighbor’s house.';
  } else if (gameState.day === 4) {
    objective = gameState.currentMap === 'bus'
      ? 'Day 4: Escape Sendero through the rear window.'
      : 'Day 4: Board the bus to Marcapomacocha.';
  } else if (gameState.day === 5) {
    if (!gameState.questState.day5FavorStarted) objective = 'Day 5: Talk to the neighbor in Marcapomacocha.';
    else if (!gameState.questState.day5FavorComplete) objective = `Day 5: Carry sacks to the neighbor’s doorway (${gameState.questState.day5SacksCarried}/3).`;
    else if (!gameState.questState.day5Cooked) objective = 'Day 5: Use the neighbor’s kitchen to prepare a meal.';
    else objective = 'Day 5: Rest indoors or explore Marcapomacocha at night.';
  } else if (gameState.day === 6) {
    if (gameState.questState.day6ActiveEmployer) {
      const p = pasture.pen;
      const inPen = herdAnimals.filter(a => a.x > p.x + 17 && a.x < p.x + p.w - 17 && a.y > p.y + 17 && a.y < p.y + p.h - 17).length;
      objective = `Day 6: Guide the animals into the corral (${inPen}/3; ${gameState.questState.day6JobsCompleted.length}/3 locals helped).`;
    }
    else if (gameState.questState.day6JobsCompleted.length < employers.length) objective = `Day 6: Help three locals herd their animals (${gameState.questState.day6JobsCompleted.length}/3).`;
    else objective = 'Day 6: Return to the guest bed to reflect on the day.';
  } else if (gameState.day === 7) objective = 'Day 7: Say goodbye to your neighbor and head to the road.';
  else if (gameState.day === 8) objective = gameState.day8BackpackSorted ? 'Day 8: Remember the journey.' : 'Day 8: Unpack and organize your backpack.';
  else objective = `Day ${gameState.day}: The next part of the journey lies ahead.`;
  document.querySelector('#objective-value').textContent = objective;
  document.querySelector('#money-hud').hidden = gameState.day < 5;
  document.querySelector('#money-value').textContent = `Money: S/ ${gameState.money}`;
  document.querySelector('#inventory-count').textContent = gameState.inventory.length;
  document.querySelector('#clue-count').textContent = gameState.clues.length;
  document.querySelector('#inventory-empty').hidden = gameState.inventory.length > 0;
  const list = document.querySelector('#inventory-list'); list.replaceChildren();
  gameState.inventory.forEach(item => { const li = document.createElement('li'); li.textContent = item; list.append(li); });
  document.querySelector('#journal-empty').hidden = gameState.clues.length > 0;
  const clueList = document.querySelector('#clue-list'); clueList.replaceChildren();
  gameState.clues.forEach(clue => {
    const entry = typeof clue === 'string' ? { title: clue, description: '', points: 0, number: null } : clue;
    const li = document.createElement('li'); li.className = 'journal-entry';
    if (entry.number) {
      const meta = document.createElement('small');
      const pointLabel = `${entry.points} ${entry.points === 1 ? 'pt' : 'pts'}`;
      meta.textContent = `CLUE #${entry.number} · ${pointLabel}`;
      const title = document.createElement('strong'); title.textContent = entry.title;
      const description = document.createElement('p'); description.textContent = entry.description;
      li.append(meta, title, description);
    } else {
      const title = document.createElement('strong'); title.textContent = entry.title;
      li.append(title);
      if (entry.description && entry.description !== entry.title) {
        const description = document.createElement('p'); description.textContent = entry.description; li.append(description);
      }
    }
    clueList.append(li);
  });
}

function setInventoryView(view) {
  const journalOpen = view === 'journal';
  document.querySelector('#inventory-view').hidden = journalOpen;
  document.querySelector('#journal-view').hidden = !journalOpen;
  document.querySelector('#inventory-tab').classList.toggle('active', !journalOpen);
  document.querySelector('#journal-tab').classList.toggle('active', journalOpen);
  document.querySelector('#inventory-tab').setAttribute('aria-selected', String(!journalOpen));
  document.querySelector('#journal-tab').setAttribute('aria-selected', String(journalOpen));
}

function setInventoryOpen(open) {
  inventoryPanel.hidden = !open;
  inventoryButton.setAttribute('aria-expanded', String(open));
  if (open) { keysDown.clear(); closeDialogue(); }
}
inventoryButton.addEventListener('click', () => setInventoryOpen(inventoryPanel.hidden));
document.querySelector('#inventory-close').addEventListener('click', () => { AudioManager.playSfx('ui_cancel', { volume: 0.4 }); setInventoryOpen(false); });
AudioManager.initDebugPanel(audioDebugPanel);
document.querySelector('#inventory-tab').addEventListener('click', () => { AudioManager.playSfx('ui_menu_move', { volume: 0.35 }); setInventoryView('items'); });
document.querySelector('#journal-tab').addEventListener('click', () => { AudioManager.playSfx('ui_menu_move', { volume: 0.35 }); setInventoryView('journal'); });
dialogueAction.addEventListener('click', advanceDialogue);
document.querySelector('#continue-day-button').addEventListener('click', finishNightTransition);
document.querySelector('#start-game').addEventListener('click', beginOpeningCutscene);
document.querySelector('#continue-saved-game').addEventListener('click', () => {
  AudioManager.unlock();
  restoreDailySave();
});
document.querySelector('#day5-explore').addEventListener('click', exploreDay5AtNight);
document.querySelector('#day5-sleep').addEventListener('click', sleepIntoDay6);
document.querySelector('#day3-sleep-now').addEventListener('click', chooseDay3SleepNow);
document.querySelector('#day3-keep-exploring').addEventListener('click', chooseDay3KeepExploring);
document.querySelector('#share-traveler-food').addEventListener('click', () => resolveTravelerChoice(true));
document.querySelector('#keep-traveler-food').addEventListener('click', () => resolveTravelerChoice(false));
rotateKeepsakeButton.addEventListener('click', rotateSelectedKeepsake);
resetBackpackButton.addEventListener('click', openBackpackPuzzle);
endingNextButton.addEventListener('click', advanceEnding);
document.querySelector('#play-again').addEventListener('click', playAgain);
cutsceneNext.addEventListener('click', advanceCutscene);
eventContinueButton.addEventListener('click', continueEventOverlay);
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button && button.id !== 'inventory-close') AudioManager.playSfx('ui_confirm', { volume: 0.28 });
});

window.addEventListener('keydown', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key)) event.preventDefault();
  if (event.key === 'F8') {
    event.preventDefault();
    audioDebugPanel.hidden = !audioDebugPanel.hidden;
    if (!audioDebugPanel.hidden) AudioManager.unlock();
    keysDown.clear();
    return;
  }
  if (introState.phase === 'title') return;
  if (introState.phase === 'cutscene') {
    if ((key === 'e' || event.code === 'Space') && !event.repeat) advanceCutscene();
    return;
  }
  if (introState.phase === 'fadeout') return;
  if (endingRuntime.phase === 'fadeout' || endingRuntime.phase === 'summary') return;
  if (endingRuntime.phase === 'slides') {
    if ((key === 'e' || event.code === 'Space') && !event.repeat) advanceEnding();
    return;
  }
  if (!backpackOverlay.hidden) {
    if (key === 'r' && !event.repeat) rotateSelectedKeepsake();
    return;
  }
  if (!trustChoiceOverlay.hidden) return;
  if (!travelerChoiceOverlay.hidden) return;
  if (cookingRuntime.active) {
    if (event.code === 'Space' && !event.repeat) registerCookingTiming();
    return;
  }
  if (!day5Choice.hidden) return;
  if (!eventOverlay.hidden) {
    if (event.key === 'Enter' || event.code === 'Space') continueEventOverlay();
    return;
  }
  if (!nightTransition.hidden) {
    if (event.key === 'Enter' || event.code === 'Space') finishNightTransition();
    return;
  }
  if (!day3SleepChoice.hidden) return;
  if (key === 'Escape') { AudioManager.playSfx('ui_cancel', { volume: 0.4 }); closeDialogue(); setInventoryOpen(false); return; }
  if (!inventoryPanel.hidden) return;
  if ((key === 'e' || event.code === 'Space') && !event.repeat) { if (dialogue.hidden) interact(); else advanceDialogue(); return; }
  keysDown.add(key);
});
window.addEventListener('keyup', event => { keysDown.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key); });
window.addEventListener('blur', () => keysDown.clear());

/* --------------------------------------------------------------------------
   Main loop
   -------------------------------------------------------------------------- */
let lastFrame = 0;
function frame(timestamp) {
  const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
  lastFrame = timestamp;
  if (introState.phase === 'fadeout') {
    introState.fade = Math.min(1, introState.fade + dt / 0.85);
    if (introState.fade >= 1) introState.phase = 'reveal';
  } else if (introState.phase === 'reveal') {
    introState.fade = Math.max(0, introState.fade - dt / 0.7);
    if (introState.fade <= 0) finishOpeningCutscene();
  }
  updateEnding(dt);
  updateCurfew(dt);
  updatePlayer(dt);
  updateHerding(dt);
  updateBusEscape(dt);
  updateCooking(dt);
  updateSurvival(dt);
  AudioManager.syncScene(gameState.currentMap, gameState.day, gameState.timeOfDay, gameState.sanity, curfewState.active, gameState.endingRoute);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (introState.phase === 'cutscene' || introState.phase === 'fadeout') drawOpeningCutscene();
  else if (endingRuntime.phase === 'slides' || endingRuntime.phase === 'summary') drawEndingVignette();
  else {
    maps[gameState.currentMap].draw(); drawHallucinations(); drawPlayer();
    if (endingRuntime.phase === 'fadeout') {
      ctx.fillStyle = `rgba(0,0,0,${endingRuntime.fade})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (curfewState.active && gameState.currentMap === 'village') drawCurfewOverlay();
    if (introState.phase === 'reveal') {
      ctx.fillStyle = `rgba(0,0,0,${introState.fade})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(frame);
}
refreshContinueButton();
renderHud();
requestAnimationFrame(frame);
