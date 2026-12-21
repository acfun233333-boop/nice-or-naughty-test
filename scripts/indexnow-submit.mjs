import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KEY = 'f4c8a9e2b7d14036958e2a1c6f3b0d94';
const RE_LOC = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
const RE_KEY = /^[a-zA-Z0-9-]{8,128}$/;

export function buildIndexNowPayload(sitemapXml, key = KEY) {
  if (typeof key !== 'string' || !RE_KEY.test(key)) throw new Error('Invalid IndexNow key');
  if (typeof sitemapXml !== 'string') throw new Error('Invalid sitemap XML');
  const seen = new Set();
  let host = '', baseSeg = '';
  for (const [, loc] of sitemapXml.matchAll(RE_LOC)) {
    const u = new URL(loc.replace(/&amp;/g, '&'));
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error(`Unsupported protocol: ${u.protocol}`);
    if (!host) { host = u.host; baseSeg = u.pathname.split('/').filter(Boolean)[0] || ''; }
    else if (u.host !== host) throw new Error(`Cross-host URL in sitemap: ${u.host} !== ${host}`);
    seen.add(u.href);
  }
  const urlList = [...seen];
  if (!urlList.length || urlList.length > 10000) throw new Error(`Invalid sitemap URL count: ${urlList.length}`);
  const keyLocation = `https://${host}${baseSeg ? '/' + baseSeg : ''}/${key}.txt`;
  return { host, key, keyLocation, urlList, baseSeg };
}

export async function submitIndexNow(rootDir = process.cwd(), fetchImpl = fetch) {
  const xml = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  const { host, key, keyLocation, urlList, baseSeg } = buildIndexNowPayload(xml, KEY);
  const res = await fetchImpl('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation, urlList }),
  });
  console.log('IndexNow', host, baseSeg, 'urls:', urlList.length, 'HTTP', res.status);
  if (res.status >= 400) { console.error(await res.text()); process.exit(1); }
  return res;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await submitIndexNow();
}
