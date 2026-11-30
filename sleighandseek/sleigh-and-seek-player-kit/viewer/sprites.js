"use strict";
// Pixel-art sprites in the style of base_design.jpeg: one character per pixel, "." = transparent.
// Drawn once to PNG data URLs at 8x so the browser scales them down smoothly; 1 pixel = 1 board unit.
const PAL = {
  k: "#241009",                                  // outline
  r: "#c52721", R: "#872c1d",                    // red, shade
  g: "#3f8a3a", G: "#2f5a2a",                    // elf green, shade
  h: "#8a4a2a", H: "#5a2e1a",                    // hair, shade
  s: "#f2c6a6", S: "#d9906e", p: "#e8897a",      // skin, shade, cheek
  w: "#f4ead8", m: "#6b1a14",                    // white, mouth
  o: "#c5561b", O: "#923c0d", t: "#d9a066",      // goblin hat, shade, patch
  n: "#719a37", N: "#447a39",                    // goblin skin, shade
  y: "#f5c518", Y: "#c48a10",                    // yellow / gold, shade
  b: "#3f6fb0", B: "#284a7c", P: "#5a3827",      // kid sweater, shade, trousers
};
const SPRITE_ART = {
  elf: [
    ".........kkkkk..........",
    ".......kkrrrrrkk........",
    "......kgggggggggk.......",
    ".....kRrrrrrrrrrrk......",
    "..kkkggggggggggggGk.....",
    ".krrRrrrrrrrrrrrrrrk....",
    "kgggk.kggggggggggggGk...",
    "kRrk..kRrrrrrrrrrrrrk...",
    "kk.kggggggggggggggggk...",
    "...kGhGhGhGhGhGhGhGhk...",
    "...khHhhsssssssshhHhk...",
    "kk.khhhsssssssssshhhk.kk",
    "kSsshHhsskwsskwsshHhssSk",
    ".ksshhHsskksskksshHhssk.",
    "..kkhHhpsssssssspHhhkk..",
    "...khhHsskmmmmksshHhk...",
    "...kHhhssskkkksssHhhk...",
    "..khhhhksssssssskhhhhk..",
    "..khHhhhkkkkkkkkhhhHhk..",
    "..khHhkhk......khkhHhk..",
    "...kkk.k........k.kkk...",
  ],
  goblin: [
    "..........kkkkk.........",
    "........kkoooookk.......",
    ".......koottoooook......",
    "......kootttoooooOk.....",
    ".....kOooooooooooookkk..",
    "....koooooooooottooOook.",
    "...kOoooooooooottk.koook",
    "...kooooooooooooOk..koOk",
    "...kooooooooooooooook.kk",
    "...kOOOOOOOOOOOOOOOOk...",
    "...knnnnnnnnnnnnnnnnk...",
    "kk.knnkkkknnnnkkkknnk.kk",
    "knnnnkyyyyknnkyyyyknnnnk",
    ".kNnnkkkyyknnkkkyyknnNk.",
    "..kknkkkyyknnkkkyyknkk..",
    "...knkyyyyknnkyyyyknk...",
    "...kNnkkkknnnnkkkknNk...",
    "...kNnnnnnnNNnnnnnnNk...",
    "...kNknnnnnnnnnnnnkNk...",
    "...kNnkkkkkkkkkkkknNk...",
    "....kNnkwmmmmmmwknNk....",
    ".....kNnkkkkkkkknNk.....",
    "......kkNNnnnnNNkk......",
    "........kkkkkkkk........",
  ],
  kid: [
    "...kkkkkk...",
    "..khhhhhhk..",
    ".khhhHhhhhk.",
    ".khhhhhhhhk.",
    ".khsssssshk.",
    ".khsksskshk.",
    ".khpssssphk.",
    "..kssmmssk..",
    "...kkkkkk...",
    "..kbbbbbbk..",
    ".kbbbbbbbbk.",
    "kbkbbyybbkbk",
    "kskbbbbbbksk",
    ".kkBBBBBBkk.",
    "..kPPkkPPk..",
    "..kPPkkPPk..",
    ".kkkk..kkkk.",
  ],
  gift: [
    "..kk....kk..",
    ".kyyk..kyyk.",
    ".kyYykkyYyk.",
    "..kkkyykkk..",
    "kkkkkyykkkkk",
    "krrrryyrrrRk",
    "kRRRRyyRRRRk",
    ".krrryyrrrk.",
    ".krrryyrrRk.",
    ".krrryyrrRk.",
    ".kRRRyyRRRk.",
    ".kkkkkkkkkk.",
  ],
  broken: [
    ".kkk........",
    "krrRkk......",
    "kRrrrRk.....",
    ".kkkyRRk.k..",
    ".....kk.kyk.",
    ".k...k...k..",
    ".kRk.kRk.kRk",
    ".krrkrrrkrRk",
    ".krrryrkrrRk",
    ".kRrryrrkrRk",
    ".kRRRyRkRRRk",
    ".kkkkkkkkkkk",
  ],
};
const SPRITES = Object.fromEntries(Object.entries(SPRITE_ART).map(([name, rows]) => {
  const S = 8, c = document.createElement("canvas"), ctx = c.getContext("2d");
  c.width = rows[0].length * S; c.height = rows.length * S;
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== ".") { ctx.fillStyle = PAL[ch]; ctx.fillRect(x * S, y * S, S, S); }
  }));
  return [name, { url: c.toDataURL(), w: rows[0].length, h: rows.length }];
}));
