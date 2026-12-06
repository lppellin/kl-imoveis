import { CalendarCheck, KeyRound, Search } from 'lucide-react'
import { Reveal } from './motion/MotionPrimitives'

const HOW_IT_WORKS_STEPS = [
  {
    icon: Search,
    title: '1. Busque e compare',
    description:
      'Filtre por preço, tamanho e bairro. Todo anúncio é conferido pessoalmente antes de ser publicado.',
  },
  {
    icon: CalendarCheck,
    title: '2. Visite sem compromisso',
    description:
      'Agende a visita pelo WhatsApp em minutos. Eu acompanho você pessoalmente e respondo todas as dúvidas.',
  },
  {
    icon: KeyRound,
    title: '3. Feche com segurança',
    description:
      'Cuido de contrato, documentos e transferência. Você acompanha tudo até a entrega das chaves.',
  },
]

export function HowItWorks() {
  return (
    <section
      id="como-funciona"
      className="border-t border-[#1E1E40]/10 bg-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
        <Reveal y={18}>
          <p className="mb-2 text-center text-xs font-semibold tracking-[0.18em] text-[#E95D13] uppercase">
            Como funciona
          </p>
          <h2 className="font-display mb-10 text-center text-3xl font-semibold text-[#1E1E40] sm:mb-14 sm:text-4xl">
            Simples do primeiro contato à chave
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
          {HOW_IT_WORKS_STEPS.map((step, idx) => {
            const Icon = step.icon
            return (
              <Reveal
                key={step.title}
                delay={idx * 0.08}
                y={20}
                className="text-center"
              >
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E95D13]/10 text-[#E95D13]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-display mb-2 text-lg font-semibold text-[#1E1E40]">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#1E1E40]/65">
                  {step.description}
                </p>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
