// The Cloudflare server. Cloudflare hands out the public folder by itself
// (see wrangler.jsonc), so this file only does the shared page.
import { DurableObject } from 'cloudflare:workers';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/ws') return new Response('Not found', { status: 404 });
    // Everyone connects to the same room, called "city".
    return env.ROOM.get(env.ROOM.idFromName('city')).fetch(request);
  },
};

// The traffic light, the same for everyone.
// Green (5 s): you may push the city. Red (20 s): the city comes back.
const GREEN = 5000, RED = 20000;   // milliseconds

// The light is read from the clock, so there is nothing to remember.
// "ms" is how long is left, "round" counts the red lights (every browser
// shuffles the pile the same way), "now" lets browsers float the city in step.
function lightData() {
  const now = Date.now(), t = now % (GREEN + RED), green = t < GREEN;
  return { phase: green ? 'green' : 'red', ms: (green ? GREEN : GREEN + RED) - t,
           round: Math.floor(now / (GREEN + RED)), now };
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.layout = await ctx.storage.get('layout') ?? null; });
  }

  // Save at most every 3 seconds. WHY: a push sends 60 messages a second,
  // and the free plan limits how often we can write.
  save() {
    this.saving ??= setTimeout(() => {
      this.saving = null;
      this.ctx.storage.put('layout', this.layout);
    }, 3000);
  }

  send(ws, type, data) { try { ws.send(JSON.stringify({ type, data })); } catch (e) {} }   // it may have just left

  // Someone arrives: send them the page (or null if there is none yet) and the light.
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.send(server, 'layout', this.layout);
    this.send(server, 'light', lightData());
    if (!await this.ctx.storage.getAlarm()) await this.nextLight();
    return new Response(null, { status: 101, webSocket: client });
  }

  nextLight() { return this.ctx.storage.setAlarm(Date.now() + lightData().ms); }

  // The light changes. With nobody here, it stops until someone arrives.
  async alarm() {
    const sockets = this.ctx.getWebSockets();
    if (!sockets.length) return;
    const light = lightData();
    // Green: the city is back home. Our copy follows, so newcomers see it home too.
    if (light.phase === 'green' && this.layout) {
      for (const p of this.layout) if (p.hx !== undefined) { p.x = p.hx; p.y = p.hy; }
      this.save();
    }
    for (const ws of sockets) this.send(ws, 'light', light);
    await this.nextLight();
  }

  // The gardener: ONE browser that grows the plants and decides which get
  // crushed, so everyone sees the same garden. If it leaves, another takes over.
  pickGardener(leaving) {
    const sockets = this.ctx.getWebSockets().filter(ws => ws !== leaving);
    if (sockets.some(ws => ws.deserializeAttachment() === 'gardener')) return;
    const next = sockets.find(ws => ws.deserializeAttachment() === 'canGarden');
    if (!next) return;
    next.serializeAttachment('gardener');
    this.send(next, 'gardener');
  }

  webSocketMessage(ws, message) {
    const { type, data } = JSON.parse(message);
    if (type === 'canGarden') { ws.serializeAttachment('canGarden'); return this.pickGardener(); }

    if (type === 'layout') this.layout = data;                                    // new city (Space)
    if (type === 'add') this.layout?.push(data);                                  // new piece or plant
    if (type === 'remove') this.layout = this.layout?.filter(p => p.id !== data) ?? null;   // binned or crushed
    if (type === 'move' || type === 'moves') {
      for (const d of [data].flat()) {
        const p = this.layout?.find(p => p.id === d.id);
        if (p) { p.x = d.x; p.y = d.y; }
      }
    }
    this.save();
    for (const other of this.ctx.getWebSockets()) if (other !== ws) this.send(other, type, data);
  }

  webSocketClose(ws) { this.pickGardener(ws); }
  webSocketError(ws) { this.pickGardener(ws); }
}
