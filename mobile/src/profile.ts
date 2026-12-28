import type { Entities, Person, Tag } from './domain';

export type ProfileKind = 'person' | 'tag';
export type Profile = Person | Tag;

export function profilePath(kind: ProfileKind) {
  return kind === 'person' ? '/person-editor' : '/tag-editor';
}

export function markerName(value: string) {
  return value.trim().replace(/^[@#]/, '').toLocaleLowerCase();
}

export function visibleBadges(memory: Entities, excluded: Entities) {
  const tokens: string[] = [];
  for (const [field, prefix] of [['people', '@'], ['tags', '#'], ['places', '&']] as const) {
    for (const name of memory[field]) {
      if (!excluded[field].includes(name.toLocaleLowerCase())) tokens.push(prefix + name);
    }
  }
  return tokens;
}
