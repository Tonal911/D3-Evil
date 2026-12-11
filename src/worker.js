// Entry worker: routes WebSocket game traffic to one Durable Object per room,
// hands out TURN credentials for voice (if configured), serves the static client.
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
    if (url.pathname === '/api/turn') {
      // Optional: set TURN_KEY_ID and TURN_KEY_API_TOKEN (Cloudflare Realtime TURN) as Worker secrets
      // so voice works behind strict networks. Without them, voice uses STUN only.
      if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return Response.json({ iceServers: [] });
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
      });
      if (!r.ok) return Response.json({ iceServers: [] });
      return Response.json(await r.json());
    }
    return env.ASSETS.fetch(request);
  },
};
