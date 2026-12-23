import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, fxText } from '../js/data.js';
test('Jede Karte hat einen Wirkungstext', () => {
  for (const c of [...CARDS.chest, ...CARDS.chance]) assert.ok(fxText(c.fx) && !/undefined|NaN/.test(fxText(c.fx)), c.x);
});
