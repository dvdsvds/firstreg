import { lookupArea } from '../site/area.js';

const ORIGINS = ['https://dvdsvds.github.io', 'http://localhost:4173'];

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') ?? '';
    const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'origin' };
    if (ORIGINS.includes(origin)) headers['access-control-allow-origin'] = origin;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET' } });
    const url = new URL(req.url);
    if (req.method !== 'GET' || url.pathname !== '/area') return new Response('{"error":"not found"}', { status: 404, headers });
    const p = url.searchParams;
    try {
      const body = await lookupArea({ key: p.get('key'), dong: p.get('dong'), ho: p.get('ho') }, { serviceKey: env.BLD_KEY });
      return new Response(JSON.stringify(body), { status: 200, headers });
    } catch {
      return new Response('{"error":"lookup failed"}', { status: 502, headers });
    }
  },
};
