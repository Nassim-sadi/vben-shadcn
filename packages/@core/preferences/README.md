# @vben/preferences

Application preferences and settings management.

## Theme Colors - Single Source of Truth

**File**: `src/constants.ts`

The `BUILT_IN_THEME_PRESETS` array is the **single source of truth** for all theme colors. Each preset defines:

```typescript
interface BuiltinThemePreset {
  color: string; // Primary brand color (HSL format)
  accentColor?: string; // Secondary accent color (HSL format) - used for subtle highlights
  darkPrimaryColor?: string; // Optional dark mode primary override
  primaryColor?: string; // Optional light mode primary override
  type: BuiltinThemeType; // Theme identifier
}
```

### Adding a New Brand/Client Theme

1. **Add preset to `BUILT_IN_THEME_PRESETS`** in `src/constants.ts`:

   ```typescript
   {
     color: 'hsl(146 66% 36%)',      // Primary: Forest green
     accentColor: 'hsl(64 67% 70%)', // Accent: #DBE57E (yellow-green)
     type: 'forest',
   }
   ```

2. **Add type to `BuiltinThemeType`** in `packages/@core/base/typings/src/app.d.ts`

3. **Add locale strings** in `packages/locales/src/langs/{en-US,zh-CN,zh-TW}/preferences.json`

4. **Build** - The Vite plugin (`vite-theme-css-generator`) automatically generates complete CSS theme blocks in `packages/@core/base/design/src/design-tokens/default.css` with all accent variations derived from `accentColor`.

### Color Format

All colors use **HSL format**: `hsl(H S% L%)`

- `H` = Hue (0-360)
- `S` = Saturation (0-100%)
- `L` = Lightness (0-100%)

Example conversions:

- `#DBE57E` → `hsl(64 67% 70%)`
- `#2D8B4A` → `hsl(146 66% 36%)`

### Accent Color Variations (Auto-generated)

From a single `accentColor`, the build generates:

- `--accent` - Base accent
- `--accent-dark` - 10% darker
- `--accent-darker` - 20% darker
- `--accent-lighter` - 15% lighter
- `--accent-hover` - 5% darker
- `--accent-foreground` - Contrast text color (auto black/white)

These CSS variables are consumed by design token adapters (Element Plus, TDesign) and native `accent-color`.

### Build Process

The CSS is generated at build time via Vite plugin in `internal/vite-config/src/plugins/theme-css-generator.ts`.

```bash
# Development - hot reload on constants.ts changes
pnpm dev

# Production build
pnpm build --filter=@vben/design
```

### Current Presets (17 themes)

| Type       | Primary             | Accent                      |
| ---------- | ------------------- | --------------------------- |
| forest     | `hsl(146 66% 36%)`  | `hsl(64 67% 70%)` (#DBE57E) |
| default    | `hsl(212 100% 45%)` | `hsl(212 80% 70%)`          |
| violet     | `hsl(245 82% 67%)`  | `hsl(245 70% 75%)`          |
| pink       | `hsl(347 77% 60%)`  | `hsl(347 65% 75%)`          |
| yellow     | `hsl(42 84% 61%)`   | `hsl(42 70% 75%)`           |
| sky-blue   | `hsl(231 98% 65%)`  | `hsl(231 80% 75%)`          |
| green      | `hsl(161 90% 43%)`  | `hsl(161 70% 65%)`          |
| zinc       | `hsl(240 5% 26%)`   | `hsl(240 10% 60%)`          |
| deep-green | `hsl(181 84% 32%)`  | `hsl(181 60% 55%)`          |
| deep-blue  | `hsl(211 91% 39%)`  | `hsl(211 70% 60%)`          |
| orange     | `hsl(18 89% 40%)`   | `hsl(18 70% 65%)`           |
| rose       | `hsl(0 75% 42%)`    | `hsl(0 60% 65%)`            |
| neutral    | `hsl(0 0% 25%)`     | `hsl(0 0% 55%)`             |
| slate      | `hsl(215 25% 27%)`  | `hsl(215 20% 55%)`          |
| gray       | `hsl(217 19% 27%)`  | `hsl(217 15% 55%)`          |
| custom     | (user-defined)      | (user-defined)              |

## Architecture

```
constants.ts (source)
    ↓ [build-time]
vite-theme-css-generator (plugin)
    ↓
default.css (generated - 17 theme blocks)
    ↓ [runtime]
Design token adapters (Element Plus, TDesign, native)
    ↓
UI Components consume --accent, --primary, etc.
```

## Important Notes

- **Do not edit `default.css` directly** - it's generated. Changes will be overwritten on next build.
- **The `color` field** drives `--primary` and all primary variations (50-950) via the `theme-colors` package at runtime
- **The `accentColor` field** drives `--accent` and all accent variations (generated at build time)
- **Dark mode** uses same `accentColor`; only primary may have `darkPrimaryColor` override
- **Custom theme** (`type: 'custom'`) has no preset colors - user picks via color picker
