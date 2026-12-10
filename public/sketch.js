// ===============================================================
// PATCHWORK 9 / COLLAGE
//
// Three cut-outs (a mountain, a valley, some trees) are pasted on a
// white page, several times each, the way you would with scissors,
// paper and glue. Where two pieces overlap, they MULTIPLY: you see
// both at once, darker, like two slides held up to the light.
//
// The pieces are physical (matter.js): they push each other instead of
// piling up. A shared traffic light (1, 2, 3, soleil) says when you may play.
//
// One more piece is different: the cat. There is only one, and it is
// pasted solid on top, like the last thing you glue down.
//
// The whole sketch is: load the PNGs, deal 9 pieces + the cat, draw them.
// ===============================================================


// ---------------------------------------------------------------
// 1. SETTINGS (change these numbers to change the collage)
// ---------------------------------------------------------------

// The cut-outs. To use other PNGs, put them in the cutouts folder
// and write their names here.
// (The list itself is under URBAN below: the page starts full of urban pieces.)

// The one-of-a-kind pieces: a second class of item. Each appears
// exactly ONCE, and is pasted solid on top instead of multiplied.
// WHY a separate list: the landscapes are the "paper" of the collage,
// repeated and melting into each other. The cat is the subject. If it
// were multiplied it would sink into the dark trees and disappear,
// and three cats would make it a pattern, not a character.
// Empty for now: the starting page is only urban. The cat is in the gallery.
const ONE_OFFS = [];

// How wide a one-of-a-kind piece is, as a share of the page width.
const ONE_OFF_SIZE = 0.09;

// How wide each copy is, as a share of the page width.
// Three sizes = three copies of each PNG, so 3 x 3 = 9 pieces.
// WHY different sizes: in a collage, pieces of the same size all
// shout equally loud. Big, medium and small give the eye an order
// to read them in. Add a number to this list to get more copies.
// WHY not bigger: multiply darkens every overlap. Pieces as wide as
// the page all pile up in the middle and it turns to black mud.
const SIZES = [0.28, 0.2, 0.14];

// How far a piece may be turned, in degrees, either way.
// WHY so little: a piece glued by hand is never perfectly straight,
// but a mountain turned 90 degrees stops being a mountain.
const TILT = 8;

// The faintest a piece may be (1 = solid, 0 = invisible).
// WHY: lighter pieces look like thin tracing paper, darker ones
// like thick paper. Mixed together they give depth.
const FAINTEST = 0.5;

// How big the page is, in windows (3 = 3 windows across and 3 down).
const PAGE = 3;


// The urban pieces: signs, cones, cables... Every other PNG is bio
// (nature). To move a PNG to the urban side, add its file name here.
const URBAN = ['Attendez.png', 'Cable.png', 'Cone.png', 'Feu.rouge.png', 'Go.png',
               'IMG_3523.png', 'Panneau.png', 'Panneau2.png', 'Passage.png',
               'Plafond.png', 'Rond.png', 'Rouge.png', 'Routier.png'];

// How many urban pieces may be on the page at once, for everyone together.
// WHY a limit: signs are how people talk to each other here, but every
// sign makes the world less green. Few signs, chosen well.
const MAX_URBAN = 5;

// The page starts FULL of urban pieces: every urban PNG, once per size.
// Everyone together clears them into the bin to make room for nature.
const FILES = URBAN.map(f => 'cutouts/' + f);


// ---------------------------------------------------------------
// 2. THE THINGS WE REMEMBER
// ---------------------------------------------------------------
let cutouts = [];   // the 3 loaded landscape PNGs
let oneOffs = [];   // the loaded one-of-a-kind PNGs (the cat)
let pieces = [];    // every piece on the page: which PNG, where, how big, how tilted, how faint
let held = null;    // the piece the mouse is carrying right now (null = none)

// ---------------------------------------------------------------
// 3. LOADING AND STARTING
// ---------------------------------------------------------------

// p5 runs preload first and waits until every picture has arrived,
// so we never try to draw a picture that is still loading.
function preload() {
  cutouts = FILES.map(file => loadImage(file));
  cutouts.forEach((img, i) => img.fileName = URBAN[i]);   // so isUrban() knows them
  oneOffs = ONE_OFFS.map(file => loadImage(file));
}

function setup() {
  createCanvas(windowWidth * PAGE, windowHeight * PAGE);

  // Place pictures by their middle, not their top-left corner.
  // WHY: a piece then turns around its own centre, like paper under a finger.
  imageMode(CENTER);

  // Angles in degrees (8) instead of radians (0.14): easier to read.
  angleMode(DEGREES);

  // p5 runs draw() 60 times a second: the physics needs every tick.
  // draw() only repaints the page when something moved (see "dirty").

  deal();
  connect();
  buildGallery();
  window.scrollTo((width - windowWidth) / 2, (height - windowHeight) / 2);
}


// ---------------------------------------------------------------
// 4. DEALING THE PIECES (the "cut and paste")
// ---------------------------------------------------------------

// Makes a fresh collage. Positions and sizes are saved as shares of
// the page (0 to 1), not pixels.
// WHY: if the window changes size, the collage still fits, with no extra code.
function deal() {
  pieces = [];

  // Every urban PNG gets one copy of each size.
  for (const img of cutouts) addRepeated(img);

  // The urban pieces are solid: no see-through, no multiply.
  // WHY: the city is opaque. It hides the ground until someone clears it.
  for (const p of pieces) { p.alpha = 1; p.solo = true; }

  packCity();

  // The one-of-a-kind pieces go in after, one copy each.
  for (const img of oneOffs) addOneOff(img);

  pieces.forEach((p, i) => p.id = i);

  // Let the physics push the overlapping pieces apart before anyone sees them.
  // WHY here: the page is sent to everyone already settled, so all browsers agree.
  resetWorld();
  settle(300);
  for (const p of pieces) { p.startX = p.x; p.startY = p.y; }
  dirty = true;
}

// Lays the pieces out like a city block grown from the middle of the page:
// each new piece is set right next to one already placed, so some just
// touch and some overlap a little, but none is buried under another.
// We use each piece's rectangle (in shares of the page) to measure.
function packCity() {
  const boxOf = p => {
    const w = p.size / PAGE;                                   // share of page width
    const h = p.size * windowWidth * p.img.height / p.img.width / height;
    return { w, h };
  };
  // Overlap of two pieces, as a share of the smaller one.
  const overlap = (a, b) => {
    const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
    const oy = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
    if (ox <= 0 || oy <= 0) return 0;
    return ox * oy / Math.min(a.w * a.h, b.w * b.h);
  };

  // Big pieces first: they make the frame, the small ones fill in around them.
  const order = shuffle(pieces.slice()).sort((a, b) => b.size - a.size);
  const placed = [];

  for (const p of order) {
    Object.assign(p, boxOf(p));
    if (!placed.length) { p.x = 0.5; p.y = 0.5; placed.push(p); continue; }

    let best = null;
    for (let tries = 0; tries < 300 && !best; tries++) {
      const q = random(placed);                    // lean against this piece
      const side = floor(random(4));               // 0 right, 1 left, 2 below, 3 above
      const squeeze = random(-0.02, 0.15);         // < 0: a tiny gap, > 0: a small overlap
      let x = q.x, y = q.y;
      if (side < 2) {
        x += (side === 0 ? 1 : -1) * (q.w + p.w) / 2 * (1 - squeeze);
        y += random(-0.5, 0.5) * q.h;
      } else {
        y += (side === 2 ? 1 : -1) * (q.h + p.h) / 2 * (1 - squeeze);
        x += random(-0.5, 0.5) * q.w;
      }
      const c = { x, y, w: p.w, h: p.h };
      const inside = x - p.w / 2 > 0.01 && x + p.w / 2 < 0.99 &&
                     y - p.h / 2 > 0.01 && y + p.h / 2 < 0.99;
      if (inside && placed.every(r => overlap(c, r) < 0.15)) best = c;
    }
    // No good spot found (very rare): drop it anywhere on the page.
    p.x = best ? best.x : random(0.1, 0.9);
    p.y = best ? best.y : random(0.1, 0.9);
    placed.push(p);
  }
  for (const p of pieces) { delete p.w; delete p.h; }
}

// Pastes one PNG as repeated, multiplied pieces: one copy per size.
// WHY its own function: deal() uses it for the landscapes, and the
// "add PNG" button uses it for yours. One recipe, used twice.
function addRepeated(img) {
  for (const size of SIZES) {
    // unshift = put at the START of the list (push would put it at the end).
    // WHY: pieces are drawn in list order, so the start is the bottom of
    // the pile. That keeps every new landscape UNDER the cat. For the
    // multiplied pieces the order changes nothing, so this costs nothing.
    pieces.unshift({
      img: img,
      x: random(0.15, 0.85),        // spread over the page, but not hanging off the edge
      y: random(0.15, 0.85),
      size: size,
      angle: random(-TILT, TILT),
      alpha: random(FAINTEST, 1),
    });
  }
}

// Pastes one PNG once, solid, on top.
// push = put at the END of the list, so it is drawn last, on top of
// the pile, like the final thing you glue down.
// "solo: true" is the label that tells draw() not to multiply it.
function addOneOff(img) {
  pieces.push({
    img: img,
    x: random(0.15, 0.85),
    y: random(0.15, 0.85),
    size: ONE_OFF_SIZE,
    angle: random(-TILT, TILT),
    alpha: 1,                       // always solid
    solo: true,
  });
}


// ---------------------------------------------------------------
// 4b. ADDING YOUR OWN PNGs (the two buttons in the corner)
// ---------------------------------------------------------------

// Called by the buttons in index.html. "files" are the PNGs you picked,
// "list" is cutouts or oneOffs, "add" is addRepeated or addOneOff.
// WHY the list too: deal() (Space) rebuilds the page from those two
// lists. Putting your PNG in the list means it survives a new collage.
function addPngs(files, list, add) {
  for (const file of files) {
    // The browser gives the picked file a temporary web address, so
    // p5 can load it exactly like a file from the cutouts folder.
    // The PNG never leaves your computer.
    loadImage(URL.createObjectURL(file), img => {
      img.fileName = file.name;   // so isUrban() can tell what it is
      list.push(img);
      add(img);      // paste it on the current page, without reshuffling the rest
      dirty = true;
    });
  }
}


// ---------------------------------------------------------------
// 4c. THE GALLERY (every PNG in the cutouts folder)
// ---------------------------------------------------------------

// How wide a gallery piece is when pasted, as a share of the page width.
const GALLERY_SIZE = 0.25;

// Pictures already loaded, by file name, so each PNG is loaded only once
// even if you paste it ten times.
const galleryImgs = {};

function galleryImg(src, whenLoaded) {
  if (!galleryImgs[src]) {
    galleryImgs[src] = loadImage(src, img => {
      dirty = true;
      (img.waiting || []).forEach(f => f());   // pastes that were waiting for this picture
      img.waiting = null;
    });
    galleryImgs[src].waiting = [];
  }
  const img = galleryImgs[src];
  if (whenLoaded) img.waiting ? img.waiting.push(whenLoaded) : whenLoaded();
  return img;
}

// Is this piece urban? We look at its file name.
function fileOf(src) { return decodeURIComponent(src.split('/').pop()); }
function isUrban(p) {
  const name = p.src ? fileOf(p.src) : p.img.fileName;
  return URBAN.includes(name);
}

// The bar at the top: how much of the page is urban (orange, left)
// and how much is bio (green, right). Each piece counts for its area
// on the page, so a big sign weighs more than a small one.
function updateBar() {
  let urban = 0, bio = 0, signs = 0;
  for (const p of pieces) {
    const ratio = p.img.width ? p.img.height / p.img.width : 1;   // picture may still be loading
    const area = p.size * p.size * ratio;
    if (isUrban(p)) { urban += area; signs++; } else bio += area;
  }
  const u = urban + bio ? Math.round(100 * urban / (urban + bio)) : 0;
  document.getElementById('urbanPart').style.width = u + '%';
  document.getElementById('urbanPct').textContent = 'urban ' + u + '%';
  document.getElementById('bioPct').textContent = 'bio ' + (100 - u) + '%';
  document.getElementById('signsLeft').textContent =
    'signs left: ' + Math.max(0, MAX_URBAN - signs) + ' / ' + MAX_URBAN;
  return signs;
}

// No more signs allowed: the counter blinks instead of pasting.
function refuseSign() {
  const el = document.getElementById('signsLeft');
  el.classList.remove('refused');
  void el.offsetWidth;            // restart the blink animation
  el.classList.add('refused');
}



// ---------------------------------------------------------------
// 4c-bis. THE SHAPE OF A PICTURE
// ---------------------------------------------------------------

// A tiny 48 x 48 map of where a picture is solid (true) or see-through.
// WHY so small: the PNGs are huge; 48 x 48 is enough to know if two
// shapes touch, and it is made only once per picture.
const MASK = 48;
function maskOf(img) {
  if (!img.width) return null;              // still loading: we cannot tell yet
  if (img.solidMap) return img.solidMap;
  const c = document.createElement('canvas');
  c.width = c.height = MASK;
  const ctx = c.getContext('2d');
  ctx.drawImage(img.canvas, 0, 0, MASK, MASK);
  const a = ctx.getImageData(0, 0, MASK, MASK).data;
  img.solidMap = [];
  for (let i = 0; i < MASK * MASK; i++) img.solidMap.push(a[i * 4 + 3] > 40);
  return img.solidMap;
}

// Ask the server which PNGs are in the folder and show one thumbnail each.
// loading="lazy": some PNGs are 15 MB, so only the ones you scroll to are fetched.
function buildGallery() {
  const grid = document.querySelector('#gallery .grid');
  fetch('/api/cutouts').then(r => r.json()).then(files => {
    for (const file of files) {
      const src = 'cutouts/' + encodeURIComponent(file);
      const thumb = document.createElement('img');
      thumb.src = src;
      thumb.title = file;
      thumb.loading = 'lazy';
      if (URBAN.includes(file)) thumb.classList.add('urban');      // orange frame in the gallery
      thumb.draggable = true;
      thumb.onclick = () => pasteFromGallery(src, 0.5, 0.5);         // click: paste in the middle
      thumb.ondragstart = e => e.dataTransfer.setData('text/plain', src);
      grid.appendChild(thumb);
    }
  });

  // Dropping a thumbnail on the page pastes it right where you let go.
  const cnv = document.querySelector('canvas');
  cnv.addEventListener('dragover', e => e.preventDefault());
  cnv.addEventListener('drop', e => {
    e.preventDefault();
    const src = e.dataTransfer.getData('text/plain');
    if (src.startsWith('cutouts/')) pasteFromGallery(src, e.offsetX / width, e.offsetY / height);
  });
}

// Paste one gallery PNG at (x, y), shares of the page. Then it is a piece
// like any other: drag it around, or drop it in the bin.
// WHY "src" is kept on the piece: other people's browsers need the file
// name to load the same picture when the piece is shared with them.
function pasteFromGallery(src, x, y) {
  // 1, 2, 3, soleil: nothing new while the light is red.
  if (light === 'red') return notice('Red light: wait for green to add a piece.');
  // An urban piece only fits if the page has not used all its signs.
  if (URBAN.includes(fileOf(src)) && updateBar() >= MAX_URBAN) return refuseSign();
  galleryImg(src, () => pasteLoaded(src, x, y));
}

function pasteLoaded(src, x, y) {
  const multiply = document.getElementById('galleryMultiply').checked;
  const p = {
    id: 'g' + Date.now() + Math.floor(Math.random() * 1e6),   // unique across everyone's browsers
    src: src,
    img: galleryImg(src),
    x: x,
    y: y,
    size: GALLERY_SIZE,
    angle: random(-TILT, TILT),
    alpha: 1,
    solo: !multiply,
  };
  // No more "clear the spot first": the new piece lands, and the physics
  // pushes whatever was there out of the way (see 4e).
  if (p.solo) pieces.push(p); else pieces.unshift(p);
  socket.emit('add', pieceData(p));
  pushUntil = Date.now() + PUSH_TIME;   // tell the others where the pushed pieces end up
  dirty = true;
}

// The part of a piece that can travel to other browsers (not the picture itself).
function pieceData(p) {
  return { id: p.id, src: p.src, x: p.x, y: p.y, size: p.size,
           angle: p.angle, alpha: p.alpha, solo: p.solo };
}

// Rebuild a gallery piece that someone else pasted.
function pieceFromData(d) {
  return Object.assign({ img: galleryImg(d.src) }, d);
}

// A short message in the middle of the window, that fades away.
function notice(text) {
  const el = document.getElementById('notice');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;            // restart the fade
  el.classList.add('show');
}


// ---------------------------------------------------------------
// 4d. THE TRAFFIC LIGHT (1, 2, 3, soleil)
// The server runs one light for everyone: green for 20 s, red for 10 s.
//   - Green: move, add, bin. The last 3 seconds blink orange.
//   - Red: freeze. Nothing can be added or grabbed. If you were still
//     holding a piece when it turned red and you move it, you are
//     caught: the piece goes back to where it was when the light went green.
// WHY: a time limit turns "arranging" into a little game. You have to
// plan your move, and race the light with the others.
// ---------------------------------------------------------------
let light = 'green';     // 'green' or 'red'
let lightEnds = 0;       // when the light changes, in this computer's clock

// How far (pixels) you may wobble while holding a piece on red.
const FREEZE_TOLERANCE = 8;

function setLight(phase, ms) {
  // A new round: every piece's position now is its "start line".
  if (phase === 'green') for (const p of pieces) { p.startX = p.x; p.startY = p.y; }
  // Turning red while you hold a piece: remember where your hand is.
  if (phase === 'red' && held) held.frozenAt = { x: mouseX, y: mouseY };
  if (phase === 'red' && light !== 'red') beep([196], 0.4, 'triangle', 0.08);
  light = phase;
  lightEnds = Date.now() + ms;
  showLight();
}

function showLight() {
  const left = Math.max(0, Math.ceil((lightEnds - Date.now()) / 1000));
  const soon = light === 'green' && left <= 3;
  const el = document.getElementById('light');
  el.className = soon ? 'orange' : light;
  document.getElementById('lightText').textContent =
    light === 'green' ? 'GO ' + left + 's' : '1, 2, 3, soleil! ' + left + 's';
  document.body.classList.toggle('red', light === 'red');
}
setInterval(showLight, 200);

// Caught moving on red: back to the start line.
function caught(p) {
  p.x = p.startX ?? p.x;
  p.y = p.startY ?? p.y;
  letGo(p);
  if (p.body) placeBody(p);
  socket.emit('move', { id: p.id, x: p.x, y: p.y });
  held = null;
  honk();
  notice('Caught moving on red! Back to the start.');
  dirty = true;
}


// ---------------------------------------------------------------
// 4e. PHYSICS (matter.js): PIECES PUSH, THEY DO NOT PILE UP
// Every piece is a body in a world without gravity, seen from above.
// Pieces cannot sit on top of each other: drag one into another and
// it pushes it away. Bio pieces are heavier than urban ones, so nature
// shoves the city aside, and the city barely moves nature.
// WHY: instead of forbidding ("clear this first"), the page resists.
// It is a constraint you can play with, not a wall.
// ---------------------------------------------------------------
const { Engine, Bodies, Body, Composite, Query } = Matter;
const engine = Engine.create();
engine.gravity.y = 0;        // seen from above: nothing falls

// How much heavier a bio piece is than an urban one.
const BIO_WEIGHT = 4;
// How fast a pushed piece slows down (0 = slides forever, 1 = stops at once).
const SLIDE = 0.15;
// How long after your push your browser keeps telling the others where pieces went (ms).
const PUSH_TIME = 1500;

let pushUntil = 0;   // until when MY browser is the one reporting positions
let dirty = true;    // something changed: draw the page again

// The solid part of a picture (its empty PNG corners cut off), as shares of it.
// WHY: the body should be as big as what you see, not as the whole PNG,
// or pieces would push each other before they visibly touch.
function solidBox(img) {
  if (img.solidBox) return img.solidBox;
  const m = maskOf(img);
  let u0 = MASK, u1 = -1, v0 = MASK, v1 = -1;
  for (let v = 0; v < MASK; v++) {
    for (let u = 0; u < MASK; u++) {
      if (!m[v * MASK + u]) continue;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u);
      v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
  }
  if (u1 < 0) return img.solidBox = { u0: 0, u1: 1, v0: 0, v1: 1 };
  return img.solidBox = { u0: u0 / MASK, u1: (u1 + 1) / MASK, v0: v0 / MASK, v1: (v1 + 1) / MASK };
}

// Give piece p a body. The body's centre is the centre of the solid part,
// which can be off the picture's centre: (p.ox, p.oy) is that gap, in pixels.
function makeBody(p) {
  const w = p.size * windowWidth, h = w * p.img.height / p.img.width;
  const b = solidBox(p.img);
  const lx = ((b.u0 + b.u1) / 2 - 0.5) * w;
  const ly = ((b.v0 + b.v1) / 2 - 0.5) * h;
  const a = p.angle * Math.PI / 180;
  p.ox = lx * Math.cos(a) - ly * Math.sin(a);
  p.oy = lx * Math.sin(a) + ly * Math.cos(a);
  p.body = Bodies.rectangle(p.x * width + p.ox, p.y * height + p.oy,
    Math.max(4, (b.u1 - b.u0) * w), Math.max(4, (b.v1 - b.v0) * h),
    { angle: a, frictionAir: SLIDE, friction: 0, restitution: 0,
      density: isUrban(p) ? 0.001 : 0.001 * BIO_WEIGHT });
  Body.setInertia(p.body, Infinity);   // pushed pieces slide, they never spin
  p.body.piece = p;
  Composite.add(engine.world, p.body);
}

// Empty the world and put the four walls of the page back.
// WHY walls: a pushed piece stops at the edge instead of leaving the page.
function resetWorld() {
  Composite.clear(engine.world, false);
  const T = 400;
  Composite.add(engine.world, [
    Bodies.rectangle(width / 2, -T / 2, width + 2 * T, T, { isStatic: true }),
    Bodies.rectangle(width / 2, height + T / 2, width + 2 * T, T, { isStatic: true }),
    Bodies.rectangle(-T / 2, height / 2, T, height + 2 * T, { isStatic: true }),
    Bodies.rectangle(width + T / 2, height / 2, T, height + 2 * T, { isStatic: true }),
  ]);
  for (const p of pieces) p.body = null;
}

// Every piece whose picture has arrived gets a body.
function addBodies() {
  for (const p of pieces) if (!p.body && p.img.width) makeBody(p);
}

// Move a body to where its piece says it is (someone else moved it).
function placeBody(p) {
  Body.setPosition(p.body, { x: p.x * width + p.ox, y: p.y * height + p.oy });
  Body.setVelocity(p.body, { x: 0, y: 0 });
}

function removePiece(p) {
  const i = pieces.indexOf(p);
  if (i >= 0) pieces.splice(i, 1);
  if (p.body) Composite.remove(engine.world, p.body);
}

// The held piece is "static" while you drag it: it pushes, it is never pushed.
function letGo(p) {
  if (p.body && p.body.isStatic) {
    Body.setStatic(p.body, false);
    Body.setInertia(p.body, Infinity);
    Body.setVelocity(p.body, { x: 0, y: 0 });
  }
}

// Let the pieces settle without drawing (used after dealing a new page).
function settle(steps) {
  addBodies();
  for (let i = 0; i < steps; i++) Engine.update(engine, 1000 / 60);
  readBodies();
}

// Copy the bodies' positions back into the pieces. Returns the pieces that moved.
function readBodies() {
  const moved = [];
  for (const p of pieces) {
    if (!p.body) continue;
    const x = (p.body.position.x - p.ox) / width;
    const y = (p.body.position.y - p.oy) / height;
    if (Math.abs(x - p.x) * width > 0.05 || Math.abs(y - p.y) * height > 0.05) {
      p.x = x; p.y = y; moved.push(p);
    }
  }
  return moved;
}

// One tick of the world, 60 times a second.
let lastVroom = 0;
function stepWorld() {
  addBodies();
  if (held && held.body && held.target) Body.setPosition(held.body, held.target);
  Engine.update(engine, 1000 / 60);
  const moved = readBodies();
  if (!moved.length) return;
  dirty = true;
  // Only the browser that pushed tells the others, so they do not argue.
  if (Date.now() < pushUntil) {
    socket.emit('moves', moved.map(p => ({ id: p.id, x: p.x, y: p.y })));
    // A piece of city shoved hard: the engine complains.
    const shoved = moved.some(p => p !== held && isUrban(p) && p.body.speed > 2);
    if (shoved && Date.now() - lastVroom > 700) { lastVroom = Date.now(); vroom(); }
  }
}


// ---------------------------------------------------------------
// 4f. SOUNDS (made by the browser, no files)
// A honk when you are caught, an engine when the city is pushed.
// ---------------------------------------------------------------
let audio = null;
function beep(freqs, dur, type, vol) {
  try { audio = audio || new AudioContext(); } catch (e) { return; }
  const t = audio.currentTime;
  for (const f of freqs) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  }
}
const honk = () => beep([370, 440], 0.35, 'square', 0.05);
function vroom() {
  try { audio = audio || new AudioContext(); } catch (e) { return; }
  const t = audio.currentTime;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(50, t);
  o.frequency.linearRampToValueAtTime(120, t + 0.35);   // the engine revs up...
  o.frequency.linearRampToValueAtTime(70, t + 0.6);     // ...and dies down
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + 0.6);
}


// ---------------------------------------------------------------
// 5. DRAWING
// ---------------------------------------------------------------
function draw() {
  stepWorld();
  // Nothing moved: keep the picture already on the canvas.
  // WHY: the PNGs are huge; drawing them 60 times a second for nothing is wasted work.
  if (!dirty) return;
  dirty = false;

  // Start from a clean white page. The page has to be painted the
  // normal way (BLEND), otherwise white would multiply with the old
  // drawing and nothing would be erased.
  blendMode(BLEND);
  background(255);

  // Multiplied pieces darken what is under them, like ink on ink.
  // A "solo" piece is pasted the normal way (BLEND) and covers what is under it.
  for (const p of pieces) {
    blendMode(p.solo ? BLEND : MULTIPLY);

    push();                           // remember the page as it is...
    translate(p.x * width, p.y * height);   // ...move to where the piece goes
    rotate(p.angle);                        // ...turn the page a little

    // How faint this piece is. We ask the canvas directly instead of
    // using p5's tint(), because tint() is slow with big photos.
    drawingContext.globalAlpha = p.alpha;

    const w = p.size * windowWidth;
    image(p.img, 0, 0, w, w * p.img.height / p.img.width);

    pop();                               // put the page back straight for the next piece
  }

  updateBar();   // every change to the page passes through here, so the bar is always right
}


// ---------------------------------------------------------------
// 6. MOVING PIECES BY HAND
// ---------------------------------------------------------------

// Pick up the piece under the mouse (or, if none, the one whose middle is closest).
function mousePressed(event) {
  if (event.target.tagName !== 'CANVAS' || !pieces.length) return;
  if (light === 'red') return notice('1, 2, 3, soleil! Freeze until the light is green.');

  const hit = Query.point(pieces.filter(p => p.body).map(p => p.body), { x: mouseX, y: mouseY });
  if (hit.length) held = hit[hit.length - 1].piece;
  else {
    held = pieces[0];
    for (const p of pieces) {
      if (dist(mouseX, mouseY, p.x * width, p.y * height) <
          dist(mouseX, mouseY, held.x * width, held.y * height)) held = p;
    }
  }

  // Remember where on the piece we grabbed it, so it does not jump
  // to the mouse but stays under the finger.
  held.grabX = held.x - mouseX / width;
  held.grabY = held.y - mouseY / height;
  held.target = null;
  held.frozenAt = null;
  if (held.body) Body.setStatic(held.body, true);
}

function mouseDragged() {
  if (!held) return;
  // Red light: any real movement and you are caught.
  if (light === 'red') {
    const f = held.frozenAt || { x: mouseX, y: mouseY };
    if (dist(mouseX, mouseY, f.x, f.y) > FREEZE_TOLERANCE) caught(held);
    return;
  }
  const x = mouseX / width + held.grabX;
  const y = mouseY / height + held.grabY;
  pushUntil = Date.now() + PUSH_TIME;
  if (held.body) {
    held.target = { x: x * width + held.ox, y: y * height + held.oy };   // stepWorld moves it
  } else {
    held.x = x; held.y = y;                                // picture still loading: no body yet
    socket.emit('move', { id: held.id, x, y });
    dirty = true;
  }
}

function mouseReleased() {
  if (!held) return;
  letGo(held);
  if (dist(winMouseX, winMouseY, windowWidth - 60, windowHeight - 60) < 50) {
    removePiece(held);
    socket.emit('remove', held.id);
    dirty = true;
  }
  pushUntil = Date.now() + PUSH_TIME;
  held.target = null;
  held = null;
}


// ---------------------------------------------------------------
// 7. KEYS AND WINDOW
// ---------------------------------------------------------------
function keyPressed() {
  if (key === ' ') { deal(); sendLayout(); };                              // space: throw the pieces again
  if (key === 's' || key === 'S') saveCanvas('patchwork9', 'png');   // S: keep this one
}

// If the window changes size, the page follows. The pieces are stored
// as shares of the page, so they land in the right place by themselves.
function windowResized() {
  resizeCanvas(windowWidth * PAGE, windowHeight * PAGE);
  resetWorld();
  dirty = true;
}

let socket;

function connect() {
  socket = io();

  socket.on('layout', data => {
    if (!data) return sendLayout();
    deal();
    const dealt = pieces;
    pieces = data
      .map(d => d.src ? pieceFromData(d)                         // pasted from the gallery
                      : dealt[d.id] && Object.assign(dealt[d.id], d))  // part of the dealt collage
      .filter(p => p);
    resetWorld();
    dirty = true;
  });

  socket.on('add', d => {
    const p = pieceFromData(d);
    if (p.solo) pieces.push(p); else pieces.unshift(p);
    dirty = true;
  });

  // One piece, or many at once (everything a push moved).
  const moveOne = d => {
    const p = pieces.find(p => p.id === d.id);
    if (!p || p === held) return;
    p.x = d.x; p.y = d.y;
    if (p.body) placeBody(p);
  };
  socket.on('move', d => { moveOne(d); dirty = true; });
  socket.on('moves', list => { list.forEach(moveOne); dirty = true; });

  socket.on('remove', id => {
    const p = pieces.find(p => p.id === id);
    if (p) removePiece(p);
    if (p === held) held = null;
    dirty = true;
  });

  socket.on('light', d => setLight(d.phase, d.ms));
}

function sendLayout() {
  socket.emit('layout', pieces.map(pieceData));
}
