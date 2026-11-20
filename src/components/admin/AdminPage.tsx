import { useState } from 'react'
import type { Property } from '../../types/property'
import { isAdminAuthenticated, logoutAdmin } from '../../utils/adminAuth'
import { AdminDashboard } from './AdminDashboard'
import { AdminLogin } from './AdminLogin'

interface AdminPageProps {
  onNavigateHome: () => void
  onPropertiesUpdated?: (properties: Property[]) => void
}

export function AdminPage({
  onNavigateHome,
  onPropertiesUpdated,
}: AdminPageProps) {
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    isAdminAuthenticated(),
  )

  const handleLogout = () => {
    logoutAdmin()
    setAuthenticated(false)
  }

  if (!authenticated) {
    return (
      <AdminLogin
        onSuccess={() => setAuthenticated(true)}
        onNavigateHome={onNavigateHome}
      />
    )
  }

  return (
    <AdminDashboard
      onLogout={handleLogout}
      onNavigateHome={onNavigateHome}
      onPropertiesUpdated={onPropertiesUpdated}
    />
  )
}
