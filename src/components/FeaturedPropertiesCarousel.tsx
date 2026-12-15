import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Property } from '../types/property'
import { PropertyCard } from './PropertyCard'
import { PropertyCardSkeletonGrid, Reveal } from './motion/MotionPrimitives'

const MAX_FEATURED_PROPERTIES = 6

export interface FeaturedPropertiesCarouselProps {
  properties: Property[]
  isLoading?: boolean
  loadError?: string | null
  favoriteIdSet: Set<string>
  onSelectProperty: (property: Property) => void
  onToggleFavorite: (property: Property) => void
  onViewAll: () => void
  onRetry?: () => void
}

export function FeaturedPropertiesCarousel({
  properties,
  isLoading = false,
  loadError = null,
  favoriteIdSet,
  onSelectProperty,
  onToggleFavorite,
  onViewAll,
  onRetry,
}: FeaturedPropertiesCarouselProps) {
  const featured = properties
    .filter((property) => !property.isHidden)
    .slice(0, MAX_FEATURED_PROPERTIES)
  const trackRef = useRef<HTMLDivElement>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(featured.length > 1)

  const syncScrollState = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const { scrollLeft, clientWidth, scrollWidth } = track
    if (scrollWidth <= 0 || clientWidth <= 0) {
      setCanScrollPrev(false)
      setCanScrollNext(featured.length > 1)
      return
    }
    setCanScrollPrev(scrollLeft > 4)
    setCanScrollNext(scrollLeft + clientWidth < scrollWidth - 4)
  }, [featured.length])

  useEffect(() => {
    if (isLoading || loadError) return
    syncScrollState()
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(syncScrollState)
    observer.observe(track)
    return () => observer.disconnect()
  }, [syncScrollState, isLoading, loadError])

  const scrollPage = (direction: -1 | 1) => {
    const track = trackRef.current
    if (!track) return
    const step = track.clientWidth > 0 ? track.clientWidth : 320
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.scrollBy({
      left: direction * step,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <section
      id="imoveis-destaque"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16"
    >
      <Reveal
        y={18}
        className="mb-8 flex items-end justify-between gap-4"
      >
        <div>
          <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#E95D13] uppercase">
            Últimas novidades
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#1E1E40] sm:text-4xl">
            Imóveis em destaque
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E95D13]/25 bg-white px-4 py-2 text-sm font-semibold text-[#E95D13] shadow-xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#E95D13] hover:bg-[#E95D13] hover:text-white active:scale-[0.98]"
        >
          Ver mais
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </Reveal>

      {isLoading ? (
        <PropertyCardSkeletonGrid count={3} />
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          <p>{loadError}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="cta-primary mt-4 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
            >
              Tentar novamente
            </button>
          )}
        </div>
      ) : featured.length === 0 ? (
        <div className="rounded-2xl border border-[#1E1E40]/10 bg-white p-10 text-center shadow-sm">
          <p className="text-base text-[#1E1E40]/75">
            Nenhum imóvel disponível no momento.
          </p>
          <button
            type="button"
            onClick={onViewAll}
            className="cta-outline mt-4 cursor-pointer rounded-xl border border-[#E95D13]/25 bg-white px-5 py-2.5 text-sm font-semibold text-[#E95D13] shadow-xs hover:border-[#E95D13] hover:bg-[#E95D13] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
          >
            Ver catálogo completo
          </button>
        </div>
      ) : (
        <Reveal y={20} delay={0.08} className="relative">
          <button
            type="button"
            aria-label="Imóveis anteriores"
            disabled={!canScrollPrev}
            onClick={() => scrollPage(-1)}
            className="absolute top-1/2 left-2 z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1E1E40]/15 bg-white/95 text-[#1E1E40] shadow-lg backdrop-blur transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:bg-[#E95D13] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:inline-flex lg:-left-3"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div
            ref={trackRef}
            data-testid="featured-carousel-track"
            onScroll={syncScrollState}
            className="scrollbar-none -mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-6 overflow-x-auto motion-safe:scroll-smooth px-4 pt-1.5 pb-2 sm:mx-0 sm:scroll-pl-0 sm:px-0"
          >
            {featured.map((property) => (
              <div
                key={property.id}
                className="flex w-[85%] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] [&>article]:w-full"
              >
                <PropertyCard
                  property={property}
                  onSelect={onSelectProperty}
                  isSaved={favoriteIdSet.has(property.id)}
                  onToggleFavorite={onToggleFavorite}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-label="Próximos imóveis"
            disabled={!canScrollNext}
            onClick={() => scrollPage(1)}
            className="absolute top-1/2 right-2 z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1E1E40]/15 bg-white/95 text-[#1E1E40] shadow-lg backdrop-blur transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:bg-[#E95D13] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:inline-flex lg:-right-3"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </Reveal>
      )}
    </section>
  )
}
