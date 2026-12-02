import { MapPin, Phone } from 'lucide-react'
import type { MouseEvent } from 'react'
import type { PropertyPurpose } from '../types/property'
import { BROKER_WHATSAPP_URL } from './BrokerContact'

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-[#E8C98A]"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

interface FooterProps {
  onNavigateHome?: () => void
  onFilterPurpose?: (purpose: PropertyPurpose) => void
  onNavigateFavorites?: () => void
  onNavigateSection?: (sectionId: string) => void
}

export function Footer({
  onNavigateHome,
  onFilterPurpose,
  onNavigateFavorites,
  onNavigateSection,
}: FooterProps) {
  const handleHomeClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onNavigateHome) {
      e.preventDefault()
      onNavigateHome()
    }
  }

  const handleSectionClick = (
    e: MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (onNavigateSection) {
      e.preventDefault()
      onNavigateSection(sectionId)
    }
  }
  return (
    <footer className="bg-[#1A140C] text-white/80">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:gap-10 sm:px-6 lg:grid-cols-3">
        <div>
          <p className="font-display text-xl font-semibold text-white">
            Kelwim{' '}
            <span className="font-sans text-sm font-normal tracking-[0.2em] text-white/60 uppercase">
              Imóveis
            </span>
          </p>
          <p className="mt-3 text-sm leading-relaxed">
            Imobiliária de curadoria: imóveis selecionados, documentação
            verificada e atendimento direto com o corretor.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-white/70">
            <MapPin className="h-3.5 w-3.5 text-[#E8C98A]" aria-hidden="true" />
            <span>Balneário Camboriú - SC</span>
          </p>
          <p className="mt-1 text-xs text-white/55">Kelwim Longo · CRECI</p>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">
            Navegação
          </p>
          <ul className="grid w-fit grid-flow-col grid-rows-3 gap-x-6 gap-y-1 text-sm sm:gap-x-8">
            <li>
              <a
                href="/"
                onClick={handleHomeClick}
                className="inline-block py-1 transition-colors hover:text-white"
              >
                Início
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onFilterPurpose?.('Venda')}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-white"
              >
                Comprar
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onFilterPurpose?.('Aluguel')}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-white"
              >
                Alugar
              </button>
            </li>
            <li>
              <a
                href="#como-funciona"
                onClick={(e) => handleSectionClick(e, 'como-funciona')}
                className="inline-block py-1 transition-colors hover:text-white"
              >
                Como funciona
              </a>
            </li>
            <li>
              <a
                href="#anuncie"
                onClick={(e) => handleSectionClick(e, 'anuncie')}
                className="inline-block py-1 transition-colors hover:text-white"
              >
                Anunciar
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigateFavorites?.()}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-white"
              >
                Favoritos
              </button>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-xs font-semibold tracking-[0.18em] text-white/60 uppercase">
            Contato
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <a
                href={BROKER_WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <Phone className="h-4 w-4 text-[#E8C98A]" aria-hidden="true" />
                <span>(47) 99123-4561</span>
              </a>
            </li>
            <li>
              <a
                href="https://instagram.com/kelwim_longo"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 transition-colors hover:text-white"
              >
                <InstagramIcon />
                <span>@kelwim_longo</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 text-center text-xs text-white/55">
        © 2026 Kelwim Longo Imóveis. Todos os direitos reservados.
      </div>
    </footer>
  )
}
