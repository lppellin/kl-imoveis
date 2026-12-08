import { isApiConfigured } from '../lib/api'
import {
  getAdminToken,
  getUploadWorkerUrl,
  logoutAdmin,
} from '../utils/adminAuth'

export class AdminSessionExpiredError extends Error {
  constructor(
    message = 'Sua sessão administrativa expirou. Faça login novamente.',
  ) {
    super(message)
    this.name = 'AdminSessionExpiredError'
  }
}

export interface UploadedImageResult {
  key: string
  url: string
}

export function isUploadWorkerConfigured(): boolean {
  return isApiConfigured()
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: unknown }
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }
  } catch {
    // Non-JSON error response
  }
  return `Falha ao enviar imagem (HTTP ${response.status}).`
}

export async function uploadPropertyImage(
  file: File,
): Promise<UploadedImageResult> {
  if (!isApiConfigured()) {
    throw new Error('Serviço de upload de imagens não está configurado.')
  }
  const workerUrl = getUploadWorkerUrl()

  const token = getAdminToken()
  if (!token) {
    logoutAdmin()
    throw new AdminSessionExpiredError()
  }

  const formData = new FormData()
  formData.append('file', file)

  let response: Response
  try {
    response = await fetch(`${workerUrl}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de upload de imagens.')
  }

  if (response.status === 401) {
    logoutAdmin()
    throw new AdminSessionExpiredError()
  }

  if (!response.ok) {
    throw new Error(await readErrorMessage(response))
  }

  let data: Partial<UploadedImageResult>
  try {
    data = (await response.json()) as Partial<UploadedImageResult>
  } catch {
    throw new Error('Resposta inválida do servidor de upload.')
  }

  if (
    typeof data.key !== 'string' ||
    data.key.length === 0 ||
    typeof data.url !== 'string' ||
    data.url.length === 0
  ) {
    throw new Error('Resposta inválida do servidor de upload.')
  }

  return { key: data.key, url: data.url }
}

export async function deletePropertyImages(urls: string[]): Promise<void> {
  const validUrls = urls.filter(
    (url) => typeof url === 'string' && url.trim().length > 0,
  )
  if (validUrls.length === 0) return

  if (!isApiConfigured()) return
  const workerUrl = getUploadWorkerUrl()

  const token = getAdminToken()
  if (!token) return

  try {
    await fetch(`${workerUrl}/images`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ urls: validUrls }),
    })
  } catch {
    // Best-effort cleanup: never block or revert confirmed operations
  }
}
