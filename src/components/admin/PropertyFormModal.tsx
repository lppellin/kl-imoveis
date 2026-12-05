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
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  deletePropertyImages,
  isUploadWorkerConfigured,
  uploadPropertyImage,
} from '../../services/imageUploadService'
import type { PropertyInput } from '../../services/propertyRepository'
import type { Property, PropertyPurpose, PropertyType } from '../../types/property'
import { compressPropertyImage } from '../../utils/imageCompression'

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
  purpose: PropertyPurpose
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
  isHidden: boolean
}

const PROPERTY_TYPES: PropertyType[] = [
  'Casa',
  'Apartamento',
  'Cobertura',
  'Terreno',
]

const PROPERTY_PURPOSES: PropertyPurpose[] = ['Venda', 'Aluguel']

const MAX_CONCURRENT_UPLOADS = 2

interface UploadQueueItem {
  id: number
  file: File
  fileName: string
  status: 'queued' | 'compressing' | 'uploading' | 'error'
  error?: string
}

const INPUT_CLASS =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-900 outline-none transition focus:border-[#E95D13] focus:ring-2 focus:ring-[#E95D13]/20 sm:py-2 sm:text-sm'

function buildInitialState(property: Property | null): FormState {
  if (!property) {
    return {
      code: '',
      title: '',
      headline: '',
      type: 'Casa',
      purpose: 'Venda',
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
      isHidden: false,
    }
  }

  return {
    code: property.code,
    title: property.title,
    headline: property.headline ?? '',
    type: property.type,
    purpose: property.purpose,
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
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([])
  const [isDragging, setIsDragging] = useState(false)

  const uploadEnabled = isUploadWorkerConfigured()
  const isUploading = uploadQueue.some((item) => item.status !== 'error')

  const initialImagesRef = useRef<string[]>(
    property ? [...property.images] : [],
  )
  const uploadedInSessionRef = useRef<string[]>([])
  const pendingUploadsRef = useRef<UploadQueueItem[]>([])
  const activeWorkersRef = useRef(0)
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

  const handleClose = useCallback(() => {
    pendingUploadsRef.current = []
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

    if (
      !form.code.trim() ||
      !form.title.trim() ||
      !form.neighborhood.trim() ||
      !form.city.trim() ||
      !form.state.trim() ||
      !form.areaM2.trim() ||
      !form.price.trim()
    ) {
      setError('Preencha os campos obrigatórios (*).')
      return
    }

    if (Number.isNaN(areaM2) || areaM2 <= 0 || Number.isNaN(price) || price <= 0) {
      setError('Informe valores numéricos positivos para área principal e preço.')
      return
    }

    if (bedrooms < 0 || bathrooms < 0 || parkingSpaces < 0) {
      setError('Quartos, banheiros e vagas não podem ser negativos.')
      return
    }

    const payload: PropertyInput = {
      code: form.code.trim(),
      title: form.title.trim(),
      headline: form.headline.trim() || undefined,
      type: form.type,
      purpose: form.purpose,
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
      description: form.description.trim() || undefined,
      isHidden: form.isHidden,
    }

    try {
      setSubmitting(true)
      setError(null)
      await onSubmit(payload)
      const removedUrls = [
        ...new Set([
          ...initialImagesRef.current,
          ...uploadedInSessionRef.current,
        ]),
      ].filter((url) => !payload.images.includes(url))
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
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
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
            className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-6">
            {error && (
              <p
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
                  <input
                    id="prop-code"
                    type="text"
                    placeholder="KL-111"
                    value={form.code}
                    onChange={(e) => updateField('code', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-title"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Título *
                  </label>
                  <input
                    id="prop-title"
                    type="text"
                    placeholder="Casa para venda"
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="prop-headline"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Chamada / Subtítulo
                  </label>
                  <input
                    id="prop-headline"
                    type="text"
                    placeholder="Casa com 3 quartos em Balneário Camboriú"
                    value={form.headline}
                    onChange={(e) => updateField('headline', e.target.value)}
                    className={INPUT_CLASS}
                  />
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
                    htmlFor="prop-purpose"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Finalidade *
                  </label>
                  <select
                    id="prop-purpose"
                    value={form.purpose}
                    onChange={(e) =>
                      updateField('purpose', e.target.value as PropertyPurpose)
                    }
                    className={INPUT_CLASS}
                  >
                    {PROPERTY_PURPOSES.map((purpose) => (
                      <option key={purpose} value={purpose}>
                        {purpose}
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
                  <input
                    id="prop-price"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="850000"
                    value={form.price}
                    onChange={(e) => updateField('price', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-iptu"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    IPTU (R$)
                  </label>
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
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-furnished"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Mobília
                  </label>
                  <input
                    id="prop-furnished"
                    type="text"
                    placeholder="Mobiliado, Mobília parcial ou Sem mobília"
                    value={form.furnishedStatus}
                    onChange={(e) => updateField('furnishedStatus', e.target.value)}
                    className={INPUT_CLASS}
                  />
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
                  <input
                    id="prop-neighborhood"
                    type="text"
                    value={form.neighborhood}
                    onChange={(e) => updateField('neighborhood', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="prop-city"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Cidade *
                  </label>
                  <input
                    id="prop-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-state"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    UF *
                  </label>
                  <input
                    id="prop-state"
                    type="text"
                    maxLength={2}
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Medidas & Cômodos
              </h3>
              <div className="grid grid-cols-2 items-end gap-4 sm:grid-cols-4">
                <div>
                  <label
                    htmlFor="prop-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área principal (m²) *
                  </label>
                  <input
                    id="prop-area"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={form.areaM2}
                    onChange={(e) => updateField('areaM2', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-built-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área construída (m²)
                  </label>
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
                </div>

                <div>
                  <label
                    htmlFor="prop-land-area"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Área do terreno (m²)
                  </label>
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
                </div>

                <div>
                  <label
                    htmlFor="prop-suites"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Suítes
                  </label>
                  <input
                    id="prop-suites"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.suites}
                    onChange={(e) => updateField('suites', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-bedrooms"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Quartos *
                  </label>
                  <input
                    id="prop-bedrooms"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.bedrooms}
                    onChange={(e) => updateField('bedrooms', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-bathrooms"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Banheiros *
                  </label>
                  <input
                    id="prop-bathrooms"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.bathrooms}
                    onChange={(e) => updateField('bathrooms', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="prop-parking"
                    className="mb-1 block text-xs font-medium text-neutral-700"
                  >
                    Vagas de garagem *
                  </label>
                  <input
                    id="prop-parking"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.parkingSpaces}
                    onChange={(e) => updateField('parkingSpaces', e.target.value)}
                    className={INPUT_CLASS}
                  />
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
                placeholder="Detalhes completos do imóvel..."
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                className={INPUT_CLASS}
              />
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
                      : 'border-neutral-300 bg-neutral-50 hover:border-neutral-400'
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
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700'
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
                  <input
                    id="prop-new-image-url"
                    type="url"
                    placeholder="https://... (ou cole a URL externa da foto)"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddImage}
                  className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-800 transition hover:bg-neutral-100 sm:w-auto"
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
                      className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-2 sm:gap-3"
                    >
                      <img
                        src={url}
                        alt={`Foto ${index + 1}`}
                        className="h-12 w-16 shrink-0 rounded bg-neutral-200 object-cover"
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
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-200 disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveImage(index, 1)}
                          disabled={index === form.images.length - 1}
                          aria-label="Descer foto"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-200 disabled:opacity-30"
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

          <div className="grid grid-cols-2 gap-2.5 border-t border-neutral-200 bg-neutral-50 px-4 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-end sm:gap-3 sm:px-6 sm:py-4 sm:pb-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-50 sm:min-h-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || isUploading}
              className="min-h-11 rounded-lg bg-[#E95D13] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#CF4F0D] disabled:opacity-60 sm:min-h-0"
            >
              {submitting ? 'Salvando...' : 'Salvar imóvel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
