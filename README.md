# 3D Evil Residency

Multiplayer office-evil game. Cloudflare Worker + Durable Object (`GameRoom`) for real-time state, static client in `public/`.

- Local: `npm install && npm run dev`
- Deploy: Cloudflare dashboard → Workers & Pages → Create → Import a repository → this repo. Deploy command `npx wrangler deploy`.
- Map layout: edit `tools/gen_map.py`, run `python3 tools/gen_map.py`.
