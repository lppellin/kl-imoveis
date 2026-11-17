import { BrokerContact } from './BrokerContact'

function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

export function Footer() {
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-4 text-sm">
          <span className="text-lg font-bold tracking-tight">LOGO</span>
          <span className="text-neutral-400">Balneário Camboriú - SC</span>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <BrokerContact variant="dark" />

          <div className="flex items-center gap-3">
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook Kelwim Longo"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/70 text-white transition-colors hover:bg-white hover:text-black"
            >
              <FacebookIcon />
            </a>
            <a
              href="https://instagram.com/kelwim_longo"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram @kelwim_longo"
              className="flex items-center gap-2 text-xs text-neutral-200 transition-colors hover:text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded border border-white/70 text-white transition-colors hover:bg-white hover:text-black">
                <InstagramIcon />
              </span>
              <span>@kelwim_longo</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
