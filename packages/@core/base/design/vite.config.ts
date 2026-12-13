// eslint-disable-next-line no-restricted-imports
import { defineConfig } from '@vben/vite-config';
import { viteThemeCssGeneratorPlugin } from '@vben/vite-config/plugins';

export default defineConfig(async () => {
  return {
    vite: {
      publicDir: 'src/scss-bem',
      plugins: [
        viteThemeCssGeneratorPlugin({
          constantsPath: '../../preferences/src/constants.ts',
          outputPath: 'src/design-tokens/default.css',
        }),
      ],
    },
  };
});
