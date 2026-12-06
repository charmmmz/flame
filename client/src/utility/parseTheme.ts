import { ThemeColors } from '../interfaces';

// parse theme in PAB (primary;accent;background) format to theme colors object
export const parsePABToTheme = (themeStr: string): ThemeColors => {
  const [primary, accent, background] = themeStr.split(';');

  return {
    primary,
    accent,
    background,
  };
};

export const parseThemeToPAB = ({
  primary: p,
  accent: a,
  background: b,
}: ThemeColors): string => {
  return `${p};${a};${b}`;
};

export const isDarkBackground = (color: string): boolean => {
  let hex = color?.trim().replace(/^#/, '') ?? '';
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex.replace(/./g, (digit) => digit.repeat(2));
  }
  if (!/^[0-9a-f]{6}$/i.test(hex)) {
    return false;
  }

  const toLinear = (start: number): number => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * toLinear(0) + 0.7152 * toLinear(2) + 0.0722 * toLinear(4);

  // At this luminance black and white have equal contrast with the background.
  return luminance < 0.179;
};
