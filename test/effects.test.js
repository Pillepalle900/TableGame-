import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FX } from '../js/audio.js';
const src = f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), all = (s, re) => new Set([...s.matchAll(re)].map(m => m[1]));
test('Jedes Spielereignis hat eine Animation', () => {
  const main = src('main'), handled = all(main, /e\.t === '(\w+)'/g);
  for (const t of all(src('rules'), /ev\.push\(\{ t: '(\w+)'/g)) assert.ok(handled.has(t), t);
});
test('Jeder abgespielte Klang existiert und jeder Klang wird benutzt', () => {
  const code = ['main', 'world', 'effects', 'cast', 'scenes', 'ambient'].map(src).join(''), used = all(code, /'(\w+)'/g);
  for (const n of all(code, /(?:play|notice|sound\?\.|#sound)\((?:run, )?'(\w+)'/g)) assert.ok(FX[n], n);
  for (const n of Object.keys(FX)) assert.ok(used.has(n), `unbenutzt: ${n}`);
});
