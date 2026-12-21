// Run after npm run build. Verifies actual server-rendered pages, not just the schema.
import assert from 'node:assert/strict';
import worker from '../.output/server/index.mjs';
const call = (path, method = 'GET') => worker.fetch(new Request('https://deldeporte.com' + path, { method }), {}, { waitUntil() {} });
for (const path of [
  '/analytics',
  '/analytics?utm_source=chatgpt.com',
  '/analytics?league=262&window=10&utm_source=chatgpt.com&fbclid=abc',
  '/analytics?league=999&utm_campaign=invalid&window=99',
  '/analytics?league=262&teamA=-1&gclid=abc',
]) {
  const res = await call(path);
  const html = await res.text();
  assert.equal(res.status, 200, path);
  assert.ok(html.includes('Radar Analytics'), `Missing Analytics markup: ${path}`);
  assert.ok(html.includes('Inteligencia avanzada detrás de cada jugada.'), path);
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
