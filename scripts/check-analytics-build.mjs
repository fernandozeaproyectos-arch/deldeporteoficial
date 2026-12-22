// Run after npm run build. Verifies actual server-rendered pages, not just the schema.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../.output/server/index.mjs';
const call = (path, method = 'GET') => worker.fetch(new Request('https://deldeporte.com' + path, { method }), {}, { waitUntil() {} });
const homeImage = 'https://deldeporte.com/deldeporte-social-v2.jpg';
const homeArt = await readFile(new URL('../public/deldeporte-social-v2.jpg', import.meta.url));
assert.ok(homeArt[0] === 0xff && homeArt[1] === 0xd8, 'Home thumbnail must be JPEG');
for (const path of ['/contacto', '/quienes-somos', '/politica-de-privacidad']) {
  const res = await call(path);
  assert.equal(res.status, 200, path);
  const html = await res.text();
  for (const [attribute, key] of [['property', 'og:image'], ['name', 'twitter:image']]) {
    const tags = (html.match(/<meta\b[^>]*>/g) ?? []).filter(tag => tag.includes(attribute + '="' + key + '"'));
    assert.equal(tags.length, 1, 'Expected one ' + key + ' tag: ' + path);
    assert.ok(tags[0].includes('content="' + homeImage + '"'), 'Expected exact Home thumbnail: ' + path);
  }
  console.log('PASS fallback', path);
}
for (const path of [
  '/analytics',
  '/analytics?v=2',
  '/analytics/liga-mx',
  '/analytics/liga-mx?window=20&utm_source=chatgpt.com',
  '/analytics?utm_source=chatgpt.com',
  '/analytics?league=262&window=10&utm_source=chatgpt.com&fbclid=abc',
  '/analytics?league=999&utm_campaign=invalid&window=99',
  '/analytics?league=262&teamA=-1&gclid=abc',
]) {
  const res = await call(path);
  const html = (await res.text()).replaceAll('<!-- -->', '');
  assert.equal(res.status, 200, path);
  assert.ok(html.includes('Radar Analytics'), `Missing Analytics markup: ${path}`);
  const socialImage = 'https://deldeporte.com/analytics-og.jpg';
  for (const [attribute, key] of [['property', 'og:image'], ['name', 'twitter:image']]) {
    const tags = (html.match(/<meta\b[^>]*>/g) ?? []).filter(tag => tag.includes(attribute + '="' + key + '"'));
    assert.equal(tags.length, 1, 'Expected one ' + key + ' tag: ' + path);
    assert.ok(tags[0].includes('content="' + socialImage + '"'), 'Missing Analytics thumbnail: ' + path);
  }
  const canonical = [...html.matchAll(/rel="canonical" href="([^"]*)"/g)].map(m => m[1]);
  const liga = /liga-mx|league=262/.test(path) ? 'liga-mx' : null;
  assert.deepEqual(canonical, ['https://deldeporte.com/analytics' + (liga ? '/' + liga : '')], 'Canonical: ' + path);
  assert.ok(html.includes(liga ? 'Liga MX: estadísticas, goles y rachas' : 'Inteligencia avanzada detrás de cada jugada.'), path);
  assert.ok(html.includes(liga ? 'Liga MX en cifras' : 'Champions League en cifras'), 'Figures missing without JavaScript: ' + path);
  assert.ok(!html.includes('This page didn'), path);
  console.log('PASS', path);
}
for (const [path, status] of [
  ['/api/public/analytics/football?league=262', 200],
  ['/api/public/analytics/football?utm_source=chatgpt.com', 400],
  ['/api/public/analytics/football?league=999', 400],
]) {
  assert.equal((await call(path)).status, status, path);
  console.log('PASS', path, status);
}
for (const [league, matches, last] of [
  [2, 294, '2026-12-09'], [39, 512, '2026-12-20'], [140, 536, '2026-12-20'],
  [135, 504, '2026-12-20'], [78, 420, '2026-12-20'], [61, 408, '2026-12-13'],
]) {
  const result = await call(`/api/public/analytics/football?league=${league}`);
  assert.equal(result.status, 200);
  const body = await result.json();
  assert.equal(body.coverage.matches, matches);
  assert.equal(body.coverage.last.slice(0, 10), last);
  assert.ok(body.archive.sources.some(s => s.license === 'CC-BY-4.0'));
  console.log('PASS', league, matches, last);
}
