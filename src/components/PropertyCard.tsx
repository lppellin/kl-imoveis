import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Property } from '../types/property'

interface PropertyCardProps {
  property: Property
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function formatArea(areaM2: number): string {
  return `${areaM2.toFixed(2).replace('.', ',')}m²`
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(price)
}

export function PropertyCard({ property }: PropertyCardProps) {
  const [imageIndex, setImageIndex] = useState(0)
  const totalImages = property.images.length

  const goPrev = () => {
    setImageIndex((prev) => (prev - 1 + totalImages) % totalImages)
  }

  const goNext = () => {
    setImageIndex((prev) => (prev + 1) % totalImages)
  }

  const specsParts = [formatArea(property.areaM2)]
  if (property.bedrooms > 0) {
    specsParts.push(pluralize(property.bedrooms, 'Quarto', 'Quartos'))
  }
  if (property.bathrooms > 0) {
    specsParts.push(pluralize(property.bathrooms, 'Banheiro', 'Banheiros'))
  }
  if (property.parkingSpaces > 0) {
    specsParts.push(pluralize(property.parkingSpaces, 'Vaga', 'Vagas'))
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md sm:flex-row">
      <div className="relative h-52 w-full shrink-0 overflow-hidden bg-neutral-200 sm:h-auto sm:w-56">
        <img
          src={property.images[imageIndex]}
          alt={`${property.title} — ${property.neighborhood}`}
          className="h-full w-full object-cover"
          loading="lazy"
        />

        {totalImages > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Foto anterior"
              className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-black/45 p-1 text-white transition-colors hover:bg-black/70"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Próxima foto"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-black/45 p-1 text-white transition-colors hover:bg-black/70"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
              {property.images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setImageIndex(idx)}
                  aria-label={`Ir para foto ${idx + 1}`}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    idx === imageIndex ? 'bg-white' : 'bg-white/50'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4 sm:p-5">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-medium text-neutral-900">
              {property.title}
            </h3>
            <span className="shrink-0 rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-500">
              {property.code}
            </span>
          </div>

          <p className="text-sm text-neutral-600">
            {property.neighborhood} - {property.city} - {property.state}
          </p>

          <p className="text-xs text-neutral-500">{specsParts.join(' - ')}</p>
        </div>

        <div className="pt-1">
          <p className="text-sm text-neutral-600">{property.purpose}</p>
          <p className="text-xl font-semibold text-neutral-950">
            {formatPrice(property.price)}
          </p>
        </div>
      </div>
    </article>
  )
}
