import { MapPin, Phone } from 'lucide-react'
import type { MouseEvent } from 'react'
import { trackWhatsAppClick } from '../lib/analytics'
import type { PropertyPurpose } from '../types/property'
import { BROKER_WHATSAPP_URL } from '../config/broker'

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-[#E95D13]"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function FooterBrandArt() {
  return (
    <svg
      viewBox="0 0 640 420"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute right-0 bottom-0 h-[180px] w-auto select-none opacity-45 sm:h-[210px] lg:right-4 lg:h-[210px] xl:right-6 xl:h-[250px]"
    >
      {/* Contorno externo da haste vertical + braço diagonal + telhado direito */}
      <path
        d="M22 420V76a34 34 0 0 1 68 0v279L480 39a34 34 0 0 1 42.8 52.8L382 206l264 214"
        stroke="#E95D13"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Contorno interno do telhado */}
      <path
        d="M118 420L328 250l210 170"
        stroke="#E95D13"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Janelinha de 4 quadrados arredondados */}
      <rect
        x="281"
        y="322"
        width="42"
        height="42"
        rx="6"
        stroke="#E95D13"
        strokeWidth="2.2"
      />
      <rect
        x="333"
        y="322"
        width="42"
        height="42"
        rx="6"
        stroke="#E95D13"
        strokeWidth="2.2"
      />
      <rect
        x="281"
        y="374"
        width="42"
        height="48"
        rx="6"
        stroke="#E95D13"
        strokeWidth="2.2"
      />
      <rect
        x="333"
        y="374"
        width="42"
        height="48"
        rx="6"
        stroke="#E95D13"
        strokeWidth="2.2"
      />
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

  const handlePurposeClick = (
    e: MouseEvent<HTMLAnchorElement>,
    purpose: PropertyPurpose,
  ) => {
    if (
      e.button === 0 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey
    ) {
      e.preventDefault()
      onFilterPurpose?.(purpose)
    }
  }

  const handleFavoritesClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      e.button === 0 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey &&
      onNavigateFavorites
    ) {
      e.preventDefault()
      onNavigateFavorites()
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
    <footer className="relative overflow-hidden border-t border-[#1E1E40]/12 bg-[#FEFEFD] text-[#1E1E40]/80">
      <FooterBrandArt />
      <div className="relative z-10 px-4 py-10 sm:px-6 lg:pr-[360px] xl:pr-[460px]">
        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[minmax(0,1.4fr)_auto_auto] lg:justify-between lg:gap-12">
        <div>
          <a
            href="/"
            onClick={handleHomeClick}
            className="inline-block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
          >
            <img
              src="/logo-kelwim.png"
              alt="Kelwim Longo Corretor de Imóveis — CRECI 63221"
              className="h-12 w-auto object-contain"
            />
          </a>
          <p className="mt-3 text-sm leading-relaxed text-[#1E1E40]/75">
            Curadoria pessoal de imóveis: opções selecionadas, documentação
            verificada e atendimento direto com o corretor.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#1E1E40]/70">
            <MapPin className="h-3.5 w-3.5 text-[#E95D13]" aria-hidden="true" />
            <span>Balneário Camboriú - SC</span>
          </p>
          <p className="font-tagline mt-1 text-[11px] text-[#1E1E40]/60">
            Kelwim Longo · CRECI 63221
          </p>
        </div>

        <div>
          <p className="font-tagline mb-3 text-xs font-semibold text-[#1E1E40]/60">
            Navegação
          </p>
          <ul className="grid w-fit grid-flow-col grid-rows-3 gap-x-6 gap-y-1 text-sm sm:gap-x-8">
            <li>
              <a
                href="/"
                onClick={handleHomeClick}
                className="inline-block py-1 transition-colors hover:text-[#E95D13]"
              >
                Início
              </a>
            </li>
            <li>
              <a
                href="/imoveis?finalidade=Venda"
                onClick={(e) => handlePurposeClick(e, 'Venda')}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-[#E95D13]"
              >
                Comprar
              </a>
            </li>
            <li>
              <a
                href="/imoveis?finalidade=Aluguel"
                onClick={(e) => handlePurposeClick(e, 'Aluguel')}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-[#E95D13]"
              >
                Alugar
              </a>
            </li>
            <li>
              <a
                href="#como-funciona"
                onClick={(e) => handleSectionClick(e, 'como-funciona')}
                className="inline-block py-1 transition-colors hover:text-[#E95D13]"
              >
                Como funciona
              </a>
            </li>
            <li>
              <a
                href="#anuncie"
                onClick={(e) => handleSectionClick(e, 'anuncie')}
                className="inline-block py-1 transition-colors hover:text-[#E95D13]"
              >
                Anunciar
              </a>
            </li>
            <li>
              <a
                href="/favoritos"
                onClick={handleFavoritesClick}
                className="inline-block cursor-pointer py-1 transition-colors hover:text-[#E95D13]"
              >
                Favoritos
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-tagline mb-3 text-xs font-semibold text-[#1E1E40]/60">
            Contato
          </p>
          <ul className="space-y-2.5 text-sm">
            <li>
              <a
                href={BROKER_WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackWhatsAppClick('footer')}
                className="inline-flex items-center gap-2 transition-colors hover:text-[#E95D13]"
              >
                <Phone className="h-4 w-4 text-[#E95D13]" aria-hidden="true" />
                <span>(47) 99123-4561</span>
              </a>
            </li>
            <li>
              <a
                href="https://instagram.com/kelwim_longo"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#E95D13]"
              >
                <InstagramIcon />
                <span>@kelwim_longo</span>
              </a>
            </li>
          </ul>
        </div>
        </div>
      </div>

      <div className="relative z-10 py-4 text-center text-xs text-[#1E1E40]/60">
        © 2026 Kelwim Longo · Corretor de Imóveis. Todos os direitos reservados.
      </div>
    </footer>
  )
}
