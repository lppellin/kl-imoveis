export type PropertyPurpose = 'Venda' | 'Aluguel'

export type PropertyType = 'Casa' | 'Apartamento' | 'Cobertura' | 'Terreno'

export type PropertySortOption =
  | 'recent'
  | 'price-asc'
  | 'price-desc'
  | 'area-desc'
  | 'area-asc'

export interface Property {
  id: string
  code: string
  title: string
  headline?: string
  type: PropertyType
  purpose: PropertyPurpose
  neighborhood: string
  city: string
  state: string
  areaM2: number
  builtAreaM2?: number
  landAreaM2?: number
  suites?: number
  bedrooms: number
  bathrooms: number
  parkingSpaces: number
  furnishedStatus?: string
  iptu?: number
  price: number
  images: string[]
  description?: string
  latitude?: number
  longitude?: number
  isHidden?: boolean
}

export interface SearchCriteria {
  purpose?: PropertyPurpose | ''
  type?: PropertyType | ''
  cities?: string[]
  neighborhoods?: string[]
  locationQuery?: string
  minBedrooms?: number
  minSuites?: number
  minBathrooms?: number
  minParkingSpaces?: number
  minAreaM2?: number
  maxAreaM2?: number
  minPrice?: number
  maxPrice?: number
  furnishedStatus?: string
  code?: string
  sort?: PropertySortOption
}
