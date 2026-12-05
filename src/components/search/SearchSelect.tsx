import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface SearchSelectProps {
  id: string
  label: string
  placeholder: string
  values: string[]
  options: string[]
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
  onChange: (values: string[]) => void
  icon?: ReactNode
}

function formatSelectionLabel(values: string[], placeholder: string): string {
  if (values.length === 0) return placeholder
  if (values.length === 1) return values[0]
  return `${values[0]} +${values.length - 1}`
}

/**
 * Custom styled multi-select dropdown matching the search bar's warm palette.
 */
export function SearchSelect({
  id,
  label,
  placeholder,
  values,
  options,
  isOpen,
  onToggle,
  onClose,
  onChange,
  icon,
}: SearchSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handleOutside = (event: Event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  const selectedSet = new Set(values)
  const displayLabel = formatSelectionLabel(values, placeholder)

  const toggleOption = (option: string) => {
    if (selectedSet.has(option)) {
      onChange(values.filter((item) => item !== option))
      return
    }
    onChange([...values, option])
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        id={id}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={values.length > 0 ? values.join(', ') : placeholder}
        onClick={onToggle}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus:outline-none ${
          isOpen
            ? 'border-[#E95D13] bg-white text-[#1E1E40] ring-2 ring-[#E95D13]/15'
            : 'border-[#1E1E40]/15 bg-white text-[#1E1E40] hover:border-[#E95D13]/40'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span
            className={`truncate ${values.length > 0 ? 'text-[#1E1E40]' : 'text-[#1E1E40]/70'}`}
          >
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#E95D13]' : 'text-[#1E1E40]/50'
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="animate-slide-down absolute top-[calc(100%+0.4rem)] left-0 z-50 w-full min-w-[210px] rounded-2xl border border-[#1E1E40]/10 bg-white p-1.5 shadow-2xl shadow-[#131741]/20">
          <div className="mb-1 border-b border-[#1E1E40]/10 pb-1">
            <button
              type="button"
              role="checkbox"
              aria-checked={false}
              disabled={values.length === 0}
              onClick={() => onChange([])}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                values.length > 0
                  ? 'cursor-pointer text-[#E95D13] hover:bg-[#F6F2EA]'
                  : 'cursor-not-allowed text-[#1E1E40]/40'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#1E1E40]/25 bg-white"
              />
              <span>Desmarcar todos</span>
            </button>
          </div>

          <ul
            role="listbox"
            aria-label={label}
            aria-multiselectable="true"
            className="max-h-56 overflow-y-auto"
          >
            {options.map((option) => {
              const isSelected = selectedSet.has(option)
              return (
                <li key={option} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleOption(option)}
                    className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-[#E9E1D3]/80 font-semibold text-[#E95D13]'
                        : 'font-medium text-[#1E1E40] hover:bg-[#F6F2EA]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        isSelected
                          ? 'border-[#E95D13] bg-[#E95D13] text-white'
                          : 'border-[#1E1E40]/25 bg-white'
                      }`}
                    >
                      {isSelected && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                    <span className="truncate">{option}</span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-1 border-t border-[#1E1E40]/10 pt-1 lg:hidden">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl bg-[#F6F2EA] px-3 py-2 text-xs font-semibold text-[#E95D13] transition-colors hover:bg-[#E9E1D3]"
            >
              Concluir
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
