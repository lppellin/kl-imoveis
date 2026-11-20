export function pluralize(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function formatPrice(price: number, withDecimals = false): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(price)
}

export function formatArea(areaM2: number): string {
  const value = Number.isInteger(areaM2)
    ? String(areaM2)
    : areaM2.toFixed(2).replace('.', ',')
  return `${value} m²`
}
