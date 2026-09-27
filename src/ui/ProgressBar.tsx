import { View } from 'react-native';
import { useTheme } from './useTheme';

export function ProgressBar({ percent, color, height = 6 }: { percent: number; color: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: t.soft, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, percent))}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}
