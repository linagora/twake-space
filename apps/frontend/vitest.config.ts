import { fileURLToPath } from 'node:url'

import { playwright } from '@vitest/browser-playwright'
import { configDefaults, defineConfig } from 'vitest/config'

// Specs that still need jsdom. Every other spec runs in Chromium.
const JSDOM_SPECS = [
  // They spy on the window of a cross-origin frame, which a browser forbids
  // once the frame has loaded.
  'src/ui/assistant/AssistantPanel.spec.tsx',
  'src/ui/space/EmbeddedApps.spec.tsx',
  'src/ui/space/driveUpload.spec.ts',
  // Its frame loads a real cross-origin address, and a load event from the
  // frame counts depending on when the browser settles it.
  'src/ui/space/EmbeddedAppFrame.spec.tsx',
  // HomeAssistant spies on a frame window like AssistantPanel, and a badge
  // test of SpaceScreen failed once in Chromium: neither reproduced since.
  'src/ui/home/HomeAssistant.spec.tsx',
  'src/ui/space/SpaceScreen.spec.tsx'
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
