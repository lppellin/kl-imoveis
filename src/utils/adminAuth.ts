import { getApiBaseUrl, isApiConfigured } from '../lib/api'

export const ADMIN_SESSION_KEY = 'kelwim_admin_authenticated'
export const ADMIN_TOKEN_SESSION_KEY = 'kelwim_admin_token_session'

interface AdminTokenSession {
  token: string
  expiresAt: number
}

export function getUploadWorkerUrl(): string {
  return getApiBaseUrl()
}

function getExpectedCredentials(): { username: string; password: string } {
  if (import.meta.env.PROD && import.meta.env.MODE !== 'test') {
    return { username: '', password: '' }
  }
  const username = (import.meta.env.VITE_ADMIN_USER ?? 'admin').trim() || 'admin'
  const password = import.meta.env.VITE_ADMIN_PASS ?? 'admin'
  return { username, password }
}

export function validateAdminCredentials(
  username: string,
  password: string,
): boolean {
  const expected = getExpectedCredentials()
  return username.trim() === expected.username && password === expected.password
}

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<AdminTokenSession>
    if (
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now()
    ) {
      return parsed.token
    }
  } catch {
    // Malformed session entry
  }
  window.sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY)
  return null
}

export function isAdminAuthenticated(): boolean {
  if (typeof window === 'undefined') return false
  if (isApiConfigured()) {
    return getAdminToken() !== null
  }
  return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
}

export async function loginAdmin(
  username: string,
  password: string,
): Promise<boolean> {
  if (!isApiConfigured()) {
    if (!validateAdminCredentials(username, password)) {
      return false
    }
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
    return true
  }

  const workerUrl = getUploadWorkerUrl()

  let response: Response
  try {
    response = await fetch(`${workerUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de autenticação.')
  }

  if (response.status === 401) {
    return false
  }
  if (!response.ok) {
    let message = 'Erro ao autenticar no painel administrativo.'
    try {
      const payload = (await response.json()) as { error?: unknown }
      if (typeof payload.error === 'string' && payload.error.trim()) {
        message = payload.error
      }
    } catch {
      // Non-JSON error response
    }
    throw new Error(message)
  }

  const data = (await response.json()) as Partial<AdminTokenSession>
  if (typeof data.token !== 'string' || typeof data.expiresAt !== 'number') {
    throw new Error('Resposta de autenticação inválida.')
  }

  window.sessionStorage.setItem(
    ADMIN_TOKEN_SESSION_KEY,
    JSON.stringify({ token: data.token, expiresAt: data.expiresAt }),
  )
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
  return true
}

export function logoutAdmin(): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY)
  window.sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY)
}
