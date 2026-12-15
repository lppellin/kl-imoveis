import { RotateCcw, X } from 'lucide-react'
import type { SearchCriteria } from '../../types/property'
import {
  countActiveAdvancedFilters,
  parseOptionalNumber,
} from '../../utils/filterProperties'
import { ClearableField } from '../ui/ClearableField'

interface SearchAdvancedPanelProps {
  criteria: SearchCriteria
  furnishedStatuses: string[]
  previewCount: number
  isMobileSheet?: boolean
  onClose?: () => void
  onChangeCriteria: (patch: Partial<SearchCriteria>) => void
  onClearAdvanced: () => void
  onApply: () => void
}

function renderChipGroup(
  title: string,
  values: readonly number[],
  unitSingular: string,
  selected: number | undefined,
  onSelect: (value: number | undefined) => void,
) {
  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase">
        {title}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {values.map((val) => {
          const isSelected =
            val === 0 ? !selected || selected === 0 : selected === val
          const label = val === 0 ? 'Qualquer' : `${val}+`
          const ariaLabel =
            val === 0
              ? `${title}: Qualquer`
              : `${val}+ ${unitSingular}`
          return (
            <button
              key={val}
              type="button"
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              onClick={() => onSelect(val === 0 ? undefined : val)}
              className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:min-h-9 ${
                isSelected
                  ? 'bg-[#E95D13] text-white'
                  : 'bg-[#F6F2EA] text-[#1E1E40] ring-1 ring-[#1E1E40]/15 hover:bg-[#1E1E40]/10'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SearchAdvancedPanel({
  criteria,
  furnishedStatuses,
  previewCount,
  isMobileSheet = false,
  onClose,
  onChangeCriteria,
  onClearAdvanced,
  onApply,
}: SearchAdvancedPanelProps) {
  const hasActiveAdvanced = countActiveAdvancedFilters(criteria) > 0

  const fieldsGrid = (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">

      {renderChipGroup(
        'Vagas de garagem',
        [0, 1, 2, 3],
        'vagas',
        criteria.minParkingSpaces,
        (val) => onChangeCriteria({ minParkingSpaces: val }),
      )}

      {renderChipGroup(
        'Suítes',
        [0, 1, 2, 3],
        'suítes',
        criteria.minSuites,
        (val) => onChangeCriteria({ minSuites: val }),
      )}

      {renderChipGroup(
        'Banheiros',
        [0, 1, 2, 3],
        'banheiros',
        criteria.minBathrooms,
        (val) => onChangeCriteria({ minBathrooms: val }),
      )}

      <div>
        <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase">
          Área (m²)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <ClearableField
            hasValue={Boolean(criteria.minAreaM2)}
            label="Área mínima"
            onClear={() => onChangeCriteria({ minAreaM2: undefined })}
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Área mínima (m²)"
              placeholder="Mín. m²"
              value={criteria.minAreaM2 ? String(criteria.minAreaM2) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  minAreaM2: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1E1E40]/50 bg-[#F6F2EA]/50 ps-3 pe-8 py-1.5 text-base font-medium text-[#1E1E40] placeholder:font-normal placeholder:text-[#1E1E40]/65 focus:border-[#E95D13] focus:bg-white focus:ring-2 focus:ring-[#E95D13]/15 focus:outline-none sm:text-sm"
            />
          </ClearableField>
          <ClearableField
            hasValue={Boolean(criteria.maxAreaM2)}
            label="Área máxima"
            onClear={() => onChangeCriteria({ maxAreaM2: undefined })}
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Área máxima (m²)"
              placeholder="Máx. m²"
              value={criteria.maxAreaM2 ? String(criteria.maxAreaM2) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  maxAreaM2: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1E1E40]/50 bg-[#F6F2EA]/50 ps-3 pe-8 py-1.5 text-base font-medium text-[#1E1E40] placeholder:font-normal placeholder:text-[#1E1E40]/65 focus:border-[#E95D13] focus:bg-white focus:ring-2 focus:ring-[#E95D13]/15 focus:outline-none sm:text-sm"
            />
          </ClearableField>
        </div>
      </div>

      {furnishedStatuses.length > 0 && (
        <div className="lg:col-span-2">
          <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase">
            Mobília
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={!criteria.furnishedStatus}
              onClick={() => onChangeCriteria({ furnishedStatus: '' })}
              className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:min-h-9 ${
                !criteria.furnishedStatus
                  ? 'bg-[#E95D13] text-white'
                  : 'bg-[#F6F2EA] text-[#1E1E40] ring-1 ring-[#1E1E40]/15 hover:bg-[#1E1E40]/10'
              }`}
            >
              Qualquer
            </button>
            {furnishedStatuses.map((status) => {
              const isSelected = criteria.furnishedStatus === status
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChangeCriteria({ furnishedStatus: status })}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:min-h-9 ${
                    isSelected
                      ? 'bg-[#E95D13] text-white'
                      : 'bg-[#F6F2EA] text-[#1E1E40] ring-1 ring-[#1E1E40]/15 hover:bg-[#1E1E40]/10'
                  }`}
                >
                  {status}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="hero-code"
          className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase"
        >
          Código do imóvel
        </label>
        <ClearableField
          hasValue={Boolean(criteria.code)}
          label="Código do imóvel"
          onClear={() => onChangeCriteria({ code: '' })}
        >
          <input
            id="hero-code"
            type="text"
            aria-label="Código do imóvel"
            placeholder="Ex.: KL-101"
            value={criteria.code ?? ''}
            onChange={(e) => onChangeCriteria({ code: e.target.value })}
            className="w-full rounded-lg border border-[#1E1E40]/50 bg-[#F6F2EA]/50 ps-3 pe-8 py-1.5 text-base font-medium text-[#1E1E40] placeholder:font-normal placeholder:text-[#1E1E40]/65 focus:border-[#E95D13] focus:bg-white focus:ring-2 focus:ring-[#E95D13]/15 focus:outline-none sm:text-sm"
          />
        </ClearableField>
      </div>
    </div>
  )

  const footerActions = (
    <div
      className={
        isMobileSheet
          ? 'flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1E40]/10 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
          : 'mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1E40]/10 pt-3'
      }
    >
      <span
        role="status"
        aria-live="polite"
        className="text-xs font-medium text-[#1E1E40]/70"
      >
        {previewCount}{' '}
        {previewCount === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Limpar mais filtros"
          title="Limpar mais filtros"
          disabled={!hasActiveAdvanced}
          onClick={onClearAdvanced}
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E95D13]/30 bg-[#E95D13]/8 text-[#E95D13] transition-[background-color,opacity,border-color] hover:bg-[#E95D13]/15 focus-visible:border-[#E95D13] focus-visible:ring-2 focus-visible:ring-[#E95D13]/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:border-[#1E1E40]/15 disabled:bg-[#F6F2EA] disabled:text-[#1E1E40]/35 disabled:opacity-70 disabled:hover:bg-[#F6F2EA]"
        >
          <RotateCcw
            strokeWidth={2}
            absoluteStrokeWidth
            className="h-4 w-4"
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          onClick={onApply}
          className="cta-primary min-h-10 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
        >
          Aplicar filtros
        </button>
      </div>
    </div>
  )

  if (isMobileSheet) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-advanced-filters-title"
        tabIndex={-1}
        className="flex max-h-[88dvh] w-full flex-col rounded-t-2xl bg-white text-[#1E1E40] shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-[#1E1E40]/10 px-4 py-3">
          <h2
            id="mobile-advanced-filters-title"
            className="text-base font-semibold text-[#1E1E40]"
          >
            Mais filtros
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar mais filtros"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#1E1E40]/70 transition-colors hover:bg-[#F6F2EA] hover:text-[#1E1E40] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">{fieldsGrid}</div>

        {footerActions}
      </div>
    )
  }

  return (
    <div className="max-h-[75vh] overflow-y-auto overscroll-contain rounded-b-2xl border border-t-0 border-[#1E1E40]/10 bg-white p-4 pt-8 text-[#1E1E40] shadow-2xl shadow-[#131741]/25">
      {fieldsGrid}
      {footerActions}
    </div>
  )
}
