import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * onnxruntime-web이 빌드에 넣는 wasm(약 24MB)을 뺀다.
 * 누끼 라이브러리(@imgly/background-removal)가 wasm 경로를 IMG.LY CDN 파일로 바꿔 쓰므로
 * 이 파일은 요청되지 않는다. Cloudflare Pages 파일당 25MB 제한에도 걸린다. (M2.md 주의)
 */
function dropUnusedOrtWasm(): Plugin {
  return {
    name: 'ootday:drop-unused-ort-wasm',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (/ort-wasm.*\.wasm$/.test(fileName)) delete bundle[fileName];
      }
    },
  };
}

const THEME_COLOR = '#fdf8f3';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    dropUnusedOrtWasm(),
    VitePWA({
      // 새 버전이 배포되면 다음 실행 때 조용히 바꾼다. 1인용이라 "업데이트" 버튼은 두지 않는다
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'OOTDay',
        short_name: 'OOTDay',
        description: '내 옷장과 데일리룩 기록',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: THEME_COLOR,
        theme_color: THEME_COLOR,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // 앱 껍데기만 미리 받아둔다. 글꼴(woff2 92개)은 쓰는 글자 범위만 받도록 아래 런타임 캐시로
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,webmanifest}'],
        // onnxruntime 번들(.mjs 약 0.4MB×2)까지 포함. 누끼를 오프라인에서 열 때 필요
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 120 },
            },
          },
          {
            // 누끼 AI 모델·wasm (약 80MB). 한 번 받으면 다음부터 오프라인에서도 바로 쓴다 (D-020)
            urlPattern: ({ url }) => url.origin === 'https://staticimgly.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'cutout-model',
              expiration: { maxEntries: 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // three.js가 든 마네킹 화면 묶음(약 900KB, gzip 240KB)은 그 화면을 열 때만 받으므로 경고 기준을 올린다
    chunkSizeWarningLimit: 1000,
  },
});
