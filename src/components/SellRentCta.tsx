import { MessageCircle } from 'lucide-react'
import { BROKER_WHATSAPP_URL } from './BrokerContact'

export function SellRentCta() {
  return (
    <section id="anuncie" className="bg-[#0F2B28]">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
        <h2 className="font-display max-w-2xl text-3xl font-semibold text-white sm:text-4xl">
          Tem um imóvel para vender ou alugar?
        </h2>
        <p className="max-w-xl text-white/75">
          Anuncie com a Kelwim: avaliação gratuita, fotos profissionais e
          divulgação completa. Você só paga quando fechar.
        </p>
        <a
          href={BROKER_WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-12 items-center gap-2 rounded-full bg-[#0F766E] px-7 text-sm font-semibold text-white transition-all duration-300 hover:bg-[#14B8A6] hover:text-[#0F2B28] active:scale-[0.98]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Entrar em contato
        </a>
      </div>
    </section>
  )
}
