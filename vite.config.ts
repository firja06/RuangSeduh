import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Also sync built SPA and static assets into Laravel's public/ directory
          const laravelPublicDir = path.resolve(__dirname, 'public');
          const builtIndex = path.join(distDir, 'index.html');
          if (fs.existsSync(laravelPublicDir) && fs.existsSync(builtIndex)) {
            fs.copyFileSync(builtIndex, path.join(laravelPublicDir, 'app.html'));
            const distBundleAssets = path.join(distDir, 'assets');
            if (fs.existsSync(distBundleAssets)) {
              fs.cpSync(distBundleAssets, path.join(laravelPublicDir, 'assets'), {
                recursive: true,
                force: true,
              });
            }
            if (fs.existsSync(distAssets)) {
              fs.cpSync(distAssets, path.join(laravelPublicDir, 'src/assets'), {
                recursive: true,
                force: true,
              });
            }
          }
        },
      },
    ],
    build: {
      // Prevent Vite from copying public/index.php, public/.htaccess, etc. into dist/
      copyPublicDir: false,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
