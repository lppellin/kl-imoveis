import { Check, MessageCircle } from 'lucide-react'
import { trackWhatsAppClick } from '../lib/analytics'
import { BROKER_WHATSAPP_URL } from '../config/broker'
import { Reveal } from './motion/MotionPrimitives'

const OWNER_BENEFITS = [
  'Avaliação sem custo',
  'Fotos profissionais',
  'Comissão só no fechamento',
]

export function SellRentCta() {
  return (
    <section id="anuncie" className="bg-[#F6F2EA]">
      <Reveal
        y={20}
        className="mx-auto flex max-w-6xl flex-col items-center px-4 py-14 text-center sm:px-6 sm:py-20 lg:py-24"
      >
        <span className="mb-4 inline-flex items-center rounded-full bg-[#E95D13]/12 px-3.5 py-1 text-[11px] font-semibold tracking-[0.16em] text-[#E95D13] uppercase">
          Para proprietários
        </span>
        <h2 className="font-display max-w-2xl text-3xl font-semibold text-[#1E1E40] sm:text-4xl">
          Tem um imóvel para vender ou alugar?
        </h2>
        <p className="mt-4 max-w-xl leading-relaxed text-[#1E1E40]/75">
          Anuncie com o Kelwim: avaliação gratuita, fotos profissionais e
          divulgação completa. Você só paga quando fechar.
        </p>
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#1E1E40]/70">
          {OWNER_BENEFITS.map((benefit) => (
            <li key={benefit} className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#E95D13]" aria-hidden="true" />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
        <a
          href={BROKER_WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          onClick={() => trackWhatsAppClick('sell_rent_cta')}
          className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E95D13] px-7 text-sm font-semibold text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#E95D13]/90 hover:shadow-md active:scale-[0.98] sm:w-auto"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Entrar em contato
        </a>
      </Reveal>
    </section>
  )
}
