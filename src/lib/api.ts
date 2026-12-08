export function getApiBaseUrl(): string {
  const apiUrl = (import.meta.env.VITE_API_URL ?? '').trim()
  const legacyWorkerUrl = (import.meta.env.VITE_UPLOAD_WORKER_URL ?? '').trim()
  return (apiUrl || legacyWorkerUrl).replace(/\/+$/, '')
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl().length > 0
}
