import { defineConfig, loadEnv, transformWithEsbuild } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Explicit public allowlist: never serialize server secrets or all of process.env.
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  return {
    plugins: [{ name: 'existing-jsx-files', enforce: 'pre', async transform(code, id) {
      if (/\/src\/.*\.js$/.test(id)) return transformWithEsbuild(code, id, { loader: 'jsx', jsx: 'automatic' });
    } }, react()],
    define: {
      'process.env.REACT_APP_API_BASE_URL': JSON.stringify(env.REACT_APP_API_BASE_URL || ''),
      'process.env.REACT_APP_GOOGLE_MAPS_API_KEY': JSON.stringify(env.REACT_APP_GOOGLE_MAPS_API_KEY || ''),
    },
    server: { port: 3000, strictPort: true, host: '127.0.0.1' },
    build: { outDir: 'build', assetsDir: 'static', sourcemap: false },
    optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  };
});
