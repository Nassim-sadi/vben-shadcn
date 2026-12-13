import type { PluginOption } from 'vite';

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface HslColor {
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
 * Parse HSL string to object.
 * Supports formats: "hsl(146 66% 36%)", "hsl(146, 66%, 36%)", "146 66% 36%".
 */
function parseHsl(hslString: string): HslColor | null {
  if (!hslString || hslString.trim() === '') {
    return null;
  }

  const cleaned = hslString.replaceAll(/^hsl\(|\)$/g, '').trim();
  const parts = cleaned.split(/[\s,]+/).filter(Boolean);
  const [rawH, rawS, rawL] = parts;

  if (
    parts.length < 3 ||
    rawH === undefined ||
    rawS === undefined ||
    rawL === undefined
  ) {
    return null;
  }

  const h = Number.parseFloat(rawH.replace(/deg$/i, ''));
  const s = Number.parseFloat(rawS.replace('%', ''));
  const l = Number.parseFloat(rawL.replace('%', ''));

  if (Number.isNaN(h) || Number.isNaN(s) || Number.isNaN(l)) {
    return null;
  }

  return { h, l: clamp(l, 0, 100), s: clamp(s, 0, 100) };
}

function formatHsl(hsl: HslColor): string {
  return `hsl(${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%)`;
}

function toHslTriplet(hslString: string): string {
  const hsl = parseHsl(hslString);
  if (!hsl) return hslString.replaceAll(/^hsl\(|\)$/g, '').trim();
  return `${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%`;
}

function adjustLightness(hslString: string, delta: number): string {
  const hsl = parseHsl(hslString);
  if (!hsl) return hslString;

  return formatHsl({ ...hsl, l: clamp(hsl.l + delta, 0, 100) });
}

function getLuminance(hsl: HslColor): number {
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

function getContrastRatio(a: HslColor, b: HslColor): number {
  const lumA = getLuminance(a);
  const lumB = getLuminance(b);
  return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
}

function getReadableForeground(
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

function adaptAccentForDarkMode(accentColor: string): string {
  const hsl = parseHsl(accentColor);
  if (!hsl) return accentColor;

  if (hsl.l <= 55) {
    return formatHsl(hsl);
  }

  return formatHsl({
    h: hsl.h,
    l: Math.round(clamp(100 - hsl.l * 0.78, 36, 48)),
    s: Math.round(clamp(hsl.s * 0.92, 20, 85)),
  });
}

function generateBrandAccentVars(
  preset: {
    accentColor?: string;
    darkAccentColor?: string;
  },
  isDark: boolean,
): Record<string, string> {
  const rawAccent = isDark
    ? preset.darkAccentColor ||
      (preset.accentColor ? adaptAccentForDarkMode(preset.accentColor) : '')
    : preset.accentColor || '';

  if (!rawAccent || rawAccent.trim() === '') {
    return {};
  }

  return {
    '--brand-accent': toHslTriplet(rawAccent),
    '--brand-accent-dark': toHslTriplet(adjustLightness(rawAccent, -10)),
    '--brand-accent-darker': toHslTriplet(adjustLightness(rawAccent, -20)),
    '--brand-accent-lighter': toHslTriplet(adjustLightness(rawAccent, 15)),
    '--brand-accent-hover': toHslTriplet(adjustLightness(rawAccent, -5)),
    '--brand-accent-foreground': getReadableForeground(rawAccent),
  };
}

function generateThemeCssVars(preset: {
  color: string;
  accentColor?: string;
  darkAccentColor?: string;
  darkPrimaryColor?: string;
  primaryColor?: string;
  type: string;
}): Record<string, string> {
  const vars: Record<string, string> = {};

  if (preset.color && preset.color.trim() !== '') {
    vars['--primary'] = toHslTriplet(preset.color);
  }

  Object.assign(vars, generateBrandAccentVars(preset, false));

  if (preset.darkPrimaryColor) {
    vars['--dark-primary'] = toHslTriplet(preset.darkPrimaryColor);
  }
  if (preset.primaryColor) {
    vars['--light-primary'] = toHslTriplet(preset.primaryColor);
  }

  return vars;
}

/**
 * Vite plugin to generate theme CSS from constants.ts.
 * Reads BUILT_IN_THEME_PRESETS and generates default.css with all theme blocks.
 */
export function viteThemeCssGeneratorPlugin(options: {
  constantsPath: string;
  outputPath: string;
}): PluginOption {
  const { constantsPath, outputPath } = options;

  const generateCss = async (pluginContext: any) => {
    try {
      const constantsFullPath = resolve(process.cwd(), constantsPath);
      const outputFullPath = resolve(process.cwd(), outputPath);

      const constantsContent = readFileSync(constantsFullPath, 'utf8');
      const presetsMatch = constantsContent.match(
        /const\s+BUILT_IN_THEME_PRESETS\s*:\s*BuiltinThemePreset\[\]\s*=\s*(\[[\s\S]*?\]);/,
      );

      if (!presetsMatch) {
        pluginContext.warn(
          'Could not find BUILT_IN_THEME_PRESETS in constants.ts',
        );
        return;
      }

      const presets = eval(`(${presetsMatch[1]})`);
      const css = generateThemeCss(presets);
      writeFileSync(outputFullPath, css, 'utf8');

      pluginContext.info(`Generated theme CSS: ${outputPath}`);
    } catch (error) {
      pluginContext.error(`Failed to generate theme CSS: ${error}`);
    }
  };

  return {
    name: 'vite-theme-css-generator',
    enforce: 'pre',

    async buildStart() {
      await generateCss(this);
    },

    async handleHotUpdate({ file }) {
      if (file.endsWith('constants.ts')) {
        await generateCss(this);
      }
    },
  };
}

function generateThemeCss(
  presets: Array<{
    color: string;
    accentColor?: string;
    darkAccentColor?: string;
    darkPrimaryColor?: string;
    primaryColor?: string;
    type: string;
  }>,
): string {
  const header = `/* 
 * Theme Design Tokens - AUTO-GENERATED
 * Source: packages/@core/preferences/src/constants.ts
 * Generator: vite-theme-css-generator
 * DO NOT EDIT DIRECTLY - changes will be overwritten
 */

`;

  const rootVars = generateRootVariables();
  const themeBlocks = presets
    .filter((p) => p.type !== 'custom')
    .map((preset) => generateThemeBlock(preset))
    .join('\n\n');
  const darkVars = generateDarkVariables();

  return `${header}${rootVars}\n\n${themeBlocks}\n\n${darkVars}`;
}

function generateRootVariables(): string {
  return `:root {
  /** Popup base z-index **/
  --popup-z-index: 2000;
  --font-family:
    -apple-system, blinkmacsystemfont, 'Segoe UI', roboto, 'Helvetica Neue',
    arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji',
    'Segoe UI Symbol', 'Noto Color Emoji';

  /* Default background color */
  --background: 0 0% 100%;
  --background-deep: 216 20.11% 95.47%;
  --foreground: 210 6% 21%;

  /* Card */
  --card: 0 0% 100%;
  --card-foreground: 222.2 84% 4.9%;

  /* Popover */
  --popover: 0 0% 100%;
  --popover-foreground: 222.2 84% 4.9%;

  /* Muted */
  --muted: 240 4.8% 95.9%;
  --muted-foreground: 240 3.8% 46.1%;

  /* Semantic colors (base values, overridden per-theme) */
  --primary: 212 100% 45%;
  --primary-foreground: 0 0% 98%;

  /* Brand accent (overridden per-theme when preset defines accentColor) */
  --brand-accent: var(--primary);
  --brand-accent-dark: var(--primary-600);
  --brand-accent-darker: var(--primary-700);
  --brand-accent-lighter: var(--primary-100);
  --brand-accent-hover: var(--primary-600);
  --brand-accent-foreground: var(--primary-foreground);

  --destructive: 359.33 100% 65.1%;
  --destructive-foreground: 0 0% 98%;

  --info: 240 5% 96%;
  --info-foreground: 220 4% 58%;

  --success: 144 57% 58%;
  --success-foreground: 0 0% 98%;

  --warning: 42 84% 61%;
  --warning-foreground: 0 0% 98%;

  /* Secondary */
  --secondary: 240 5% 96%;
  --secondary-foreground: 240 6% 10%;

  /* Neutral surface/hover accent */
  --accent: 240 5% 96%;
  --accent-dark: 216 14% 93%;
  --accent-darker: 216 11% 91%;
  --accent-lighter: 240 0% 98%;
  --accent-hover: 200 10% 90%;
  --accent-foreground: 240 6% 10%;

  /* Heavy */
  --heavy: 192 9.43% 89.61%;
  --heavy-foreground: var(--accent-foreground);

  /* Border & Input */
  --border: 240 5.9% 90%;
  --input: 240 5.88% 90%;
  --input-placeholder: 217 10.6% 65%;
  --input-background: 0 0% 100%;

  /* Focus ring */
  --ring: 222.2 84% 4.9%;

  /* Radius */
  --radius: 0.5rem;

  /* Custom */
  --overlay: 0 0% 0% / 45%;
  --overlay-content: 0 0% 95% / 45%;
  --font-size-base: 16px;
  --menu-font-size: calc(var(--font-size-base) * 0.875);

  /* Components */
  --sidebar: 0 0% 100%;
  --sidebar-deep: 0 0% 100%;
  --menu: var(--sidebar);
  --header: 0 0% 100%;

  accent-color: var(--primary);
  color-scheme: light;
}`;
}

function generateThemeBlock(preset: {
  color: string;
  accentColor?: string;
  darkAccentColor?: string;
  darkPrimaryColor?: string;
  primaryColor?: string;
  type: string;
}): string {
  const vars = generateThemeCssVars(preset);
  const varDeclarations = Object.entries(vars)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');

  const primaryHsl = toHslTriplet(preset.primaryColor || preset.color);
  const primaryH = Number(primaryHsl.split(' ')[0]);

  const isGreen = primaryH >= 120 && primaryH <= 160;
  const isBlue = primaryH >= 200 && primaryH <= 260;
  const isWarm = primaryH >= 0 && primaryH <= 60;

  let derivedVars = '';

  if (isGreen) {
    derivedVars = `
  --foreground: 146 30% 15%;
  --card: 0 0% 100%;
  --card-foreground: 146 30% 15%;
  --popover: 0 0% 100%;
  --popover-foreground: 146 30% 15%;
  --primary-foreground: 0 0% 98%;
  --secondary: 146 20% 95%;
  --secondary-foreground: 146 30% 15%;
  --muted: 146 20% 95%;
  --muted-foreground: 146 15% 45%;
  --accent: 146 20% 95%;
  --accent-dark: 146 20% 90%;
  --accent-darker: 146 20% 85%;
  --accent-lighter: 146 20% 98%;
  --accent-hover: 146 20% 91%;
  --accent-foreground: 146 30% 15%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 0 0% 98%;
  --border: 146 20% 88%;
  --input: 146 20% 88%;
  --ring: ${primaryHsl};`;
  } else if (isBlue) {
    derivedVars = `
  --foreground: 222.2 84% 4.9%;
  --card: 0 0% 100%;
  --card-foreground: 222.2 84% 4.9%;
  --popover: 0 0% 100%;
  --popover-foreground: 222.2 84% 4.9%;
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96.1%;
  --secondary-foreground: 222.2 47.4% 11.2%;
  --muted: 210 40% 96.1%;
  --muted-foreground: 215.4 16.3% 46.9%;
  --accent: 210 40% 96.1%;
  --accent-dark: 210 35% 91%;
  --accent-darker: 210 30% 87%;
  --accent-lighter: 210 40% 98%;
  --accent-hover: 210 35% 92%;
  --accent-foreground: 222.2 47.4% 11.2%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 210 40% 98%;
  --border: 214.3 31.8% 91.4%;
  --input: 214.3 31.8% 91.4%;
  --ring: ${primaryHsl};`;
  } else if (isWarm) {
    derivedVars = `
  --foreground: 20 14.3% 4.1%;
  --card: 0 0% 100%;
  --card-foreground: 20 14.3% 4.1%;
  --popover: 0 0% 100%;
  --popover-foreground: 20 14.3% 4.1%;
  --primary-foreground: 60 9.1% 97.8%;
  --secondary: 60 4.8% 95.9%;
  --secondary-foreground: 24 9.8% 10%;
  --muted: 60 4.8% 95.9%;
  --muted-foreground: 25 5.3% 44.7%;
  --accent: 60 4.8% 95.9%;
  --accent-dark: 60 5% 91%;
  --accent-darker: 60 5% 87%;
  --accent-lighter: 60 5% 98%;
  --accent-hover: 60 5% 92%;
  --accent-foreground: 24 9.8% 10%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 60 9.1% 97.8%;
  --border: 20 5.9% 90%;
  --input: 20 5.9% 90%;
  --ring: ${primaryHsl};`;
  } else {
    derivedVars = `
  --foreground: 240 10% 3.9%;
  --card: 0 0% 100%;
  --card-foreground: 240 10% 3.9%;
  --popover: 0 0% 100%;
  --popover-foreground: 240 10% 3.9%;
  --primary-foreground: 355.7 100% 97.3%;
  --secondary: 240 4.8% 95.9%;
  --secondary-foreground: 240 5.9% 10%;
  --muted: 240 4.8% 95.9%;
  --muted-foreground: 240 3.8% 46.1%;
  --accent: 240 4.8% 95.9%;
  --accent-dark: 240 5% 91%;
  --accent-darker: 240 5% 87%;
  --accent-lighter: 240 5% 98%;
  --accent-hover: 240 5% 92%;
  --accent-foreground: 240 5.9% 10%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 0 0% 98%;
  --border: 240 5.9% 90%;
  --input: 240 5.9% 90%;
  --ring: ${primaryHsl};`;
  }

  const lightBlock = `.light[data-theme='${preset.type}'],
[data-theme='${preset.type}'] .light,
[data-theme='${preset.type}'] {${derivedVars}
${varDeclarations}

  /* Components */
  --sidebar: 0 0% 100%;
  --sidebar-deep: 0 0% 100%;
  --menu: var(--sidebar);
  --header: 0 0% 100%;

  accent-color: var(--primary);
  color-scheme: light;
}`;

  const darkBlock = generateDarkThemeBlock(preset);

  return `${lightBlock}\n\n${darkBlock}`;
}

function generateDarkThemeBlock(preset: {
  color: string;
  accentColor?: string;
  darkAccentColor?: string;
  darkPrimaryColor?: string;
  primaryColor?: string;
  type: string;
}): string {
  const primaryHsl =
    preset.darkPrimaryColor || preset.primaryColor || preset.color;
  const primaryHslClean = toHslTriplet(primaryHsl);

  const brandAccentVars = generateBrandAccentVars(preset, true);
  const brandAccentDeclarations = Object.entries(brandAccentVars)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');

  return `.dark[data-theme='${preset.type}'],
[data-theme='${preset.type}'] .dark,
[data-theme='${preset.type}'].dark {
  --background: 222.2 84% 4.9%;
  --background-deep: 222.2 84% 3.9%;
  --foreground: 210 40% 98%;

  --card: 222.2 84% 4.9%;
  --card-foreground: 210 40% 98%;

  --popover: 222.2 84% 4.9%;
  --popover-foreground: 210 40% 98%;

  --primary: ${primaryHslClean};
  --primary-foreground: 222.2 47.4% 11.2%;

  --secondary: 217.2 32.6% 17.5%;
  --secondary-foreground: 210 40% 98%;

  --muted: 217.2 32.6% 17.5%;
  --muted-foreground: 215 20.2% 65.1%;

  --accent: 217.2 32.6% 17.5%;
  --accent-dark: 217.2 32.6% 12.5%;
  --accent-darker: 217.2 32.6% 10.5%;
  --accent-lighter: 217.2 32.6% 22.5%;
  --accent-hover: 217.2 32.6% 20.5%;
  --accent-foreground: 210 40% 98%;
${brandAccentDeclarations ? `${brandAccentDeclarations}\n` : ''}
  --destructive: 0 62.8% 30.6%;
  --destructive-foreground: 210 40% 98%;

  --success: 142.1 70.6% 45.3%;
  --success-foreground: 144.9 80.4% 10%;

  --warning: 48 96.5% 53.1%;
  --warning-foreground: 20 14.3% 4.1%;

  --info: 217.2 32.6% 17.5%;
  --info-foreground: 215 20.2% 65.1%;

  --border: 217.2 32.6% 17.5%;
  --input: 217.2 32.6% 17.5%;
  --input-placeholder: 215 20.2% 65.1%;
  --input-background: 222.2 84% 4.9%;

  --ring: ${primaryHslClean};

  --overlay: 0 0% 0% / 60%;
  --overlay-content: 0 0% 95% / 60%;

  --sidebar: 222.2 84% 4.9%;
  --sidebar-deep: 222.2 84% 3.9%;
  --menu: var(--sidebar);
  --header: 222.2 84% 4.9%;

  accent-color: var(--primary);
  color-scheme: dark;
}`;
}

function generateDarkVariables(): string {
  return `.dark {
  --background: 222.2 84% 4.9%;
  --background-deep: 222.2 84% 3.9%;
  --foreground: 210 40% 98%;

  --card: 222.2 84% 4.9%;
  --card-foreground: 210 40% 98%;

  --popover: 222.2 84% 4.9%;
  --popover-foreground: 210 40% 98%;

  --primary-foreground: 222.2 47.4% 11.2%;

  --secondary: 217.2 32.6% 17.5%;
  --secondary-foreground: 210 40% 98%;

  --muted: 217.2 32.6% 17.5%;
  --muted-foreground: 215 20.2% 65.1%;

  --accent: 217.2 32.6% 17.5%;
  --accent-dark: 217.2 32.6% 12.5%;
  --accent-darker: 217.2 32.6% 10.5%;
  --accent-lighter: 217.2 32.6% 22.5%;
  --accent-hover: 217.2 32.6% 20.5%;
  --accent-foreground: 210 40% 98%;

  --destructive: 0 62.8% 30.6%;
  --destructive-foreground: 210 40% 98%;

  --success: 142.1 70.6% 45.3%;
  --success-foreground: 144.9 80.4% 10%;

  --warning: 48 96.5% 53.1%;
  --warning-foreground: 20 14.3% 4.1%;

  --info: 217.2 32.6% 17.5%;
  --info-foreground: 215 20.2% 65.1%;

  --border: 217.2 32.6% 17.5%;
  --input: 217.2 32.6% 17.5%;
  --input-placeholder: 215 20.2% 65.1%;
  --input-background: 222.2 84% 4.9%;

  --ring: 222.2 84% 4.9%;

  --overlay: 0 0% 0% / 60%;
  --overlay-content: 0 0% 95% / 60%;

  --sidebar: 222.2 84% 4.9%;
  --sidebar-deep: 222.2 84% 3.9%;
  --menu: var(--sidebar);
  --header: 222.2 84% 4.9%;

  accent-color: var(--primary);
  color-scheme: dark;
}`;
}
