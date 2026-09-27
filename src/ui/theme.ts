// Tokens de color de los cuatro temas del diseño. Ningún componente usa colores escritos a mano:
// todos salen de aquí a través de useTheme().

export type ThemeName = 'salvia' | 'arena' | 'pizarra' | 'lavanda';

export type Theme = {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  primary: string;
  onPrimary: string;
  soft: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  negative: string;
  scrim: string;
  /** Colores del anillo y de la lista de Estadísticas, por orden. */
  chart: [string, string, string, string, string];
};

export const THEMES: Record<ThemeName, Theme> = {
  salvia: {
    bg: '#EDF1EC', surface: '#FFFFFF', ink: '#18211C', muted: '#56615A', line: '#D3DCD5', primary: '#1F5C4A', onPrimary: '#FFFFFF',
    soft: '#D9E7DF', income: '#2F6690', incomeSoft: '#DCE7F0', expense: '#D9822B', expenseSoft: '#F8E3CC', negative: '#B4400F',
    scrim: '#2B3530', chart: ['#1F5C4A', '#D9822B', '#2F6690', '#8FB8A5', '#C9C3B6'],
  },
  arena: {
    bg: '#F5F0E8', surface: '#FFFCF7', ink: '#221D17', muted: '#6A6158', line: '#E2D9CB', primary: '#221D17', onPrimary: '#F5F0E8',
    soft: '#EAE2D4', income: '#2F6690', incomeSoft: '#DDE6EE', expense: '#C96A2E', expenseSoft: '#F4DCC8', negative: '#A63A0C',
    scrim: '#3A332B', chart: ['#221D17', '#C96A2E', '#2F6690', '#E0B48E', '#CFC6B8'],
  },
  pizarra: {
    bg: '#EDF1F5', surface: '#FFFFFF', ink: '#16202B', muted: '#56626F', line: '#D5DDE5', primary: '#1E3A5F', onPrimary: '#FFFFFF',
    soft: '#DCE5EF', income: '#1F7A8C', incomeSoft: '#D6EEF1', expense: '#E07B3C', expenseSoft: '#FBE3D2', negative: '#B4400F',
    scrim: '#26303B', chart: ['#1E3A5F', '#E07B3C', '#1F7A8C', '#8FB0D0', '#C8CFD8'],
  },
  lavanda: {
    bg: '#EEF0FB', surface: '#FFFFFF', ink: '#1B1A33', muted: '#585677', line: '#D5D3E6', primary: '#4338CA', onPrimary: '#FFFFFF',
    soft: '#E6E1FF', income: '#1E5AA8', incomeSoft: '#D8E8FF', expense: '#E07B3C', expenseSoft: '#FFE3D3', negative: '#C2410C',
    scrim: '#3A3950', chart: ['#4338CA', '#E07B3C', '#1E5AA8', '#A5A0F0', '#CFCBE0'],
  },
};

export const THEME_LABELS: Record<ThemeName, string> = { salvia: 'Salvia', arena: 'Arena', pizarra: 'Pizarra', lavanda: 'Lavanda' };

/** Colores de las categorías (fondo suave + trazo del icono), iguales en todos los temas. */
export const CATEGORY_COLORS: Record<string, { bg: string; fg: string; ring: string }> = {
  orange: { bg: '#FFE3D3', fg: '#9A3412', ring: '#C2410C' },
  indigo: { bg: '#E6E1FF', fg: '#3730A3', ring: '#4338CA' },
  blue: { bg: '#D8E8FF', fg: '#1E4E8C', ring: '#1E5AA8' },
  yellow: { bg: '#FFF1C2', fg: '#854D0E', ring: '#A16207' },
  pink: { bg: '#FFE4EC', fg: '#9D174D', ring: '#BE185D' },
  green: { bg: '#DDF3EC', fg: '#0F5F4F', ring: '#0F766E' },
  gray: { bg: '#ECEBE7', fg: '#4B5250', ring: '#57534E' },
};

export function categoryColor(key: string) {
  return CATEGORY_COLORS[key] ?? CATEGORY_COLORS.gray;
}

/** Tipografía: Bricolage Grotesque incluida en la app. */
export const FONT = {
  regular: 'BricolageGrotesque_400Regular',
  medium: 'BricolageGrotesque_500Medium',
  semibold: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
  extrabold: 'BricolageGrotesque_800ExtraBold',
} as const;

export type Weight = keyof typeof FONT;

/** Escala del diseño: titular 88, título 30, nombre 16, texto 15, etiqueta 12 en mayúsculas. */
export const TYPE = { headline: 88, title: 30, name: 16, body: 15, label: 12 } as const;
