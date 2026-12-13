import { TinyColor } from '@ctrl/tinycolor';

/**
 * Color utilities for CSS generation from theme constants.
 * Converts HSL / CSS colors, computes WCAG contrast foregrounds, and generates brand-accent variations.
 */

export interface HslColor {
  h: number;
  l: number;
  s: number;
}

const DEFAULT_LIGHT_INK = '0 0% 98%';
const DEFAULT_DARK_INK = '222.2 84% 4.9%';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Parse an HSL or CSS color string (`hsl(146 66% 36%)`, `146 66% 36%`, `#hex`, `rgb(...)`)
 * into rounded `{ h, s, l }` values.
 */
export function parseHsl(colorString: string): HslColor | null {
  if (!colorString || colorString.trim() === '') {
    return null;
  }

  const cleaned = colorString.replaceAll(/^hsl\(|\)$/g, '').trim();
  const parts = cleaned.split(/[\s,]+/).filter(Boolean);
  const [rawH, rawS, rawL] = parts;

  if (
    parts.length >= 3 &&
    rawH !== undefined &&
    rawS !== undefined &&
    rawL !== undefined
  ) {
    const h = Number.parseFloat(rawH.replace(/deg$/i, ''));
    const s = Number.parseFloat(rawS.replace('%', ''));
    const l = Number.parseFloat(rawL.replace('%', ''));
    if (!Number.isNaN(h) && !Number.isNaN(s) && !Number.isNaN(l)) {
      return { h, l: clamp(l, 0, 100), s: clamp(s, 0, 100) };
    }
  }

  const parsed = new TinyColor(colorString);
  if (!parsed.isValid) {
    return null;
  }
  const { h, l, s } = parsed.toHsl();
  return {
    h: Math.round(h),
    l: Math.round(l * 100),
    s: Math.round(s * 100),
  };
}

/**
 * Format HSL object to CSS `hsl(...)` string.
 */
export function formatHsl(hsl: HslColor): string {
  return `hsl(${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%)`;
}

/**
 * Strip `hsl(...)` wrapper for Tailwind/CSS variable triplet format (`H S% L%`).
 */
export function toHslCssVarValue(colorString: string): string {
  const hsl = parseHsl(colorString);
  if (!hsl) {
    return colorString.replaceAll(/^hsl\(|\)$/g, '').trim();
  }
  return `${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%`;
}

/**
 * Adjust lightness of a CSS color string.
 * @param delta - amount to adjust (-100 to 100)
 */
export function adjustLightness(colorString: string, delta: number): string {
  const hsl = parseHsl(colorString);
  if (!hsl) return colorString;

  return formatHsl({ ...hsl, l: clamp(hsl.l + delta, 0, 100) });
}

/**
 * Adjust saturation of a CSS color string.
 */
export function adjustSaturation(colorString: string, delta: number): string {
  const hsl = parseHsl(colorString);
  if (!hsl) return colorString;

  return formatHsl({ ...hsl, s: clamp(hsl.s + delta, 0, 100) });
}

/**
 * Calculate WCAG relative luminance for an HSL color.
 * Returns a value between 0 (black) and 1 (white).
 */
export function getLuminance(hsl: HslColor): number {
  const h = (((hsl.h % 360) + 360) % 360) / 360;
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;

  const hueToRgb = (p: number, q: number, t: number) => {
    let normalized = t;
    if (normalized < 0) normalized += 1;
    if (normalized > 1) normalized -= 1;
    if (normalized < 1 / 6) return p + (q - p) * 6 * normalized;
    if (normalized < 1 / 2) return q;
    if (normalized < 2 / 3) return p + (q - p) * (2 / 3 - normalized) * 6;
    return p;
  };

  let r: number;
  let g: number;
  let b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hueToRgb(p, q, h + 1 / 3);
    g = hueToRgb(p, q, h);
    b = hueToRgb(p, q, h - 1 / 3);
  }

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Compute WCAG 2.1 contrast ratio between two HSL colors (`1` to `21`).
 */
export function getContrastRatio(colorA: HslColor, colorB: HslColor): number {
  const lumA = getLuminance(colorA);
  const lumB = getLuminance(colorB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Pick the highest-contrast foreground ink (`H S% L%`) for a given background color.
 * Works symmetrically across light and dark backgrounds.
 */
export function getReadableForeground(
  backgroundColor: string,
  lightCandidate = DEFAULT_LIGHT_INK,
  darkCandidate = DEFAULT_DARK_INK,
): string {
  const bg = parseHsl(backgroundColor);
  const light = parseHsl(lightCandidate);
  const dark = parseHsl(darkCandidate);
  if (!bg || !light || !dark) return darkCandidate;

  return getContrastRatio(bg, dark) >= getContrastRatio(bg, light)
    ? darkCandidate
    : lightCandidate;
}

/**
 * Get contrast color (`H S% L%`) for a given background color.
 * @deprecated Prefer `getReadableForeground` for full WCAG contrast comparison.
 */
export function getContrastColor(colorString: string): string {
  return getReadableForeground(colorString);
}

/**
 * Adapt a bright light-mode accent color for dark surfaces when no explicit
 * `darkAccentColor` is configured.
 */
export function adaptAccentForDarkMode(accentColor: string): string {
  const hsl = parseHsl(accentColor);
  if (!hsl) return accentColor;

  if (hsl.l <= 55) {
    return formatHsl(hsl);
  }

  const adaptedLightness = Math.round(clamp(100 - hsl.l * 0.78, 36, 48));
  const adaptedSaturation = Math.round(clamp(hsl.s * 0.92, 20, 85));
  return formatHsl({
    h: hsl.h,
    l: adaptedLightness,
    s: adaptedSaturation,
  });
}

/**
 * Generate all brand-accent variations from a base accent color.
 */
export function generateAccentVariations(accentColor: string): {
  accent: string;
  accentDark: string;
  accentDarker: string;
  accentForeground: string;
  accentHover: string;
  accentLighter: string;
} {
  return {
    accent: accentColor,
    accentDark: adjustLightness(accentColor, -10),
    accentDarker: adjustLightness(accentColor, -20),
    accentForeground: getReadableForeground(accentColor),
    accentHover: adjustLightness(accentColor, -5),
    accentLighter: adjustLightness(accentColor, 15),
  };
}

/**
 * Generate brand-accent CSS variable map for a preset in light or dark mode.
 */
export function generateBrandAccentCssVars(
  preset: {
    accentColor?: string;
    darkAccentColor?: string;
  },
  isDark = false,
): Record<string, string> {
  const rawAccent = isDark
    ? preset.darkAccentColor ||
      (preset.accentColor ? adaptAccentForDarkMode(preset.accentColor) : '')
    : preset.accentColor || '';

  if (!rawAccent || rawAccent.trim() === '') {
    return {};
  }

  const variations = generateAccentVariations(rawAccent);
  return {
    '--brand-accent': toHslCssVarValue(variations.accent),
    '--brand-accent-dark': toHslCssVarValue(variations.accentDark),
    '--brand-accent-darker': toHslCssVarValue(variations.accentDarker),
    '--brand-accent-foreground': variations.accentForeground,
    '--brand-accent-hover': toHslCssVarValue(variations.accentHover),
    '--brand-accent-lighter': toHslCssVarValue(variations.accentLighter),
  };
}

/**
 * Generate theme CSS variables object from preset.
 */
export function generateThemeCssVars(
  preset: {
    accentColor?: string;
    color: string;
    darkAccentColor?: string;
    darkPrimaryColor?: string;
    primaryColor?: string;
    type: string;
  },
  isDark = false,
): Record<string, string> {
  const vars: Record<string, string> = {
    '--primary': toHslCssVarValue(preset.color),
    ...generateBrandAccentCssVars(preset, isDark),
  };

  if (preset.darkPrimaryColor) {
    vars['--dark-primary'] = toHslCssVarValue(preset.darkPrimaryColor);
  }
  if (preset.primaryColor) {
    vars['--light-primary'] = toHslCssVarValue(preset.primaryColor);
  }

  return vars;
}
