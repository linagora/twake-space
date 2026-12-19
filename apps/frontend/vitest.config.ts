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
  // Their frames load real cross-origin addresses, and whether a message or a
  // load event from a frame counts then depends on when the browser settles
  // the frame.
  'src/ui/space/EmbeddedAppFrame.spec.tsx',
  'src/ui/space/SpaceScreen.spec.tsx',
  // Their phone tests narrow jsdom's screen (`stubPhoneScreen`), where a
  // browser keeps its own viewport and the desktop layout.
  'src/ds/Feed.spec.tsx',
  'src/ui/home/HomeScreen.spec.tsx',
  'src/ui/shell/AppShell.spec.tsx',
  'src/ui/shell/SpotSpace.spec.tsx',
  // In Chromium the computed `align-items: flex-start` reads `flow-start`.
  'src/ds/CountedLabel.spec.tsx',
  // jsdom lays nothing out and gives the grid column as declared, where a
  // browser gives its width in px.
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
