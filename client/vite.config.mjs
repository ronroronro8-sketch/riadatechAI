import { defineConfig, loadEnv, transformWithEsbuild } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Explicit public allowlist: never serialize server secrets or all of process.env.
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  return {
    plugins: [{ name: 'existing-jsx-files', enforce: 'pre', async transform(code, id) {
      if (/\/src\/.*\.js$/.test(id)) return transformWithEsbuild(code, id, { loader: 'jsx', jsx: 'automatic' });
    } }, react(), {
      name: 'versioned-app-shell',
      apply: 'build',
      generateBundle(_, bundle) {
        const files = Object.keys(bundle).filter(f => /^static\/.*\.(js|css|png)$/.test(f));
        this.emitFile({type:'asset', fileName:'shell-worker.js',
          source: 'const assets = ' + JSON.stringify(files.map(f => '/' + f)) + ';\n' +
            readFileSync(new URL('./shell-worker.js', import.meta.url), 'utf8')});
      },
    }],
    define: {
      'process.env.REACT_APP_API_BASE_URL': JSON.stringify(env.REACT_APP_API_BASE_URL || ''),
      'process.env.REACT_APP_GOOGLE_MAPS_API_KEY': JSON.stringify(env.REACT_APP_GOOGLE_MAPS_API_KEY || ''),
    },
    server: { port: 3000, strictPort: true, host: '127.0.0.1' },
    build: { outDir: 'build', assetsDir: 'static', sourcemap: false },
    optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  };
});
