import {
  Armchair,
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  LayoutGrid,
  MapPin,
  Maximize2,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type TouchEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { buildBrokerWhatsAppUrl } from '../config/broker'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useModalFocusTrap } from '../hooks/useModalFocusTrap'
import { trackWhatsAppClick } from '../lib/analytics'
import type { Property } from '../types/property'
import { formatPrice, pluralize } from '../utils/formatters'
import {
  getGoogleMapsEmbedUrl,
  getGoogleMapsExternalUrl,
} from '../utils/propertyLocation'
import { Reveal } from './motion/MotionPrimitives'
import { EDITORIAL_EASE, SHEET_EASE } from './motion/motionTokens'

interface PropertyDetailsProps {
  property: Property
  backToSearchHref?: string
  onBackToSearch?: () => void
  isSaved?: boolean
  onToggleFavorite?: (property: Property) => void
}

type DescriptionBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }

function parseDescriptionBlocks(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = []
  let currentParagraph: string[] = []
  let currentList: string[] = []

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({ type: 'paragraph', text: currentParagraph.join('\n') })
      currentParagraph = []
    }
  }

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList })
      currentList = []
    }
  }

  for (const rawLine of description.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushParagraph()
      flushList()
      continue
    }

    const bulletMatch = trimmed.match(/^(?:[*-]|•)\s+(.+)$/)
    if (bulletMatch) {
      flushParagraph()
      currentList.push(bulletMatch[1])
    } else {
      flushList()
      currentParagraph.push(trimmed)
    }
  }

  flushParagraph()
  flushList()
  return blocks
}

const SURFACE_BTN_SHADOW =
  'border border-transparent bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)] transition-all duration-150 ease-out hover:shadow-[0_0_0_1px_oklch(0_0_0/0.1),0_2px_4px_-1px_oklch(0_0_0/0.08),0_4px_10px_0_oklch(0_0_0/0.06)]'

const CARD_SHADOW =
  'rounded-2xl border border-transparent bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)]'

export function PropertyDetails({
  property,
  backToSearchHref = '/imoveis',
  onBackToSearch,
  isSaved = false,
  onToggleFavorite,
}: PropertyDetailsProps) {
  const isMobileGallery = useMediaQuery('(max-width: 767px)')
  const isCompactViewport = useMediaQuery('(max-width: 1023px)')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [lightboxRatio, setLightboxRatio] = useState<{
    src: string
    ratio: number
  } | null>(null)
  const [activeSlide, setActiveSlide] = useState(0)
  const [shareCopied, setShareCopied] = useState(false)
  const touchStartXRef = useRef<number | null>(null)
  const shareTimerRef = useRef<number | null>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  useModalFocusTrap(lightboxIndex !== null, lightboxRef)
  const images = property.images
  const mosaicThumbnails = images.slice(1, 5)
  const displayHeadline = property.headline ?? property.title
  const activeLightboxSrc =
    lightboxIndex !== null ? images[lightboxIndex] : undefined
  const activeLightboxRatio =
    activeLightboxSrc && lightboxRatio?.src === activeLightboxSrc
      ? lightboxRatio.ratio
      : null
  const descriptionBlocks = property.description
    ? parseDescriptionBlocks(property.description)
    : []

  const whatsappUrl = buildBrokerWhatsAppUrl(
    `Olá Kelwim, tenho interesse no imóvel ${property.code} (${displayHeadline}).`,
  )

  useEffect(() => {
    if (!isCompactViewport || typeof document === 'undefined') return
    const prevPaddingEnd = document.documentElement.style.scrollPaddingBlockEnd
    document.documentElement.style.scrollPaddingBlockEnd = '5.5rem'
    return () => {
      document.documentElement.style.scrollPaddingBlockEnd = prevPaddingEnd
    }
  }, [isCompactViewport])

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (lightboxIndex === null) return

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null)
      } else if (event.key === 'ArrowLeft' && images.length > 1) {
        setLightboxIndex(
          (prev) => ((prev ?? 0) - 1 + images.length) % images.length,
        )
      } else if (event.key === 'ArrowRight' && images.length > 1) {
        setLightboxIndex((prev) => ((prev ?? 0) + 1) % images.length)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [lightboxIndex, images.length])

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? window.location.href : ''

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: displayHeadline,
          url: shareUrl,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }
      }
    }

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(shareUrl)
        setShareCopied(true)
        if (shareTimerRef.current !== null) {
          window.clearTimeout(shareTimerRef.current)
        }
        shareTimerRef.current = window.setTimeout(() => {
          setShareCopied(false)
        }, 2200)
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    }
  }

  const handleLightboxTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = event.changedTouches[0]?.clientX ?? null
  }

  const handleLightboxTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current
    touchStartXRef.current = null
    if (startX === null || images.length <= 1) return

    const endX = event.changedTouches[0]?.clientX
    if (endX === undefined) return
    const deltaX = endX - startX
    if (Math.abs(deltaX) < 40) return

    if (deltaX < 0) {
      setLightboxIndex((prev) => ((prev ?? 0) + 1) % images.length)
    } else {
      setLightboxIndex(
        (prev) => ((prev ?? 0) - 1 + images.length) % images.length,
      )
    }
  }

  const specItems = [
    property.builtAreaM2
      ? {
        icon: Building2,
        primary: `${property.builtAreaM2} m²`,
        secondary: 'Área construída',
      }
      : null,
    property.landAreaM2
      ? {
        icon: Maximize2,
        primary: `${property.landAreaM2} m²`,
        secondary: 'Área do terreno',
      }
      : null,
    property.suites
      ? {
        icon: BedDouble,
        primary: pluralize(property.suites, 'Suíte', 'Suítes'),
      }
      : null,
    property.bedrooms > 0
      ? {
        icon: BedDouble,
        primary: pluralize(property.bedrooms, 'Quarto', 'Quartos'),
      }
      : null,
    property.parkingSpaces > 0
      ? {
        icon: Car,
        primary: pluralize(property.parkingSpaces, 'Vaga', 'Vagas'),
      }
      : null,
    property.bathrooms > 0
      ? {
        icon: Bath,
        primary: pluralize(property.bathrooms, 'Banheiro', 'Banheiros'),
      }
      : null,
    property.furnishedStatus
      ? {
        icon: Armchair,
        primary: property.furnishedStatus,
      }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)

  return (
    <div
      className={`mx-auto max-w-5xl px-4 py-6 sm:px-6 ${
        isCompactViewport ? 'pb-24 lg:pb-6' : ''
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <a
          href={backToSearchHref}
          onClick={(e) => {
            if (
              e.button === 0 &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              onBackToSearch
            ) {
              e.preventDefault()
              onBackToSearch()
            }
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg ps-3 pe-3.5 py-2 text-xs font-semibold text-[#1E1E40] hover:text-[#E95D13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:text-sm ${SURFACE_BTN_SHADOW}`}
        >
          <ArrowLeft
            strokeWidth={2}
            absoluteStrokeWidth
            className="h-4 w-4"
            aria-hidden="true"
          />
          Voltar para a busca
        </a>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite?.(property)}
            aria-label={isSaved ? 'Salvo — remover dos favoritos' : 'Salvar imóvel'}
            aria-pressed={isSaved}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg ps-3 pe-3.5 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:text-sm ${SURFACE_BTN_SHADOW} ${
              isSaved
                ? 'text-[#1E1E40]'
                : 'text-[#1E1E40]/80 hover:text-[#1E1E40]'
            }`}
          >
            <Heart
              strokeWidth={2}
              absoluteStrokeWidth
              className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Salvo' : 'Salvar'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg ps-3 pe-3.5 py-2 text-xs font-semibold text-[#1E1E40] hover:text-[#E95D13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] active:scale-[0.98] sm:text-sm ${SURFACE_BTN_SHADOW}`}
          >
          <m.span
            key={shareCopied ? 'copied' : 'share'}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="inline-flex items-center gap-1.5"
          >
            {shareCopied ? (
              <>
                <Check
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-4 w-4 text-[#1E1E40]"
                  aria-hidden="true"
                />
                <span>Link copiado</span>
              </>
            ) : (
              <>
                <Share2
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                <span>Compartilhar</span>
              </>
            )}
            </m.span>
          </button>
          <span role="status" aria-live="polite" className="sr-only">
            {shareCopied
              ? 'Link do imóvel copiado para a área de transferência.'
              : ''}
          </span>
        </div>
      </div>

      {/* Photo Mosaic / Mobile Carousel */}
      {isMobileGallery && images.length > 1 ? (
        <div className="relative overflow-hidden rounded-xl bg-[#F6F2EA]">
          <div
            data-testid="mobile-gallery-carousel"
            onScroll={(e) => {
              const el = e.currentTarget
              if (el.clientWidth > 0) {
                setActiveSlide(
                  Math.min(
                    images.length - 1,
                    Math.max(0, Math.round(el.scrollLeft / el.clientWidth)),
                  ),
                )
              }
            }}
            className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth"
          >
            {images.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="relative h-64 w-full shrink-0 snap-center overflow-hidden bg-[#F6F2EA]"
              >
                <img
                  src={src}
                  alt={`${displayHeadline} — foto ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>

          <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {activeSlide + 1} / {images.length}
          </span>

          <button
            type="button"
            onClick={() => setLightboxIndex(activeSlide)}
            className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mostrar todas as fotos</span>
          </button>
        </div>
      ) : (
        <div className="relative grid grid-cols-1 gap-1.5 overflow-hidden rounded-xl md:grid-cols-4 md:grid-rows-2">
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="relative h-64 w-full overflow-hidden bg-[#F6F2EA] md:col-span-2 md:row-span-2 md:h-[360px]"
          >
            <img
              src={images[0]}
              alt={displayHeadline}
              className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:scale-[1.03]"
            />
          </button>

          {mosaicThumbnails.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="relative hidden h-[177px] overflow-hidden bg-[#F6F2EA] md:block"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx + 1)}
                className="h-full w-full"
              >
                <img
                  src={src}
                  alt={`${displayHeadline} — foto ${idx + 2}`}
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:scale-[1.03]"
                />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mostrar todas as fotos</span>
          </button>
        </div>
      )}

      {/* Meta Chips + Title */}
      <div className="mt-6">
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-[#1E1E40] px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-[#FEFEFD] uppercase">
            {property.purpose} · {property.type}
          </span>
          <span className="inline-flex items-center rounded-full bg-[#E95D13]/12 px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-[#E95D13] uppercase">
            Cód. {property.code}
          </span>
        </div>

        <h1 className="font-display text-2xl font-semibold text-[#1E1E40] sm:text-3xl">
          {displayHeadline}
        </h1>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-[#1E1E40]/70">
          <MapPin
            strokeWidth={2}
            absoluteStrokeWidth
            className="h-4 w-4 shrink-0 text-[#E95D13]"
            aria-hidden="true"
          />
          <span>
            {property.neighborhood} · {property.city} · {property.state}
          </span>
        </p>
      </div>

      {/* 2-Column Content: Ficha + Sobre o imóvel | Sticky Price Card */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-7">
        <div className="space-y-5">
          {specItems.length > 0 && (
            <section aria-label="Ficha do imóvel" className={`${CARD_SHADOW} p-5 sm:p-6`}>
              <h2 className="font-display mb-4 text-base font-semibold text-[#1E1E40]">
                Ficha do imóvel
              </h2>
              <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                {specItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.primary} className="flex items-center gap-3">
                      <Icon
                        strokeWidth={2}
                        absoluteStrokeWidth
                        className="h-5 w-5 shrink-0 text-[#E95D13]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 text-xs leading-snug text-[#1E1E40]">
                        <p className="font-semibold">{item.primary}</p>
                        {item.secondary && (
                          <p className="text-[#1E1E40]/60">{item.secondary}</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {descriptionBlocks.length > 0 && (
            <section aria-label="Sobre o imóvel" className={`${CARD_SHADOW} p-5 sm:p-6`}>
              <h2 className="font-display mb-3 text-base font-semibold text-[#1E1E40]">
                Sobre o imóvel
              </h2>
              <div className="space-y-3.5 text-sm leading-relaxed text-[#1E1E40]/85">
                {descriptionBlocks.map((block, index) =>
                  block.type === 'paragraph' ? (
                    <p key={index} className="whitespace-pre-line">
                      {block.text}
                    </p>
                  ) : (
                    <ul
                      key={index}
                      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    >
                      {block.items.map((item, itemIdx) => (
                        <li key={itemIdx} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E95D13]/12 text-[#E95D13]">
                            <Check
                              strokeWidth={2.5}
                              absoluteStrokeWidth
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          </span>
                          <span className="text-[#1E1E40]">{item}</span>
                        </li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            </section>
          )}
        </div>

        <aside
          aria-label="Valor e contato"
          className={`${CARD_SHADOW} p-5 sm:p-6 lg:sticky lg:top-24`}
        >
          <p className="text-xs font-semibold tracking-[0.12em] text-[#1E1E40]/60 uppercase">
            {property.purpose}
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-[#1E1E40] tabular-nums">
            {formatPrice(property.price, true)}
          </p>

          {property.iptu !== undefined && (
            <p className="mt-2 text-xs font-medium text-[#1E1E40]/65 tabular-nums">
              IPTU {formatPrice(property.iptu, true)}
            </p>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsAppClick('property_details', property)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E95D13] ps-4 pe-3.5 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#E95D13]/90 active:scale-[0.98]"
          >
            <MessageCircle
              strokeWidth={2}
              absoluteStrokeWidth
              className="h-4 w-4"
              aria-hidden="true"
            />
            Entrar em contato
          </a>

          <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#1E1E40]/10 pt-4 text-xs">
            <div>
              <p className="font-semibold text-[#1E1E40]">Kelwim Longo</p>
              <p className="text-[#1E1E40]/60">Atendimento direto · CRECI 63221</p>
            </div>
            <span className="rounded-md bg-[#1E1E40]/10 px-2 py-1 text-[11px] font-semibold text-[#1E1E40]">
              Verificado
            </span>
          </div>
        </aside>
      </div>

      {/* Location Map */}
      <Reveal y={18}>
        <section className="mt-10 border-t border-[#1E1E40]/10 pt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-xl font-semibold text-[#1E1E40] sm:text-2xl">
                  Localização
                </h2>
                <span className="rounded-full bg-[#E95D13]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#E95D13]">
                  Aproximada
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#1E1E40]/70">
                <MapPin
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-4 w-4 shrink-0 text-[#E95D13]"
                  aria-hidden="true"
                />
                <span>
                  {property.neighborhood} · {property.city} · {property.state}
                </span>
              </p>
            </div>

            <a
              href={getGoogleMapsExternalUrl(property)}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl ps-3.5 pe-3 py-2 text-xs font-semibold text-[#1E1E40] hover:text-[#E95D13] sm:text-sm ${SURFACE_BTN_SHADOW}`}
            >
              <span>Abrir no Google Maps</span>
              <ExternalLink
                strokeWidth={2}
                absoluteStrokeWidth
                className="h-3.5 w-3.5"
                aria-hidden="true"
              />
            </a>
          </div>

          <div className="overflow-hidden rounded-2xl bg-[#F6F2EA] shadow-sm">
            <iframe
              title={`Mapa de localização do imóvel ${property.code}`}
              src={getGoogleMapsEmbedUrl(property)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-72 w-full border-0 sm:h-96"
            />
          </div>
        </section>
      </Reveal>

      {/* Sticky Mobile/Tablet Bottom CTA */}
      {isCompactViewport && (
        <m.div
          data-testid="mobile-sticky-cta"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12, ease: SHEET_EASE }}
          className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[#1E1E40]/10 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(19,23,65,0.08)] backdrop-blur"
        >
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold tracking-wider text-[#1E1E40]/60 uppercase">
              {property.purpose}
            </span>
            <span className="block text-base font-bold text-[#1E1E40] tabular-nums">
              {formatPrice(property.price, true)}
            </span>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Falar no WhatsApp com o corretor"
            onClick={() => trackWhatsAppClick('property_details', property)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#E95D13] px-4 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#E95D13]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1E40] active:scale-[0.98] sm:px-5"
          >
            Falar no WhatsApp
          </a>
        </m.div>
      )}

      {/* Lightbox Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxIndex !== null && (
              <m.div
                ref={lightboxRef}
                role="dialog"
                aria-modal="true"
                aria-label="Galeria de fotos do imóvel"
                tabIndex={-1}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setLightboxIndex(null)
                  }
                }}
                onTouchStart={handleLightboxTouchStart}
                onTouchEnd={handleLightboxTouchEnd}
                className="fixed inset-0 z-50 flex h-dvh overscroll-contain items-center justify-center bg-black/90 p-2 backdrop-blur-[2px] focus:outline-none sm:p-4"
              >
                <m.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
                  className="pointer-events-none relative flex flex-col items-center gap-2.5"
                >
                  <div className="pointer-events-none relative flex h-[84dvh] w-[min(94vw,80rem)] items-center justify-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setLightboxIndex(null)
                      }}
                      aria-label="Fechar galeria"
                      className="pointer-events-auto absolute top-3 right-3 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
                    >
                      <X
                        strokeWidth={2}
                        absoluteStrokeWidth
                        className="h-5 w-5"
                        aria-hidden="true"
                      />
                    </button>

                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setLightboxIndex(
                            (prev) =>
                              ((prev ?? 0) - 1 + images.length) % images.length,
                          )
                        }}
                        aria-label="Foto anterior do modal"
                        className="pointer-events-auto absolute top-1/2 left-3 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
                      >
                        <ChevronLeft
                          strokeWidth={2}
                          absoluteStrokeWidth
                          className="h-6 w-6"
                          aria-hidden="true"
                        />
                      </button>
                    )}

                    <m.img
                      key={images[lightboxIndex]}
                      src={images[lightboxIndex]}
                      alt={`${displayHeadline} — foto ${lightboxIndex + 1}`}
                      initial={{ opacity: 0.45 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                      onClick={(e) => e.stopPropagation()}
                      onLoad={(e) => {
                        const { naturalWidth, naturalHeight } = e.currentTarget
                        if (naturalWidth > 0 && naturalHeight > 0) {
                          setLightboxRatio({
                            src: images[lightboxIndex],
                            ratio: naturalWidth / naturalHeight,
                          })
                        }
                      }}
                      style={
                        activeLightboxRatio
                          ? ({
                              '--lightbox-ratio': activeLightboxRatio,
                            } as CSSProperties)
                          : undefined
                      }
                      className={
                        activeLightboxRatio
                          ? 'pointer-events-auto h-auto max-h-full w-[min(100%,calc(84dvh*var(--lightbox-ratio)))] rounded-xl object-contain outline-1 -outline-offset-1 outline-white/10'
                          : 'pointer-events-auto max-h-full max-w-full w-auto rounded-xl object-contain outline-1 -outline-offset-1 outline-white/10'
                      }
                    />

                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setLightboxIndex(
                            (prev) => ((prev ?? 0) + 1) % images.length,
                          )
                        }}
                        aria-label="Próxima foto do modal"
                        className="pointer-events-auto absolute top-1/2 right-3 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-all duration-200 hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
                      >
                        <ChevronRight
                          strokeWidth={2}
                          absoluteStrokeWidth
                          className="h-6 w-6"
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  <span
                    onClick={(e) => e.stopPropagation()}
                    className="pointer-events-auto text-center text-xs font-medium text-white/85 tabular-nums"
                  >
                    {lightboxIndex + 1} / {images.length}
                  </span>
                </m.div>
              </m.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
