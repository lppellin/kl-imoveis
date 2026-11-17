export const ADMIN_SESSION_KEY = 'kelwim_admin_authenticated'

function getExpectedCredentials(): { username: string; password: string } {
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

export function isAdminAuthenticated(): boolean {
  if (typeof window === 'undefined') return false
  return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
}

export function loginAdmin(username: string, password: string): boolean {
  if (!validateAdminCredentials(username, password)) {
    return false
  }
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
  return true
}

export function logoutAdmin(): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY)
}
