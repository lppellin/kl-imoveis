import {
  Armchair,
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  LayoutGrid,
  MapPin,
  Maximize2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { Property } from '../types/property'
import { formatPrice, pluralize } from '../utils/formatters'
import {
  getGoogleMapsEmbedUrl,
  getGoogleMapsExternalUrl,
} from '../utils/propertyLocation'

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
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const images = property.images
  const mosaicThumbnails = images.slice(1, 5)
  const displayHeadline = property.headline ?? property.title

  const whatsappText = encodeURIComponent(
    `Olá Kelwim, tenho interesse no imóvel ${property.code} (${displayHeadline}).`,
  )
  const whatsappUrl = `https://wa.me/5547991234561?text=${whatsappText}`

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
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1810]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1810] shadow-xs transition-colors hover:border-[#7C4A06]/50 hover:text-[#7C4A06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para a busca
        </a>

        <button
          type="button"
          onClick={() => onToggleFavorite?.(property)}
          aria-label={isSaved ? 'Remover dos favoritos' : 'Salvar imóvel'}
          aria-pressed={isSaved}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06] sm:text-sm ${
            isSaved
              ? 'border-[#DC2626]/30 text-[#DC2626] hover:border-[#DC2626]/60'
              : 'border-[#1F1810]/15 text-[#1F1810] hover:border-[#DC2626]/40 hover:text-[#DC2626]'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
          <span>{isSaved ? 'Salvo' : 'Salvar'}</span>
        </button>
      </div>

      {/* Photo Mosaic */}
      <div className="relative grid grid-cols-1 gap-1.5 overflow-hidden rounded-xl md:grid-cols-4 md:grid-rows-2">
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="relative h-64 w-full overflow-hidden bg-neutral-200 md:col-span-2 md:row-span-2 md:h-[360px]"
        >
          <img
            src={images[0]}
            alt={property.headline}
            className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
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
                className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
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

      {/* Title */}
      <h1 className="font-display mt-6 text-2xl font-semibold text-[#1F1810] sm:text-3xl">
        {displayHeadline}
      </h1>

      {/* Specs + Price Box */}
      <div className="mt-5 flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
        <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          {specItems.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.primary} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#7C4A06]" />
                <div className="text-xs leading-snug text-[#1F1810]">
                  <p className="font-medium">{item.primary}</p>
                  {item.secondary && (
                    <p className="text-[#1F1810]/60">{item.secondary}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <aside className="w-full shrink-0 rounded-2xl border border-[#7C4A06]/25 bg-white p-5 text-center shadow-sm lg:w-72">
          <div className="flex items-baseline justify-center gap-3">
            <span className="text-sm font-medium text-[#1F1810]/75">
              {property.purpose}
            </span>
            <span className="text-xl font-bold text-[#7C4A06]">
              {formatPrice(property.price, true)}
            </span>
          </div>

          {property.iptu !== undefined && (
            <p className="mt-1.5 text-xs text-[#1F1810]/65">
              IPTU {formatPrice(property.iptu, true)}
            </p>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 block w-full rounded-xl bg-[#7C4A06] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5E3804]"
          >
            Entrar em contato
          </a>
        </aside>
      </div>

      {/* Description */}
      <div className="mt-8 whitespace-pre-line text-sm leading-relaxed text-[#1F1810]/85">
        {property.description}
      </div>

      {/* Location Map */}
      <section className="mt-10 border-t border-[#1F1810]/10 pt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-semibold text-[#1F1810] sm:text-2xl">
                Localização
              </h2>
              <span className="rounded-full bg-[#F1EBE0] px-2.5 py-0.5 text-[11px] font-medium text-[#7C4A06]">
                Aproximada
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#1F1810]/70">
              <MapPin
                className="h-4 w-4 shrink-0 text-[#7C4A06]"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1810]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1810] shadow-xs transition-colors hover:border-[#7C4A06]/50 hover:text-[#7C4A06] sm:text-sm"
          >
            <span>Abrir no Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#1F1810]/10 bg-[#F1EBE0] shadow-sm">
          <iframe
            title={`Mapa de localização do imóvel ${property.code}`}
            src={getGoogleMapsEmbedUrl(property)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-72 w-full border-0 sm:h-96"
          />
        </div>
      </section>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Galeria de fotos do imóvel"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Fechar galeria"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex(
                (prev) => ((prev ?? 0) - 1 + images.length) % images.length,
              )
            }
            aria-label="Foto anterior do modal"
            className="absolute left-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/25"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <div className="flex max-h-[85vh] max-w-4xl flex-col items-center gap-3">
            <img
              src={images[lightboxIndex]}
              alt={`${property.headline} — foto ${lightboxIndex + 1}`}
              className="max-h-[78vh] w-auto rounded-lg object-contain"
            />
            <span className="text-xs font-medium text-white/80">
              {lightboxIndex + 1} / {images.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((prev) => ((prev ?? 0) + 1) % images.length)
            }
            aria-label="Próxima foto do modal"
            className="absolute right-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/25"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}
    </div>
  )
}
