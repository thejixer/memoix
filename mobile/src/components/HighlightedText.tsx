import { Text, TextProps } from 'react-native';
import { TextHighlight } from '../domain';
import { getHighlightTextColor, splitHighlightedText } from '../textHighlights';

function translucentColor(color: string) {
  const red = parseInt(color.slice(1, 3), 16);
  const green = parseInt(color.slice(3, 5), 16);
  const blue = parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, 0.5)`;
}

export default function HighlightedText({
  text,
  highlights,
  backgroundOnly = false,
  padHighlights = true,
  ...props
}: Omit<TextProps, 'children'> & { text: string; highlights: readonly TextHighlight[]; backgroundOnly?: boolean; padHighlights?: boolean }) {
  return (
    <Text {...props}>
      {splitHighlightedText(text, highlights).map((segment, index) => (
        <Text
          key={`${index}-${segment.color ?? 'plain'}`}
          style={segment.color ? {
            backgroundColor: backgroundOnly ? translucentColor(segment.color) : segment.color,
            color: backgroundOnly ? 'transparent' : getHighlightTextColor(segment.color),
          } : undefined}
        >
          {segment.color && !backgroundOnly && padHighlights ? `\u200A${segment.text}\u200A` : segment.text}
        </Text>
      ))}
    </Text>
  );
}
