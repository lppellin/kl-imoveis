import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import { PropertyDetails } from './PropertyDetails'

const sampleProperty: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  headline: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Cruzeiro',
  city: 'Rio dos Cedros',
  state: 'SC',
  areaM2: 250,
  builtAreaM2: 250,
  landAreaM2: 450,
  suites: 1,
  bedrooms: 2,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobília parcial',
  iptu: 100,
  price: 400000,
  images: [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
    'https://example.com/4.jpg',
    'https://example.com/5.jpg',
  ],
  description: 'Excelente casa disponível para venda no bairro Cruzeiro',
}

describe('PropertyDetails', () => {
  it('renders headline, specs, price card with IPTU, WhatsApp CTA, and description', () => {
    render(<PropertyDetails property={sampleProperty} />)

    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('250 m²')).toBeInTheDocument()
    expect(screen.getByText('Área construída')).toBeInTheDocument()
    expect(screen.getByText('450 m²')).toBeInTheDocument()
    expect(screen.getByText('Área do terreno')).toBeInTheDocument()
    expect(screen.getByText('1 Suíte')).toBeInTheDocument()
    expect(screen.getByText('2 Quartos')).toBeInTheDocument()
    expect(screen.getByText('2 Vagas')).toBeInTheDocument()
    expect(screen.getByText('2 Banheiros')).toBeInTheDocument()
    expect(screen.getByText('Mobília parcial')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*400\.000,00/)).toBeInTheDocument()
    expect(screen.getByText(/IPTU\s*R\$\s*100,00/)).toBeInTheDocument()
    expect(
      screen.getByText('Excelente casa disponível para venda no bairro Cruzeiro'),
    ).toBeInTheDocument()

    const contactLink = screen.getByRole('link', { name: 'Entrar em contato' })
    expect(contactLink).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5547991495897'),
    )
    expect(contactLink).toHaveAttribute(
      'href',
      expect.stringContaining('KL-101'),
    )
  })

  it('opens and navigates the photo gallery modal when clicking "Mostrar todas as fotos"', () => {
    render(<PropertyDetails property={sampleProperty} />)

    fireEvent.click(
      screen.getByRole('button', { name: /Mostrar todas as fotos/i }),
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('1 / 5')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Próxima foto do modal' }))
    expect(screen.getByText('2 / 5')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar galeria' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders "Voltar para a busca" link and triggers onBackToSearch on plain click', () => {
    const onBackToSearch = vi.fn()
    render(
      <PropertyDetails
        property={sampleProperty}
        backToSearchHref="/imoveis?tipo=Casa"
        onBackToSearch={onBackToSearch}
      />,
    )

    const backLink = screen.getByRole('link', {
      name: /Voltar para a busca/i,
    })
    expect(backLink).toHaveAttribute('href', '/imoveis?tipo=Casa')

    const ctrlClickNotPrevented = fireEvent.click(backLink, { ctrlKey: true })
    expect(ctrlClickNotPrevented).toBe(true)
    expect(onBackToSearch).not.toHaveBeenCalled()

    const plainClickNotPrevented = fireEvent.click(backLink)
    expect(plainClickNotPrevented).toBe(false)
    expect(onBackToSearch).toHaveBeenCalledTimes(1)
  })

  it('renders embedded Google Maps section with property location and external map link', () => {
    render(
      <PropertyDetails
        property={{
          ...sampleProperty,
          latitude: -26.7365,
          longitude: -49.2718,
        }}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Localização' }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText('Cruzeiro · Rio dos Cedros · SC').length,
    ).toBeGreaterThanOrEqual(1)

    const iframe = screen.getByTitle(/Mapa de localização/i)
    expect(iframe.tagName).toBe('IFRAME')
    expect(iframe).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=-26.7365,-49.2718&z=15&output=embed',
    )

    const externalLink = screen.getByRole('link', {
      name: /Abrir no Google Maps/i,
    })
    expect(externalLink).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=-26.7365,-49.2718',
    )
  })

  it('renders favorite toggle button reflecting isSaved state and calling onToggleFavorite', () => {
    const onToggleFavorite = vi.fn()
    const { rerender } = render(
      <PropertyDetails
        property={sampleProperty}
        isSaved={false}
        onToggleFavorite={onToggleFavorite}
      />,
    )

    const saveButton = screen.getByRole('button', { name: /Salvar imóvel/i })
    expect(saveButton).toHaveAttribute('aria-pressed', 'false')
    expect(saveButton).toHaveTextContent('Salvar')

    fireEvent.click(saveButton)
    expect(onToggleFavorite).toHaveBeenCalledTimes(1)
    expect(onToggleFavorite).toHaveBeenCalledWith(sampleProperty)

    rerender(
      <PropertyDetails
        property={sampleProperty}
        isSaved={true}
        onToggleFavorite={onToggleFavorite}
      />,
    )

    const savedButton = screen.getByRole('button', {
      name: /Salvo — remover dos favoritos/i,
    })
    expect(savedButton).toHaveAttribute('aria-pressed', 'true')
    expect(savedButton).toHaveTextContent('Salvo')
    expect(savedButton).toHaveClass('text-[#1E1E40]')
  })

  it('closes lightbox on Escape/backdrop and hides navigation arrows for single-image properties', () => {
    const singleImageProperty: Property = {
      ...sampleProperty,
      images: ['https://example.com/only.jpg'],
    }
    render(<PropertyDetails property={singleImageProperty} />)

    fireEvent.click(
      screen.getByRole('button', { name: /Mostrar todas as fotos/i }),
    )
    const dialog = screen.getByRole('dialog', {
      name: 'Galeria de fotos do imóvel',
    })
    expect(dialog).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Foto anterior do modal' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Próxima foto do modal' }),
    ).not.toBeInTheDocument()

    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /Mostrar todas as fotos/i }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('copies link via clipboard fallback when Compartilhar is clicked without Web Share API', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    render(<PropertyDetails property={sampleProperty} />)

    fireEvent.click(screen.getByRole('button', { name: /Compartilhar/i }))
    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(await screen.findByText('Link copiado')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      /Link do imóvel copiado/i,
    )
  })

  it('traps/restores focus on lightbox open and close, and falls back to title for image alt', () => {
    const propertyWithoutHeadline: Property = {
      ...sampleProperty,
      headline: undefined,
    }
    render(<PropertyDetails property={propertyWithoutHeadline} />)

    const mainImage = screen.getByRole('img', { name: 'Casa para venda' })
    expect(mainImage).toBeInTheDocument()

    const trigger = screen.getByRole('button', {
      name: /Mostrar todas as fotos/i,
    })
    trigger.focus()
    fireEvent.click(trigger)

    const closeBtn = screen.getByRole('button', { name: 'Fechar galeria' })
    expect(document.activeElement).toBe(closeBtn)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(trigger)
  })

  it('renders meta chips and formats bulleted description lines into a structured list', () => {
    render(
      <PropertyDetails
        property={{
          ...sampleProperty,
          description:
            'Apartamento bem localizado.\n\n* 03 dormitórios\n* 02 vagas de garagem\n\nAgende sua visita!',
        }}
      />,
    )

    expect(screen.getByText('Venda · Casa')).toHaveClass('bg-[#1E1E40]')
    const codeChip = screen.getByText('Cód. KL-101')
    expect(codeChip).toHaveClass('text-[#E95D13]')

    expect(
      screen.getByRole('heading', { name: 'Ficha do imóvel' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Sobre o imóvel' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Apartamento bem localizado.')).toBeInTheDocument()
    expect(screen.getByText('03 dormitórios')).toBeInTheDocument()
    expect(screen.getByText('02 vagas de garagem')).toBeInTheDocument()
    expect(screen.getByText('Agende sua visita!')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Agendar visita/i }),
    ).not.toBeInTheDocument()
  })

  it('renders mobile swipe gallery and sticky bottom WhatsApp CTA on mobile viewports', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 767px)' || query === '(max-width: 1023px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      render(<PropertyDetails property={sampleProperty} />)

      expect(screen.getByTestId('mobile-gallery-carousel')).toBeInTheDocument()
      const stickyBar = screen.getByTestId('mobile-sticky-cta')
      expect(stickyBar).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Falar no WhatsApp com o corretor' }),
      ).toHaveAttribute('href', expect.stringContaining('wa.me/5547991495897'))
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('displays videos first in desktop gallery, plays inline on click without autoplay, and switches video/photo in lightbox', () => {
    const propertyWithVideos: Property = {
      ...sampleProperty,
      videos: [
        {
          url: 'https://example.com/video-1.mp4',
          posterUrl: 'https://example.com/poster-1.jpg',
        },
        {
          url: 'https://example.com/video-2.mp4',
          posterUrl: 'https://example.com/poster-2.jpg',
        },
      ],
      images: [
        'https://example.com/photo-1.jpg',
        'https://example.com/photo-2.jpg',
      ],
    }

    const { container } = render(
      <PropertyDetails property={propertyWithVideos} />,
    )

    // No <video> mounted on initial render (no autoplay)
    expect(container.querySelector('video')).toBeNull()

    // Videos appear first: hero slot 0 is video 1 with Play button and posterUrl
    const playHeroBtn = screen.getByRole('button', {
      name: 'Reproduzir vídeo 1',
    })
    expect(playHeroBtn).toBeInTheDocument()
    const heroPoster = playHeroBtn.querySelector('img')
    expect(heroPoster).toHaveAttribute('src', 'https://example.com/poster-1.jpg')

    // Lateral thumbnail slot 1 is video 2 with posterUrl
    const thumb2Img = screen.getByAltText(
      `${sampleProperty.headline} — vídeo 2`,
    )
    expect(thumb2Img).toHaveAttribute('src', 'https://example.com/poster-2.jpg')

    // Uses "Mostrar todas as mídias" when videos exist
    expect(
      screen.getByRole('button', { name: /Mostrar todas as mídias/i }),
    ).toBeInTheDocument()

    // Clicking Play on hero video 1 mounts inline <video> and expand button
    fireEvent.click(playHeroBtn)
    const inlineVideo = container.querySelector('video')
    expect(inlineVideo).not.toBeNull()
    expect(inlineVideo).toHaveAttribute('src', 'https://example.com/video-1.mp4')
    expect(inlineVideo).toHaveAttribute(
      'poster',
      'https://example.com/poster-1.jpg',
    )
    expect(inlineVideo).toHaveAttribute('controls')
    expect(inlineVideo).toHaveAttribute('playsinline')
    expect(
      screen.getByRole('button', { name: 'Abrir vídeo em tela cheia' }),
    ).toBeInTheDocument()

    // Clicking lateral video thumbnail 2 opens Lightbox at index 1 (2 / 4) with video 2
    const thumb2Btn = thumb2Img.closest('button')
    expect(thumb2Btn).not.toBeNull()
    fireEvent.click(thumb2Btn!)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(screen.getByText('2 / 4')).toBeInTheDocument()

    const lightboxVideo = dialog.querySelector('video')
    expect(lightboxVideo).not.toBeNull()
    expect(lightboxVideo).toHaveAttribute(
      'src',
      'https://example.com/video-2.mp4',
    )
    expect(lightboxVideo).toHaveAttribute('controls')
    expect(lightboxVideo).toHaveAttribute('playsinline')

    // Inline video in hero should be unmounted when Lightbox opens
    expect(container.querySelector('video')).toBeNull()

    // Navigating from video 2 to photo 1 unmounts <video> and renders <img>
    fireEvent.click(
      screen.getByRole('button', { name: 'Próxima foto do modal' }),
    )
    expect(screen.getByText('3 / 4')).toBeInTheDocument()
    expect(dialog.querySelector('video')).toBeNull()
    const lightboxImg = dialog.querySelector('img')
    expect(lightboxImg).not.toBeNull()
    expect(lightboxImg).toHaveAttribute('src', 'https://example.com/photo-1.jpg')
  })

  it('plays video inline on click in mobile gallery carousel without mounting video initially', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 767px)' || query === '(max-width: 1023px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    const propertyWithVideos: Property = {
      ...sampleProperty,
      videos: [
        {
          url: 'https://example.com/mobile-video-1.mp4',
          posterUrl: 'https://example.com/mobile-poster-1.jpg',
        },
      ],
      images: ['https://example.com/photo-1.jpg'],
    }

    try {
      const { container } = render(
        <PropertyDetails property={propertyWithVideos} />,
      )

      expect(screen.getByTestId('mobile-gallery-carousel')).toBeInTheDocument()
      expect(container.querySelector('video')).toBeNull()

      const playBtn = screen.getByRole('button', {
        name: 'Reproduzir vídeo 1',
      })
      expect(
        screen.getByRole('button', { name: /Mostrar todas as mídias/i }),
      ).toBeInTheDocument()
      fireEvent.click(playBtn)

      const inlineVideo = container.querySelector('video')
      expect(inlineVideo).not.toBeNull()
      expect(inlineVideo).toHaveAttribute(
        'src',
        'https://example.com/mobile-video-1.mp4',
      )
      expect(inlineVideo).toHaveAttribute(
        'poster',
        'https://example.com/mobile-poster-1.jpg',
      )
      expect(inlineVideo).toHaveAttribute('controls')
      expect(inlineVideo).toHaveAttribute('playsinline')

      // Inline playback hides "Mostrar todas as mídias" and shows fullscreen button
      expect(
        screen.queryByRole('button', { name: /Mostrar todas as mídias/i }),
      ).not.toBeInTheDocument()
      const expandBtn = screen.getByRole('button', {
        name: 'Abrir vídeo em tela cheia',
      })
      expect(expandBtn).toBeInTheDocument()
      fireEvent.click(expandBtn)
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('gives posterless lateral video thumbnail an accessible name', () => {
    const propertyWithPosterlessSecondVideo: Property = {
      ...sampleProperty,
      videos: [
        { url: 'https://example.com/video-1.mp4' },
        { url: 'https://example.com/video-2.mp4' },
      ],
      images: ['https://example.com/photo-1.jpg'],
    }

    render(<PropertyDetails property={propertyWithPosterlessSecondVideo} />)

    const lateralVideoBtn = screen.getByRole('button', {
      name: 'Abrir vídeo 2 em tela cheia',
    })
    expect(lateralVideoBtn).toBeInTheDocument()
    fireEvent.click(lateralVideoBtn)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
  })
})
