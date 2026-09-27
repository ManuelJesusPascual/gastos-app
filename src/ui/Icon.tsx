import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Iconos de trazo del diseño (viewBox 24×24). Los de categoría se guardan por nombre en la base.

const ICONS = {
  home: <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: <Path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  pie: (
    <>
      <Path d="M21 12A9 9 0 1 1 12 3v9z" />
      <Path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
    </>
  ),
  gear: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
    </>
  ),
  cart: (
    <>
      <Circle cx="9" cy="20" r="1.5" />
      <Circle cx="18" cy="20" r="1.5" />
      <Path d="M3 4h2l2.4 11h11.2L21 8H6.2" />
    </>
  ),
  work: (
    <>
      <Rect x="3" y="7" width="18" height="13" rx="2" />
      <Path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18" />
    </>
  ),
  bus: (
    <>
      <Rect x="5" y="3" width="14" height="14" rx="3" />
      <Path d="M5 11h14M8 21l2-4M16 21l-2-4" />
    </>
  ),
  ticket: (
    <>
      <Path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" />
      <Path d="M14 7v10" />
    </>
  ),
  laptop: (
    <>
      <Rect x="4" y="5" width="16" height="11" rx="1" />
      <Path d="M2 19h20" />
    </>
  ),
  heart: <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  gift: <Path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7S10 3 7.5 3a2 2 0 0 0 0 4M12 7s2-4 4.5-4a2 2 0 0 1 0 4" />,
  percent: (
    <>
      <Path d="M19 5 5 19" />
      <Circle cx="7" cy="7" r="2.5" />
      <Circle cx="17" cy="17" r="2.5" />
    </>
  ),
  tag: (
    <>
      <Path d="M3 12V4h8l10 10-8 8z" />
      <Circle cx="7.5" cy="7.5" r="1.5" />
    </>
  ),
  pulse: <Path d="M3 12h4l3-8 4 16 3-8h4" />,
  paw: (
    <>
      <Circle cx="7" cy="9" r="1.8" />
      <Circle cx="12" cy="6" r="1.8" />
      <Circle cx="17" cy="9" r="1.8" />
      <Path d="M12 12c-3 0-5.5 3.5-5.5 6 0 1.5 1.5 2 3 1.5s1.7-.5 2.5-.5 1 .1 2.5.5 3 0 3-1.5c0-2.5-2.5-6-5.5-6z" />
    </>
  ),
  coffee: <Path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3" />,
  plane: <Path d="M10.5 13.5 3 11l1.5-1.5 7.5 1 4-4.5a2 2 0 0 1 3 3l-4.5 4 1 7.5L14 22l-2.5-7.5L8 18v3l-1.5 1-1-3.5L2 17.5 3 16h3z" />,
  book: <Path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zM4 19.5A1.5 1.5 0 0 0 5.5 21H20" />,
  shirt: <Path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z" />,
  bolt: <Path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  dots: <Path d="M5 12h.01M12 12h.01M19 12h.01" />,
  search: (
    <>
      <Circle cx="11" cy="11" r="7" />
      <Path d="m20 20-3.5-3.5" />
    </>
  ),
  chevronDown: <Path d="m6 9 6 6 6-6" />,
  chevronLeft: <Path d="m15 6-6 6 6 6" />,
  chevronRight: <Path d="m9 6 6 6-6 6" />,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  calendar: (
    <>
      <Rect x="3" y="5" width="18" height="16" rx="2" />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  pencil: <Path d="M4 20h4L19 9l-4-4L4 16z" />,
  phone: (
    <>
      <Rect x="6" y="2" width="12" height="20" rx="2" />
      <Path d="M11 18h2" />
    </>
  ),
  repeat: <Path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />,
  target: (
    <>
      <Circle cx="12" cy="12" r="8" />
      <Circle cx="12" cy="12" r="4" />
    </>
  ),
  card: (
    <>
      <Rect x="3" y="6" width="18" height="13" rx="2" />
      <Path d="M3 10h18M16 14h2" />
    </>
  ),
  palette: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Circle cx="8" cy="10" r="1" />
      <Circle cx="12" cy="7.5" r="1" />
      <Circle cx="16" cy="10" r="1" />
      <Path d="M12 21a2 2 0 0 1 0-4h2a3 3 0 0 0 3-3" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <Path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  upload: (
    <>
      <Path d="M12 15V3M7 8l5-5 5 5" />
      <Path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </>
  ),
  download: (
    <>
      <Path d="M12 3v12M7 10l5 5 5-5" />
      <Path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </>
  ),
  sheet: (
    <>
      <Rect x="4" y="3" width="16" height="18" rx="2" />
      <Path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  lock: (
    <>
      <Rect x="5" y="11" width="14" height="10" rx="2" />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  file: (
    <>
      <Path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <Path d="M14 3v6h6" />
    </>
  ),
  warning: (
    <>
      <Path d="M12 3 2 20h20z" />
      <Path d="M12 10v4M12 17h.01" />
    </>
  ),
  rules: <Path d="M4 6h16M4 12h10M4 18h6" />,
  trash: <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  check: <Path d="m5 12 5 5 9-10" />,
  wallet: (
    <>
      <Rect x="3" y="6" width="18" height="14" rx="2" />
      <Path d="M3 10h18M16 15h2M6 6l9-3 1 3" />
    </>
  ),
} as const;

export type IconName = keyof typeof ICONS;

export const CATEGORY_ICONS: IconName[] = [
  'cart', 'home', 'bus', 'ticket', 'heart', 'gift', 'laptop', 'work', 'percent', 'tag', 'pulse',
  'paw', 'coffee', 'plane', 'book', 'shirt', 'bolt', 'phone', 'card', 'dots',
];

export function Icon({ name, size = 22, color, strokeWidth = 1.8 }: { name: string; size?: number; color: string; strokeWidth?: number }) {
  const shape = ICONS[name as IconName] ?? ICONS.dots;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {shape}
    </Svg>
  );
}
