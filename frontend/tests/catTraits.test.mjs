// Reading the coat field into the character's traits (src/lib/catTraits.ts). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAMED_COATS, eyesFromText, furFromText, traitsFromText } from '../src/lib/catTraits.ts';

const coat = (t) => { const r = traitsFromText(t); return r && `${r.coat} ${r.pattern}`; };

test('each supported coat is recognised from the ways people write it', () => {
  const cases = {
    'black solid': ['Black', 'solid black', 'Bombay'],
    'white solid': ['White', 'all white, pink nose'],
    'gray solid': ['Grey', 'gray', 'Russian blue', 'silver'],
    'cream solid': ['Cream', 'buff'],
    'brown tabby': ['Brown tabby', 'Tabby', 'mackerel tabby, short hair', 'brown'],
    'orange tabby': ['orange tabby', 'Ginger', 'marmalade', 'red tabby'],
    'gray tabby': ['grey tabby', 'silver tabby'],
    'black tuxedo': ['Tuxedo', 'Black and white', 'black & white', 'black with white socks'],
    'orange tuxedo': ['orange and white'],
    'black calico': ['Calico', 'tricolor'],
    'gray calico': ['dilute calico'],
    'black tortoiseshell': ['Tortoiseshell', 'tortie', 'Torbie (tortie tabby)'],
    'brown colorpoint': ['Colorpoint', 'colourpoint', 'Seal point Siamese', 'Ragdoll', 'Himalayan'],
    'gray colorpoint': ['Blue point'],
    'orange colorpoint': ['flame point'],
  };
  for (const [want, texts] of Object.entries(cases)) for (const t of texts) assert.equal(coat(t), want, t);
});

test('every named coat on the landing page reads back as itself', () => {
  for (const c of NAMED_COATS) assert.deepEqual(traitsFromText(c.text), c.traits, c.text);
});

test('no coat, or one it cannot place, is null (the plain fallback)', () => {
  for (const t of ['', '   ', null, undefined, 'Domestic shorthair', 'unsure']) assert.equal(traitsFromText(t), null, String(t));
});

test('eye phrases never decide the coat, and stripes survive white patches', () => {
  assert.equal(coat('White, blue eyes'), 'white solid');
  assert.equal(coat('black, green-eyed'), 'black solid');
  assert.equal(coat('eyes: blue'), null);
  assert.equal(coat('Brown tabby with white chest'), 'brown tabby');
});

test('eye colour: named, odd, or the coat’s usual', () => {
  assert.deepEqual(eyesFromText('Seal point, blue eyes'), ['blue', 'blue']);
  assert.deepEqual(eyesFromText('tabby, eyes: green'), ['green', 'green']);
  assert.deepEqual(eyesFromText('brown eyes'), ['brown', 'brown']);
  assert.deepEqual(eyesFromText('white, odd-eyed'), ['blue', 'amber']);
  assert.equal(eyesFromText('Brown tabby'), null);
  assert.deepEqual(traitsFromText('Colorpoint').eyes, ['blue', 'blue']);
  assert.deepEqual(traitsFromText('Gray').eyes, ['green', 'green']);
  assert.deepEqual(traitsFromText('Brown tabby').eyes, ['amber', 'amber']);
});

test('fur, ears, tail and body are read when given, standard otherwise', () => {
  assert.equal(furFromText('Brown tabby, short hair'), 'short');
  assert.equal(furFromText('medium hair'), 'medium');
  assert.equal(furFromText('Long-haired tabby'), 'long');
  const fold = traitsFromText('grey Scottish fold, round, bobtail');
  assert.deepEqual([fold.ears, fold.tail, fold.body], ['folded', 'short', 'round']);
  const ragdoll = traitsFromText('Ragdoll');
  assert.deepEqual([ragdoll.fur, ragdoll.tail], ['long', 'fluffy'], 'long fur brings a fluffy tail');
  const ears = traitsFromText('black, rounded ears, slim');
  assert.deepEqual([ears.ears, ears.body], ['rounded', 'slim'], 'rounded ears are not a round body');
  const plain = traitsFromText('Brown tabby');
  assert.deepEqual([plain.fur, plain.ears, plain.tail, plain.body], ['short', 'standard', 'standard', 'standard']);
});
