import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';

const libraryEntries = {
  index: 'src/index.ts',
  core: 'src/core.ts',
  plotly: 'src/plotly.ts',
  three: 'src/three.ts',
  schemas: 'src/schemas.ts',
  electronic: 'src/electronic.ts',
  phonon: 'src/phonon.ts',
  mechanical: 'src/mechanical.ts',
  optical: 'src/optical.ts',
  'phase-diagram': 'src/phase-diagram.ts',
  'phase-diagram-2d': 'src/phase-diagram-2d.ts',
  'phase-diagram-3d': 'src/phase-diagram-3d.ts',
  adapters: 'src/adapters.ts',
};

const neverBundleDeps = [
  /^react($|\/)/,
  /^react-dom($|\/)/,
  /^plotly\.js($|\/)/,
  /^three($|\/)/,
  /^@base-ui\/react($|\/)/,
  /^clsx($|\/)/,
  /^use-resize-observer($|\/)/,
];

export default defineConfig({
  plugins: lazyPlugins(() => [react()]),
  define: {
    global: 'globalThis',
  },
  pack: [
    {
      entry: libraryEntries,
      outDir: 'dist',
      format: ['esm'],
      platform: 'browser',
      target: 'es2022',
      unbundle: true,
      dts: true,
      clean: false,
      sourcemap: false,
      treeshake: true,
      fixedExtension: false,
      deps: {
        neverBundle: neverBundleDeps,
      },
    },
    {
      entry: {
        style: 'src/styles/index.ts',
      },
      outDir: 'dist',
      format: ['esm'],
      platform: 'browser',
      dts: false,
      clean: false,
      sourcemap: false,
      fixedExtension: false,
      css: {
        splitting: false,
        fileName: 'style.css',
        minify: true,
      },
    },
  ],
  lint: {
    plugins: ['import', 'jsx-a11y', 'oxc', 'promise', 'react', 'typescript', 'unicorn'],
    ignorePatterns: ['dist/**', 'storybook-static/**', 'coverage/**', 'schemas/**'],
    rules: {
      'no-debugger': 'error',
      eqeqeq: 'error',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-key': 'error',
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
      'unicorn/no-null': 'off',
    },
  },
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    ignorePatterns: ['dist/**', 'storybook-static/**', 'coverage/**', 'schemas/**', 'llms.txt'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
});
