// Entry worker: routes WebSocket game traffic to one Durable Object per room.
export { GameRoom } from './room.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      const room = (url.searchParams.get('room') || 'main').slice(0, 32);
      const stub = env.GAME.get(env.GAME.idFromName(room));
      return stub.fetch(request);
    }
    if (url.pathname === '/api/health') return Response.json({ ok: true });
    return env.ASSETS.fetch(request);
  },
};
