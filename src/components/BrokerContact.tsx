import { MessageCircle } from 'lucide-react'

export const BROKER_WHATSAPP_URL =
  'https://wa.me/5547991234561?text=Ol%C3%A1%20Kelwim%2C%20gostaria%20de%20mais%20informa%C3%A7%C3%B5es%20sobre%20um%20im%C3%B3vel.'

interface BrokerContactProps {
  variant?: 'light' | 'dark'
}

export function BrokerContact({ variant = 'light' }: BrokerContactProps) {
  const isDark = variant === 'dark'

  return (
    <a
      href={BROKER_WHATSAPP_URL}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2.5 group transition-opacity hover:opacity-80"
      aria-label="Contato via WhatsApp com Kelwim Longo"
    >
      <span
        className={`text-xs font-medium tracking-wide uppercase ${
          isDark ? 'text-neutral-300' : 'text-neutral-600'
        }`}
      >
        CONTATO:
      </span>
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full border ${
          isDark
            ? 'border-white/70 text-white'
            : 'border-neutral-800 text-neutral-900'
        }`}
      >
        <MessageCircle className="h-5 w-5" />
      </span>
      <div
        className={`flex flex-col text-xs leading-tight ${
          isDark ? 'text-neutral-100' : 'text-neutral-800'
        }`}
      >
        <span className="font-semibold">47 99123-4561</span>
        <span>Kelwim Longo</span>
        <span className={isDark ? 'text-neutral-400' : 'text-neutral-500'}>
          CRECI
        </span>
      </div>
    </a>
  )
}
