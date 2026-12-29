/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractEntities } from '../src/domain';
import { markerName, profileIdentity, profileKind, profilePath, visibleBadges } from '../src/profile';
import { createLocale } from '../src/locale';

const linked = {
  people: ['parwaneh', 'love'],
  tags: ['coffee', 'love'],
  places: ['coffee'],
};

test('a profile omits only its own marker, even if a place shares the name', () => {
  assert.deepEqual(visibleBadges(linked, extractEntities('#coffee')),
    ['@parwaneh', '@love', '#love', '&coffee']);
  assert.deepEqual(visibleBadges(linked, extractEntities('@parwaneh')),
    ['@love', '#coffee', '#love', '&coffee']);
  assert.deepEqual(visibleBadges(linked, extractEntities('&coffee')),
    ['@parwaneh', '@love', '#coffee', '#love']);
});

test('a place keeps its marker when its optional display name changes', () => {
  const place = { id: 1, name: 'grandmas_house', displayName: '', description: '' };
  const marker = '&grandmas_house';
  assert.deepEqual(profileIdentity(place), { title: marker, marker });
  assert.deepEqual(profileIdentity({ ...place, displayName: '  خانه مادربزرگ  ' }),
    { title: 'خانه مادربزرگ', marker });
  assert.deepEqual(profileIdentity({ id: 1, name: place.name }), { title: '#grandmas_house', marker: '#grandmas_house' });
});

test('memory badges navigate by marker type', () => {
  for (const [token, kind] of [['&coffee', 'place'], ['#coffee', 'tag'], ['@coffee', 'person']] as const) {
    assert.equal(profileKind(token), kind);
    assert.equal(profilePath(kind), '/' + kind + '-editor');
  }
  assert.equal(profileKind('coffee'), undefined);
});

test('all filters apply to card badges, and clearing restores the original links', () => {
  const filter = extractEntities('@Parwaneh #LOVE &coffee');
  assert.deepEqual(visibleBadges(linked, filter), ['@love', '#coffee']);
  assert.deepEqual(visibleBadges(linked, extractEntities('')),
    ['@parwaneh', '@love', '#coffee', '#love', '&coffee']);
  assert.deepEqual(visibleBadges(extractEntities('@لیلا #قهوه'), extractEntities('#قهوه @لیلا')), []);
});

test('renaming ignores a marker prefix, casing and surrounding whitespace', () => {
  assert.equal(markerName(' @Parwaneh '), markerName('parwaneh'));
  assert.equal(markerName(' #COFFEE '), markerName('coffee'));
  assert.notEqual(markerName('coffee'), markerName('coffee_shop'));
});

test('rename notices localize counts and profile dates use the chosen calendar', () => {
  const persian = createLocale('fa', 'shamsi');
  assert.match(persian.t('profile.renameMany', { count: 283 }), /۲۸۳/);
  assert.match(persian.formatDate(new Date(2026, 2, 21, 12),
    { day: 'numeric', month: 'long', year: 'numeric' }), /۱ فروردین ۱۴۰۵/);
  assert.match(createLocale('de').t('profile.renameOne'), /eine verknüpfte Erinnerung/);
});
