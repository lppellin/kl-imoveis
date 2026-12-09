import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getApiBaseUrl, isApiConfigured } from '../lib/api'
import {
  ADMIN_SESSION_KEY,
  ADMIN_TOKEN_SESSION_KEY,
  getAdminToken,
  getUploadWorkerUrl,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  validateAdminCredentials,
} from './adminAuth'

describe('adminAuth', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
    vi.stubEnv('VITE_ADMIN_USER', 'admin')
    vi.stubEnv('VITE_ADMIN_PASS', 'admin')
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
    vi.stubEnv('VITE_ADMIN_USER', 'admin')
    vi.stubEnv('VITE_ADMIN_PASS', 'admin')
  })

  it('validates default admin/admin credentials in local fallback mode', () => {
    expect(validateAdminCredentials('admin', 'admin')).toBe(true)
    expect(validateAdminCredentials(' admin ', 'admin')).toBe(true)
    expect(validateAdminCredentials('admin', 'wrong')).toBe(false)
    expect(validateAdminCredentials('user', 'admin')).toBe(false)
  })

  it('persists local session in sessionStorage when Worker URL is not configured', async () => {
    expect(getUploadWorkerUrl()).toBe('')
    expect(isAdminAuthenticated()).toBe(false)
    expect(await loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    expect(await loginAdmin('admin', 'admin')).toBe(true)
    expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBe('true')
    expect(isAdminAuthenticated()).toBe(true)
    expect(getAdminToken()).toBeNull()

    logoutAdmin()
    expect(isAdminAuthenticated()).toBe(false)
  })

  it('authenticates against Worker /auth/login and manages 24h token expiration', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
    expect(getUploadWorkerUrl()).toBe('https://upload.kelwim.workers.dev')

    const futureExp = Date.now() + 86_400_000
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'signed.token', expiresAt: futureExp }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    expect(await loginAdmin(' admin ', 'secret')).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://upload.kelwim.workers.dev/auth/login',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'secret' }),
      }),
    )
    expect(getAdminToken()).toBe('signed.token')
    expect(isAdminAuthenticated()).toBe(true)

    // Expired token clears session
    window.sessionStorage.setItem(
      ADMIN_TOKEN_SESSION_KEY,
      JSON.stringify({ token: 'expired.token', expiresAt: Date.now() - 1000 }),
    )
    expect(getAdminToken()).toBeNull()
    expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
    expect(isAdminAuthenticated()).toBe(false)
  })

  it('returns false on Worker 401 and throws on network failure', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Usuário ou senha inválidos.' }), {
        status: 401,
      }),
    )

    expect(await loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: 'Muitas tentativas de login. Aguarde um minuto.' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    await expect(loginAdmin('admin', 'secret')).rejects.toThrow(
      'Muitas tentativas de login. Aguarde um minuto.',
    )

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'))
    await expect(loginAdmin('admin', 'secret')).rejects.toThrow(
      /não foi possível conectar/i,
    )
  })

  it('prefers VITE_API_URL over legacy VITE_UPLOAD_WORKER_URL and strips trailing slashes', () => {
    expect(isApiConfigured()).toBe(false)
    expect(getApiBaseUrl()).toBe('')

    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://legacy.workers.dev///')
    expect(isApiConfigured()).toBe(true)
    expect(getApiBaseUrl()).toBe('https://legacy.workers.dev')
    expect(getUploadWorkerUrl()).toBe('https://legacy.workers.dev')

    vi.stubEnv('VITE_API_URL', 'https://api.kelwim.com.br/')
    expect(getApiBaseUrl()).toBe('https://api.kelwim.com.br')
    expect(getUploadWorkerUrl()).toBe('https://api.kelwim.com.br')
  })

  it('treats VITE_API_URL="/" as configured same-origin with empty base URL and fetches /auth/login', async () => {
    vi.stubEnv('VITE_API_URL', '/')
    expect(isApiConfigured()).toBe(true)
    expect(getApiBaseUrl()).toBe('')
    expect(isAdminAuthenticated()).toBe(false)

    const futureExp = Date.now() + 86_400_000
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'same.origin.token', expiresAt: futureExp }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    expect(await loginAdmin('admin', 'secret')).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      '/auth/login',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'secret' }),
      }),
    )
    expect(isAdminAuthenticated()).toBe(true)
  })
})
