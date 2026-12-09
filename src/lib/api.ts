function getRawApiUrl(): string {
  const apiUrl = (import.meta.env.VITE_API_URL ?? '').trim()
  const legacyWorkerUrl = (import.meta.env.VITE_UPLOAD_WORKER_URL ?? '').trim()
  return apiUrl || legacyWorkerUrl
}

export function getApiBaseUrl(): string {
  return getRawApiUrl().replace(/\/+$/, '')
}

export function isApiConfigured(): boolean {
  return (
    getRawApiUrl().length > 0 ||
    (import.meta.env.PROD && import.meta.env.MODE !== 'test')
  )
}
