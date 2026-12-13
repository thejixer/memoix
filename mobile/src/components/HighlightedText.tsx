import { Text, TextProps } from 'react-native';
import { TextHighlight } from '../domain';
import { getHighlightTextColor, splitHighlightedText } from '../textHighlights';

export default function HighlightedText({
  text,
  highlights,
  ...props
}: Omit<TextProps, 'children'> & { text: string; highlights: readonly TextHighlight[] }) {
  return (
    <Text {...props}>
      {splitHighlightedText(text, highlights).map((segment, index) => (
        <Text
          key={`${index}-${segment.color ?? 'plain'}`}
          style={segment.color ? {
            backgroundColor: segment.color,
            color: getHighlightTextColor(segment.color),
          } : undefined}
        >
          {segment.text}
        </Text>
      ))}
    </Text>
  );
}
