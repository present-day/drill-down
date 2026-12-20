import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'base-ui': 'src/base-ui/index.ts',
    styles: 'src/core/styles.css',
  },
  format: ['cjs', 'esm'],
  dts: {
    entry: { index: 'src/index.ts', 'base-ui': 'src/base-ui/index.ts' },
    // tsup's declaration build injects `baseUrl`, which TypeScript 6 rejects as
    // deprecated (TS5101).
    compilerOptions: { ignoreDeprecations: '6.0' },
  },
  sourcemap: true,
  clean: true,
  external: [
    'react',
    'react-dom',
    '@present-day/back-stack',
    '@radix-ui/react-dialog',
    /^@base-ui\/react/,
  ],
  // The stylesheet is its own entry; link it from every JS file so app
  // bundlers load it with either adapter. The components are client-only.
  banner: ({ format }) =>
    format === 'esm'
      ? { js: '"use client";\nimport "./styles.css";' }
      : { js: '"use client";\nrequire("./styles.css");' },
  esbuildOptions(options) {
    options.jsx = 'automatic'
  },
})
