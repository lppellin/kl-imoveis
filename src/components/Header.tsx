import { Menu, MessageCircle, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { PropertyPurpose } from '../types/property'
import { BROKER_WHATSAPP_URL } from './BrokerContact'
import { EDITORIAL_EASE } from './motion/motionTokens'

interface HeaderProps {
  activeRoute?: 'home' | 'listings' | 'favorites' | 'property'
  onNavigateHome?: () => void
  onFilterPurpose?: (purpose: PropertyPurpose) => void
  onNavigateFavorites?: () => void
  onNavigateSection?: (sectionId: string) => void
}

export function Header({
  activeRoute,
  onNavigateHome,
  onFilterPurpose,
  onNavigateFavorites,
  onNavigateSection,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!mobileMenuOpen) return

    const handleOutside = (event: Event) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMobileMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileMenuOpen])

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
    "relative cursor-pointer py-1 transition-colors duration-300 hover:text-[#7C4A06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06] rounded-md after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#7C4A06] after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:after:scale-x-100"
  const activeNavLinkClass = 'font-semibold text-[#7C4A06] after:scale-x-100'
  const mobileLinkClass =
    'flex min-h-11 w-full cursor-pointer items-center rounded-lg px-2 py-3 text-left transition-colors hover:bg-[#FAF7F1] hover:text-[#7C4A06] active:scale-[0.99]'

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-[#1F1810]/10 bg-white/90 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <a
          href="/"
          onClick={handleHomeClick}
          className="flex shrink-0 items-baseline gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C4A06]"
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
          className="hidden items-center gap-7 text-sm font-medium text-[#1F1810]/80 lg:flex"
        >
          <a
            href="/"
            onClick={handleHomeClick}
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className={`${navLinkClass} ${
              activeRoute === 'home' ? activeNavLinkClass : ''
            }`}
          >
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
            aria-current={activeRoute === 'favorites' ? 'page' : undefined}
            className={`${navLinkClass} ${
              activeRoute === 'favorites' ? activeNavLinkClass : ''
            }`}
          >
            Favoritos
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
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
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#1F1810]/15 text-[#1F1810] transition-all duration-200 hover:bg-[#F1EBE0] active:scale-95 lg:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              {mobileMenuOpen ? (
                <m.span
                  key="close"
                  initial={{ opacity: 0, rotate: -45, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 45, scale: 0.85 }}
                  transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                  className="inline-flex"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </m.span>
              ) : (
                <m.span
                  key="menu"
                  initial={{ opacity: 0, rotate: 45, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -45, scale: 0.85 }}
                  transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                  className="inline-flex"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </m.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <m.nav
            aria-label="Menu mobile"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="border-t border-[#1F1810]/10 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden"
          >
            <div className="flex flex-col gap-1 text-base font-medium text-[#1F1810]">
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.03, ease: EDITORIAL_EASE }}
              >
                <a
                  href="/"
                  onClick={handleHomeClick}
                  aria-current={activeRoute === 'home' ? 'page' : undefined}
                  className={`${mobileLinkClass} ${
                    activeRoute === 'home'
                      ? 'bg-[#FAF7F1] font-semibold text-[#7C4A06]'
                      : ''
                  }`}
                >
                  Início
                </a>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.07, ease: EDITORIAL_EASE }}
              >
                <button
                  type="button"
                  onClick={() => handlePurposeClick('Venda')}
                  className={mobileLinkClass}
                >
                  Comprar
                </button>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.11, ease: EDITORIAL_EASE }}
              >
                <button
                  type="button"
                  onClick={() => handlePurposeClick('Aluguel')}
                  className={mobileLinkClass}
                >
                  Alugar
                </button>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.15, ease: EDITORIAL_EASE }}
              >
                <a
                  href="#como-funciona"
                  onClick={(e) => handleSectionClick(e, 'como-funciona')}
                  className={mobileLinkClass}
                >
                  Como funciona
                </a>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.19, ease: EDITORIAL_EASE }}
              >
                <a
                  href="#anuncie"
                  onClick={(e) => handleSectionClick(e, 'anuncie')}
                  className={mobileLinkClass}
                >
                  Anunciar
                </a>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.23, ease: EDITORIAL_EASE }}
              >
                <button
                  type="button"
                  onClick={handleFavoritesClick}
                  aria-current={activeRoute === 'favorites' ? 'page' : undefined}
                  className={`${mobileLinkClass} ${
                    activeRoute === 'favorites'
                      ? 'bg-[#FAF7F1] font-semibold text-[#7C4A06]'
                      : ''
                  }`}
                >
                  Favoritos
                </button>
              </m.div>
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
