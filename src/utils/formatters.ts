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

export function formatThousandsPriceInput(value?: number): string {
  if (!value || value <= 0) return ''
  return value.toLocaleString('pt-BR')
}

export function parseThousandsPriceInput(
  raw: string,
  prevValue?: number,
): number | undefined {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return undefined

  if (prevValue && prevValue >= 1000 && prevValue % 1000 === 0) {
    const prevFormatted = formatThousandsPriceInput(prevValue)
    if (raw.length < prevFormatted.length && !raw.endsWith('000')) {
      const reducedThousands = Math.floor(prevValue / 10000)
      return reducedThousands > 0 ? reducedThousands * 1000 : undefined
    }
  }

  if (
    prevValue === undefined &&
    digits.length >= 5 &&
    digits.endsWith('000')
  ) {
    const parsed = Number(digits)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
  }

  const thousandsDigits = raw.endsWith('000') ? digits.slice(0, -3) : digits
  if (!thousandsDigits) return undefined

  const thousands = Number(thousandsDigits)
  if (!Number.isFinite(thousands) || thousands <= 0) return undefined
  return thousands * 1000
}
