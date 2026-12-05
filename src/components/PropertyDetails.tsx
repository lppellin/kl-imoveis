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
  Share2,
  X,
} from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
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
  const [activeSlide, setActiveSlide] = useState(0)
  const [shareCopied, setShareCopied] = useState(false)
  const touchStartXRef = useRef<number | null>(null)
  const shareTimerRef = useRef<number | null>(null)
  const images = property.images
  const mosaicThumbnails = images.slice(1, 5)
  const displayHeadline = property.headline ?? property.title

  const whatsappText = encodeURIComponent(
    `Olá Kelwim, tenho interesse no imóvel ${property.code} (${displayHeadline}).`,
  )
  const whatsappUrl = `https://wa.me/5547991234561?text=${whatsappText}`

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
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#1E1E40]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E1E40] shadow-xs transition-colors hover:border-[#E95D13]/50 hover:text-[#E95D13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para a busca
        </a>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite?.(property)}
            aria-label={isSaved ? 'Remover dos favoritos' : 'Salvar imóvel'}
            aria-pressed={isSaved}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:text-sm ${
              isSaved
                ? 'border-[#DC2626]/30 text-[#DC2626] hover:border-[#DC2626]/60'
                : 'border-[#1E1E40]/15 text-[#1E1E40] hover:border-[#DC2626]/40 hover:text-[#DC2626]'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Salvo' : 'Salvar'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E1E40]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E1E40] shadow-xs transition-all duration-200 hover:border-[#E95D13]/50 hover:text-[#E95D13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] active:scale-[0.98] sm:text-sm"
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
                <Check className="h-4 w-4 text-[#1E1E40]" aria-hidden="true" />
                <span>Link copiado</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>Compartilhar</span>
              </>
            )}
            </m.span>
          </button>
        </div>
      </div>

      {/* Photo Mosaic / Mobile Carousel */}
      {isMobileGallery && images.length > 1 ? (
        <div className="relative overflow-hidden rounded-xl bg-neutral-200">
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
            className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
          >
            {images.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="relative h-64 w-full shrink-0 snap-center overflow-hidden bg-neutral-200"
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
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Mostrar todas as fotos</span>
          </button>
        </div>
      ) : (
        <div className="relative grid grid-cols-1 gap-1.5 overflow-hidden rounded-xl md:grid-cols-4 md:grid-rows-2">
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="relative h-64 w-full overflow-hidden bg-neutral-200 md:col-span-2 md:row-span-2 md:h-[360px]"
          >
            <img
              src={images[0]}
              alt={property.headline}
              className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:scale-[1.03]"
            />
          </button>

          {mosaicThumbnails.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="relative hidden h-[177px] overflow-hidden bg-neutral-200 md:block"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx + 1)}
                className="h-full w-full"
              >
                <img
                  src={src}
                  alt={`${property.headline} — foto ${idx + 2}`}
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
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Mostrar todas as fotos</span>
          </button>
        </div>
      )}

      {/* Title */}
      <h1 className="font-display mt-6 text-2xl font-semibold text-[#1E1E40] sm:text-3xl">
        {displayHeadline}
      </h1>

      {/* Specs + Price Box */}
      <div className="mt-5 flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
        <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
          {specItems.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.primary} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#E95D13]" />
                <div className="text-xs leading-snug text-[#1E1E40]">
                  <p className="font-medium">{item.primary}</p>
                  {item.secondary && (
                    <p className="text-[#1E1E40]/60">{item.secondary}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <aside className="w-full shrink-0 rounded-2xl border border-[#E95D13]/25 bg-white p-5 text-center shadow-sm lg:w-72">
          <div className="flex items-baseline justify-center gap-3">
            <span className="text-sm font-medium text-[#1E1E40]/75">
              {property.purpose}
            </span>
            <span className="text-xl font-bold text-[#E95D13]">
              {formatPrice(property.price, true)}
            </span>
          </div>

          {property.iptu !== undefined && (
            <p className="mt-1.5 text-xs text-[#1E1E40]/65">
              IPTU {formatPrice(property.iptu, true)}
            </p>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 block w-full rounded-xl bg-[#E95D13] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#CF4F0D]"
          >
            Entrar em contato
          </a>
        </aside>
      </div>

      {/* Description */}
      <div className="mt-8 whitespace-pre-line text-sm leading-relaxed text-[#1E1E40]/85">
        {property.description}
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
                <span className="rounded-full bg-[#E9E1D3] px-2.5 py-0.5 text-[11px] font-medium text-[#E95D13]">
                  Aproximada
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#1E1E40]/70">
                <MapPin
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1E40]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E1E40] shadow-xs transition-colors hover:border-[#E95D13]/50 hover:text-[#E95D13] sm:text-sm"
            >
              <span>Abrir no Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#1E1E40]/10 bg-[#E9E1D3] shadow-sm">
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
          className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-[#1E1E40]/10 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(26,20,12,0.08)] backdrop-blur"
        >
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold tracking-wider text-[#1E1E40]/60 uppercase">
              {property.purpose}
            </span>
            <span className="block truncate text-base font-bold text-[#E95D13]">
              {formatPrice(property.price, true)}
            </span>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Falar com corretor no WhatsApp"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#E95D13] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#CF4F0D] active:scale-[0.98]"
          >
            Falar no WhatsApp
          </a>
        </m.div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label="Galeria de fotos do imóvel"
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
            className="fixed inset-0 z-50 flex h-dvh items-center justify-center bg-black/90 p-4 backdrop-blur-[2px]"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Fechar galeria"
              className="absolute top-4 right-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-all duration-200 hover:bg-white/25 active:scale-95"
            >
              <X className="h-6 w-6" />
            </button>

            {images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (prev) => ((prev ?? 0) - 1 + images.length) % images.length,
                  )
                }
                aria-label="Foto anterior do modal"
                className="absolute left-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-all duration-200 hover:bg-white/25 active:scale-95 sm:left-4"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            <m.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85dvh] max-w-4xl flex-col items-center gap-3"
            >
              <m.img
                key={images[lightboxIndex]}
                src={images[lightboxIndex]}
                alt={`${property.headline} — foto ${lightboxIndex + 1}`}
                initial={{ opacity: 0.45 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                className="max-h-[75dvh] w-auto rounded-lg object-contain"
              />
              <span className="text-xs font-medium text-white/80">
                {lightboxIndex + 1} / {images.length}
              </span>
            </m.div>

            {images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) => ((prev ?? 0) + 1) % images.length)
                }
                aria-label="Próxima foto do modal"
                className="absolute right-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-all duration-200 hover:bg-white/25 active:scale-95 sm:right-4"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
