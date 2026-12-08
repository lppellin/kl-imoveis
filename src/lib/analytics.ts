import type { Property } from '../types/property'

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

function emitGtagEvent(
  eventName: string,
  params: Record<string, unknown>,
): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return
  }
  window.gtag('event', eventName, params)
}

export function trackPageView(path: string, title: string): void {
  const pathname = path.split(/[?#]/)[0]
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return
  }
  emitGtagEvent('page_view', {
    page_path: path,
    page_title: title,
  })
}

export function trackPropertyView(property: Property): void {
  emitGtagEvent('view_item', {
    currency: 'BRL',
    value: property.price,
    items: [
      {
        item_id: property.code,
        item_name: property.headline ?? property.title,
        item_category: property.type,
        item_variant: property.purpose,
        price: property.price,
      },
    ],
  })
}

export function trackWhatsAppClick(source: string, property?: Property): void {
  emitGtagEvent(
    'generate_lead',
    property
      ? {
          method: 'whatsapp',
          lead_source: source,
          item_id: property.code,
          value: property.price,
          currency: 'BRL',
        }
      : {
          method: 'whatsapp',
          lead_source: source,
        },
  )
}
