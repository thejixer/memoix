import Svg, { G, Path } from 'react-native-svg';
import { palettes, paths, rotation } from '../../assets/journal.json';
import { useTheme } from '../theme';

const layers = Object.keys(paths) as (keyof typeof paths)[];

export default function JournalMark() {
  const { themeName } = useTheme();
  const palette = palettes[themeName];
  return (
    <Svg width="100%" height="100%" viewBox="18 18 72 72">
      <G transform={`rotate(${rotation} 54 54)`}>
        {layers.map(layer => <Path key={layer} d={paths[layer]} fill={palette[layer]} />)}
      </G>
    </Svg>
  );
}
