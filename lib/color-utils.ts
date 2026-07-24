export interface RgbaColor {
  alpha: number;
  blue: number;
  green: number;
  red: number;
}

export type ColorFormat = "hex" | "rgb" | "hsl";

const HEX_COLOR = /^#([0-9a-f]{3,8})$/i;
const RGB_COLOR =
  /^rgba?\(\s*([+-]?(?:\d*\.)?\d+)\s*,\s*([+-]?(?:\d*\.)?\d+)\s*,\s*([+-]?(?:\d*\.)?\d+)(?:\s*,\s*([+-]?(?:\d*\.)?\d+))?\s*\)$/i;
const HSL_COLOR =
  /^hsla?\(\s*([+-]?(?:\d*\.)?\d+)(?:deg)?\s*,\s*([+-]?(?:\d*\.)?\d+)%\s*,\s*([+-]?(?:\d*\.)?\d+)%(?:\s*,\s*([+-]?(?:\d*\.)?\d+))?\s*\)$/i;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function byteToHex(value: number): string {
  return Math.round(clamp(value, 0, 255))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

function hslToRgb(hue: number, saturation: number, lightness: number) {
  const normalizedHue = ((hue % 360) + 360) % 360;
  const normalizedSaturation = clamp(saturation / 100, 0, 1);
  const normalizedLightness = clamp(lightness / 100, 0, 1);
  const chroma =
    (1 - Math.abs(2 * normalizedLightness - 1)) * normalizedSaturation;
  const segment = normalizedHue / 60;
  const intermediate = chroma * (1 - Math.abs((segment % 2) - 1));
  const [red, green, blue] =
    segment < 1
      ? [chroma, intermediate, 0]
      : segment < 2
        ? [intermediate, chroma, 0]
        : segment < 3
          ? [0, chroma, intermediate]
          : segment < 4
            ? [0, intermediate, chroma]
            : segment < 5
              ? [intermediate, 0, chroma]
              : [chroma, 0, intermediate];
  const match = normalizedLightness - chroma / 2;

  return {
    blue: (blue + match) * 255,
    green: (green + match) * 255,
    red: (red + match) * 255,
  };
}

function rgbToHsl({ blue, green, red }: RgbaColor) {
  const normalizedRed = red / 255;
  const normalizedGreen = green / 255;
  const normalizedBlue = blue / 255;
  const maximum = Math.max(normalizedRed, normalizedGreen, normalizedBlue);
  const minimum = Math.min(normalizedRed, normalizedGreen, normalizedBlue);
  const delta = maximum - minimum;
  const lightness = (maximum + minimum) / 2;
  let hue = 0;

  if (delta !== 0) {
    if (maximum === normalizedRed) {
      hue = 60 * (((normalizedGreen - normalizedBlue) / delta) % 6);
    } else if (maximum === normalizedGreen) {
      hue = 60 * ((normalizedBlue - normalizedRed) / delta + 2);
    } else {
      hue = 60 * ((normalizedRed - normalizedGreen) / delta + 4);
    }
  }

  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  return {
    hue: (hue + 360) % 360,
    lightness: lightness * 100,
    saturation: saturation * 100,
  };
}

export function parseColor(value: string): RgbaColor | null {
  const normalized = value.trim();
  if (normalized.toLowerCase() === "transparent") {
    return { alpha: 0, blue: 0, green: 0, red: 0 };
  }

  const hexMatch = normalized.match(HEX_COLOR);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((character) => character.repeat(2))
        .join("");
    }
    if (hex.length !== 6 && hex.length !== 8) return null;
    return {
      red: Number.parseInt(hex.slice(0, 2), 16),
      green: Number.parseInt(hex.slice(2, 4), 16),
      blue: Number.parseInt(hex.slice(4, 6), 16),
      alpha:
        hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1,
    };
  }

  const rgbMatch = normalized.match(RGB_COLOR);
  if (rgbMatch) {
    const red = Number(rgbMatch[1]);
    const green = Number(rgbMatch[2]);
    const blue = Number(rgbMatch[3]);
    const alpha = rgbMatch[4] === undefined ? 1 : Number(rgbMatch[4]);
    if (
      [red, green, blue, alpha].some((channel) => !Number.isFinite(channel)) ||
      red < 0 ||
      red > 255 ||
      green < 0 ||
      green > 255 ||
      blue < 0 ||
      blue > 255 ||
      alpha < 0 ||
      alpha > 1
    ) {
      return null;
    }
    return { alpha, blue, green, red };
  }

  const hslMatch = normalized.match(HSL_COLOR);
  if (hslMatch) {
    const hue = Number(hslMatch[1]);
    const saturation = Number(hslMatch[2]);
    const lightness = Number(hslMatch[3]);
    const alpha = hslMatch[4] === undefined ? 1 : Number(hslMatch[4]);
    if (
      [hue, saturation, lightness, alpha].some(
        (channel) => !Number.isFinite(channel),
      ) ||
      saturation < 0 ||
      saturation > 100 ||
      lightness < 0 ||
      lightness > 100 ||
      alpha < 0 ||
      alpha > 1
    ) {
      return null;
    }
    return { ...hslToRgb(hue, saturation, lightness), alpha };
  }

  return null;
}

export function isValidThemeColor(value: unknown): value is string {
  return typeof value === "string" && parseColor(value) !== null;
}

export function formatColor(
  color: RgbaColor,
  format: ColorFormat,
): string {
  if (format === "rgb") {
    const channels = `${Math.round(color.red)}, ${Math.round(
      color.green,
    )}, ${Math.round(color.blue)}`;
    return color.alpha < 1
      ? `rgba(${channels}, ${Number(color.alpha.toFixed(2))})`
      : `rgb(${channels})`;
  }

  if (format === "hsl") {
    const hsl = rgbToHsl(color);
    const channels = `${Math.round(hsl.hue)}, ${Math.round(
      hsl.saturation,
    )}%, ${Math.round(hsl.lightness)}%`;
    return color.alpha < 1
      ? `hsla(${channels}, ${Number(color.alpha.toFixed(2))})`
      : `hsl(${channels})`;
  }

  const alpha = color.alpha < 1 ? byteToHex(color.alpha * 255) : "";
  return `#${byteToHex(color.red)}${byteToHex(color.green)}${byteToHex(
    color.blue,
  )}${alpha}`;
}

export function convertColor(
  value: string,
  format: ColorFormat,
): string | null {
  const parsed = parseColor(value);
  return parsed ? formatColor(parsed, format) : null;
}

function composite(foreground: RgbaColor, background: RgbaColor): RgbaColor {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
  if (alpha === 0) return { alpha: 0, blue: 0, green: 0, red: 0 };

  return {
    alpha,
    red:
      (foreground.red * foreground.alpha +
        background.red * background.alpha * (1 - foreground.alpha)) /
      alpha,
    green:
      (foreground.green * foreground.alpha +
        background.green * background.alpha * (1 - foreground.alpha)) /
      alpha,
    blue:
      (foreground.blue * foreground.alpha +
        background.blue * background.alpha * (1 - foreground.alpha)) /
      alpha,
  };
}

function relativeLuminance(color: RgbaColor): number {
  const channel = (value: number) => {
    const normalized = value / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };

  return (
    0.2126 * channel(color.red) +
    0.7152 * channel(color.green) +
    0.0722 * channel(color.blue)
  );
}

export function getContrastRatio(
  foregroundValue: string,
  backgroundValue: string,
): number | null {
  const foreground = parseColor(foregroundValue);
  const background = parseColor(backgroundValue);
  if (!foreground || !background) return null;

  const opaqueBackground = composite(background, {
    alpha: 1,
    blue: 255,
    green: 255,
    red: 255,
  });
  const opaqueForeground = composite(foreground, opaqueBackground);
  const foregroundLuminance = relativeLuminance(opaqueForeground);
  const backgroundLuminance = relativeLuminance(opaqueBackground);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}
