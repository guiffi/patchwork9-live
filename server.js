const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

// http://localhost:3000 always opens on the welcome page.
app.get('/', (req, res) => res.sendFile(__dirname + '/public/welcome.html'));

// Hand out everything in the public folder (index.html, sketch.js, cutouts)
app.use(express.static('public'));

// The gallery asks for this list: every PNG in public/cutouts, except the bin icon.
// WHY read the folder instead of writing the names by hand: drop a new PNG
// in the folder, reload the page, and it is in the gallery. Nothing to edit.
const fs = require('fs');
app.get('/api/cutouts', (req, res) => {
  const files = fs.readdirSync('public/cutouts')
    .filter(f => f.toLowerCase().endsWith('.png') && f !== 'trashasset1.png')
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  res.json(files);
});

// The server remembers the shared collage, so newcomers see the same one
let layout = null;

// The traffic light, the same for everyone.
// Green (15 s): you may push the city. Red (10 s): the city comes back.
// WHY on the server: one light for all, so everyone races the same clock.
const GREEN = 15000, RED = 10000;   // milliseconds
let light = { phase: 'green', endsAt: Date.now() + GREEN, round: 0 };
// We send "how long is left", not the end time: two computers' clocks never agree.
// "round" counts the red lights, so every browser shuffles the pile the same way.
// "now" is the server's clock: the browsers use it to float the city in step.
const lightData = () => ({ phase: light.phase, ms: light.endsAt - Date.now(), round: light.round, now: Date.now() });
function nextLight() {
  const green = light.phase === 'red';
  light = { phase: green ? 'green' : 'red', endsAt: Date.now() + (green ? GREEN : RED),
            round: light.round + (green ? 0 : 1) };
  // Green: the city is back home. Our copy follows, so newcomers see it home too.
  if (green && layout) for (const p of layout) if (p.hx !== undefined) { p.x = p.hx; p.y = p.hy; }
  io.emit('light', lightData());
  setTimeout(nextLight, green ? GREEN : RED);
}
setTimeout(nextLight, GREEN);

// The gardener: ONE browser that grows the plants and decides which get
// crushed, so everyone sees the same garden. If it leaves, the next one takes over.
let gardener = null;
function pickGardener() {
  if (gardener && gardener.connected) return;
  // Only a page that said "canGarden": an old tab left open with older code cannot grow plants.
  gardener = [...io.sockets.sockets.values()].find(s => s.connected && s.canGarden) || null;
  if (gardener) gardener.emit('gardener');
}

io.on('connection', socket => {
  // Someone arrives: send them the current collage (or null if there is none yet)
  socket.emit('layout', layout);
  socket.emit('light', lightData());
  socket.on('canGarden', () => { socket.canGarden = true; pickGardener(); });
  // setTimeout: wait until the leaving browser is really gone before choosing again.
  socket.on('disconnect', () => { if (socket === gardener) { gardener = null; setTimeout(pickGardener, 0); } });

  // Someone dealt a new collage (Space): remember it, send it to everyone else
  socket.on('layout', data => {
    layout = data;
    socket.broadcast.emit('layout', data);
  });

  // Someone pasted a piece from the gallery: keep it, tell everyone else
  socket.on('add', d => {
    if (layout) layout.push(d);   // new pieces go on top, as in the browsers
    socket.broadcast.emit('add', d);
  });

  // Someone moved a piece: update our copy, tell everyone else
  socket.on('move', d => {
    const p = layout && layout.find(p => p.id === d.id);
    if (p) { p.x = d.x; p.y = d.y; }
    socket.broadcast.emit('move', d);
  });

  // A push moved many pieces at once: same thing, in one message
  socket.on('moves', list => {
    for (const d of list) {
      const p = layout && layout.find(p => p.id === d.id);
      if (p) { p.x = d.x; p.y = d.y; }
    }
    socket.broadcast.emit('moves', list);
  });

  // Someone binned a piece: remove it, tell everyone else
  socket.on('remove', id => {
    if (layout) layout = layout.filter(p => p.id !== id);
    socket.broadcast.emit('remove', id);
  });
});

// Online, the host chooses the port. On your Mac it's 3000.
http.listen(process.env.PORT || 3000);