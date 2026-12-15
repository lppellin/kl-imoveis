import {
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Maximize2,
  Play,
} from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useState, type MouseEvent } from 'react'
import type { Property } from '../types/property'
import { formatArea, formatPrice, pluralize } from '../utils/formatters'
import { EDITORIAL_EASE } from './motion/motionTokens'

const CARD_IMAGE_VARIANTS = {
  enter: (direction: number) => ({
    x: `${direction * 100}%`,
  }),
  center: {
    x: '0%',
  },
  exit: (direction: number) => ({
    x: `${direction * -100}%`,
  }),
}

interface PropertyCardProps {
  property: Property
  onSelect?: (property: Property) => void
  isSaved?: boolean
  onToggleFavorite?: (property: Property) => void
}

export function PropertyCard({
  property,
  onSelect,
  isSaved: controlledIsSaved,
  onToggleFavorite,
}: PropertyCardProps) {
  const [{ index: imageIndex, direction }, setImageState] = useState({
    index: 0,
    direction: 1,
  })
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const [uncontrolledIsSaved, setUncontrolledIsSaved] = useState(false)
  const isSaved = controlledIsSaved ?? uncontrolledIsSaved
  const totalImages = property.images.length
  const activeImageSrc = property.images[imageIndex]
  const isImageLoaded =
    activeImageSrc !== undefined && loadedSrc === activeImageSrc
  const displayTitle = property.headline ?? property.title

  const goPrev = (e: MouseEvent) => {
    e.stopPropagation()
    setImageState((prev) => ({
      index: (prev.index - 1 + totalImages) % totalImages,
      direction: -1,
    }))
  }

  const goNext = (e: MouseEvent) => {
    e.stopPropagation()
    setImageState((prev) => ({
      index: (prev.index + 1) % totalImages,
      direction: 1,
    }))
  }

  const toggleSaved = (e: MouseEvent) => {
    e.stopPropagation()
    if (onToggleFavorite) {
      onToggleFavorite(property)
    }
    if (controlledIsSaved === undefined) {
      setUncontrolledIsSaved((prev) => !prev)
    }
  }

  return (
    <article
      data-property-id={property.id}
      onClick={() => onSelect?.(property)}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-transparent bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.07),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-xl [@media(hover:hover)]:hover:shadow-[#1E1E40]/10 ${
        onSelect ? 'cursor-pointer' : ''
      }`}
    >
      <div className="relative h-56 w-full shrink-0 overflow-hidden bg-[#F6F2EA]">
        {totalImages > 0 ? (
          <div className="relative h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover:scale-[1.03]">
            <AnimatePresence initial={false} custom={direction}>
              <m.img
                key={imageIndex}
                ref={(node) => {
                  if (
                    node &&
                    activeImageSrc &&
                    node.complete &&
                    node.naturalWidth > 0
                  ) {
                    setLoadedSrc(activeImageSrc)
                  }
                }}
                custom={direction}
                variants={CARD_IMAGE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.62, ease: EDITORIAL_EASE }}
                src={activeImageSrc}
                alt={`${displayTitle} — ${property.neighborhood}`}
                onLoad={() => {
                  if (activeImageSrc) setLoadedSrc(activeImageSrc)
                }}
                onError={() => {
                  if (activeImageSrc) setLoadedSrc(activeImageSrc)
                }}
                className={`absolute inset-0 h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10 transition-opacity duration-500 ease-out motion-reduce:transition-none ${
                  isImageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
                loading="lazy"
              />
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#1E1E40]/45">
            <Building2 className="h-8 w-8" aria-hidden="true" />
            <span className="text-xs font-medium">Sem foto</span>
          </div>
        )}

        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
          <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#E95D13] uppercase shadow-xs backdrop-blur">
            Venda
          </span>
          {(property.videos?.length ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1E40]/85 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-white uppercase shadow-xs backdrop-blur">
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              Vídeo
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={toggleSaved}
          aria-label="Salvar imóvel"
          aria-pressed={isSaved}
          className={`absolute top-3 right-3 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-xs backdrop-blur transition-[background-color,color,transform] duration-150 ease-out hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] active:scale-[0.96] sm:h-10 sm:w-10 ${
            isSaved
              ? 'text-[#1E1E40]'
              : 'text-[#1E1E40]/75 hover:text-[#1E1E40]'
          }`}
        >
          <m.span
            animate={isSaved ? { scale: [1, 1.24, 1] } : { scale: 1 }}
            transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
            className="inline-flex"
          >
            <Heart
              className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </m.span>
        </button>

        {totalImages > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Foto anterior"
              className="[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100 absolute top-1/2 left-2.5 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#131741]/65 text-white opacity-95 transition-[opacity,background-color] duration-150 ease-out hover:bg-[#131741]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Próxima foto"
              className="[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100 absolute top-1/2 right-2.5 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#131741]/65 text-white opacity-95 transition-[opacity,background-color] duration-150 ease-out hover:bg-[#131741]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5"
            >
              {property.images.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                    idx === imageIndex ? 'w-4 bg-white' : 'w-2 bg-white/55'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xl font-bold tracking-tight text-[#1E1E40] tabular-nums sm:text-2xl">
            {formatPrice(property.price)}
          </p>
          <span className="shrink-0 text-[11px] font-semibold tracking-[0.14em] text-[#E95D13] uppercase">
            Venda
          </span>
        </div>

        <h3 className="text-base leading-snug font-semibold text-[#1E1E40]">
          {displayTitle}
        </h3>

        <p className="flex items-center gap-1.5 pt-0.5 text-sm text-[#1E1E40]/65">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-[#E95D13]"
            aria-hidden="true"
          />
          <span>
            {property.neighborhood} · {property.city} · {property.state}
          </span>
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#1E1E40]/10 pt-3 text-xs font-medium text-[#1E1E40]/75">
          <span className="inline-flex items-center gap-1.5">
            <Maximize2
              className="h-3.5 w-3.5 text-[#E95D13]"
              aria-hidden="true"
            />
            {formatArea(property.areaM2)}
          </span>

          {property.bedrooms > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <BedDouble
                className="h-3.5 w-3.5 text-[#E95D13]"
                aria-hidden="true"
              />
              {pluralize(property.bedrooms, 'quarto', 'quartos')}
            </span>
          )}

          {property.bathrooms > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Bath
                className="h-3.5 w-3.5 text-[#E95D13]"
                aria-hidden="true"
              />
              {pluralize(property.bathrooms, 'banheiro', 'banheiros')}
            </span>
          )}

          {property.parkingSpaces > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Car
                className="h-3.5 w-3.5 text-[#E95D13]"
                aria-hidden="true"
              />
              {pluralize(property.parkingSpaces, 'vaga', 'vagas')}
            </span>
          )}
        </div>

        <a
          href={`/imovel/${encodeURIComponent(property.code)}`}
          onClick={(e) => {
            e.stopPropagation()
            if (
              e.button === 0 &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              onSelect
            ) {
              e.preventDefault()
              onSelect(property)
            }
          }}
          className="group/cta mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1E1E40]/15 bg-white ps-4 pe-3.5 py-2 text-sm font-semibold text-[#1E1E40] shadow-[0_0_0_1px_oklch(0_0_0/0.04),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out hover:border-[#E95D13] hover:bg-[#E95D13] hover:text-white hover:shadow-[0_2px_8px_-2px_rgba(233,93,19,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] active:scale-[0.96]"
        >
          Ver detalhes{' '}
          <span className="sr-only">de {displayTitle}</span>
          <ArrowRight
            strokeWidth={2}
            absoluteStrokeWidth
            className="h-4 w-4 text-[#E95D13] transition-[transform,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover/cta:text-white"
            aria-hidden="true"
          />
        </a>
      </div>
    </article>
  )
}
