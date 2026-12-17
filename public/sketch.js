// ===============================================================
// PATCHWORK 9 / THE MESSY CITY
//
// The page is one screen, and it starts as one big cluster of urban
// pieces (signs, cones, cables...) that fills all of it.
// A traffic light, the same for everyone, runs the game:
//   - GREEN (15 s): grab a piece and use it like a bulldozer: it pushes
//     the others away. Make a mess, make some white space.
//   - RED (10 s): hands off. The city comes back like a magnet: every
//     urban piece slides back home and the cluster closes again,
//     pieces landing over and under each other.
// Wherever there is white space, nature pops up like a plant growing.
// But as soon as an urban piece touches a plant, the plant pops and is gone.
// ===============================================================


// ---------------------------------------------------------------
// 1. SETTINGS (change these numbers to change the game)
// ---------------------------------------------------------------

// The urban pieces: signs, cones, cables... Every other PNG of the
// cutouts folder is nature. To move a PNG to the urban side, add its name here.
const URBAN = ['Attendez.png', 'Cable.png', 'Cone.png', 'Feu.rouge.png', 'Go.png',
               'IMG_3523.png', 'Panneau.png', 'Panneau2.png', 'Passage.png',
               'Plafond.png', 'Rond.png', 'Rouge.png', 'Routier.png'];
const FILES = URBAN.map(f => 'cutouts/' + f);

// Every urban PNG is on the page three times: big, medium, small
// (as a share of the screen width).
// WHY these sizes: 13 PNGs x 3 copies cover about one and a half
// screens, so the cluster fills the whole page with pieces over and under.
const SIZES = [0.2, 0.14, 0.1];

// How far a piece may be turned, in degrees, either way.
const TILT = 8;

// The plants: smallest and biggest, as a share of the screen width.
// WHY so far apart: tiny sprouts and big landscapes side by side look
// like a real garden. A big plant that does not fit shrinks until it
// does, so a big white space gets big nature, a crack gets a sprout.
const PLANT_MIN = 0.03;
const PLANT_MAX = 0.3;
// At most this many plants at once, and one new plant at most every SPAWN_EVERY ms.
// WHY so many, so fast: wherever the city leaves room, nature fills the page.
const MAX_PLANTS = 80;
const SPAWN_EVERY = 150;
// Plants may overlap other plants (never the city), like a thick garden.
// WHY: plants that keep their distance leave white gaps between them.
const PLANTS_OVERLAP = true;

// The city is back home this long (ms) before the light turns green.
// WHY: the page is full again when you are allowed to play.
const ARRIVE_EARLY = 2000;

// The city never stands still: every piece floats around its place.
// FLOAT: how far, as a share of the screen width. FLOAT_SLOW / FLOAT_FAST:
// the longest and shortest time (ms) for one sway, each piece has its own.
// WHY: a city that breathes and drifts feels alive, and it keeps
// brushing against the plants even when nobody plays.
const FLOAT = 0.03;
const FLOAT_FAST = 7000;
const FLOAT_SLOW = 14000;

// How many urban pieces the gallery may add (it can never go above this).
const MAX_URBAN = 5;
// How wide a gallery piece is when pasted, as a share of the screen width.
const GALLERY_SIZE = 0.15;


// ---------------------------------------------------------------
// 2. THE THINGS WE REMEMBER
// ---------------------------------------------------------------
let cutouts = [];      // the loaded urban PNGs
let pieces = [];       // every piece on the page, drawn in this order (last = on top)
let held = null;       // the piece the mouse is carrying (null = none)
let natureSrcs = [];   // the nature PNGs a plant can be made of
let iAmGardener = false;   // the server picks ONE browser to grow and crush the plants
let dirty = true;      // something changed: draw the page again


// ---------------------------------------------------------------
// 3. LOADING AND STARTING
// ---------------------------------------------------------------
function preload() {
  cutouts = FILES.map(file => loadImage(file));
  cutouts.forEach((img, i) => img.fileName = URBAN[i]);   // so isUrban() knows them
}

function setup() {
  // One screen, no scrolling. If the window changes size, the page follows.
  createCanvas(windowWidth, windowHeight);
  angleMode(DEGREES);   // 8 degrees is easier to read than 0.14 radians
  deal();
  connect();
  buildGallery();
}


// ---------------------------------------------------------------
// 4. THE CLUSTER (the city at the start)
// Positions and sizes are shares of the page (0 to 1), not pixels.
// WHY: every screen size shows the same picture, with no extra code.
// ---------------------------------------------------------------
function deal() {
  pieces = [];
  for (const img of cutouts) {
    for (const size of SIZES) {
      pieces.push({ img, size, angle: random(-TILT, TILT), alpha: 1, solo: true });
    }
  }
  packCity();
  // Where each piece lives: on red, the city comes back here.
  pieces.forEach((p, i) => { p.id = i; p.hx = p.x; p.hy = p.y; });
  resetWorld();
  dirty = true;
}

// Lays the pieces out like a city grown from the middle of the page:
// each new piece leans against one already placed, overlapping it a bit.
function packCity() {
  const boxOf = p => ({ w: p.size, h: p.size * width * p.img.height / p.img.width / height });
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
      const q = random(placed);
      const side = floor(random(4));            // 0 right, 1 left, 2 below, 3 above
      const squeeze = random(0, 0.35);          // how much it overlaps its neighbour
      let x = q.x, y = q.y;
      if (side < 2) {
        x += (side === 0 ? 1 : -1) * (q.w + p.w) / 2 * (1 - squeeze);
        y += random(-0.5, 0.5) * q.h;
      } else {
        y += (side === 2 ? 1 : -1) * (q.h + p.h) / 2 * (1 - squeeze);
        x += random(-0.5, 0.5) * q.w;
      }
      const c = { x, y, w: p.w, h: p.h };
      const inside = x - p.w / 3 > 0 && x + p.w / 3 < 1 && y - p.h / 3 > 0 && y + p.h / 3 < 1;
      if (inside && placed.every(r => overlap(c, r) < 0.4)) best = c;
    }
    // The page is full: drop it anywhere, over the others.
    p.x = best ? best.x : random(0.08, 0.92);
    p.y = best ? best.y : random(0.08, 0.92);
    placed.push(p);
  }
  for (const p of pieces) { delete p.w; delete p.h; }
}


// ---------------------------------------------------------------
// 5. PICTURES: loading, shape, and what touches what
// ---------------------------------------------------------------

// Pictures already loaded, by file name, so each PNG is loaded only once.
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

// Has this picture arrived? (A picture still loading has a "waiting" list.)
const ready = img => !img.waiting;

function fileOf(src) { return decodeURIComponent(src.split('/').pop()); }
function isUrban(p) { return URBAN.includes(p.src ? fileOf(p.src) : p.img.fileName); }
const isPlant = p => !isUrban(p);
const ratioOf = p => ready(p.img) ? p.img.height / p.img.width : 1;

// A small copy of each picture, made once.
// WHY: some PNGs are 15 MB. Drawing them full size 60 times a second
// while the city moves would be far too slow.
function smallOf(img) {
  if (!ready(img)) return null;
  if (!img.small) {
    const s = Math.min(1, 1000 / img.width);
    img.small = document.createElement('canvas');
    img.small.width = Math.round(img.width * s);
    img.small.height = Math.round(img.height * s);
    img.small.getContext('2d').drawImage(img.canvas, 0, 0, img.small.width, img.small.height);
  }
  return img.small;
}

// A tiny 48 x 48 map of where a picture is solid (true) or see-through.
const MASK = 48;
function maskOf(img) {
  if (!ready(img)) return null;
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

// The solid part of a picture (its empty PNG corners cut off), as shares of it.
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

// Is the page point (px, py), in pixels, on a solid part of piece p?
function covers(p, px, py) {
  const w = p.size * width, h = w * ratioOf(p);
  // Undo the piece's move and turn, to land in the picture's own coordinates.
  const dx = px - p.x * width, dy = py - p.y * height;
  const a = -p.angle * Math.PI / 180;
  const u = (dx * Math.cos(a) - dy * Math.sin(a)) / w + 0.5;
  const v = (dx * Math.sin(a) + dy * Math.cos(a)) / h + 0.5;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
  const m = maskOf(p.img);
  return m ? m[Math.floor(v * MASK) * MASK + Math.floor(u * MASK)] : true;
}

// Half the diagonal of a piece, in pixels: a circle that holds it at any tilt.
const radiusOf = p => Math.hypot(p.size * width, p.size * width * ratioOf(p)) / 2;

// Does piece a touch any of the others? We test a grid of points over a,
// and look for one that is solid in a AND in another piece.
function hitsAny(a, others, steps) {
  const r = radiusOf(a), ax = a.x * width, ay = a.y * height;
  const near = others.filter(o => o !== a &&
    Math.hypot(o.x * width - ax, o.y * height - ay) < r + radiusOf(o));
  if (!near.length) return false;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const px = ax - r + 2 * r * i / steps, py = ay - r + 2 * r * j / steps;
      if (covers(a, px, py) && near.some(o => covers(o, px, py))) return true;
    }
  }
  return false;
}


// ---------------------------------------------------------------
// 6. PHYSICS (matter.js): THE HELD PIECE IS A BULLDOZER
// Only the urban pieces have a body. They do not bump into each
// other (the city stays piled up, over and under), but the piece in
// your hand pushes every urban piece it meets.
// ---------------------------------------------------------------
const { Engine, Bodies, Body, Composite, Query } = Matter;
const engine = Engine.create();
engine.gravity.y = 0;        // seen from above: nothing falls

// Who bumps into whom. Each body has a category and a list ("mask")
// of the categories it bumps into.
const CITY = 2, HAND = 4;
const CITY_FILTER = { category: CITY, mask: HAND, group: 0 };
const HAND_FILTER = { category: HAND, mask: CITY, group: 0 };

// How fast a pushed piece slows down (0 = slides forever, 1 = stops at once).
const SLIDE = 0.15;
// How long after your push your browser tells the others where pieces went (ms).
const PUSH_TIME = 1500;
let pushUntil = 0;

// Give piece p a body, the size of its solid part. The body's centre can be
// off the picture's centre: (p.ox, p.oy) is that gap, in pixels.
function makeBody(p) {
  const w = p.size * width, h = w * ratioOf(p);
  const b = solidBox(p.img);
  const lx = ((b.u0 + b.u1) / 2 - 0.5) * w, ly = ((b.v0 + b.v1) / 2 - 0.5) * h;
  const a = p.angle * Math.PI / 180;
  p.ox = lx * Math.cos(a) - ly * Math.sin(a);
  p.oy = lx * Math.sin(a) + ly * Math.cos(a);
  p.body = Bodies.rectangle(p.x * width + p.ox, p.y * height + p.oy,
    Math.max(4, (b.u1 - b.u0) * w), Math.max(4, (b.v1 - b.v0) * h),
    { angle: a, frictionAir: SLIDE, friction: 0, restitution: 0,
      collisionFilter: { ...CITY_FILTER } });
  Body.setInertia(p.body, Infinity);   // pushed pieces slide, they never spin
  p.body.piece = p;
  Composite.add(engine.world, p.body);
}

// Empty the world.
// No walls: a piece can be dragged or pushed right off the screen.
// It is not lost: on red, the city comes back home, from wherever it is.
function resetWorld() {
  Composite.clear(engine.world, false);
  for (const p of pieces) p.body = null;
}

function addBodies() {
  for (const p of pieces) if (!p.body && isUrban(p) && ready(p.img)) makeBody(p);
}

// Put a body where its piece says it is.
function placeBody(p) {
  Body.setPosition(p.body, { x: p.x * width + p.ox, y: p.y * height + p.oy });
  Body.setVelocity(p.body, { x: 0, y: 0 });
}

function removePiece(p) {
  const i = pieces.indexOf(p);
  if (i >= 0) pieces.splice(i, 1);
  if (p.body) Composite.remove(engine.world, p.body);
}

// Pick up: the piece becomes a bulldozer (static: it pushes, it is never pushed).
function grab(p) {
  if (!p.body) return;
  Body.setStatic(p.body, true);
  p.body.collisionFilter = { ...HAND_FILTER };
}
// Let go: back to an ordinary piece of city.
function letGo(p) {
  if (!p.body || !p.body.isStatic) return;
  Body.setStatic(p.body, false);
  Body.setInertia(p.body, Infinity);
  Body.setVelocity(p.body, { x: 0, y: 0 });
  p.body.collisionFilter = { ...CITY_FILTER };
}

// Copy the bodies' positions back into the pieces. Returns the pieces that moved.
function readBodies() {
  const moved = [];
  for (const p of pieces) {
    if (!p.body) continue;
    const x = (p.body.position.x - p.ox) / width, y = (p.body.position.y - p.oy) / height;
    if (Math.abs(x - p.x) * width > 0.05 || Math.abs(y - p.y) * height > 0.05) {
      p.x = x; p.y = y; moved.push(p);
    }
  }
  return moved;
}

// Every piece gets its own numbers from its id, the same in every browser.
const hashOf = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// Where the float takes a piece at time t: an offset from its place,
// as shares of the page. Two slow waves, one across and one up-down,
// at different speeds, so the piece wanders in loops, never in a straight line.
function floatOf(p, t) {
  const h = hashOf(p.id);
  const r1 = (h % 997) / 997, r2 = ((h >>> 10) % 997) / 997, r3 = ((h >>> 20) % 997) / 997;
  const T1 = FLOAT_FAST + (FLOAT_SLOW - FLOAT_FAST) * r1;
  const T2 = FLOAT_FAST + (FLOAT_SLOW - FLOAT_FAST) * r2;
  return {
    x: FLOAT * Math.sin(2 * Math.PI * (t / T1 + r3)),
    y: FLOAT * width / height * Math.sin(2 * Math.PI * (t / T2 + r1)),
  };
}

// The clock everyone shares (the server's), so all browsers float alike.
let clockOffset = 0;
const sharedNow = () => Date.now() + clockOffset;

// Moves the city, every frame.
// GREEN: every piece drifts a little more along its float. Only the
//   drift is added, so a piece you pushed keeps drifting from where it landed.
// RED: the magnet. Every piece glides from where it was when the light
//   turned red to its floating place: it sets off gently, glides, and
//   eases in. Once there it keeps floating, it never freezes.
// WHY a fixed path (and not forces): every browser computes the same
// path from the same start, so everyone sees the same city come back.
let lastFloat = 0;
function moveCity() {
  const t = sharedNow(), t0 = lastFloat || t;
  lastFloat = t;
  if (light === 'red') {
    const u = Math.min(1, (Date.now() - redStart) / Math.max(1, redHome - redStart));
    const e = (1 - Math.cos(Math.PI * u)) / 2;   // slow start, glide, soft landing
    for (const p of pieces) {
      if (!p.body || p.hx === undefined || !p.from || p === held) continue;
      const f = floatOf(p, t);
      Body.setPosition(p.body, {
        x: (p.from.x + (p.hx + f.x - p.from.x) * e) * width + p.ox,
        y: (p.from.y + (p.hy + f.y - p.from.y) * e) * height + p.oy,
      });
      Body.setVelocity(p.body, { x: 0, y: 0 });
    }
  } else {
    for (const p of pieces) {
      if (!p.body || p.body.isStatic) continue;
      const a = floatOf(p, t), b = floatOf(p, t0);
      Body.translate(p.body, { x: (a.x - b.x) * width, y: (a.y - b.y) * height });
    }
  }
}


// ---------------------------------------------------------------
// 7. PLANTS: nature grows in the white space, and pops on contact
// One browser, the "gardener" chosen by the server, decides where plants
// grow and which ones get crushed, and tells everyone else.
// WHY one: if every browser grew its own plants, each person would
// see a different garden.
// ---------------------------------------------------------------
let lastSpawn = 0, lastCrush = 0;

function growPlants() {
  if (!iAmGardener || Date.now() - lastSpawn < SPAWN_EVERY) return;
  lastSpawn = Date.now();
  const srcs = natureSrcs.filter(s => ready(galleryImgs[s]));
  if (!srcs.length || pieces.filter(isPlant).length >= MAX_PLANTS) return;
  const live = pieces.filter(p => !p.dying && ready(p.img));
  const plants = live.filter(isPlant);
  // On red the city is flying home: test against where it will land.
  // WHY: a plant grown in its path would be crushed a second later.
  const city = live.filter(isUrban).map(o =>
    light === 'red' && o.hx !== undefined ? { ...o, x: o.hx, y: o.hy } : o);
  // A plant fits if it touches no piece of city, even with a margin as wide
  // as the city's float, and, when plants may overlap, if its middle is not
  // already inside another plant.
  // WHY the margin: the city keeps swaying; a plant grown right against
  // it would be crushed by the next sway.
  const blocked = p => hitsAny({ ...p, size: p.size + 2 * FLOAT }, city, 10) ||
    (PLANTS_OVERLAP ? plants.some(o => covers(o, p.x * width, p.y * height))
                    : hitsAny(p, plants, 10));
  // Try a few random spots and keep the one with room for the biggest plant.
  // WHY the biggest: the widest white spaces, far from the city, fill up
  // first with big nature; small sprouts squeeze into the cracks after.
  let best = null;
  for (let tries = 0; tries < 25; tries++) {
    const src = random(srcs);
    const p = {
      id: 'n' + Date.now() + Math.floor(Math.random() * 1e6),
      src, img: galleryImgs[src],
      x: random(0.04, 0.96), y: random(0.06, 0.96),
      size: random(PLANT_MAX * 0.5, PLANT_MAX), angle: random(-TILT, TILT),
      alpha: 1, solo: true,
    };
    while (blocked(p) && p.size > PLANT_MIN) p.size *= 0.75;
    if (p.size < PLANT_MIN || blocked(p)) continue;
    if (!best || p.size > best.size) best = p;
  }
  if (!best) return;
  best.born = Date.now();
  pieces.push(best);
  socket.emit('add', pieceData(best));
  dirty = true;
}

function crushPlants() {
  if (!iAmGardener || Date.now() - lastCrush < 100) return;
  lastCrush = Date.now();
  const city = pieces.filter(p => isUrban(p) && ready(p.img));
  for (const p of pieces) {
    if (!isPlant(p) || p.dying || !ready(p.img)) continue;
    if (hitsAny(p, city, 8)) { killPlant(p); socket.emit('remove', p.id); }
  }
}

function killPlant(p) { p.dying = p.dying || Date.now(); dirty = true; }

// How big a piece is drawn right now: plants pop in and pop out.
const GROW_TIME = 500, POP_TIME = 350;
function scaleOf(p, now) {
  if (p.dying) {
    const t = Math.min(1, (now - p.dying) / POP_TIME);
    return Math.max(0, 1 + 0.35 * Math.sin(Math.PI * t) - t);   // swells a little, then vanishes
  }
  if (p.born) {
    const t = Math.min(1, (now - p.born) / GROW_TIME);
    const c = 1.70158;                                          // "ease out back": overshoots, then settles
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }
  return 1;
}


// ---------------------------------------------------------------
// 8. THE TRAFFIC LIGHT
// The server runs one light for everyone: green 15 s, red 10 s.
// ---------------------------------------------------------------
let light = 'green';
let lightEnds = 0;         // when the light changes, in this computer's clock
let redStart = 0, redHome = 0;   // the magnet's start, and when the city must be home

function setLight(phase, ms, round) {
  const turning = phase !== light;
  light = phase;
  lightEnds = Date.now() + ms;
  if (phase === 'red') {
    if (held) { letGo(held); held = null; honk(); }
    redHome = lightEnds - ARRIVE_EARLY;
    if (turning) {
      redStart = Date.now();
      for (const p of pieces) p.from = { x: p.x, y: p.y };
      shufflePile(round);
      notice('Red light: the city comes back.');
      beep([196], 0.4, 'triangle', 0.08);
    } else {
      // Arrived in the middle of a red light: the city is already on its way.
      redStart = Date.now() - 1;
      for (const p of pieces) p.from = { x: p.x, y: p.y };
    }
  } else {
    // Green: the city is home, and keeps floating (see moveCity).
    dirty = true;
  }
  showLight();
}

// When the city comes back, it lands in a new order: over and under.
// Every browser gets the same "round" number from the server, so they all
// shuffle the same way. Plants always stay on top.
function shufflePile(round) {
  const hash = hashOf;
  pieces.sort((a, b) => (isPlant(a) - isPlant(b)) || (hash(a.id + '/' + round) - hash(b.id + '/' + round)));
}

function showLight() {
  const left = Math.max(0, Math.ceil((lightEnds - Date.now()) / 1000));
  const el = document.getElementById('light');
  el.className = light === 'green' && left <= 2 ? 'orange' : light;
  document.getElementById('lightText').textContent =
    light === 'green' ? 'GO ' + left + 's' : 'STOP ' + left + 's';
  document.body.classList.toggle('red', light === 'red');
}
setInterval(showLight, 200);


// ---------------------------------------------------------------
// 9. SOUNDS (made by the browser, no files)
// ---------------------------------------------------------------
let audio = null;
function beep(freqs, dur, type, vol) {
  try { audio = audio || new AudioContext(); } catch (e) { return; }
  if (audio.state !== 'running') return;   // the browser allows sound only after a click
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
  if (!audio || audio.state !== 'running') return;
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
// 10. EVERY FRAME (60 times a second)
// ---------------------------------------------------------------
let lastVroom = 0;
function stepWorld() {
  addBodies();
  if (held && held.body && held.target) Body.setPosition(held.body, held.target);
  moveCity();
  Engine.update(engine, 1000 / 60);
  const moved = readBodies();
  if (moved.length) dirty = true;

  // Only the browser that pushed tells the others, so they do not argue.
  if (moved.length && light === 'green' && Date.now() < pushUntil) {
    socket.emit('moves', moved.map(p => ({ id: p.id, x: p.x, y: p.y })));
    const shoved = moved.some(p => p !== held && p.body.speed > 2);
    if (shoved && Date.now() - lastVroom > 700) { lastVroom = Date.now(); vroom(); }
  }

  growPlants();
  crushPlants();

  // Plants still popping in or out: keep drawing. Popped plants leave the page.
  const now = Date.now();
  pieces = pieces.filter(p => !(p.dying && now - p.dying > POP_TIME));
  if (pieces.some(p => p.dying || (p.born && now - p.born < GROW_TIME))) dirty = true;
}

function draw() {
  stepWorld();
  // Nothing moved: keep the picture already on the canvas.
  if (!dirty) return;
  dirty = false;

  blendMode(BLEND);
  background(255);
  const now = Date.now();
  for (const p of pieces) {
    const pic = smallOf(p.img);
    const s = scaleOf(p, now);
    if (!pic || s <= 0) continue;
    // A "solo" piece is pasted normally and covers what is under it;
    // the others multiply, like ink on ink.
    blendMode(p.solo ? BLEND : MULTIPLY);
    push();
    translate(p.x * width, p.y * height);
    rotate(p.angle);
    scale(s);
    drawingContext.globalAlpha = p.alpha;
    const w = p.size * width, h = w * ratioOf(p);
    drawingContext.drawImage(pic, -w / 2, -h / 2, w, h);
    pop();
  }
  updateBar();
}


// ---------------------------------------------------------------
// 11. THE BAR AT THE TOP: how much of the page is urban, how much nature
// Each piece counts for its area, so a big sign weighs more than a small one.
// ---------------------------------------------------------------
function updateBar() {
  let urban = 0, bio = 0, signs = 0;
  for (const p of pieces) {
    const area = p.size * p.size * ratioOf(p);
    if (isUrban(p)) { urban += area; signs++; } else bio += area;
  }
  const u = urban + bio ? Math.round(100 * urban / (urban + bio)) : 0;
  document.getElementById('urbanPart').style.width = u + '%';
  document.getElementById('urbanPct').textContent = 'urban ' + u + '%';
  document.getElementById('bioPct').textContent = 'bio ' + (100 - u) + '%';
  return signs;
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
// 12. THE GALLERY (every PNG in the cutouts folder)
// ---------------------------------------------------------------
function buildGallery() {
  const grid = document.querySelector('#gallery .grid');
  fetch('/api/cutouts').then(r => r.json()).then(files => {
    for (const file of files) {
      const src = 'cutouts/' + encodeURIComponent(file);
      if (!URBAN.includes(file)) natureSrcs.push(src);
      const thumb = document.createElement('img');
      thumb.src = src;
      thumb.title = file;
      thumb.loading = 'lazy';
      if (URBAN.includes(file)) thumb.classList.add('urban');      // orange frame in the gallery
      thumb.draggable = true;
      thumb.onclick = () => pasteFromGallery(src, 0.5, 0.5);
      thumb.ondragstart = e => e.dataTransfer.setData('text/plain', src);
      grid.appendChild(thumb);
    }
    // The gardener needs the nature pictures ready to grow plants from them.
    if (iAmGardener) natureSrcs.forEach(s => galleryImg(s));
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

function pasteFromGallery(src, x, y) {
  if (light === 'red') return notice('Red light: wait for green.');
  if (URBAN.includes(fileOf(src)) && pieces.filter(isUrban).length >= cutouts.length * SIZES.length + MAX_URBAN)
    return notice('The city is full: no more signs.');
  galleryImg(src, () => pasteLoaded(src, x, y));
}

function pasteLoaded(src, x, y) {
  const p = {
    id: 'g' + Date.now() + Math.floor(Math.random() * 1e6),   // unique across everyone's browsers
    src, img: galleryImg(src), x, y, hx: x, hy: y,
    size: GALLERY_SIZE, angle: random(-TILT, TILT), alpha: 1,
    solo: !document.getElementById('galleryMultiply').checked,
  };
  if (isPlant(p)) p.born = Date.now();   // a plant you paste pops in too
  pieces.push(p);
  socket.emit('add', pieceData(p));
  pushUntil = Date.now() + PUSH_TIME;
  dirty = true;
}

// The part of a piece that can travel to other browsers (not the picture itself).
function pieceData(p) {
  return { id: p.id, src: p.src, x: p.x, y: p.y, hx: p.hx, hy: p.hy, size: p.size,
           angle: p.angle, alpha: p.alpha, solo: p.solo };
}
function pieceFromData(d) {
  return Object.assign({ img: galleryImg(d.src) }, d);
}


// ---------------------------------------------------------------
// 13. HANDS: grab a piece of city and push
// ---------------------------------------------------------------
function mousePressed(event) {
  try { audio = audio || new AudioContext(); audio.resume(); } catch (e) {}   // sound needs a click first
  if (event.target.tagName !== 'CANVAS') return;
  if (light === 'red') return notice('Red light: hands off!');

  // Only the city can be grabbed: plants are not tools.
  const city = pieces.filter(p => p.body);
  if (!city.length) return;
  const hit = Query.point(city.map(p => p.body), { x: mouseX, y: mouseY });
  if (hit.length) held = hit[hit.length - 1].piece;
  else {
    held = city[0];
    for (const p of city) {
      if (dist(mouseX, mouseY, p.x * width, p.y * height) <
          dist(mouseX, mouseY, held.x * width, held.y * height)) held = p;
    }
  }
  // Remember where on the piece we grabbed it, so it stays under the finger.
  held.grabX = held.x - mouseX / width;
  held.grabY = held.y - mouseY / height;
  held.target = null;
  grab(held);
}

function mouseDragged() {
  if (!held) return;
  const x = mouseX / width + held.grabX, y = mouseY / height + held.grabY;
  held.target = { x: x * width + held.ox, y: y * height + held.oy };   // stepWorld moves it there
  pushUntil = Date.now() + PUSH_TIME;
}

function mouseReleased() {
  if (!held) return;
  letGo(held);
  // Dropped on the bin: this piece of city is gone for good.
  // WHY it matters: binned pieces never come back, so their space stays free for plants.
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
// 14. KEYS AND WINDOW
// ---------------------------------------------------------------
function keyPressed() {
  if (key === ' ') { deal(); sendLayout(); }                      // space: a new city
  if (key === 's' || key === 'S') saveCanvas('patchwork9', 'png');   // S: keep this picture
}

// The page is the size of the window, whatever the screen. Pieces are
// stored as shares of the page, so they land in the right place by themselves.
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  resetWorld();
  dirty = true;
}


// ---------------------------------------------------------------
// 15. TALKING TO THE OTHERS (through server.js)
// ---------------------------------------------------------------
let socket;

function connect() {
  // closeOnBeforeunload: say goodbye when the page is closed or reloaded.
  // WHY: otherwise the server thinks we are still here for ~45 s, and if
  // we were the gardener, no plant grows during that time.
  socket = io({ closeOnBeforeunload: true });
  // Tell the server this page knows how to grow plants (an old open tab does not).
  socket.on('connect', () => socket.emit('canGarden'));

  socket.on('layout', data => {
    if (!data) return sendLayout();
    deal();
    const dealt = pieces;
    pieces = data
      .map(d => d.src ? pieceFromData(d)                               // pasted, or a plant
                      : dealt[d.id] && Object.assign(dealt[d.id], d))  // part of the dealt city
      .filter(p => p);
    resetWorld();
    dirty = true;
  });

  socket.on('gardener', () => {
    iAmGardener = true;
    natureSrcs.forEach(s => galleryImg(s));
  });

  socket.on('add', d => {
    const p = pieceFromData(d);
    if (isPlant(p)) p.born = Date.now();
    pieces.push(p);
    dirty = true;
  });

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
    if (!p) return;
    if (isPlant(p)) killPlant(p);      // a plant pops
    else removePiece(p);               // a piece of city goes to the bin
    if (p === held) held = null;
    dirty = true;
  });

  socket.on('light', d => {
    if (d.now) clockOffset = d.now - Date.now();   // the server's clock, for the float
    setLight(d.phase, d.ms, d.round);
  });
}

function sendLayout() {
  socket.emit('layout', pieces.map(pieceData));
}
