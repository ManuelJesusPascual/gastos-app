import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { FONT, type Weight } from './theme';
import { useTheme } from './useTheme';

type Props = TextProps & {
  size?: number;
  weight?: Weight;
  color?: string;
  /** Etiqueta en mayúsculas con espaciado (12 px en el diseño). */
  caps?: boolean;
  align?: TextStyle['textAlign'];
};

/** Texto con Bricolage Grotesque. Crece con el tamaño de letra del sistema (con tope para no romper la pantalla). */
export function Text({ size = 15, weight = 'regular', color, caps, align, style, ...rest }: Props) {
  const t = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={size >= 40 ? 1.2 : 1.6}
      {...rest}
      style={[
        { fontFamily: FONT[weight], fontSize: size, color: color ?? t.ink, textAlign: align },
        caps && { textTransform: 'uppercase', letterSpacing: 1.2 },
        style,
      ]}
    />
  );
}
