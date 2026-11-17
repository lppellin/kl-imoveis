export type PropertyPurpose = 'Venda' | 'Aluguel'

export type PropertyType = 'Casa' | 'Apartamento' | 'Cobertura' | 'Terreno'

export interface Property {
  id: string
  code: string
  title: string
  type: PropertyType
  purpose: PropertyPurpose
  neighborhood: string
  city: string
  state: string
  areaM2: number
  bedrooms: number
  bathrooms: number
  parkingSpaces: number
  price: number
  images: string[]
}

export interface SearchCriteria {
  purpose?: PropertyPurpose | ''
  type?: PropertyType | ''
  locationQuery?: string
  minBedrooms?: number
  maxPrice?: number
  code?: string
}
