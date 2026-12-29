import type { Entities, Person, Place, Tag } from './domain';

export type ProfileKind = 'person' | 'tag' | 'place';
export type Profile = Person | Tag | Place;

export function profileKind(token: string): ProfileKind | undefined {
  if (token.startsWith('@')) return 'person';
  if (token.startsWith('#')) return 'tag';
  if (token.startsWith('&')) return 'place';
}

export function profilePath(kind: ProfileKind) {
  return `/${kind}-editor` as const;
}

export function profileIdentity(profile: Profile) {
  if ('mentionKey' in profile) {
    const marker = '@' + profile.mentionKey;
    return { marker, title: profile.fullName.trim() || marker };
  }
  if ('displayName' in profile) {
    const marker = '&' + profile.name;
    return { marker, title: profile.displayName.trim() || marker };
  }
  const marker = '#' + profile.name;
  return { marker, title: marker };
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
