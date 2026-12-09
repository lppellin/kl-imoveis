import { Menu, MessageCircle, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { trackWhatsAppClick } from '../lib/analytics'
import type { PropertyPurpose } from '../types/property'
import { BROKER_WHATSAPP_URL } from '../config/broker'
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
  const menuButtonRef = useRef<HTMLButtonElement>(null)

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
        menuButtonRef.current?.focus()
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
      setMobileMenuOpen(false)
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
    "relative cursor-pointer py-1 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] rounded-md after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-[#E95D13] after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:hover:after:scale-x-100"
  const activeNavLinkClass = 'font-semibold text-white after:scale-x-100'
  const mobileLinkClass =
    'flex min-h-11 w-full cursor-pointer items-center rounded-lg px-2 py-3 text-left transition-colors hover:bg-white/10 hover:text-white active:scale-[0.99]'

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 bg-[#0F1338]/90 shadow-[0_8px_24px_-6px_rgba(10,12,36,0.45)] backdrop-blur-md backdrop-brightness-[0.35]"
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <a
          href="/"
          onClick={handleHomeClick}
          aria-label="Kelwim Longo Imóveis — Início"
          className="flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
        >
          <img
            src="/logo-kelwim-light.png"
            alt="Kelwim Longo Corretor de Imóveis — CRECI 63221"
            className="h-10 w-auto object-contain sm:h-11"
          />
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-7 text-sm font-medium text-[#F6F2EA]/85 lg:flex"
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
          <a
            href="/imoveis?finalidade=Venda"
            onClick={(e) => handlePurposeClick(e, 'Venda')}
            className={navLinkClass}
          >
            Comprar
          </a>
          <a
            href="/imoveis?finalidade=Aluguel"
            onClick={(e) => handlePurposeClick(e, 'Aluguel')}
            className={navLinkClass}
          >
            Alugar
          </a>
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
          <a
            href="/favoritos"
            onClick={handleFavoritesClick}
            aria-current={activeRoute === 'favorites' ? 'page' : undefined}
            className={`${navLinkClass} ${
              activeRoute === 'favorites' ? activeNavLinkClass : ''
            }`}
          >
            Favoritos
          </a>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={BROKER_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsAppClick('header')}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#E95D13] px-4 text-sm font-semibold text-white shadow-sm transition-all duration-300 hover:bg-[#E95D13]/90 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.98] sm:h-10 sm:px-5"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Fale com o corretor</span>
            <span className="sm:hidden">Contato</span>
          </a>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu-nav"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#F6F2EA]/25 text-[#F6F2EA] transition-all duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] active:scale-95 lg:hidden"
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
            id="mobile-menu-nav"
            aria-label="Menu mobile"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="border-t border-white/10 bg-[#0F1338]/95 px-4 py-3 shadow-[0_12px_28px_-6px_rgba(10,12,36,0.5)] backdrop-blur-md backdrop-brightness-[0.35] lg:hidden"
          >
            <div className="flex flex-col gap-1 text-base font-medium text-[#F6F2EA]/90">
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
                      ? 'bg-white/12 font-semibold text-[#E95D13]'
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
                <a
                  href="/imoveis?finalidade=Venda"
                  onClick={(e) => handlePurposeClick(e, 'Venda')}
                  className={mobileLinkClass}
                >
                  Comprar
                </a>
              </m.div>
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.11, ease: EDITORIAL_EASE }}
              >
                <a
                  href="/imoveis?finalidade=Aluguel"
                  onClick={(e) => handlePurposeClick(e, 'Aluguel')}
                  className={mobileLinkClass}
                >
                  Alugar
                </a>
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
                <a
                  href="/favoritos"
                  onClick={handleFavoritesClick}
                  aria-current={activeRoute === 'favorites' ? 'page' : undefined}
                  className={`${mobileLinkClass} ${
                    activeRoute === 'favorites'
                      ? 'bg-white/12 font-semibold text-[#E95D13]'
                      : ''
                  }`}
                >
                  Favoritos
                </a>
              </m.div>
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
