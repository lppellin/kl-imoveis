import { BadgeCheck, Clock3, Home, Star } from 'lucide-react'

const TRUST_METRICS = [
  {
    icon: BadgeCheck,
    value: '100%',
    label: 'Anúncios verificados',
  },
  {
    icon: Home,
    value: '120+',
    label: 'Imóveis disponíveis',
  },
  {
    icon: Clock3,
    value: '24h',
    label: 'Resposta do corretor',
  },
  {
    icon: Star,
    value: '4,9',
    suffix: '/5',
    label: 'Avaliação dos clientes',
  },
]

export function TrustStats() {
  return (
    <section
      aria-label="Diferenciais da Kelwim Imóveis"
      className="border-b border-[#1F1810]/10 bg-white"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
        {TRUST_METRICS.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7C4A06]/10 text-[#7C4A06]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-lg font-bold text-[#1F1810]">
                  {item.value}
                  {item.suffix && (
                    <span className="text-sm font-semibold text-[#1F1810]/50">
                      {item.suffix}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#1F1810]/65">{item.label}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
