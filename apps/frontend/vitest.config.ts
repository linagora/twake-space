import { fileURLToPath } from 'node:url'

import { playwright } from '@vitest/browser-playwright'
import { configDefaults, defineConfig } from 'vitest/config'

// Specs that still need jsdom. Every other spec runs in Chromium.
const JSDOM_SPECS = [
  // They spy on the window of a cross-origin frame, which a browser forbids
  // once the frame has loaded.
  'src/ui/assistant/AssistantPanel.spec.tsx',
  'src/ui/home/HomeAssistant.spec.tsx',
  'src/ui/space/EmbeddedApps.spec.tsx',
  'src/ui/space/driveUpload.spec.ts',
  // Its frames load real cross-origin addresses, and whether a message from a
  // frame counts then depends on when the browser settles the frame.
  'src/ui/space/SpaceScreen.spec.tsx',
  // Their phone tests stub matchMedia, but the CSS media queries of a browser
  // follow its real viewport and keep the desktop layout.
  'src/ui/shell/AppShell.spec.tsx',
  'src/ui/shell/SpotSpace.spec.tsx',
  'src/ui/home/HomeScreen.spec.tsx',
  // They read a style as written (`var(--x)`, `minmax(0, 1fr)`), where a
  // browser gives its computed value.
  'src/ds/CountedLabel.spec.tsx',
  'src/ds/Feed.spec.tsx',
  'src/ds/Menu.spec.tsx',
  'src/ds/Page.spec.tsx',
  'src/ui/space/EmbeddedAppFrame.spec.tsx',
  'src/ui/space/FeedPanel.spec.tsx'
]

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
  },
  define: { __BUILD_ID__: JSON.stringify('test') },
  test: {
    setupFiles: ['./src/testing/setupTests.ts'],
    css: false,
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: JSDOM_SPECS,
          setupFiles: ['./src/testing/setupJsdom.ts'],
          server: { deps: { inline: [/@linagora\//] } }
        }
      },
      {
        extends: true,
        // index.html is an rsbuild template that Vite cannot parse: keep Vite
        // from serving it.
        appType: 'custom',
        test: {
          name: 'browser',
          exclude: [...configDefaults.exclude, ...JSDOM_SPECS],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' }],
            viewport: { width: 1280, height: 800 }
          }
        }
      }
    ]
  }
})
