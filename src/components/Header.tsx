import { Menu, MessageCircle, X } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import type { PropertyPurpose } from '../types/property'
import { BROKER_WHATSAPP_URL } from './BrokerContact'

interface HeaderProps {
  onNavigateHome?: () => void
  onFilterPurpose?: (purpose: PropertyPurpose) => void
  onNavigateFavorites?: () => void
  onNavigateSection?: (sectionId: string) => void
}

export function Header({
  onNavigateHome,
  onFilterPurpose,
  onNavigateFavorites,
  onNavigateSection,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleHomeClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onNavigateHome) {
      e.preventDefault()
      onNavigateHome()
    }
    setMobileMenuOpen(false)
  }

  const handlePurposeClick = (purpose: PropertyPurpose) => {
    onFilterPurpose?.(purpose)
    setMobileMenuOpen(false)
  }

  const handleFavoritesClick = () => {
    onNavigateFavorites?.()
    setMobileMenuOpen(false)
  }

  const handleSectionClick = (
    e: MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (onNavigateSection) {
      e.preventDefault()
      onNavigateSection(sectionId)
    }
    setMobileMenuOpen(false)
  }

  const navLinkClass =
    'cursor-pointer transition-colors duration-300 hover:text-[#7C4A06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06] rounded-md'

  return (
    <header className="sticky top-0 z-50 border-b border-[#1F1810]/10 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <a
          href="/"
          onClick={handleHomeClick}
          className="flex items-baseline gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06]"
        >
          <span className="font-display text-xl font-bold text-[#7C4A06]">
            Kelwim
          </span>
          <span className="text-sm font-semibold tracking-[0.2em] text-[#1F1810]/70 uppercase">
            Imóveis
          </span>
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-7 text-sm font-medium text-[#1F1810]/80 md:flex"
        >
          <a href="/" onClick={handleHomeClick} className={navLinkClass}>
            Início
          </a>
          <button
            type="button"
            onClick={() => handlePurposeClick('Venda')}
            className={navLinkClass}
          >
            Comprar
          </button>
          <button
            type="button"
            onClick={() => handlePurposeClick('Aluguel')}
            className={navLinkClass}
          >
            Alugar
          </button>
          <a
            href="#como-funciona"
            onClick={(e) => handleSectionClick(e, 'como-funciona')}
            className={navLinkClass}
          >
            Como funciona
          </a>
          <a
            href="#anuncie"
            onClick={(e) => handleSectionClick(e, 'anuncie')}
            className={navLinkClass}
          >
            Anunciar
          </a>
          <button
            type="button"
            onClick={handleFavoritesClick}
            className={navLinkClass}
          >
            Favoritos
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={BROKER_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#7C4A06] px-4 text-sm font-semibold text-white shadow-sm transition-all duration-300 hover:bg-[#5E3804] hover:shadow-md active:scale-[0.98] sm:px-5"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Fale com a gente</span>
            <span className="sm:hidden">Contato</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1F1810]/15 text-[#1F1810] transition-colors hover:bg-[#F1EBE0] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Menu mobile"
          className="border-t border-[#1F1810]/10 bg-white px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-3 text-sm font-medium text-[#1F1810]">
            <a
              href="/"
              onClick={handleHomeClick}
              className="py-1.5 hover:text-[#7C4A06]"
            >
              Início
            </a>
            <button
              type="button"
              onClick={() => handlePurposeClick('Venda')}
              className="py-1.5 text-left hover:text-[#7C4A06]"
            >
              Comprar
            </button>
            <button
              type="button"
              onClick={() => handlePurposeClick('Aluguel')}
              className="py-1.5 text-left hover:text-[#7C4A06]"
            >
              Alugar
            </button>
            <a
              href="#como-funciona"
              onClick={(e) => handleSectionClick(e, 'como-funciona')}
              className="py-1.5 hover:text-[#7C4A06]"
            >
              Como funciona
            </a>
            <a
              href="#anuncie"
              onClick={(e) => handleSectionClick(e, 'anuncie')}
              className="py-1.5 hover:text-[#7C4A06]"
            >
              Anunciar
            </a>
            <button
              type="button"
              onClick={handleFavoritesClick}
              className="cursor-pointer py-1.5 text-left hover:text-[#7C4A06]"
            >
              Favoritos
            </button>
          </div>
        </nav>
      )}
    </header>
  )
}
