import {defineConfig} from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/*backup*/**', '**/rollback*/**', '**/prototype*/**', '**/universal*/**'],
  },
})
