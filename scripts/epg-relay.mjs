const MAX_BYTES = 500 * 1024 * 1024;
const SOURCES = Object.freeze({
  sharavoz: Object.freeze({ url:'https://iptv-content.rv77.pw/guide.xml', type:'application/xml; charset=utf-8' }),
  uspeh: Object.freeze({ url:'http://epg.uspeh.my/epg.xml.gz', type:'application/gzip' })
});

function corsHeaders(origin, allowedOrigins) {
  const headers = new Headers({
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Max-Age':'86400',
    'Vary':'Origin',
    'Cache-Control':'no-store, no-cache, max-age=0, must-revalidate',
    'X-Content-Type-Options':'nosniff'
  });
  if (origin && allowedOrigins.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

function limitedBody(body, limit) {
  let total = 0;
  return body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      total += chunk.byteLength;
      if (total > limit) throw new RangeError('Upstream response exceeds the configured size limit.');
      controller.enqueue(chunk);
    }
  }));
}

async function hashIp(ip) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export class DailyIpQuota {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const day = url.pathname.slice(1);
    return this.ctx.blockConcurrencyWhile(async () => {
      let state = await this.ctx.storage.get('quota');
      if (!state || state.day !== day) state = { day, count:0 };
      if (state.count >= 100) return Response.json({ allowed:false }, { status:429 });
      state.count++;
      await this.ctx.storage.put('quota', state);
      return Response.json({ allowed:true, remaining:100 - state.count });
    });
  }
}

export { MAX_BYTES, SOURCES, limitedBody };

export function allowedPlaylistUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.toLowerCase() === 'link-pile.ch' && !url.port && !url.username && !url.password
      && /^\/iptv\/p\/[a-z0-9_-]+\/playlist(?:\.(?:ott|siptv))?\.m3u8?$/i.test(url.pathname) ? url : null;
  } catch (_) { return null; }
}

async function checkDailyQuota(request, env, headers) {
  const clientIpHeader = String(env.CLIENT_IP_HEADER || '').trim();
  const clientIp = clientIpHeader && request.headers.get(clientIpHeader);
  if (!clientIp || !env.DAILY_LIMITER) return new Response('Request limit is unavailable.', { status:503, headers });
  const ipHash = await hashIp(clientIp);
  const quotaId = env.DAILY_LIMITER.idFromName(ipHash);
  const quota = await env.DAILY_LIMITER.get(quotaId).fetch('https://quota.internal/' + new Date().toISOString().slice(0, 10));
  if (!quota.ok) {
    headers.set('Retry-After', String(Math.ceil((Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1) - Date.now()) / 1000)));
    return new Response('Daily relay request limit reached (100 per IP).', { status:429, headers });
  }
  return null;
}

async function fetchPlaylist(target) {
  let url = target;
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetch(url.href, { headers:{ 'Accept':'application/vnd.apple.mpegurl, audio/x-mpegurl, audio/mpegurl, text/plain, */*' }, redirect:'manual' });
    if (response.status < 300 || response.status >= 400) return response;
    const location = response.headers.get('Location');
    if (!location || redirects === 3) return response;
    const next = allowedPlaylistUrl(new URL(location, url).href);
    if (!next) return new Response('Playlist redirect is outside the provider allowlist.', { status:502 });
    url = next;
  }
  return new Response('Too many playlist redirects.', { status:502 });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigins = new Set(String(env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));
    const headers = corsHeaders(origin, allowedOrigins);
    if (!allowedOrigins.has(origin)) return new Response('Origin is not allowed.', { status:403, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status:204, headers });
    const requestUrl = new URL(request.url);
    const playlistRequest = requestUrl.pathname.replace(/\/+$/, '') === '/playlist';
    if (playlistRequest) {
      if (request.method !== 'POST') return new Response('Method not allowed.', { status:405, headers });
      const length = Number(request.headers.get('Content-Length') || 0);
      if (length > 4096) return new Response('Playlist URL is too long.', { status:413, headers });
      let rawUrl;
      try { rawUrl = (await request.text()).trim(); } catch (_) { return new Response('Playlist URL could not be read.', { status:400, headers }); }
      if (rawUrl.length > 4096) return new Response('Playlist URL is too long.', { status:413, headers });
      const target = allowedPlaylistUrl(rawUrl);
      if (!target) return new Response('Playlist source is not on the allowlist.', { status:404, headers });
      const limited = await checkDailyQuota(request, env, headers);
      if (limited) return limited;
      let upstream;
      try { upstream = await fetchPlaylist(target); } catch (_) { return new Response('The playlist source could not be reached.', { status:502, headers }); }
      if (!upstream.ok) return new Response('The playlist source returned HTTP ' + upstream.status + '.', { status:502, headers });
      const advertised = Number(upstream.headers.get('Content-Length') || 0);
      if (advertised > MAX_BYTES) return new Response('Playlist exceeds the 500 MiB size limit.', { status:413, headers });
      if (!upstream.body) return new Response('The playlist source returned an empty response.', { status:502, headers });
      headers.set('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      headers.set('X-Playlist-Size-Limit', String(MAX_BYTES));
      return new Response(limitedBody(upstream.body, MAX_BYTES), { status:200, headers });
    }
    if (request.method !== 'GET') return new Response('Method not allowed.', { status:405, headers });

    const sourceId = requestUrl.searchParams.get('source') || '';
    const source = SOURCES[sourceId];
    if (!source) return new Response('EPG source is not on the allowlist.', { status:404, headers });

    const limited = await checkDailyQuota(request, env, headers);
    if (limited) return limited;

    let upstream;
    try {
      upstream = await fetch(source.url, { headers:{ 'Accept-Encoding':'identity', 'Accept':'application/xml, application/gzip, */*' }, redirect:'follow' });
    } catch (_) {
      return new Response('The EPG source could not be reached.', { status:502, headers });
    }
    if (!upstream.ok) return new Response('The EPG source returned HTTP ' + upstream.status + '.', { status:502, headers });
    const advertised = Number(upstream.headers.get('Content-Length') || 0);
    if (advertised > MAX_BYTES) return new Response('EPG response exceeds the 500 MiB size limit.', { status:413, headers });
    if (!upstream.body) return new Response('The EPG source returned an empty response.', { status:502, headers });

    const encoding = upstream.headers.get('Content-Encoding') || '';
    headers.set('Content-Type', encoding ? 'application/xml; charset=utf-8' : (upstream.headers.get('Content-Type') || source.type));
    headers.set('X-EPG-Size-Limit', String(MAX_BYTES));
    if (encoding) headers.set('Content-Encoding', encoding);
    if (advertised > 0 && !encoding) headers.set('Content-Length', String(advertised));
    return new Response(limitedBody(upstream.body, MAX_BYTES), { status:200, headers });
  }
};
