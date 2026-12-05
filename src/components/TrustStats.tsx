import { BadgeCheck, Clock3, Home, Star } from 'lucide-react'
import { Reveal } from './motion/MotionPrimitives'

interface TrustMetric {
  icon: typeof BadgeCheck
  value: string
  suffix?: string
  label: string
}

const VERIFIED_METRIC: TrustMetric = {
  icon: BadgeCheck,
  value: '100%',
  label: 'Anúncios verificados',
}

const RESPONSE_METRICS: TrustMetric[] = [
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

interface TrustStatsProps {
  availableCount?: number
  isLoading?: boolean
}

export function TrustStats({
  availableCount = 0,
  isLoading = false,
}: TrustStatsProps) {
  const metrics: TrustMetric[] = [
    VERIFIED_METRIC,
    {
      icon: Home,
      value: isLoading
        ? '...'
        : availableCount > 0
          ? `${availableCount}+`
          : '0',
      label:
        !isLoading && availableCount === 1
          ? 'Imóvel disponível'
          : 'Imóveis disponíveis',
    },
    ...RESPONSE_METRICS,
  ]

  return (
    <section
      aria-label="Diferenciais da Kelwim Imóveis"
      className="border-b border-[#1E1E40]/10 bg-white"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-8 sm:gap-6 sm:px-6 md:grid-cols-4">
        {metrics.map((item, idx) => {
          const Icon = item.icon
          return (
            <Reveal
              key={item.label}
              delay={idx * 0.06}
              y={14}
              duration={0.5}
              className="flex items-center gap-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E95D13]/10 text-[#E95D13] sm:h-11 sm:w-11">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-lg font-bold text-[#1E1E40]">
                  {item.value}
                  {item.suffix && (
                    <span className="text-sm font-semibold text-[#1E1E40]/50">
                      {item.suffix}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#1E1E40]/65">{item.label}</p>
              </div>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}
