import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Keep unit/component tests isolated from developer .env files
vi.stubEnv('VITE_SUPABASE_URL', '')
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
