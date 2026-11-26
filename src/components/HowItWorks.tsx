import { CalendarCheck, KeyRound, Search } from 'lucide-react'

const HOW_IT_WORKS_STEPS = [
  {
    icon: Search,
    title: '1. Busque e compare',
    description:
      'Filtre por preço, tamanho e bairro. Todo anúncio é conferido pela nossa equipe antes de publicar.',
  },
  {
    icon: CalendarCheck,
    title: '2. Visite sem compromisso',
    description:
      'Agende a visita pelo WhatsApp em minutos. Um corretor acompanha você e responde todas as dúvidas.',
  },
  {
    icon: KeyRound,
    title: '3. Feche com segurança',
    description:
      'Cuidamos de contrato, documentos e transferência. Você acompanha tudo até a entrega das chaves.',
  },
]

export function HowItWorks() {
  return (
    <section
      id="como-funciona"
      className="border-t border-[#1F1810]/10 bg-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <p className="mb-2 text-center text-xs font-semibold tracking-[0.18em] text-[#7C4A06] uppercase">
          Como funciona
        </p>
        <h2 className="font-display mb-14 text-center text-3xl font-semibold text-[#1F1810] sm:text-4xl">
          Simples do primeiro contato à chave
        </h2>

        <div className="grid grid-cols-1 gap-10 sm:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => {
            const Icon = step.icon
            return (
              <div key={step.title} className="text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#7C4A06]/10 text-[#7C4A06]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-display mb-2 text-lg font-semibold text-[#1F1810]">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#1F1810]/65">
                  {step.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
