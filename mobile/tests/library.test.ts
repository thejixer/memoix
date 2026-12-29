/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { libraryOrder, normalizeLibrarySearch } from '../src/library';
import { entityColor, placeColor } from '../src/entityColors';

test('library searches accept marker prefixes and whitespace', () => {
  assert.equal(normalizeLibrarySearch(' @Alex '), 'Alex');
  assert.equal(normalizeLibrarySearch(' #coffee '), 'coffee');
  assert.equal(normalizeLibrarySearch(' &grandmas_house '), 'grandmas_house');
  assert.equal(normalizeLibrarySearch('&خانه'), 'خانه');
  assert.equal(normalizeLibrarySearch(' Tea & Coffee '), 'Tea & Coffee');
  assert.equal(normalizeLibrarySearch(' # '), '');
  assert.equal(normalizeLibrarySearch('لیلا'), 'لیلا');
});

test('library orders include stable ID tie breaking', () => {
  assert.equal(libraryOrder('most', 't.name', 't.id'), 'memory_count DESC, t.name COLLATE NOCASE ASC, t.id ASC');
  assert.equal(libraryOrder('least', 't.name', 't.id'), 'memory_count ASC, t.name COLLATE NOCASE ASC, t.id ASC');
  assert.equal(libraryOrder('za', 't.name', 't.id'), 't.name COLLATE NOCASE DESC, t.id ASC');
  assert.equal(libraryOrder('az', 't.name', 't.id'), 't.name COLLATE NOCASE ASC, t.id ASC');
});

test('entity colors remain stable within each theme and kind', () => {
  for (const theme of ['Dark', 'Light', 'Legacy', 'Pink'] as const) {
    assert.equal(entityColor(theme, 'tag', 23), entityColor(theme, 'tag', 23));
    assert.notEqual(entityColor(theme, 'tag', 23), entityColor(theme, 'person', 23));
    assert.equal(placeColor(theme, 'home'), placeColor(theme, 'home'));
    assert.match(placeColor(theme, 'خانه'), /^#[a-f0-9]{6}$/i);
  }
});
