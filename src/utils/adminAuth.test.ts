import { beforeEach, describe, expect, it } from 'vitest'
import {
  ADMIN_SESSION_KEY,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  validateAdminCredentials,
} from './adminAuth'

describe('adminAuth', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  it('validates default admin/admin credentials', () => {
    expect(validateAdminCredentials('admin', 'admin')).toBe(true)
    expect(validateAdminCredentials(' admin ', 'admin')).toBe(true)
    expect(validateAdminCredentials('admin', 'wrong')).toBe(false)
    expect(validateAdminCredentials('user', 'admin')).toBe(false)
  })

  it('persists session in sessionStorage on login and clears on logout', () => {
    expect(isAdminAuthenticated()).toBe(false)
    expect(loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    expect(loginAdmin('admin', 'admin')).toBe(true)
    expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBe('true')
    expect(isAdminAuthenticated()).toBe(true)

    logoutAdmin()
    expect(isAdminAuthenticated()).toBe(false)
  })
})
