import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const wrapExtractorIife = {
  name: 'wrap-extractor-iife',
  renderChunk(code: string, chunk: { facadeModuleId?: string | null }) {
    if (!chunk.facadeModuleId?.endsWith('src/extractors/index.ts')) return null;
    return {
      code: `(() => {\n${code}\n})();\n`,
      map: null,
    };
  },
};

export default defineConfig({
  plugins: [react(), wrapExtractorIife],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
        extractor: resolve(__dirname, 'src/extractors/index.ts'),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === 'background') return 'background.js';
          if (chunk.name === 'extractor') return 'extractor.js';
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
