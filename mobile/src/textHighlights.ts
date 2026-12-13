import { TextHighlight } from './domain';

export const DEFAULT_HIGHLIGHT_COLORS = [
  '#FFE58A',
  '#FFB8B8',
  '#B8E6C1',
  '#A9D9F5',
  '#D1BCFF',
  '#FFD0A8',
];

export function normalizeHighlights(
  highlights: readonly TextHighlight[],
  textLength: number,
): TextHighlight[] {
  const sorted = highlights
    .map(highlight => ({
      start: Math.max(0, Math.min(textLength, Math.floor(highlight.start))),
      end: Math.max(0, Math.min(textLength, Math.floor(highlight.end))),
      color: highlight.color.toUpperCase(),
    }))
    .filter(highlight => highlight.end > highlight.start && /^#[\da-f]{6}$/i.test(highlight.color))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const normalized: TextHighlight[] = [];
  for (const highlight of sorted) {
    const previous = normalized[normalized.length - 1];
    const start = Math.max(highlight.start, previous?.end ?? 0);
    if (highlight.end <= start) continue;
    if (previous && previous.end === start && previous.color === highlight.color) {
      previous.end = highlight.end;
    } else {
      normalized.push({ ...highlight, start });
    }
  }
  return normalized;
}

export function applyHighlight(
  highlights: readonly TextHighlight[],
  start: number,
  end: number,
  color: string,
  textLength: number,
): TextHighlight[] {
  const selectionStart = Math.max(0, Math.min(textLength, Math.floor(start)));
  const selectionEnd = Math.max(selectionStart, Math.min(textLength, Math.floor(end)));
  if (selectionEnd <= selectionStart) return normalizeHighlights(highlights, textLength);

  const remaining = normalizeHighlights(highlights, textLength).flatMap(highlight => {
    if (highlight.end <= selectionStart || highlight.start >= selectionEnd) return [highlight];
    return [
      ...(highlight.start < selectionStart
        ? [{ ...highlight, end: selectionStart }]
        : []),
      ...(highlight.end > selectionEnd
        ? [{ ...highlight, start: selectionEnd }]
        : []),
    ];
  });
  return normalizeHighlights(
    [...remaining, { start: selectionStart, end: selectionEnd, color }],
    textLength,
  );
}

export function removeHighlight(
  highlights: readonly TextHighlight[],
  start: number,
  end: number,
  textLength: number,
): TextHighlight[] {
  const selectionStart = Math.max(0, Math.min(textLength, Math.floor(start)));
  const selectionEnd = Math.max(selectionStart, Math.min(textLength, Math.floor(end)));
  return normalizeHighlights(highlights, textLength).flatMap(highlight => {
    if (highlight.end <= selectionStart || highlight.start >= selectionEnd) return [highlight];
    return [
      ...(highlight.start < selectionStart
        ? [{ ...highlight, end: selectionStart }]
        : []),
      ...(highlight.end > selectionEnd
        ? [{ ...highlight, start: selectionEnd }]
        : []),
    ];
  });
}

export function updateHighlightsForTextChange(
  previousText: string,
  nextText: string,
  highlights: readonly TextHighlight[],
): TextHighlight[] {
  if (previousText === nextText) return normalizeHighlights(highlights, nextText.length);

  let prefix = 0;
  while (
    prefix < previousText.length &&
    prefix < nextText.length &&
    previousText[prefix] === nextText[prefix]
  ) prefix += 1;

  let suffix = 0;
  while (
    suffix < previousText.length - prefix &&
    suffix < nextText.length - prefix &&
    previousText[previousText.length - suffix - 1] === nextText[nextText.length - suffix - 1]
  ) suffix += 1;

  const previousChangeEnd = previousText.length - suffix;
  const nextChangeEnd = nextText.length - suffix;
  const insertedLength = nextChangeEnd - prefix;
  const removedLength = previousChangeEnd - prefix;
  const lengthDelta = insertedLength - removedLength;
  const current = normalizeHighlights(highlights, previousText.length);

  if (removedLength === 0) {
    return normalizeHighlights(current.map(highlight => {
      if (prefix <= highlight.start) return { ...highlight, start: highlight.start + insertedLength, end: highlight.end + insertedLength };
      if (prefix < highlight.end) return { ...highlight, end: highlight.end + insertedLength };
      return highlight;
    }), nextText.length);
  }

  return normalizeHighlights(current.flatMap(highlight => {
    if (highlight.end <= prefix) return [highlight];
    if (highlight.start >= previousChangeEnd) {
      return [{ ...highlight, start: highlight.start + lengthDelta, end: highlight.end + lengthDelta }];
    }
    return [
      ...(highlight.start < prefix
        ? [{ ...highlight, end: prefix }]
        : []),
      ...(highlight.end > previousChangeEnd
        ? [{
            ...highlight,
            start: nextChangeEnd,
            end: highlight.end + lengthDelta,
          }]
        : []),
    ];
  }), nextText.length);
}

export function trimHighlights(text: string, highlights: readonly TextHighlight[]) {
  const trimmed = text.trim();
  const startOffset = text.length - text.trimStart().length;
  return {
    text: trimmed,
    highlights: normalizeHighlights(highlights.map(highlight => ({
      ...highlight,
      start: highlight.start - startOffset,
      end: highlight.end - startOffset,
    })), trimmed.length),
  };
}

export function splitHighlightedText(text: string, highlights: readonly TextHighlight[]) {
  const normalized = normalizeHighlights(highlights, text.length);
  const segments: { text: string; color?: string }[] = [];
  let cursor = 0;
  for (const highlight of normalized) {
    if (highlight.start > cursor) segments.push({ text: text.slice(cursor, highlight.start) });
    segments.push({ text: text.slice(highlight.start, highlight.end), color: highlight.color });
    cursor = highlight.end;
  }
  if (cursor < text.length || segments.length === 0) {
    segments.push({ text: text.slice(cursor) });
  }
  return segments;
}

function relativeLuminance(color: string) {
  const channels = color.slice(1).match(/.{2}/g)?.map(channel => parseInt(channel, 16) / 255) ?? [0, 0, 0];
  const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function getHighlightTextColor(background: string) {
  const luminance = relativeLuminance(background);
  const blackContrast = (luminance + 0.05) / 0.05;
  const whiteContrast = 1.05 / (luminance + 0.05);
  return blackContrast >= whiteContrast ? '#111111' : '#FFFFFF';
}

export function createReadableColorChoices() {
  const choices: string[] = [];
  for (let hue = 0; hue < 360; hue += 20) {
    for (const lightness of [78, 88]) {
      const saturation = 72;
      const chroma = (1 - Math.abs(2 * lightness / 100 - 1)) * saturation / 100;
      const section = hue / 60;
      const x = chroma * (1 - Math.abs(section % 2 - 1));
      const [red, green, blue] = section < 1
        ? [chroma, x, 0]
        : section < 2
          ? [x, chroma, 0]
          : section < 3
            ? [0, chroma, x]
            : section < 4
              ? [0, x, chroma]
              : section < 5
                ? [x, 0, chroma]
                : [chroma, 0, x];
      const match = lightness / 100 - chroma / 2;
      const toHex = (value: number) => Math.round((value + match) * 255).toString(16).padStart(2, '0');
      choices.push(`#${toHex(red)}${toHex(green)}${toHex(blue)}`.toUpperCase());
    }
  }
  return choices;
}
