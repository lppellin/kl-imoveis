import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ADMIN_SESSION_KEY,
  ADMIN_TOKEN_SESSION_KEY,
} from '../utils/adminAuth'
import {
  AdminSessionExpiredError,
  deletePropertyImages,
  isUploadWorkerConfigured,
  uploadPropertyImage,
  uploadPropertyVideo,
} from './imageUploadService'

function seedAdminSession(token = 'valid.jwt.token', expiresAt = Date.now() + 60_000) {
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
  window.sessionStorage.setItem(
    ADMIN_TOKEN_SESSION_KEY,
    JSON.stringify({ token, expiresAt }),
  )
}

describe('imageUploadService', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
  })

  describe('isUploadWorkerConfigured', () => {
    it('returns false when VITE_UPLOAD_WORKER_URL is unset or empty and true when set', () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
      expect(isUploadWorkerConfigured()).toBe(false)

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '   ')
      expect(isUploadWorkerConfigured()).toBe(false)

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
      expect(isUploadWorkerConfigured()).toBe(true)

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
      vi.stubEnv('VITE_API_URL', '/')
      expect(isUploadWorkerConfigured()).toBe(true)
    })
  })

  describe('uploadPropertyImage', () => {
    it('sends POST /images with Bearer token and FormData containing file, returning { key, url }', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
      seedAdminSession('signed.token')

      const file = new File(['webp-bytes'], 'sala.webp', { type: 'image/webp' })
      const expected = {
        key: 'properties/2026/11/abc.webp',
        url: 'https://cdn.kelwim.com.br/properties/2026/11/abc.webp',
      }

      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(expected), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      const result = await uploadPropertyImage(file)

      expect(result).toEqual(expected)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe('https://upload.kelwim.workers.dev/images')
      expect(init?.method).toBe('POST')
      expect(init?.headers).toEqual({ Authorization: 'Bearer signed.token' })
      expect(init?.body).toBeInstanceOf(FormData)
      if (init?.body instanceof FormData) {
        expect(init.body.get('file')).toBe(file)
      }
    })

    it('sends POST /images to same-origin when VITE_API_URL="/"', async () => {
      vi.stubEnv('VITE_API_URL', '/')
      seedAdminSession('signed.token')

      const file = new File(['webp-bytes'], 'sala.webp', { type: 'image/webp' })
      const expected = {
        key: 'properties/2026/11/abc.webp',
        url: 'https://cdn.kelwim.com.br/properties/2026/11/abc.webp',
      }

      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(expected), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      const result = await uploadPropertyImage(file)
      expect(result).toEqual(expected)
      expect(fetchMock).toHaveBeenCalledWith(
        '/images',
        expect.objectContaining({
          method: 'POST',
          headers: { Authorization: 'Bearer signed.token' },
        }),
      )
    })

    it('clears admin session and throws AdminSessionExpiredError when token is missing', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')

      const fetchMock = vi.spyOn(globalThis, 'fetch')
      const file = new File(['bytes'], 'foto.webp', { type: 'image/webp' })

      await expect(uploadPropertyImage(file)).rejects.toBeInstanceOf(
        AdminSessionExpiredError,
      )
      expect(fetchMock).not.toHaveBeenCalled()
      expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBeNull()
      expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
    })

    it('clears admin session and throws AdminSessionExpiredError when Worker responds 401', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession('expired-or-revoked.token')

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Sessão expirada ou não autorizada.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      const file = new File(['bytes'], 'foto.webp', { type: 'image/webp' })
      try {
        await uploadPropertyImage(file)
        expect.unreachable('Expected AdminSessionExpiredError')
      } catch (error) {
        expect(error).toBeInstanceOf(AdminSessionExpiredError)
        expect((error as Error).message).toMatch(/faça login novamente/i)
      }
      expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBeNull()
      expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
    })

    it('surfaces Worker JSON { error } on 413/415/500 responses and falls back cleanly on invalid JSON', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      const file = new File(['bytes'], 'foto.webp', { type: 'image/webp' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Imagem excede o limite permitido de 1,5 MB.' }),
          { status: 413, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      await expect(uploadPropertyImage(file)).rejects.toThrow(
        'Imagem excede o limite permitido de 1,5 MB.',
      )

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Formato não suportado. Envie imagens WebP, JPG ou PNG.' }),
          { status: 415, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      await expect(uploadPropertyImage(file)).rejects.toThrow(
        'Formato não suportado. Envie imagens WebP, JPG ou PNG.',
      )

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Internal Server Error', { status: 500 }),
      )
      await expect(uploadPropertyImage(file)).rejects.toThrow(/500/)
    })

    it('throws a clean error on network failure or unconfigured Worker URL', async () => {
      const file = new File(['bytes'], 'foto.webp', { type: 'image/webp' })

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
      await expect(uploadPropertyImage(file)).rejects.toThrow(/não está configurado/i)

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'))

      await expect(uploadPropertyImage(file)).rejects.toThrow(
        /não foi possível conectar/i,
      )
    })
  })

  describe('uploadPropertyVideo', () => {
    it('sends POST /videos with Bearer token and FormData containing file, returning { key, url }', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
      seedAdminSession('signed.token')

      const file = new File(['mp4-bytes'], 'tour.mp4', { type: 'video/mp4' })
      const expected = {
        key: 'properties/videos/2026/12/tour.mp4',
        url: 'https://cdn.kelwim.com.br/properties/videos/2026/12/tour.mp4',
      }

      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(expected), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      const result = await uploadPropertyVideo(file)

      expect(result).toEqual(expected)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe('https://upload.kelwim.workers.dev/videos')
      expect(init?.method).toBe('POST')
      expect(init?.headers).toEqual({ Authorization: 'Bearer signed.token' })
      expect(init?.body).toBeInstanceOf(FormData)
      if (init?.body instanceof FormData) {
        expect(init.body.get('file')).toBe(file)
      }
    })

    it('clears admin session and throws AdminSessionExpiredError when token is missing', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')

      const fetchMock = vi.spyOn(globalThis, 'fetch')
      const file = new File(['mp4-bytes'], 'tour.mp4', { type: 'video/mp4' })

      await expect(uploadPropertyVideo(file)).rejects.toBeInstanceOf(
        AdminSessionExpiredError,
      )
      expect(fetchMock).not.toHaveBeenCalled()
      expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBeNull()
      expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
    })

    it('clears admin session and throws AdminSessionExpiredError when Worker responds 401', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession('expired-or-revoked.token')

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Sessão expirada ou não autorizada.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      const file = new File(['mp4-bytes'], 'tour.mp4', { type: 'video/mp4' })
      try {
        await uploadPropertyVideo(file)
        expect.unreachable('Expected AdminSessionExpiredError')
      } catch (error) {
        expect(error).toBeInstanceOf(AdminSessionExpiredError)
        expect((error as Error).message).toMatch(/faça login novamente/i)
      }
      expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBeNull()
      expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
    })

    it('surfaces Worker JSON { error } on 413/415 responses and falls back cleanly on non-JSON errors', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      const file = new File(['mp4-bytes'], 'tour.mp4', { type: 'video/mp4' })

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Vídeo excede o limite permitido de 50 MB.' }),
          { status: 413, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      await expect(uploadPropertyVideo(file)).rejects.toThrow(
        'Vídeo excede o limite permitido de 50 MB.',
      )

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Formato não suportado. Envie vídeos MP4 ou WebM.' }),
          { status: 415, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      await expect(uploadPropertyVideo(file)).rejects.toThrow(
        'Formato não suportado. Envie vídeos MP4 ou WebM.',
      )

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Internal Server Error', { status: 500 }),
      )
      await expect(uploadPropertyVideo(file)).rejects.toThrow(
        'Falha ao enviar vídeo (HTTP 500).',
      )
    })

    it('throws a clean error on network failure or unconfigured Worker URL', async () => {
      const file = new File(['mp4-bytes'], 'tour.mp4', { type: 'video/mp4' })

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
      await expect(uploadPropertyVideo(file)).rejects.toThrow(/não está configurado/i)

      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'))

      await expect(uploadPropertyVideo(file)).rejects.toThrow(
        /não foi possível conectar/i,
      )
    })
  })

  describe('deletePropertyImages', () => {
    it('sends DELETE /images with { urls } and Bearer token', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
      seedAdminSession('delete.token')

      const urls = [
        'https://cdn.kelwim.com.br/properties/2026/11/a.webp',
        'https://cdn.kelwim.com.br/properties/2026/11/b.webp',
      ]

      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted: 2 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

      await expect(deletePropertyImages(urls)).resolves.toBeUndefined()
      expect(fetchMock).toHaveBeenCalledWith(
        'https://upload.kelwim.workers.dev/images',
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer delete.token',
          },
          body: JSON.stringify({ urls }),
        },
      )
    })

    it('no-ops when Worker URL or token is missing or urls is empty', async () => {
      const fetchMock = vi.spyOn(globalThis, 'fetch')

      // Empty urls
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      await deletePropertyImages([])
      expect(fetchMock).not.toHaveBeenCalled()

      // Missing Worker URL
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
      await deletePropertyImages(['https://cdn.kelwim.com.br/properties/2026/11/a.webp'])
      expect(fetchMock).not.toHaveBeenCalled()

      // Missing token
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      window.sessionStorage.clear()
      await deletePropertyImages(['https://cdn.kelwim.com.br/properties/2026/11/a.webp'])
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('never throws on HTTP or network errors (best-effort)', async () => {
      vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
      seedAdminSession()
      const urls = ['https://cdn.kelwim.com.br/properties/2026/11/a.webp']

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Erro interno' }), { status: 500 }),
      )
      await expect(deletePropertyImages(urls)).resolves.toBeUndefined()

      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'))
      await expect(deletePropertyImages(urls)).resolves.toBeUndefined()
    })
  })
})
