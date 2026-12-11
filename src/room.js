// GameRoom Durable Object: holds the live state for one office.
// Placeholder relay for now; the full simulation lands in the next commits.
import { DurableObject } from 'cloudflare:workers';

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.clients = new Map();
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const id = crypto.randomUUID();
    this.clients.set(id, server);
    server.send(JSON.stringify({ t: 'hello', id, online: this.clients.size }));
    server.addEventListener('message', (e) => {
      for (const [cid, ws] of this.clients) if (cid !== id) try { ws.send(e.data); } catch {}
    });
    const drop = () => this.clients.delete(id);
    server.addEventListener('close', drop);
    server.addEventListener('error', drop);
    return new Response(null, { status: 101, webSocket: client });
  }
}
