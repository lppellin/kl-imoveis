export const BROKER_WHATSAPP_PHONE = '5547991234561'

export function buildBrokerWhatsAppUrl(message: string): string {
  return `https://wa.me/${BROKER_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`
}

export const BROKER_WHATSAPP_URL = buildBrokerWhatsAppUrl(
  'Olá Kelwim, gostaria de mais informações sobre um imóvel.',
)
