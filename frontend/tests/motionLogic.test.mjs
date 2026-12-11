// The decisions behind list and month motion (src/lib/motionLogic.ts). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshIds, listChanged, travel } from '../src/lib/motionLogic.ts';

const key = (t) => `${t.id}:${t.done ? 1 : 0}`;

test('an unchanged list does not animate', () => {
  const a = [{ id: 1, done: false }, { id: 2, done: true }];
  assert.equal(listChanged(a, a.map((t) => ({ ...t })), key), false);
});

test('a removal, an addition, a move or an edit animates', () => {
  const a = [{ id: 1, done: false }, { id: 2, done: false }];
  assert.equal(listChanged(a, [a[0]], key), true, 'removed');
  assert.equal(listChanged(a, [...a, { id: 3, done: false }], key), true, 'added');
  assert.equal(listChanged(a, [a[1], a[0]], key), true, 'reordered');
  assert.equal(listChanged(a, [a[0], { id: 2, done: true }], key), true, 'edited');
});

test('the first list a view shows is history: nothing is new', () => {
  assert.equal(freshIds(null, [{ id: 1 }, { id: 2 }]).size, 0);
});

test('only ids not seen before are new', () => {
  const fresh = freshIds(new Set([1, 2]), [{ id: 1 }, { id: 2 }, { id: 5 }]);
  assert.deepEqual([...fresh], [5]);
  assert.equal(freshIds(new Set([1]), [{ id: 1 }]).size, 0, 'a removal adds nothing new');
});

test('a month change goes the way of the calendar, across years too', () => {
  assert.equal(travel(new Date(2026, 11, 1), new Date(2027, 0, 1)), 1);
  assert.equal(travel(new Date(2027, 0, 1), new Date(2026, 11, 1)), -1);
  assert.equal(travel(new Date(2026, 11, 1), new Date(2026, 11, 20)), 0);
  assert.equal(travel(new Date(2026, 11, 1), new Date(2026, 9, 1)), -1);
});
