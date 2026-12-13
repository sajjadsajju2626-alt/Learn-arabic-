import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

function resolveDistAssetPath(distDir: string, hrefOrSrc: string): string | null {
  const cleaned = hrefOrSrc.replace(/^\.\//, '').replace(/^\//, '');
  if (!cleaned || /^https?:\/\//i.test(hrefOrSrc) || hrefOrSrc.startsWith('data:')) {
    return null;
  }
  const candidate = path.resolve(distDir, cleaned);
  if (!candidate.startsWith(distDir)) {
    return null;
  }
  return fs.existsSync(candidate) ? candidate : null;
}

export default defineConfig(() => {
  return {
    base: './',
    build: {
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      rollupOptions: {
        input: path.resolve(__dirname, 'app.html'),
      },
    },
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
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
      // Emits a fully standalone single-file HTML bundle to BOTH dist/index.html
      // and root /index.html so direct pushes to GitHub Pages work immediately
      // without broken /src/main.tsx or subpath asset failures.
      {
        name: 'inline-standalone-singlefile-html',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const builtAppHtmlPath = path.join(distDir, 'app.html');
          if (!fs.existsSync(builtAppHtmlPath)) {
            return;
          }

          let html = fs.readFileSync(builtAppHtmlPath, 'utf-8');

          // Remove modulepreload hints for inlined local bundles
          html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

          // Inline compiled local stylesheets
          html = html.replace(
            /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
            (fullMatch, href: string) => {
              const cssPath = resolveDistAssetPath(distDir, href);
              if (!cssPath) {
                return fullMatch;
              }
              const cssContent = fs
                .readFileSync(cssPath, 'utf-8')
                .replace(/<\/style/gi, '<\\/style');
              return `<style>${cssContent}</style>`;
            }
          );

          // Inline compiled local ES module scripts
          html = html.replace(
            /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
            (fullMatch, src: string) => {
              const jsPath = resolveDistAssetPath(distDir, src);
              if (!jsPath) {
                return fullMatch;
              }
              const jsContent = fs
                .readFileSync(jsPath, 'utf-8')
                .replace(/<\/script/gi, '<\\/script');
              return `<script type="module">${jsContent}</script>`;
            }
          );

          // Write standalone bundle to dist/index.html (Cloud Run & GitHub Actions)
          fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf-8');

          // Write standalone bundle directly to root /index.html (direct GitHub Pages branch push)
          fs.writeFileSync(path.resolve(__dirname, 'index.html'), html, 'utf-8');

          // Clean up intermediate dist/app.html
          try {
            fs.unlinkSync(builtAppHtmlPath);
          } catch {
            // ignore cleanup errors
          }
        },
      },
    ],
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
