export const BROKER_WHATSAPP_PHONE = '5547991495897'
export const BROKER_WHATSAPP_DISPLAY = '(47) 99149-5897'

export function buildBrokerWhatsAppUrl(message: string): string {
  return `https://wa.me/${BROKER_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`
}

export const BROKER_WHATSAPP_URL = buildBrokerWhatsAppUrl(
  'Olá Kelwim, gostaria de mais informações sobre um imóvel.',
)
