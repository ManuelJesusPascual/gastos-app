import { useApp } from '@/store/app';
import { THEMES, type Theme } from './theme';

export function useTheme(): Theme {
  return THEMES[useApp((s) => s.theme)];
}
