import { entityColorsByTheme, ThemeName } from './theme';

// Cards have the immutable place marker, but not the database ID.
export function placeColor(theme: ThemeName, name: string) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return entityColor(theme, 'tag', Math.abs(hash) + 1);
}

export function entityColor(theme: ThemeName, kind: 'tag' | 'person', id: number): string {
  if (theme === 'Legacy') {
    const greens = kind === 'tag'
      ? ['#33FF33', '#8CFF8C', '#39D639', '#6BEF6B', '#A0FFA0']
      : ['#70E870', '#4DC94D', '#B4FFB4', '#63D963', '#94EF94'];
    return greens[Math.abs(id - 1) % greens.length];
  }
  const palette = entityColorsByTheme[theme];
  const offset = kind === 'tag' ? 0 : 10;
  return palette[offset + ((Math.abs(id - 1) % 10 + 10) % 10)];
}
