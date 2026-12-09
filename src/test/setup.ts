import '@testing-library/jest-dom/vitest'
import { MotionGlobalConfig } from 'motion/react'
import { beforeEach, vi } from 'vitest'

// Skip async motion timelines in jsdom so AnimatePresence exits settle synchronously
MotionGlobalConfig.skipAnimations = true

if (typeof globalThis.IntersectionObserver === 'undefined') {
  class StubIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null
    readonly rootMargin = '0px'
    readonly scrollMargin = '0px'
    readonly thresholds: ReadonlyArray<number> = [0]
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords(): IntersectionObserverEntry[] {
      return []
    }
  }
  globalThis.IntersectionObserver = StubIntersectionObserver
}

function resetTestEnv(): void {
  vi.stubEnv('VITE_API_URL', '')
  vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
  vi.stubEnv('VITE_ADMIN_USER', 'admin')
  vi.stubEnv('VITE_ADMIN_PASS', 'admin')
}

// Keep unit/component tests isolated from developer .env files even after vi.unstubAllEnvs()
resetTestEnv()
beforeEach(() => {
  resetTestEnv()
})
