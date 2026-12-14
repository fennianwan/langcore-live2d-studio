import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseForms, parseLaserEyes } from '../src/characters/packEffects.ts';
import { resolveNextFormId } from '../src/characters/forms.ts';
import { parseRemoteCharacterPack } from '../src/packages/githubPackageRepo.ts';
import { parseGitHubRepoSpec } from '../src/accessories/githubAccessoryRepo.ts';

test('form cycles skip missing packs and stop when no alternate is installed', () => {
  const pack = { id: 'first', forms: ['first', 'missing', 'third'] };
  assert.equal(resolveNextFormId(pack, id => id === 'third'), 'third');
  assert.equal(resolveNextFormId(pack, () => false), null);
  assert.equal(resolveNextFormId({ id: 'single' }, () => true), null);
  assert.throws(() => parseForms(['first', 'first'], 'first', 'pack'));
  assert.throws(() => parseForms(['a', 'b'], 'first', 'pack'));
});

test('default laser switch is strictly boolean and mask eye positions are finite', () => {
  const base = { color: '#ff0000', glow: '#ff8800', core: '#ffffff' };
  assert.equal(parseLaserEyes({ ...base, defaultOn: true }, 'pack').defaultOn, true);
  assert.equal(parseLaserEyes(base, 'pack').defaultOn, undefined);
  assert.throws(() => parseLaserEyes({ ...base, defaultOn: 'true' }, 'pack'));
  assert.throws(() => parseLaserEyes({ ...base, color: 'red' }, 'pack'));
  assert.throws(() => parseLaserEyes({ ...base, maskPart: 'mask' }, 'pack'));
  assert.throws(() => parseLaserEyes({ ...base, maskPart: 'mask', maskEyes: { L: [NaN, 2], R: [3, 4] } }, 'pack'));
});

test('remote dual forms remain in their own repository namespace and preserve default lasers', () => {
  const repo = parseGitHubRepoSpec('fennianwan/langcore-live2d-studio');
  const root = 'https://raw.githubusercontent.com/fennianwan/langcore-live2d-studio/main';
  const ids = ['bamboo_sage', 'bamboo_sage_kobe'];
  const packs = ids.map(id => parseRemoteCharacterPack(
    JSON.parse(readFileSync(new URL(`../public/characters/${id}/pack.json`, import.meta.url), 'utf8')),
    { repo, packPath: `public/characters/${id}/pack.json`, manifestBaseUrl: root, assetBaseUrl: root }
  ));
  const expected = ids.map(id => `gh:${repo.spec}:${id}`);
  assert.deepEqual(packs[0].forms, expected);
  assert.deepEqual(packs[1].forms, expected);
  assert.equal(resolveNextFormId(packs[0], id => expected.includes(id)), packs[1].id);
  assert.equal(packs[1].laserEyes.defaultOn, true);
  for (const pack of packs) assert.equal(pack.license, 'CC0-1.0');
});
