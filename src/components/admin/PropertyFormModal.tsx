import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap'
import {
  formatThousandsPriceInput,
  parseThousandsPriceInput,
} from '../../utils/formatters'
import {
  deletePropertyImages,
  isUploadWorkerConfigured,
  uploadPropertyImage,
  uploadPropertyVideo,
} from '../../services/imageUploadService'
import type { PropertyInput } from '../../services/propertyRepository'
import type { Property, PropertyType, PropertyVideo } from '../../types/property'
import { compressPropertyImage } from '../../utils/imageCompression'
import { compressPropertyVideo } from '../../utils/videoCompression'

interface PropertyFormModalProps {
  property: Property | null
  onClose: () => void
  onSubmit: (input: PropertyInput) => Promise<void>
}

interface FormState {
  code: string
  title: string
  headline: string
  type: PropertyType
  neighborhood: string
  city: string
  state: string
  areaM2: string
  builtAreaM2: string
  landAreaM2: string
  suites: string
  bedrooms: string
  bathrooms: string
  parkingSpaces: string
  furnishedStatus: string
  iptu: string
  price: string
  description: string
  images: string[]
  videos: PropertyVideo[]
  isHidden: boolean
}

const PROPERTY_TYPES: PropertyType[] = [
  'Casa',
  'Apartamento',
  'Terreno',
]

const MAX_CONCURRENT_UPLOADS = 2
const MAX_VIDEOS_PER_PROPERTY = 10

interface UploadQueueItem {
  id: number
  file: File
  fileName: string
  status: 'queued' | 'compressing' | 'uploading' | 'error'
  error?: string
}

interface VideoUploadQueueItem {
  id: number
  file: File
  fileName: string
  status: 'queued' | 'compressing' | 'uploading' | 'error'
  progress: number
  error?: string
}

function collectVideoUrls(videos: PropertyVideo[]): string[] {
  return videos.flatMap((v) => (v.posterUrl ? [v.url, v.posterUrl] : [v.url]))
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[#1E1E40]/50 bg-white ps-3 pe-8 py-2.5 text-base text-neutral-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:py-2 sm:text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'

import { ClearableField } from '../ui/ClearableField'

function buildInitialState(property: Property | null): FormState {
  if (!property) {
    return {
      code: '',
      title: '',
      headline: '',
      type: 'Casa',
      neighborhood: '',
      city: '',
      state: 'SC',
      areaM2: '',
      builtAreaM2: '',
      landAreaM2: '',
      suites: '',
      bedrooms: '0',
      bathrooms: '0',
      parkingSpaces: '0',
      furnishedStatus: '',
      iptu: '',
      price: '',
      description: '',
      images: [],
      videos: [],
      isHidden: false,
    }
  }

  return {
    code: property.code,
    title: property.title,
    headline: property.headline ?? '',
    type: property.type,
    neighborhood: property.neighborhood,
    city: property.city,
    state: property.state,
    areaM2: String(property.areaM2),
    builtAreaM2:
      property.builtAreaM2 !== undefined ? String(property.builtAreaM2) : '',
    landAreaM2:
      property.landAreaM2 !== undefined ? String(property.landAreaM2) : '',
    suites: property.suites !== undefined ? String(property.suites) : '',
    bedrooms: String(property.bedrooms),
    bathrooms: String(property.bathrooms),
    parkingSpaces: String(property.parkingSpaces),
    furnishedStatus: property.furnishedStatus ?? '',
    iptu: property.iptu !== undefined ? String(property.iptu) : '',
    price: String(property.price),
    description: property.description ?? '',
    images: [...property.images],
    videos: (property.videos ?? []).map((video) => ({ ...video })),
    isHidden: Boolean(property.isHidden),
  }
}

function toOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  const parsed = Number(trimmed)
  return Number.isNaN(parsed) ? undefined : parsed
}

export function PropertyFormModal({
  property,
  onClose,
  onSubmit,
}: PropertyFormModalProps) {
  const [form, setForm] = useState<FormState>(() => buildInitialState(property))
  const [newImageUrl, setNewImageUrl] = useState('')
  const [newVideoUrl, setNewVideoUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [invalidFields, setInvalidFields] = useState<Set<keyof FormState>>(
    () => new Set(),
  )
  const [submitting, setSubmitting] = useState(false)
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([])
  const [videoUploadQueue, setVideoUploadQueue] = useState<
    VideoUploadQueueItem[]
  >([])
  const [videoLimitNotice, setVideoLimitNotice] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isDraggingVideo, setIsDraggingVideo] = useState(false)
  const modalRef = useRef<HTMLDivElement>(null)
  const priceInputRef = useRef<HTMLInputElement>(null)
  const pendingPriceCaretRef = useRef<number | null>(null)
  useModalFocusTrap(true, modalRef)

  const numericPrice = form.price ? Number(form.price) : undefined
  const formattedPrice = formatThousandsPriceInput(
    numericPrice && Number.isFinite(numericPrice) ? numericPrice : undefined,
  )

  useEffect(() => {
    if (pendingPriceCaretRef.current === null) return
    const pos = pendingPriceCaretRef.current
    pendingPriceCaretRef.current = null
    if (
      priceInputRef.current &&
      document.activeElement === priceInputRef.current
    ) {
      priceInputRef.current.setSelectionRange(pos, pos)
    }
  }, [formattedPrice])

  const uploadEnabled = isUploadWorkerConfigured()
  const activeVideoUploadsCount = videoUploadQueue.filter(
    (item) => item.status !== 'error',
  ).length
  const isUploading =
    uploadQueue.some((item) => item.status !== 'error') ||
    activeVideoUploadsCount > 0

  const initialMediaUrlsRef = useRef<string[]>(
    property
      ? [...property.images, ...collectVideoUrls(property.videos ?? [])]
      : [],
  )
  const uploadedInSessionRef = useRef<string[]>([])
  const pendingUploadsRef = useRef<UploadQueueItem[]>([])
  const pendingVideoUploadsRef = useRef<VideoUploadQueueItem[]>([])
  const activeWorkersRef = useRef(0)
  const videoWorkerActiveRef = useRef(false)
  const nextQueueIdRef = useRef(0)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setInvalidFields((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
  }

  const processUploadItem = async (item: UploadQueueItem) => {
    if (!isMountedRef.current) return
    setUploadQueue((prev) =>
      prev.map((entry) =>
        entry.id === item.id
          ? { ...entry, status: 'compressing', error: undefined }
          : entry,
      ),
    )

    try {
      const compressed = await compressPropertyImage(item.file)
      if (!isMountedRef.current) return

      setUploadQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, status: 'uploading' } : entry,
        ),
      )

      const uploaded = await uploadPropertyImage(compressed.file)
      if (!isMountedRef.current) {
        void Promise.resolve(deletePropertyImages([uploaded.url])).catch(
          () => {},
        )
        return
      }

      uploadedInSessionRef.current.push(uploaded.url)
      setForm((prev) => ({ ...prev, images: [...prev.images, uploaded.url] }))
      setUploadQueue((prev) => prev.filter((entry) => entry.id !== item.id))
    } catch (err) {
      if (!isMountedRef.current) return
      const message =
        err instanceof Error ? err.message : 'Falha ao enviar a foto.'
      setUploadQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? { ...entry, status: 'error', error: message }
            : entry,
        ),
      )
    }
  }

  const pumpUploadQueue = () => {
    while (
      activeWorkersRef.current < MAX_CONCURRENT_UPLOADS &&
      pendingUploadsRef.current.length > 0
    ) {
      const next = pendingUploadsRef.current.shift()
      if (!next) break
      activeWorkersRef.current += 1
      void processUploadItem(next).finally(() => {
        activeWorkersRef.current -= 1
        if (isMountedRef.current) {
          pumpUploadQueue()
        }
      })
    }
  }

  const enqueueFiles = (fileList: FileList | File[]) => {
    if (!uploadEnabled) return
    const files = Array.from(fileList)
    if (files.length === 0) return

    const newItems: UploadQueueItem[] = files.map((file) => {
      nextQueueIdRef.current += 1
      return {
        id: nextQueueIdRef.current,
        file,
        fileName: file.name,
        status: 'queued',
      }
    })

    pendingUploadsRef.current.push(...newItems)
    setUploadQueue((prev) => [...prev, ...newItems])
    pumpUploadQueue()
  }

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      enqueueFiles(event.target.files)
    }
    event.target.value = ''
  }

  const handleDropZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (uploadEnabled) {
      setIsDragging(true)
    }
  }

  const handleDropZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDropZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (uploadEnabled && event.dataTransfer.files.length > 0) {
      enqueueFiles(event.dataTransfer.files)
    }
  }

  const handleDismissUploadError = (id: number) => {
    setUploadQueue((prev) => prev.filter((entry) => entry.id !== id))
  }

  const processVideoUploadItem = async (item: VideoUploadQueueItem) => {
    if (!isMountedRef.current) return
    setVideoUploadQueue((prev) =>
      prev.map((entry) =>
        entry.id === item.id
          ? { ...entry, status: 'compressing', progress: 0, error: undefined }
          : entry,
      ),
    )

    try {
      const compressed = await compressPropertyVideo(item.file, {
        onProgress: (percent) => {
          if (!isMountedRef.current) return
          setVideoUploadQueue((prev) =>
            prev.map((entry) =>
              entry.id === item.id ? { ...entry, progress: percent } : entry,
            ),
          )
        },
      })
      if (!isMountedRef.current) return

      setVideoUploadQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, status: 'uploading' } : entry,
        ),
      )

      const uploadedVideo = await uploadPropertyVideo(compressed.file)
      if (!isMountedRef.current) {
        void Promise.resolve(deletePropertyImages([uploadedVideo.url])).catch(
          () => {},
        )
        return
      }

      let posterUrl: string | undefined
      if (compressed.posterFile) {
        try {
          const uploadedPoster = await uploadPropertyImage(
            compressed.posterFile,
          )
          if (!isMountedRef.current) {
            void Promise.resolve(
              deletePropertyImages([uploadedVideo.url, uploadedPoster.url]),
            ).catch(() => {})
            return
          }
          posterUrl = uploadedPoster.url
        } catch {
          posterUrl = undefined
        }
      }

      if (!isMountedRef.current) {
        void Promise.resolve(deletePropertyImages([uploadedVideo.url])).catch(
          () => {},
        )
        return
      }

      uploadedInSessionRef.current.push(uploadedVideo.url)
      if (posterUrl) {
        uploadedInSessionRef.current.push(posterUrl)
      }

      const nextVideo: PropertyVideo = posterUrl
        ? { url: uploadedVideo.url, posterUrl }
        : { url: uploadedVideo.url }

      setForm((prev) => ({ ...prev, videos: [...prev.videos, nextVideo] }))
      setVideoUploadQueue((prev) =>
        prev.filter((entry) => entry.id !== item.id),
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const message =
        err instanceof Error ? err.message : 'Falha ao enviar o vídeo.'
      setVideoUploadQueue((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? { ...entry, status: 'error', error: message }
            : entry,
        ),
      )
    }
  }

  const pumpVideoUploadQueue = () => {
    if (
      videoWorkerActiveRef.current ||
      pendingVideoUploadsRef.current.length === 0
    ) {
      return
    }
    const next = pendingVideoUploadsRef.current.shift()
    if (!next) return
    videoWorkerActiveRef.current = true
    void processVideoUploadItem(next).finally(() => {
      videoWorkerActiveRef.current = false
      if (isMountedRef.current) {
        pumpVideoUploadQueue()
      }
    })
  }

  const enqueueVideoFiles = (fileList: FileList | File[]) => {
    if (!uploadEnabled) return
    const files = Array.from(fileList)
    if (files.length === 0) return

    const remainingSlots = Math.max(
      0,
      MAX_VIDEOS_PER_PROPERTY - (form.videos.length + activeVideoUploadsCount),
    )

    if (remainingSlots === 0) {
      setVideoLimitNotice(
        `Limite máximo de ${MAX_VIDEOS_PER_PROPERTY} vídeos por imóvel atingido.`,
      )
      return
    }

    const acceptedFiles = files.slice(0, remainingSlots)
    if (files.length > remainingSlots) {
      setVideoLimitNotice(
        `Limite máximo de ${MAX_VIDEOS_PER_PROPERTY} vídeos por imóvel. Apenas os primeiros ${remainingSlots} vídeo(s) foram adicionados à fila.`,
      )
    } else {
      setVideoLimitNotice(null)
    }

    const newItems: VideoUploadQueueItem[] = acceptedFiles.map((file) => {
      nextQueueIdRef.current += 1
      return {
        id: nextQueueIdRef.current,
        file,
        fileName: file.name,
        status: 'queued',
        progress: 0,
      }
    })

    pendingVideoUploadsRef.current.push(...newItems)
    setVideoUploadQueue((prev) => [...prev, ...newItems])
    pumpVideoUploadQueue()
  }

  const handleVideoFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      enqueueVideoFiles(event.target.files)
    }
    event.target.value = ''
  }

  const handleVideoDropZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (uploadEnabled) {
      setIsDraggingVideo(true)
    }
  }

  const handleVideoDropZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDraggingVideo(false)
  }

  const handleVideoDropZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDraggingVideo(false)
    if (uploadEnabled && event.dataTransfer.files.length > 0) {
      enqueueVideoFiles(event.dataTransfer.files)
    }
  }

  const handleDismissVideoUploadError = (id: number) => {
    setVideoUploadQueue((prev) => prev.filter((entry) => entry.id !== id))
  }

  const handleAddVideo = () => {
    const trimmed = newVideoUrl.trim()
    if (!trimmed) return
    if (form.videos.length >= MAX_VIDEOS_PER_PROPERTY) {
      setVideoLimitNotice(
        `Limite máximo de ${MAX_VIDEOS_PER_PROPERTY} vídeos por imóvel atingido.`,
      )
      return
    }
    setVideoLimitNotice(null)
    setForm((prev) => ({
      ...prev,
      videos: [...prev.videos, { url: trimmed }],
    }))
    setNewVideoUrl('')
  }

  const handleMoveVideo = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= form.videos.length) return
    setForm((prev) => {
      const next = [...prev.videos]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return { ...prev, videos: next }
    })
  }

  const handleRemoveVideo = (index: number) => {
    setVideoLimitNotice(null)
    setForm((prev) => ({
      ...prev,
      videos: prev.videos.filter((_, idx) => idx !== index),
    }))
  }

  const handleClose = useCallback(() => {
    pendingUploadsRef.current = []
    pendingVideoUploadsRef.current = []
    if (uploadedInSessionRef.current.length > 0) {
      const sessionUrls = [...uploadedInSessionRef.current]
      uploadedInSessionRef.current = []
      void Promise.resolve(deletePropertyImages(sessionUrls)).catch(() => {})
    }
    onClose()
  }, [onClose])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting && !isUploading) {
        handleClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [submitting, isUploading, handleClose])

  const handleAddImage = () => {
    const trimmed = newImageUrl.trim()
    if (!trimmed) return
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }))
    setNewImageUrl('')
  }

  const handleMoveImage = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= form.images.length) return
    setForm((prev) => {
      const next = [...prev.images]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return { ...prev, images: next }
    })
  }

  const handleRemoveImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isUploading) return

    const areaM2 = Number(form.areaM2)
    const price = Number(form.price)
    const bedrooms = Number(form.bedrooms || 0)
    const bathrooms = Number(form.bathrooms || 0)
    const parkingSpaces = Number(form.parkingSpaces || 0)

    const missingFields: Array<{ key: keyof FormState; id: string }> = []
    if (!form.code.trim()) missingFields.push({ key: 'code', id: 'prop-code' })
    if (!form.title.trim()) missingFields.push({ key: 'title', id: 'prop-title' })
    if (!form.neighborhood.trim()) missingFields.push({ key: 'neighborhood', id: 'prop-neighborhood' })
    if (!form.city.trim()) missingFields.push({ key: 'city', id: 'prop-city' })
    if (!form.state.trim()) missingFields.push({ key: 'state', id: 'prop-state' })
    if (!form.areaM2.trim()) missingFields.push({ key: 'areaM2', id: 'prop-area' })
    if (!form.price.trim()) missingFields.push({ key: 'price', id: 'prop-price' })

    if (missingFields.length > 0) {
      setInvalidFields(new Set(missingFields.map((f) => f.key)))
      setError('Preencha os campos obrigatórios (*).')
      document.getElementById(missingFields[0].id)?.focus()
      return
    }

    const numericInvalid: Array<{ key: keyof FormState; id: string }> = []
    if (Number.isNaN(areaM2) || areaM2 <= 0) numericInvalid.push({ key: 'areaM2', id: 'prop-area' })
    if (Number.isNaN(price) || price <= 0) numericInvalid.push({ key: 'price', id: 'prop-price' })

    if (numericInvalid.length > 0) {
      setInvalidFields(new Set(numericInvalid.map((f) => f.key)))
      setError('Informe valores numéricos positivos para área principal e preço.')
      document.getElementById(numericInvalid[0].id)?.focus()
      return
    }

    const countInvalid: Array<{ key: keyof FormState; id: string }> = []
    if (bedrooms < 0) countInvalid.push({ key: 'bedrooms', id: 'prop-bedrooms' })
    if (bathrooms < 0) countInvalid.push({ key: 'bathrooms', id: 'prop-bathrooms' })
    if (parkingSpaces < 0) countInvalid.push({ key: 'parkingSpaces', id: 'prop-parking' })

    if (countInvalid.length > 0) {
      setInvalidFields(new Set(countInvalid.map((f) => f.key)))
      setError('Quartos, banheiros e vagas não podem ser negativos.')
      document.getElementById(countInvalid[0].id)?.focus()
      return
    }
    setInvalidFields(new Set())

    const payload: PropertyInput = {
      code: form.code.trim(),
      title: form.title.trim(),
      headline: form.headline.trim() || undefined,
      type: form.type,
      purpose: 'Venda',
      neighborhood: form.neighborhood.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      areaM2,
      builtAreaM2: toOptionalNumber(form.builtAreaM2),
      landAreaM2: toOptionalNumber(form.landAreaM2),
      suites: toOptionalNumber(form.suites),
      bedrooms,
      bathrooms,
      parkingSpaces,
      furnishedStatus: form.furnishedStatus.trim() || undefined,
      iptu: toOptionalNumber(form.iptu),
      price,
      images: form.images,
      videos: form.videos,
      description: form.description.trim() || undefined,
      isHidden: form.isHidden,
    }

    try {
      setSubmitting(true)
      setError(null)
      await onSubmit(payload)
      const keptUrls = new Set([
        ...payload.images,
        ...collectVideoUrls(payload.videos ?? []),
      ])
      const removedUrls = [
        ...new Set([
          ...initialMediaUrlsRef.current,
          ...uploadedInSessionRef.current,
        ]),
      ].filter((url) => !keptUrls.has(url))
      uploadedInSessionRef.current = []
      if (removedUrls.length > 0) {
        void Promise.resolve(deletePropertyImages(removedUrls)).catch(() => {})
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível salvar o imóvel.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={modalRef}
      tabIndex={-1}
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] focus:outline-none sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="property-modal-title"
    >
      <div className="animate-scale-in flex h-dvh w-full max-w-3xl flex-col overflow-hidden rounded-none bg-white shadow-xl sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3.5 sm:px-6 sm:py-4">
          <h2
            id="property-modal-title"
            className="text-lg font-semibold text-neutral-900"
          >
            {property ? `Editar imóvel ${property.code}` : 'Novo imóvel'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#F6F2EA] hover:text-neutral-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          onWheel={(e) => {
            if (
              e.target instanceof HTMLInputElement &&
              e.target.type === 'number' &&
              document.activeElement === e.target
            ) {
              e.target.blur()
            }
          }}
          noValidate
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            {error && (
              <p
                id="prop-form-error"
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <section className="space-y-4">
              <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Identificação & Negócio
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="prop-code"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Código *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.code)}
                    label="Código"
                    onClear={() => updateField('code', '')}
                  >
                    <input
                      id="prop-code"
                      type="text"
                      placeholder="KL-111"
                      value={form.code}
                      aria-invalid={invalidFields.has('code') || undefined}
                      aria-describedby={invalidFields.has('code') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('code', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-title"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Título *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.title)}
                    label="Título"
                    onClear={() => updateField('title', '')}
                  >
                    <input
                      id="prop-title"
                      type="text"
                      placeholder="Casa para venda"
                      value={form.title}
                      aria-invalid={invalidFields.has('title') || undefined}
                      aria-describedby={invalidFields.has('title') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('title', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="prop-headline"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Chamada / Subtítulo
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.headline)}
                    label="Chamada / Subtítulo"
                    onClear={() => updateField('headline', '')}
                  >
                    <input
                      id="prop-headline"
                      type="text"
                      placeholder="Casa com 3 quartos em Balneário Camboriú"
                      value={form.headline}
                      onChange={(e) => updateField('headline', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-type"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Tipo *
                  </label>
                  <select
                    id="prop-type"
                    value={form.type}
                    onChange={(e) =>
                      updateField('type', e.target.value as PropertyType)
                    }
                    className={INPUT_CLASS}
                  >
                    {PROPERTY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="prop-price"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Preço (R$) *
                  </label>
                  <ClearableField
                    hasValue={Boolean(formattedPrice)}
                    label="Preço"
                    onClear={() => {
                      updateField('price', '')
                      priceInputRef.current?.focus()
                    }}
                  >
                    <input
                      ref={priceInputRef}
                      id="prop-price"
                      type="text"
                      inputMode="numeric"
                      placeholder="850.000"
                      value={formattedPrice}
                      aria-invalid={invalidFields.has('price') || undefined}
                      aria-describedby={invalidFields.has('price') ? 'prop-form-error' : undefined}
                      onFocus={() => {
                        if (formattedPrice.endsWith('.000') && priceInputRef.current) {
                          const pos = formattedPrice.length - 4
                          requestAnimationFrame(() => {
                            if (
                              priceInputRef.current &&
                              document.activeElement === priceInputRef.current
                            ) {
                              priceInputRef.current.setSelectionRange(pos, pos)
                            }
                          })
                        }
                      }}
                      onChange={(e) => {
                        const prev =
                          numericPrice && Number.isFinite(numericPrice)
                            ? numericPrice
                            : undefined
                        const nextValue = parseThousandsPriceInput(
                          e.target.value,
                          prev,
                        )
                        const nextFormatted =
                          formatThousandsPriceInput(nextValue)
                        pendingPriceCaretRef.current = nextFormatted.endsWith(
                          '.000',
                        )
                          ? nextFormatted.length - 4
                          : null
                        updateField('price', nextValue ? String(nextValue) : '')
                      }}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-iptu"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    IPTU (R$)
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.iptu)}
                    label="IPTU"
                    onClear={() => updateField('iptu', '')}
                  >
                    <input
                      id="prop-iptu"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.iptu}
                      onChange={(e) => updateField('iptu', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-furnished"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Mobília
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.furnishedStatus)}
                    label="Mobília"
                    onClear={() => updateField('furnishedStatus', '')}
                  >
                    <input
                      id="prop-furnished"
                      type="text"
                      placeholder="Mobiliado, Mobília parcial ou Sem mobília"
                      value={form.furnishedStatus}
                      onChange={(e) => updateField('furnishedStatus', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Localização
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-neighborhood"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Bairro *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.neighborhood)}
                    label="Bairro"
                    onClear={() => updateField('neighborhood', '')}
                  >
                    <input
                      id="prop-neighborhood"
                      type="text"
                      value={form.neighborhood}
                      aria-invalid={invalidFields.has('neighborhood') || undefined}
                      aria-describedby={invalidFields.has('neighborhood') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('neighborhood', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-city"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Cidade *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.city)}
                    label="Cidade"
                    onClear={() => updateField('city', '')}
                  >
                    <input
                      id="prop-city"
                      type="text"
                      value={form.city}
                      aria-invalid={invalidFields.has('city') || undefined}
                      aria-describedby={invalidFields.has('city') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('city', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-state"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    UF *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.state)}
                    label="UF"
                    onClear={() => updateField('state', '')}
                  >
                    <input
                      id="prop-state"
                      type="text"
                      maxLength={2}
                      value={form.state}
                      aria-invalid={invalidFields.has('state') || undefined}
                      aria-describedby={invalidFields.has('state') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('state', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Medidas & Cômodos
              </h3>
              <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
                <div>
                  <label
                    htmlFor="prop-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área principal (m²) *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.areaM2)}
                    label="Área principal"
                    onClear={() => updateField('areaM2', '')}
                  >
                    <input
                      id="prop-area"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.areaM2}
                      aria-invalid={invalidFields.has('areaM2') || undefined}
                      aria-describedby={invalidFields.has('areaM2') ? 'prop-form-error' : undefined}
                      onChange={(e) => updateField('areaM2', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-built-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área construída (m²)
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.builtAreaM2)}
                    label="Área construída"
                    onClear={() => updateField('builtAreaM2', '')}
                  >
                    <input
                      id="prop-built-area"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.builtAreaM2}
                      onChange={(e) => updateField('builtAreaM2', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-land-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área do terreno (m²)
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.landAreaM2)}
                    label="Área do terreno"
                    onClear={() => updateField('landAreaM2', '')}
                  >
                    <input
                      id="prop-land-area"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.landAreaM2}
                      onChange={(e) => updateField('landAreaM2', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-suites"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Suítes
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.suites)}
                    label="Suítes"
                    onClear={() => updateField('suites', '')}
                  >
                    <input
                      id="prop-suites"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={form.suites}
                      onChange={(e) => updateField('suites', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-bedrooms"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Quartos *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.bedrooms)}
                    label="Quartos"
                    onClear={() => updateField('bedrooms', '')}
                  >
                    <input
                      id="prop-bedrooms"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      aria-describedby="prop-bedrooms-hint"
                      value={form.bedrooms}
                      onChange={(e) => updateField('bedrooms', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                  <p
                    id="prop-bedrooms-hint"
                    className="mt-1 text-[11px] leading-tight text-neutral-500"
                  >
                    Inclui as suítes.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="prop-bathrooms"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Banheiros *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.bathrooms)}
                    label="Banheiros"
                    onClear={() => updateField('bathrooms', '')}
                  >
                    <input
                      id="prop-bathrooms"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={form.bathrooms}
                      onChange={(e) => updateField('bathrooms', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>

                <div>
                  <label
                    htmlFor="prop-parking"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Vagas de garagem *
                  </label>
                  <ClearableField
                    hasValue={Boolean(form.parkingSpaces)}
                    label="Vagas de garagem"
                    onClear={() => updateField('parkingSpaces', '')}
                  >
                    <input
                      id="prop-parking"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={form.parkingSpaces}
                      onChange={(e) => updateField('parkingSpaces', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <label
                htmlFor="prop-description"
                className="block text-xs font-semibold tracking-wider text-neutral-500 uppercase"
              >
                Descrição
              </label>
              <textarea
                id="prop-description"
                rows={4}
                placeholder="Detalhes completos do imóvel…"
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                className={INPUT_CLASS}
              />
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                  Vídeos do imóvel
                </h3>
                <span className="text-xs text-neutral-500 tabular-nums">
                  {form.videos.length}/{MAX_VIDEOS_PER_PROPERTY}
                </span>
              </div>

              {uploadEnabled ? (
                <div
                  onDragOver={handleVideoDropZoneDragOver}
                  onDragLeave={handleVideoDropZoneDragLeave}
                  onDrop={handleVideoDropZoneDrop}
                  className={`rounded-xl border-2 border-dashed p-4 text-center transition ${
                    isDraggingVideo
                      ? 'border-[#E95D13] bg-[#E95D13]/5'
                      : 'border-neutral-300 bg-[#F6F2EA] hover:border-neutral-400'
                  }`}
                >
                  <input
                    id="prop-upload-videos"
                    type="file"
                    accept="video/*"
                    multiple
                    aria-label="Selecionar vídeos para upload"
                    disabled={
                      form.videos.length + activeVideoUploadsCount >=
                      MAX_VIDEOS_PER_PROPERTY
                    }
                    onChange={handleVideoFileInputChange}
                    className="sr-only"
                  />
                  <label
                    htmlFor="prop-upload-videos"
                    className="flex cursor-pointer flex-col items-center gap-1.5 text-sm text-neutral-700"
                  >
                    <Upload
                      className="h-5 w-5 text-[#E95D13]"
                      aria-hidden="true"
                    />
                    <span className="font-medium text-neutral-900">
                      Enviar vídeos
                    </span>
                    <span className="text-xs text-neutral-500">
                      Vídeos curtos (30s–1 min) são comprimidos automaticamente
                      para 720p MP4 (até 25 MB) e aparecem primeiro na galeria.
                    </span>
                  </label>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    Upload direto de vídeos desativado neste ambiente. Configure{' '}
                    <code className="font-semibold">VITE_UPLOAD_WORKER_URL</code>{' '}
                    ou adicione URLs externas abaixo.
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="flex-1">
                      <label htmlFor="prop-new-video-url" className="sr-only">
                        URL do vídeo
                      </label>
                      <ClearableField
                        hasValue={Boolean(newVideoUrl)}
                        label="URL do vídeo"
                        onClear={() => setNewVideoUrl('')}
                      >
                        <input
                          id="prop-new-video-url"
                          type="url"
                          placeholder="https://... (ou cole a URL externa do vídeo MP4)"
                          value={newVideoUrl}
                          onChange={(e) => setNewVideoUrl(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </ClearableField>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddVideo}
                      className="inline-flex min-h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-[#F6F2EA] px-3 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-[#1E1E40]/10 sm:w-auto"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Adicionar vídeo
                    </button>
                  </div>
                </>
              )}

              {videoLimitNotice && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {videoLimitNotice}
                </p>
              )}

              {videoUploadQueue.length > 0 && (
                <ul className="space-y-2" aria-label="Fila de envio de vídeos">
                  {videoUploadQueue.map((item) => (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                        item.status === 'error'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-neutral-200 bg-[#F6F2EA] text-neutral-700'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {item.status === 'error' ? (
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Loader2
                            className="h-4 w-4 shrink-0 animate-spin text-[#E95D13]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate font-medium">
                          {item.fileName}
                        </span>
                        <span className="shrink-0 text-neutral-500 tabular-nums">
                          {item.status === 'queued' && 'Na fila...'}
                          {item.status === 'compressing' &&
                            `Comprimindo ${item.progress}%...`}
                          {item.status === 'uploading' && 'Enviando...'}
                        </span>
                        {item.status === 'error' && item.error && (
                          <span className="truncate text-red-700">
                            {item.error}
                          </span>
                        )}
                      </div>
                      {item.status === 'error' && (
                        <button
                          type="button"
                          onClick={() => handleDismissVideoUploadError(item.id)}
                          aria-label="Dispensar erro de vídeo"
                          className="shrink-0 rounded px-2 py-1 text-xs font-medium text-red-700 underline hover:bg-red-100"
                        >
                          Dispensar erro
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {form.videos.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Nenhum vídeo adicionado ainda.
                </p>
              ) : (
                <ul className="space-y-2">
                  {form.videos.map((video, index) => (
                    <li
                      key={`${video.url}-${index}`}
                      className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-[#F6F2EA] p-2 sm:gap-3"
                    >
                      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded bg-[#1E1E40] outline-1 -outline-offset-1 outline-black/10">
                        {video.posterUrl && (
                          <img
                            src={video.posterUrl}
                            alt={`Miniatura do vídeo ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <Play
                            className="h-4 w-4 fill-white text-white"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-neutral-900">
                          Vídeo {index + 1}
                        </span>
                        <span className="block truncate text-[11px] text-neutral-600">
                          {video.url}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleMoveVideo(index, -1)}
                          disabled={index === 0}
                          aria-label={`Mover vídeo ${index + 1} para cima`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-[#1E1E40]/10 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveVideo(index, 1)}
                          disabled={index === form.videos.length - 1}
                          aria-label={`Mover vídeo ${index + 1} para baixo`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-[#1E1E40]/10 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveVideo(index)}
                          aria-label={`Remover vídeo ${index + 1}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Fotos
              </h3>

              {uploadEnabled ? (
                <div
                  onDragOver={handleDropZoneDragOver}
                  onDragLeave={handleDropZoneDragLeave}
                  onDrop={handleDropZoneDrop}
                  className={`rounded-xl border-2 border-dashed p-4 text-center transition ${
                    isDragging
                      ? 'border-[#E95D13] bg-[#E95D13]/5'
                      : 'border-neutral-300 bg-[#F6F2EA] hover:border-neutral-400'
                  }`}
                >
                  <input
                    id="prop-upload-images"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileInputChange}
                    className="sr-only"
                  />
                  <label
                    htmlFor="prop-upload-images"
                    className="flex cursor-pointer flex-col items-center gap-1.5 text-sm text-neutral-700"
                  >
                    <Upload
                      className="h-5 w-5 text-[#E95D13]"
                      aria-hidden="true"
                    />
                    <span className="font-medium text-neutral-900">
                      Enviar fotos
                    </span>
                    <span className="text-xs text-neutral-500">
                      Toque para escolher fotos ou arraste imagens aqui
                      (conversão automática para WebP)
                    </span>
                  </label>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  Upload direto para R2 desativado neste ambiente. Configure{' '}
                  <code className="font-semibold">VITE_UPLOAD_WORKER_URL</code>{' '}
                  ou adicione URLs externas abaixo.
                </div>
              )}

              {uploadQueue.length > 0 && (
                <ul className="space-y-2" aria-label="Fila de envio de fotos">
                  {uploadQueue.map((item) => (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                        item.status === 'error'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-neutral-200 bg-[#F6F2EA] text-neutral-700'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {item.status === 'error' ? (
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Loader2
                            className="h-4 w-4 shrink-0 animate-spin text-[#E95D13]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate font-medium">
                          {item.fileName}
                        </span>
                        <span className="shrink-0 text-neutral-500">
                          {item.status === 'queued' && 'Na fila...'}
                          {item.status === 'compressing' && 'Comprimindo...'}
                          {item.status === 'uploading' && 'Enviando...'}
                        </span>
                        {item.status === 'error' && item.error && (
                          <span className="truncate text-red-700">
                            {item.error}
                          </span>
                        )}
                      </div>
                      {item.status === 'error' && (
                        <button
                          type="button"
                          onClick={() => handleDismissUploadError(item.id)}
                          aria-label="Dispensar erro"
                          className="shrink-0 rounded px-2 py-1 text-xs font-medium text-red-700 underline hover:bg-red-100"
                        >
                          Dispensar erro
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="prop-new-image-url" className="sr-only">
                    URL da foto
                  </label>
                  <ClearableField
                    hasValue={Boolean(newImageUrl)}
                    label="URL da foto"
                    onClear={() => setNewImageUrl('')}
                  >
                    <input
                      id="prop-new-image-url"
                      type="url"
                      placeholder="https://... (ou cole a URL externa da foto)"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </ClearableField>
                </div>
                <button
                  type="button"
                  onClick={handleAddImage}
                  className="inline-flex min-h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-[#F6F2EA] px-3 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-[#1E1E40]/10 sm:w-auto"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Adicionar foto
                </button>
              </div>

              {form.images.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Nenhuma foto adicionada ainda.
                </p>
              ) : (
                <ul className="space-y-2">
                  {form.images.map((url, index) => (
                    <li
                      key={`${url}-${index}`}
                      className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-[#F6F2EA] p-2 sm:gap-3"
                    >
                      <img
                        src={url}
                        alt={`Foto ${index + 1}`}
                        className="h-12 w-16 shrink-0 rounded bg-[#F6F2EA] object-cover outline-1 -outline-offset-1 outline-black/10"
                      />
                      <div className="min-w-0 flex-1">
                        {index === 0 && (
                          <span className="mb-0.5 inline-block rounded bg-[#E95D13]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#E95D13] uppercase">
                            Capa
                          </span>
                        )}
                        <span className="block truncate text-xs text-neutral-700">
                          {url}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleMoveImage(index, -1)}
                          disabled={index === 0}
                          aria-label="Subir foto"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-[#1E1E40]/10 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveImage(index, 1)}
                          disabled={index === form.images.length - 1}
                          aria-label="Descer foto"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-[#1E1E40]/10 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(index)}
                          aria-label="Remover foto"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div>
              <label
                htmlFor="prop-hidden"
                className="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-700"
              >
                <input
                  id="prop-hidden"
                  type="checkbox"
                  checked={form.isHidden}
                  onChange={(e) => updateField('isHidden', e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-[#E95D13]"
                />
                Ocultar da listagem pública
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-neutral-200 bg-[#F6F2EA] px-4 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-end sm:gap-3 sm:px-6 sm:py-4 sm:pb-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-[#F6F2EA] disabled:opacity-50 sm:min-h-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || isUploading}
              className="min-h-11 rounded-lg bg-[#E95D13] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#E95D13]/90 disabled:opacity-60 sm:min-h-0"
            >
              {submitting ? 'Salvando...' : 'Salvar imóvel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
