import { BROKER_WHATSAPP_URL, BrokerContact } from './BrokerContact'

interface HeaderProps {
  onNavigateHome?: () => void
}

export function Header({ onNavigateHome }: HeaderProps) {
  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigateHome) {
      e.preventDefault()
      onNavigateHome()
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a
          href="/"
          onClick={handleHomeClick}
          className="text-lg font-bold tracking-tight text-neutral-900"
        >
          LOGO
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium text-neutral-800">
          <a
            href="/#ultimas-novidades"
            onClick={handleHomeClick}
            className="transition-colors hover:text-[#0A66C2]"
          >
            Encontre seu imóvel
          </a>
          <a
            href={BROKER_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#0A66C2]"
          >
            Anuncie seu imóvel
          </a>
        </nav>

        <div className="hidden sm:block">
          <BrokerContact variant="light" />
        </div>
      </div>
    </header>
  )
}
